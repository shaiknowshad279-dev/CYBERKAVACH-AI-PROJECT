import { useState } from "react";
import { Alert, Badge, Button, Card, LEVEL_STYLE } from "./ui.jsx";

export function Gauge({ score, level }) {
  const length = Math.PI * 80;
  return (
    <svg viewBox="0 0 200 120" className="mx-auto w-56" role="img" aria-label={`Risk score ${score} out of 100, ${level}`}>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#1e293b" strokeWidth="16" strokeLinecap="round" />
      {score > 0 && (
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={LEVEL_STYLE[level].color} strokeWidth="16"
          strokeLinecap="round" strokeDasharray={`${(score / 100) * length} ${length}`} className="transition-all duration-700" />
      )}
      <text x="100" y="90" textAnchor="middle" fill="#fff" fontSize="40" fontWeight="700">{score}</text>
      <text x="100" y="112" textAnchor="middle" fill="#94a3b8" fontSize="12">risk score / 100</text>
    </svg>
  );
}

function Meter({ label, value, color }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{label}</span><span className="font-semibold">{value}/100</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function report(result) {
  return [
    "CyberKavach AI - scan report",
    `Type: ${result.type}`,
    `Input: ${result.input}`,
    `Risk: ${result.risk_score}/100 (${result.risk_level}) - ${result.classification}`,
    `ML score: ${result.scoring.ml_score} | Rule score: ${result.scoring.rule_score}`,
    "Rule warnings:", ...(result.rules.length ? result.rules.map((r) => `- ${r.title}: ${r.detail}`) : ["- none"]),
    "Advice:", ...result.recommendations.map((r) => `- ${r}`),
    result.disclaimer,
  ].join("\n");
}

export default function Result({ result }) {
  const [copied, setCopied] = useState("");
  const { scoring, ml, rules } = result;

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([report(result)], { type: "text/plain" }));
    link.download = "cyberkavach-report.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(report(result));
      setCopied("Copied!");
    } catch {
      setCopied("Copy blocked by browser. Use Download.");
    }
  }

  return (
    <div className="animate-rise space-y-4" data-testid="result">
      <Card className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
        <Gauge score={result.risk_score} level={result.risk_level} />
        <div className="min-w-0 space-y-3">
          <Badge level={result.risk_level} />
          <h2 className="text-2xl font-bold">{result.classification}</h2>
          <p className="text-slate-300">{result.summary}</p>
          <p className="rounded-lg bg-black/30 p-3 font-mono text-xs break-all text-slate-400">{result.input}</p>
          {result.note && <p className="text-xs text-cyan-300">{result.note}</p>}
        </div>
      </Card>

      {result.warnings?.map((w) => <Alert key={w} tone="warn">{w}</Alert>)}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <p className="text-xs font-semibold tracking-wider text-violet-300 uppercase">Machine-learning prediction</p>
          <Meter label="ML probability of threat" value={scoring.ml_score} color="bg-violet-400" />
          <p className="text-sm text-slate-400">Model: {ml.algorithm}{ml.category_name && ` · closest class: ${ml.category_name}`}</p>
          <p className="text-sm font-medium">What pushed the ML score up</p>
          {ml.top_factors.length ? (
            <ul className="space-y-1 text-sm text-slate-300">
              {ml.top_factors.map((f) => <li key={f.feature}>• {f.feature} <span className="text-slate-500">({f.influence} influence)</span></li>)}
            </ul>
          ) : <p className="text-sm text-slate-500">No single factor stood out.</p>}
        </Card>
        <Card className="space-y-3">
          <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">Rule-based checks (not ML)</p>
          <Meter label="Rule score" value={scoring.rule_score} color="bg-cyan-400" />
          {rules.length ? (
            <ul className="space-y-2">
              {rules.map((r) => (
                <li key={r.id} className="rounded-lg border border-sky-300/10 bg-black/20 p-3">
                  <p className="text-sm font-semibold">{r.title} <span className="text-xs text-slate-500">+{r.weight}</span></p>
                  <p className="text-sm break-words text-slate-400">{r.detail}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No rule warnings were triggered.</p>}
        </Card>
      </div>

      {result.links?.length > 0 && (
        <Card>
          <h3 className="mb-3 font-semibold">Links found in the message (not opened)</h3>
          <ul className="space-y-2">
            {result.links.map((l) => (
              <li key={l.url} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/20 p-3">
                <span className="font-mono text-xs break-all">{l.url}</span>
                <span className="flex items-center gap-2 text-sm">{l.risk_score}/100 <Badge level={l.risk_level} /></span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h3 className="mb-2 font-semibold">Safety recommendations</h3>
        <ul className="list-disc space-y-1 pl-5 text-slate-300">
          {result.recommendations.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </Card>

      <Card className="space-y-2 text-sm text-slate-400">
        <p><span className="font-semibold text-slate-200">Final score: </span>{scoring.formula}. Final = {result.risk_score}.</p>
        {scoring.adjustments.map((a) => <p key={a}>{a}</p>)}
        {result.external && <p>External check: {result.external.message}</p>}
      </Card>

      <Alert tone="warn">{result.disclaimer}</Alert>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={copy}>Copy report</Button>
        <Button variant="ghost" onClick={download}>Download report</Button>
        <span role="status" className="text-sm text-cyan-300">{copied}</span>
      </div>
    </div>
  );
}
