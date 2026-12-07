import { useEffect, useState } from "react";
import { api } from "../api.js";
import Result from "../components/Result.jsx";
import { Alert, Button, Card, Spinner, Title } from "../components/ui.jsx";

// The examples only fill the input box. Results always come from a real analysis.
const CONFIG = {
  url: {
    title: "Phishing URL Scanner",
    subtitle: "Paste a website address. Its text is analysed; the website is never opened.",
    label: "Website URL", max: 2048, endpoint: "/scan/url", field: "url",
    examples: [
      ["Official site", "https://www.wikipedia.org/wiki/Computer_security"],
      ["Fake bank link", "http://sbi-kyc-verify.example.xyz/login.php"],
      ["IP address link", "http://192.0.2.45/paypal/secure-login"],
      ["'@' trick", "https://www.amazon.in@203.0.113.9/claim-reward"],
    ],
  },
  message: {
    title: "Fraud Message Scanner",
    subtitle: "Paste an SMS, WhatsApp message or email (English).",
    label: "Message text", max: 5000, endpoint: "/scan/message", field: "message",
    examples: [
      ["Normal chat", "Hi Priya, are we still meeting for the project discussion at 5 pm?"],
      ["Genuine OTP alert", "482913 is your OTP for login. Do not share it with anyone."],
      ["OTP scam", "I am calling from your bank. Share the OTP you just received immediately to stop the transaction."],
      ["Fake prize", "Congratulations! You have won Rs 25,00,000 in the lucky draw. Pay the processing fee to claim: http://kbc-claim.example.xyz/win"],
      ["Bank fraud", "Dear customer your SBI account will be blocked today. Update your KYC immediately at http://sbi-kyc.example.top/a"],
    ],
  },
};

export default function Scanner({ kind, user }) {
  const config = CONFIG[kind];
  const [value, setValue] = useState(() => {
    if (kind !== "url") return "";
    const pending = sessionStorage.getItem("pending-url");
    if (pending) { sessionStorage.removeItem("pending-url"); return pending; }
    return "";
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (next) => { setValue(next); setResult(null); setError(""); };

  async function submit(event) {
    event.preventDefault();
    if (!value.trim()) return setError(kind === "url" ? "Please enter a URL." : "Please paste a message.");
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api(config.endpoint, { method: "POST", body: { [config.field]: value } }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Title title={config.title} subtitle={config.subtitle} />
      <Card>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-300">{config.label}</span>
            {kind === "url" ? (
              <input className="field font-mono text-sm" value={value} maxLength={config.max} placeholder="https://example.com/login" spellCheck="false" autoComplete="off" disabled={busy} onChange={(e) => change(e.target.value)} />
            ) : (
              <textarea className="field min-h-40 text-sm" value={value} maxLength={config.max} placeholder="Paste the suspicious message here…" disabled={busy} onChange={(e) => change(e.target.value)} />
            )}
            <span className="mt-1 block text-right text-xs text-slate-500">{value.length}/{config.max}</span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>Analyse now</Button>
            <Button variant="ghost" disabled={busy || !value} onClick={() => change("")}>Clear</Button>
            {busy && <Spinner label="Analysing…" />}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Try an example:</span>
            {config.examples.map(([name, text]) => (
              <button type="button" key={name} disabled={busy} onClick={() => change(text)} className="cursor-pointer rounded-full border border-sky-300/20 px-3 py-1 text-slate-300 hover:border-cyan-300 hover:text-cyan-200">{name}</button>
            ))}
          </div>
        </form>
      </Card>
      {error && <Alert>{error}</Alert>}
      {!user && <Alert tone="info">You are scanning as a guest, so results are not saved. <a href="#/login" className="underline">Log in</a> to keep history.</Alert>}
      {result?.saved && <Alert tone="success">Saved to your <a href="#/dashboard" className="underline">dashboard</a> with private details hidden.</Alert>}
      {result && <Result result={result} />}
    </div>
  );
}
