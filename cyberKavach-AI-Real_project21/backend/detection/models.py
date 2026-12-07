"""Load the trained scikit-learn models and explain their predictions."""
import json
import re
import threading
from pathlib import Path

import joblib
import numpy as np
import sklearn

from .url_features import FEATURES, feature_vector

MODEL_DIR = Path(__file__).resolve().parents[2] / "ml" / "models"
_cache = {}
_lock = threading.Lock()


def models_ready():
    """True if models exist and were built with the installed scikit-learn."""
    try:
        info = json.loads((MODEL_DIR / "metrics.json").read_text())
    except (OSError, ValueError):
        return False
    return (info.get("sklearn_version") == sklearn.__version__
            and (MODEL_DIR / "url_model.joblib").exists()
            and (MODEL_DIR / "message_model.joblib").exists())


def _load(name):
    # Only load model files that you created yourself with ml/train.py.
    with _lock:
        if name not in _cache:
            path = MODEL_DIR / name
            if not path.exists():
                raise RuntimeError("Models are missing. Run:  python ml/train.py")
            _cache[name] = joblib.load(path)
        return _cache[name]


def model_info():
    try:
        return json.loads((MODEL_DIR / "metrics.json").read_text())
    except (OSError, ValueError):
        return {}


def _log_odds(p):
    p = np.clip(p, 1e-4, 1 - 1e-4)
    return np.log(p / (1 - p))


def _top_factors(probs, labels, limit):
    """probs[0] is the real input; probs[i+1] has item i removed or reset.

    Log-odds are compared so that factors stay visible even near 0% or 100%.
    """
    drops = _log_odds(probs[0]) - _log_odds(probs[1:])
    ranked = sorted(zip(drops, labels), reverse=True)[:limit]
    return [{"feature": label,
             "influence": "strong" if d >= 1 else "moderate" if d >= 0.4 else "slight"}
            for d, label in ranked if d >= 0.1]


def predict_url(url):
    bundle = _load("url_model.joblib")
    model, baseline = bundle["model"], bundle["legit_baseline"]
    vector = np.array(feature_vector(url), dtype=float)

    # Explanation by "what if": reset one feature to a typical safe value and
    # see how much the malicious probability falls.
    variants = [vector]
    for i in range(len(vector)):
        changed = vector.copy()
        changed[i] = baseline[i]
        variants.append(changed)
    probs = model.predict_proba(np.array(variants))[:, 1]
    top = _top_factors(probs, list(FEATURES.values()), 4)
    return {"probability": float(probs[0]), "algorithm": bundle["algorithm"], "top_factors": top}


def predict_message(text):
    bundle = _load("message_model.joblib")
    model = bundle["model"]
    classes = list(model.classes_)
    legit = classes.index("legitimate")

    words = []
    for word in re.findall(r"[A-Za-z']{3,}", text):
        if word.lower() not in words:
            words.append(word.lower())
    words = words[:150]
    variants = [text] + [re.sub(rf"\b{re.escape(w)}\b", " ", text, flags=re.I) for w in words]
    probs = model.predict_proba(variants)
    malicious = 1 - probs[:, legit]

    top = _top_factors(malicious, [f'the word "{w}"' for w in words], 5)
    ranked = sorted(zip(classes, probs[0]), key=lambda pair: -pair[1])
    known = model[0].transform([text]).nnz
    return {
        "probability": float(malicious[0]),
        "category": ranked[0][0],
        "class_probabilities": {c: round(float(p), 4) for c, p in ranked},
        "algorithm": bundle["algorithm"],
        "top_factors": top,
        "known_terms": int(known),
    }
