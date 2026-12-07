import { useState } from "react";
import { api } from "../api.js";
import { Alert, Badge, Button, Card, Spinner, Title } from "../components/ui.jsx";

const SAMPLE = `From: SBI Support <support@sbi-secure-verify.xyz>
Reply-To: frauddept@evil-mail.top
Return-Path: <bounce@evil-mail.top>
Subject: URGENT: your account is suspended, verify now
Authentication-Results: mx; spf=fail; dkim=none; dmarc=fail

Dear customer, your account will be blocked. Click
http://sbi-kyc-verify.example.xyz/login to update your KYC immediately.`;

const LEVEL_TONE = { Low: "success", Medium: "warn", High: "warn", Critical: "error" };

export default function EmailAnalyzer() {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!raw.trim()) { setError("Paste a raw email first."); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      setResult(await api("/analyze/email", { method: "POST", body: { email: raw } }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Title title="Email Spoof Analyzer" subtitle="Paste a raw email (headers + body). The headers are parsed for SPF, DKIM, DMARC, Reply-To and brand impersonation tricks. Nothing is sent to any server beyond this one, and no link is opened." />
      <Card>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-300">Raw email source</span>
            <textarea className="field min-h-44 font-mono text-xs" value={raw} maxLength={20000}
              placeholder={"From: ...\nReply-To: ...\nSubject: ...\n\nBody..."}
              onChange={(e) => { setRaw(e.target.value); setResult(null); }} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>Analyze headers</Button>
            <Button variant="ghost" disabled={busy || !raw} onClick={() => { setRaw(""); setResult(null); }}>Clear</Button>
            <Button variant="ghost" disabled={busy} onClick={() => { setRaw(SAMPLE); setResult(null); }}>Load example</Button>
            {busy && <Spinner label="Parsing…" />}
          </div>
        </form>
      </Card>

      {error && <Alert>{error}</Alert>}

      {result && (
        <>
          <Card className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
            <div className="text-center">
              <p className={`text-5xl font-extrabold ${result.risk_level === "Low" ? "text-emerald-300" : result.risk_level === "Medium" ? "text-amber-300" : "text-rose-300"}`}>{result.risk_score}</p>
              <p className="text-xs text-slate-500">header score / 100</p>
            </div>
            <div className="space-y-2">
              <Badge level={result.risk_level} />
              <p className="font-bold">{result.summary}</p>
              <p className="text-sm break-words text-slate-400">
                From: <span className="font-mono">{result.from}</span> · Reply-To: <span className="font-mono">{result.reply_to}</span>
              </p>
              <p className="text-sm text-slate-400">Subject: “{result.subject}”</p>
              {result.attachments.length > 0 && <p className="text-sm text-slate-400">Attachments: {result.attachments.join(", ")}</p>}
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Header findings</h2>
            {result.findings.length === 0 ? <p className="text-sm text-slate-500">No spoofing indicators found.</p> : (
              <ul className="space-y-2">
                {result.findings.map((f) => (
                  <li key={f.id + f.detail} className="rounded-lg border border-sky-300/10 bg-black/20 p-3">
                    <p className="text-sm font-semibold">{f.title} <span className="text-xs text-slate-500">+{f.weight}</span></p>
                    <p className="text-sm break-words text-slate-400">{f.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {result.links.length > 0 && (
            <Card>
              <h2 className="mb-3 font-semibold">Links in the body (not opened)</h2>
              <ul className="space-y-2">
                {result.links.map((l) => (
                  <li key={l.url} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/20 p-3">
                    <span className="min-w-0 flex-1 font-mono text-xs break-all">{l.url}</span>
                    <span className={`text-xs ${l.same_domain ? "text-emerald-300" : "text-amber-300"}`}>
                      {l.same_domain ? "same domain as sender" : "different domain from sender"}
                    </span>
                    <a href="#url-scanner" onClick={() => sessionStorage.setItem("pending-url", l.url)}
                      className="rounded-lg border border-sky-300/20 px-3 py-1 text-xs hover:border-cyan-300">Scan it →</a>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Alert tone={LEVEL_TONE[result.risk_level]}>{result.note} {result.disclaimer}</Alert>
        </>
      )}
    </div>
  );
}
