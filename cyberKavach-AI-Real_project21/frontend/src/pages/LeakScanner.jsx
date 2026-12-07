import { useState } from "react";
import { api } from "../api.js";
import { Alert, Button, Card, Spinner, Title } from "../components/ui.jsx";

const IOC_LABELS = {
  urls: "Links", domains: "Domains", ip_addresses: "IP addresses",
  sha256_hashes: "SHA-256 hashes", sha1_or_md5: "SHA-1 / MD5 hashes",
  emails: "Email addresses", phone_numbers: "Phone numbers", upi_links: "UPI links",
};

const IOC_LABEL = {
  kind: ["🔐", "Secret Leak Checker", "Scan pasted code, logs or text for exposed API keys, passwords and tokens. Secrets are shown masked and never stored."],
  ioc: ["🧩", "IOC Extractor", "Pull links, domains, IPs, hashes, emails, phone numbers and UPI links out of any message or log — ready to copy into a report."],
};

const SAMPLE = {
  kind: `# config.py (before sharing)
AWS_ACCESS_KEY = "AKIAIOSFODNN7EXAMPLE"
openai_token = "sk-proj-9a8b7c6d5e4f3g2h1i0jKLmNoPqRsTuV"
db = "postgres://admin:Sup3rS3cret@db.internal:5432/app"
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiYWRtaW4ifQ.Zx1`,
  ioc: `Fraud report: the scammer called from +91 9876543210 and sent
http://kbc-claim.example.xyz/win from claim@lucky-draw.top.
Send money to upi://pay?pa=fraudster@ybl&pn=LuckyDraw
Suspicious host: 203.0.113.45 (hash a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b6c7d8e9f0)`,
};

export default function LeakScanner() {
  const [mode, setMode] = useState("kind");
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const [icon, title, subtitle] = IOC_LABEL[mode];

  async function run() {
    if (!text.trim()) { setError("Paste some text first."); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const endpoint = mode === "kind" ? "/analyze/leaks" : "/analyze/ioc";
      setResult(await api(endpoint, { method: "POST", body: { text } }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyIocs() {
    const lines = Object.entries(result.iocs).flatMap(([k, v]) => [`# ${IOC_LABELS[k]}`, ...v]);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied("Copied to clipboard!");
    } catch { setCopied("Copy blocked by browser — select the text manually."); }
  }

  return (
    <div className="space-y-5">
      <Title title="Secret Leak & IOC Scanner" subtitle="Two zero-network tools: check text for exposed credentials before you share it, and extract threat-intel indicators from scam messages." />

      <div className="flex flex-wrap gap-2">
        {Object.entries(IOC_LABEL).map(([key, [ic, name]]) => (
          <button key={key} type="button" onClick={() => { setMode(key); setText(""); setResult(null); }}
            className={`cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold transition ${mode === key ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-200" : "border-sky-300/15 bg-white/4 text-slate-300 hover:bg-white/8"}`}>
            {ic} {name}
          </button>
        ))}
      </div>

      <Card>
        <div className="mb-3">
          <h2 className="text-lg font-semibold">{icon} {title}</h2>
          <p className="text-sm text-slate-400">{subtitle}</p>
        </div>
        <textarea className="field min-h-40 font-mono text-xs" value={text} maxLength={20000}
          placeholder="Paste code, logs, or a scam message here…"
          onChange={(e) => { setText(e.target.value); setResult(null); }} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={run} disabled={busy}>{mode === "kind" ? "Check for secrets" : "Extract indicators"}</Button>
          <Button variant="ghost" disabled={busy || !text} onClick={() => { setText(""); setResult(null); }}>Clear</Button>
          <Button variant="ghost" disabled={busy} onClick={() => { setText(SAMPLE[mode]); setResult(null); }}>Load example</Button>
          {busy && <Spinner label="Scanning…" />}
          <span className="ml-auto text-xs text-slate-500">{text.length}/20000</span>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}

      {result?.type === "leaks" && (
        <>
          <Alert tone={result.leaked ? "error" : "success"}>{result.summary}</Alert>
          {result.matches.length > 0 && (
            <Card>
              <h2 className="mb-3 font-semibold">Found (values masked on purpose)</h2>
              <ul className="divide-y divide-sky-300/10">
                {result.matches.map((m) => (
                  <li key={m.kind} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span className="text-sm">{m.kind}</span>
                    <span className="font-mono text-xs text-amber-300">{m.masked_sample}</span>
                    <span className="text-xs text-slate-500">×{m.count}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <h2 className="mb-2 font-semibold">What to do now</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
              {result.advice.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <p className="mt-3 text-xs text-slate-500">{result.note}</p>
          </Card>
        </>
      )}

      {result?.type === "iocs" && (
        <>
          <Alert tone="info">{result.summary}</Alert>
          {result.total > 0 && (
            <>
              <Card className="space-y-4">
                {Object.entries(result.iocs).map(([key, values]) => (
                  <div key={key}>
                    <p className="mb-1.5 text-[0.65rem] font-semibold tracking-widest text-slate-500 uppercase">{IOC_LABELS[key] || key} ({values.length})</p>
                    <ul className="space-y-1">
                      {values.map((v) => <li key={v} className="rounded bg-black/25 px-3 py-1.5 font-mono text-xs break-all">{v}</li>)}
                    </ul>
                  </div>
                ))}
              </Card>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" onClick={copyIocs}>Copy all indicators</Button>
                <span className="text-sm text-cyan-300">{copied}</span>
              </div>
            </>
          )}
          <Alert tone="info">{result.note}</Alert>
        </>
      )}
    </div>
  );
}
