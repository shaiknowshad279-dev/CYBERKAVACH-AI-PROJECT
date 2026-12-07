import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Alert, Card, Spinner, Title } from "../components/ui.jsx";

const pct = (v) => `${(v * 100).toFixed(1)}%`;

function ModelTable({ title, data }) {
  return (
    <Card className="overflow-x-auto">
      <h3 className="font-semibold">{title}</h3>
      <p className="mb-3 text-xs text-slate-500">{data.rows} rows · selected by best F1: {data.selected}</p>
      <table className="w-full text-left text-sm">
        <thead className="text-slate-400"><tr>{["Algorithm", "Accuracy", "Precision", "Recall", "F1", "False +", "False −"].map((h) => <th key={h} className="py-1 pr-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>
          {Object.entries(data.candidates).map(([name, s]) => (
            <tr key={name} className={`border-t border-sky-300/10 ${name === data.selected ? "text-cyan-300" : ""}`}>
              {[name, pct(s.accuracy), pct(s.precision), pct(s.recall), pct(s.f1), s.false_positives, s.false_negatives].map((v, i) => <td key={i} className="py-2 pr-3">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {data.candidates[data.selected].category_accuracy !== undefined && (
        <p className="mt-3 text-xs text-slate-400">Exact scam-type accuracy (7 classes): {pct(data.candidates[data.selected].category_accuracy)}</p>
      )}
    </Card>
  );
}

export default function About() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/model-info").then(setInfo).catch((e) => setError(e.message)); }, []);

  return (
    <div className="space-y-5">
      <Title title="About CyberKavach AI" subtitle="An educational platform that helps people recognise online threats and protect their digital identity." />
      <div className="grid gap-4 md:grid-cols-3">
        {[["Machine learning", "URLs: 18 lexical features. Messages: TF-IDF. Logistic Regression and Random Forest are compared and the better one is used."],
          ["Rule-based checks", "Readable, hand-written warning signs such as OTP requests, IP-address links and brand imitation. Shown separately from ML."],
          ["Privacy and safety", "Passwords are hashed. History is redacted. Scanned links are never visited. You can delete your data."]].map(([t, d]) => (
          <Card key={t}><h2 className="font-semibold text-cyan-300">{t}</h2><p className="mt-2 text-sm text-slate-400">{d}</p></Card>
        ))}
      </div>
      <Card className="text-sm text-slate-300">
        <h2 className="mb-2 font-semibold">Risk score</h2>
        <p>Final = 0.55 × ML + 0.45 × rules, raised to a minimum when a strong warning sign is found. Low 0–24 · Medium 25–49 · High 50–74 · Critical 75–100.</p>
      </Card>
      <h2 className="text-2xl font-bold">Measured model performance</h2>
      {error && <Alert>{error}</Alert>}
      {!info && !error && <Spinner label="Loading metrics…" />}
      {info?.url && (
        <>
          {info.synthetic_data && <Alert tone="warn">These models are trained and tested on a SYNTHETIC sample dataset. The numbers show that the pipeline works; they do not predict accuracy on real-world threats.</Alert>}
          <div className="grid gap-4 lg:grid-cols-2"><ModelTable title="URL model" data={info.url} /><ModelTable title="Message model (safe vs scam)" data={info.message} /></div>
          <p className="text-xs text-slate-500">{info.evaluation} · trained {new Date(info.trained_at).toLocaleString()} · scikit-learn {info.sklearn_version}</p>
        </>
      )}
      <Alert tone="info">Limitations: English only, text-only analysis, no live page inspection, and new scam styles can be missed.</Alert>
    </div>
  );
}
