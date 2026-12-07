import { useState } from "react";
import { api } from "../api.js";
import { Alert, Badge, Button, Card, Spinner, Title } from "../components/ui.jsx";

const MAX = 20;

export default function BulkScan({ user }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, MAX);

  async function run() {
    if (!lines.length) { setError("Enter at least one URL."); return; }
    setBusy(true); setError(""); setRows([]); setProgress(0);
    const out = [];
    for (const url of lines) {
      try {
        const r = await api("/scan/url", { method: "POST", body: { url } });
        out.push({ url, ok: true, score: r.risk_score, level: r.risk_level, classification: r.classification, summary: r.summary });
      } catch (problem) {
        out.push({ url, ok: false, error: problem.message });
      }
      setRows([...out]);
      setProgress(out.length);
    }
    setBusy(false);
  }

  const risky = rows?.filter((r) => r.ok && r.level !== "Low").length ?? 0;

  return (
    <div className="space-y-5">
      <Title title="Bulk Link Checker" subtitle={`Check up to ${MAX} links at once, one per line. Each link is analysed using the same engine as the single URL scanner.`} />
      <Card>
        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-300">Links (one per line)</span>
          <textarea className="field min-h-36 font-mono text-sm" value={text} onChange={(e) => { setText(e.target.value); setRows(null); }}
            placeholder={"https://www.wikipedia.org\nhttp://sbi-kyc-verify.example.xyz/login.php\nhttp://192.0.2.45/paypal/secure-login"} />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={run} disabled={busy || !lines.length}>Check {lines.length || ""} link{lines.length === 1 ? "" : "s"}</Button>
          <Button variant="ghost" disabled={busy || !text} onClick={() => { setText(""); setRows(null); }}>Clear</Button>
          {busy && <Spinner label={`Analysing ${progress}/${lines.length}…`} />}
          <span className="text-xs text-slate-500">{lines.length}/{MAX} links</span>
        </div>
      </Card>
      {error && <Alert>{error}</Alert>}
      {!user && <Alert tone="info">You are scanning as a guest, so results are not saved. <a href="#/login" className="underline">Log in</a> to keep history.</Alert>}

      {rows && rows.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card><p className="text-sm text-slate-400">Checked</p><p className="text-3xl font-bold text-cyan-300">{rows.length}</p></Card>
            <Card><p className="text-sm text-slate-400">Safe (Low)</p><p className="text-3xl font-bold text-emerald-300">{rows.length - risky - rows.filter((r) => !r.ok).length}</p></Card>
            <Card><p className="text-sm text-slate-400">Needs attention</p><p className="text-3xl font-bold text-rose-300">{risky}</p></Card>
          </div>
          <Card>
            <h2 className="mb-3 font-semibold">Results</h2>
            <ul className="divide-y divide-sky-300/10">
              {rows.map((r, i) => (
                <li key={i} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="w-5 text-xs text-slate-500">{i + 1}</span>
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="truncate font-mono text-sm break-all">{r.url}</p>
                    {r.ok
                      ? <p className="truncate text-xs text-slate-500">{r.summary}</p>
                      : <p className="text-xs text-rose-300">{r.error}</p>}
                  </div>
                  {r.ok && <><span className="text-sm font-semibold">{r.score}</span><Badge level={r.level} /></>}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
