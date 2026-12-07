"""Train the URL and message classifiers.

    python ml/train.py
    python ml/train.py --urls my_urls.csv --messages my_messages.csv

CSV formats
    URLs:      url,label[,group]     label: 0 = safe, 1 = phishing
    Messages:  text,label[,group]    label: legitimate, otp_scam, prize_scam, banking_fraud,
                                     job_investment_scam, delivery_scam, impersonation_threat
                                     (a subset is fine, but "legitimate" is required)

Scores are measured with GROUPED cross-validation: the same website or the same
message template never appears in both training and testing.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.detection.text_utils import normalize_message  # noqa: E402
from backend.detection.url_features import FEATURES, feature_vector  # noqa: E402
from backend.detection.url_utils import InvalidInput  # noqa: E402

MODEL_DIR = ROOT / "ml" / "models"


def load_csv(path, required):
    if not Path(path).exists():
        sys.exit(f"Dataset not found: {path}\nRun:  python ml/generate_dataset.py")
    frame = pd.read_csv(path)
    missing = set(required) - set(frame.columns)
    if missing:
        sys.exit(f"{path} is missing column(s): {', '.join(sorted(missing))}")
    return frame.dropna(subset=required).drop_duplicates(subset=required[0])


def evaluate(candidates, X, y, groups, binary):
    """Cross-validate every candidate algorithm and return their scores."""
    folds = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=7)
    labels = sorted(set(y))
    results = {}
    for name, model in candidates.items():
        predicted = cross_val_predict(model, X, y, cv=folds, groups=groups)
        if binary:
            scores = {"precision": precision_score(y, predicted), "recall": recall_score(y, predicted),
                      "f1": f1_score(y, predicted)}
            truth, guess, names = y, predicted, labels
        else:
            truth = np.where(np.array(y) == "legitimate", 0, 1)
            guess = np.where(predicted == "legitimate", 0, 1)
            scores = {"precision": precision_score(truth, guess), "recall": recall_score(truth, guess),
                      "f1": f1_score(truth, guess), "macro_f1_categories": f1_score(y, predicted, average="macro")}
            names = [0, 1]
        scores["accuracy"] = accuracy_score(truth, guess)  # safe vs malicious
        if not binary:
            scores["category_accuracy"] = accuracy_score(y, predicted)  # exact scam type
        matrix = confusion_matrix(truth, guess, labels=names)
        results[name] = {k: round(float(v), 4) for k, v in scores.items()}
        results[name]["false_positives"] = int(matrix[0][1])
        results[name]["false_negatives"] = int(matrix[1][0])
    return results


def report(title, results, chosen):
    print(f"\n{title}")
    for name, scores in results.items():
        mark = " <- selected" if name == chosen else ""
        print(f"  {name:<22} accuracy={scores['accuracy']:.3f} precision={scores['precision']:.3f} "
              f"recall={scores['recall']:.3f} F1={scores['f1']:.3f}{mark}")
        if "category_accuracy" in scores:
            print(f"  {'':<22} exact scam-category accuracy={scores['category_accuracy']:.3f}")


def train_urls(path):
    frame = load_csv(path, ["url", "label"])
    vectors, keep = [], []
    for index, url in enumerate(frame["url"].astype(str)):
        try:
            vectors.append(feature_vector(url))
            keep.append(index)
        except InvalidInput:
            pass
    frame = frame.iloc[keep]
    X = np.array(vectors, dtype=float)
    y = frame["label"].astype(int).to_numpy()
    groups = frame["group"] if "group" in frame else np.arange(len(frame))
    candidates = {
        "Random Forest": RandomForestClassifier(n_estimators=120, min_samples_leaf=3, max_depth=14, random_state=7),
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000, C=0.5)),
    }
    results = evaluate(candidates, X, y, groups, binary=True)
    best = max(results, key=lambda n: results[n]["f1"])
    report(f"URL model ({len(frame)} rows, {len(FEATURES)} lexical features)", results, best)
    model = candidates[best].fit(X, y)
    joblib.dump({"model": model, "algorithm": best, "legit_baseline": np.median(X[y == 0], axis=0)},
                MODEL_DIR / "url_model.joblib", compress=3)
    return {"rows": len(frame), "selected": best, "candidates": results}


def train_messages(path):
    frame = load_csv(path, ["text", "label"])
    X = frame["text"].astype(str).to_numpy()
    y = frame["label"].astype(str).to_numpy()
    if "legitimate" not in y:
        sys.exit('The message dataset needs rows labelled "legitimate".')
    groups = frame["group"] if "group" in frame else np.arange(len(frame))

    def tfidf():
        return TfidfVectorizer(preprocessor=normalize_message, ngram_range=(1, 2),
                               min_df=2, sublinear_tf=True)

    candidates = {
        "Logistic Regression": make_pipeline(tfidf(), LogisticRegression(max_iter=3000, C=5, class_weight="balanced")),
        "Random Forest": make_pipeline(tfidf(), RandomForestClassifier(n_estimators=150, random_state=7, class_weight="balanced")),
    }
    results = evaluate(candidates, X, y, groups, binary=False)
    best = max(results, key=lambda n: results[n]["f1"])
    report(f"Message model ({len(frame)} rows, TF-IDF features, safe-vs-scam scores)", results, best)
    model = candidates[best].fit(X, y)
    joblib.dump({"model": model, "algorithm": best}, MODEL_DIR / "message_model.joblib", compress=3)
    return {"rows": len(frame), "selected": best, "candidates": results}


def train(urls=ROOT / "data" / "urls.csv", messages=ROOT / "data" / "messages.csv"):
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    synthetic = (Path(urls) == ROOT / "data" / "urls.csv"
                 and Path(messages) == ROOT / "data" / "messages.csv")
    metrics = {
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "synthetic_data": synthetic,
        "evaluation": "5-fold grouped cross-validation",
        "url": train_urls(urls),
        "message": train_messages(messages),
    }
    (MODEL_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(f"\nSaved models and metrics to {MODEL_DIR}")
    if synthetic:
        print("NOTE: trained on SYNTHETIC sample data. These scores do not predict real-world accuracy.")
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train CyberKavach AI models")
    parser.add_argument("--urls", default=ROOT / "data" / "urls.csv")
    parser.add_argument("--messages", default=ROOT / "data" / "messages.csv")
    options = parser.parse_args()
    train(Path(options.urls).resolve(), Path(options.messages).resolve())
