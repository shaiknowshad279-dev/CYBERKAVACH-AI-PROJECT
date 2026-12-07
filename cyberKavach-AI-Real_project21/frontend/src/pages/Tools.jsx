import { useMemo, useState } from "react";
import { Alert, Button, Card, Field, Title } from "../components/ui.jsx";

// A short list of the most common passwords (kept small on purpose).
const COMMON = ["password", "123456", "12345678", "123456789", "qwerty", "abc123",
  "password1", "111111", "123123", "admin", "letmein", "welcome", "monkey",
  "iloveyou", "dragon", "sunshine", "princess", "football", "india123", "1234",
  "qwerty123", "pass@123", "p@ssw0rd", "kolkata", "mumbai", "asdfgh"];

const SETS = {
  lower: "abcdefghijkmnopqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  digits: "23456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
};
const AMBIGUOUS = "il1Lo0O";

function analyze(pw) {
  const checks = [
    ["At least 12 characters", pw.length >= 12],
    ["Upper and lower case letters", /[a-z]/.test(pw) && /[A-Z]/.test(pw)],
    ["At least one digit", /\d/.test(pw)],
    ["At least one symbol", /[^A-Za-z0-9]/.test(pw)],
    ["Not a common password", pw.length > 0 && !COMMON.includes(pw.toLowerCase())],
    ["No obvious sequence (abc, 123…)", !/(?:abc|bcd|cde|123|234|345|456|567|678|789|890|qwe|asd|zxc)/i.test(pw)],
    ["No repeated runs (aaa, 111…)", !/(.)\1{2,}/.test(pw)],
  ];
  const passed = checks.filter(([, ok]) => ok).length;
  const charset = new Set(pw).size;
  const entropy = pw.length ? Math.round(pw.length * Math.log2(Math.max(charset, 10))) : 0;
  // Rough offline crack estimate: 10^11 guesses/second (modern GPU cluster).
  const seconds = Math.pow(2, entropy) / 1e11;
  let score = Math.round((passed / checks.length) * 70 + Math.min(30, entropy / 2.6));
  if (COMMON.includes(pw.toLowerCase())) score = Math.min(score, 5);
  score = Math.max(0, Math.min(100, score));
  const level = score >= 80 ? "Very strong" : score >= 60 ? "Strong" : score >= 35 ? "Medium" : score > 0 ? "Weak" : "Empty";
  const color = score >= 80 ? "#34d399" : score >= 60 ? "#22d3ee" : score >= 35 ? "#fbbf24" : "#fb7185";
  return { checks, score, level, color, entropy, seconds };
}

function humanTime(seconds) {
  if (seconds < 1) return "instantly";
  const units = [["year", 31557600], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
  for (const [name, size] of units) {
    if (seconds >= size) {
      const v = Math.floor(seconds / size);
      const label = v > 1e6 ? "millions of " + name + "s" : `${v.toLocaleString()} ${name}${v === 1 ? "" : "s"}`;
      return `about ${label}`;
    }
  }
  return "a moment";
}

function Strength({ value }) {
  return (
    <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
      <div className="h-full transition-all duration-500" style={{ width: `${value}%`, background: value === 100 ? "linear-gradient(90deg,#22d3ee,#34d399)" : undefined || "linear-gradient(90deg,#fb7185,#fbbf24,#22d3ee,#34d399)" }} />
    </div>
  );
}

function PasswordChecker() {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const a = useMemo(() => analyze(pw), [pw]);

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">🔒 Password Strength Checker</h2>
        <p className="text-sm text-slate-400">Runs entirely in your browser. The password is never typed to any server.</p>
      </div>
      <div className="relative">
        <input type={show ? "text" : "password"} className="field pr-24 font-mono" value={pw} maxLength={128}
          placeholder="Type or paste a password to test" autoComplete="off" spellCheck="false" onChange={(e) => setPw(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-lg border border-sky-300/20 px-2.5 py-1 text-xs hover:bg-white/10">{show ? "Hide" : "Show"}</button>
      </div>
      <Strength value={a.score} />
      <p className="text-sm" style={{ color: a.color }}>
        {a.level} · score {a.score}/100{pw ? ` · estimated crack time (offline attack): ${humanTime(a.seconds)}` : ""}
      </p>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {a.checks.map(([text, ok]) => (
          <li key={text} className={ok ? "text-emerald-300" : "text-slate-500"}>
            {ok ? "✓" : "○"} {text}
          </li>
        ))}
      </ul>
      <Alert tone="info">Tip: even a "strong" reused password is weak. Use a unique password for every account and a password manager.</Alert>
    </Card>
  );
}

function PasswordGenerator() {
  const [opts, setOpts] = useState({ length: 16, upper: true, digits: true, symbols: true, noAmbiguous: true });
  const [pw, setPw] = useState("");
  const [copied, setCopied] = useState(false);

  function generate() {
    let pool = SETS.lower + (opts.upper ? SETS.upper : "") + (opts.digits ? SETS.digits : "") + (opts.symbols ? SETS.symbols : "");
    if (opts.noAmbiguous) pool = [...pool].filter((c) => !AMBIGUOUS.includes(c)).join("");
    if (!pool) { setPw(""); return; }
    const random = new Uint32Array(opts.length);
    crypto.getRandomValues(random);
    setPw([...random].map((n) => pool[n % pool.length]).join(""));
    setCopied(false);
  }

  const toggle = (key) => () => setOpts({ ...opts, [key]: !opts[key] });
  const est = pw ? analyze(pw) : null;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">🎲 Secure Password Generator</h2>
        <p className="text-sm text-slate-400">Uses your browser's cryptographic random generator (crypto.getRandomValues).</p>
      </div>
      <div className="flex gap-2">
        <input readOnly className="field font-mono text-sm" value={pw} placeholder="Click Generate" aria-label="Generated password" />
        <Button variant="ghost" disabled={!pw || !navigator.clipboard} onClick={async () => { try { await navigator.clipboard.writeText(pw); setCopied(true); } catch { setCopied(false); } }}>Copy</Button>
      </div>
      {copied && <p className="text-sm text-emerald-300">Copied to clipboard.</p>}
      <label className="block text-sm">
        Length: <span className="font-semibold text-cyan-300">{opts.length}</span>
        <input type="range" min={8} max={64} className="mt-1 w-full accent-cyan-400" value={opts.length}
          onChange={(e) => setOpts({ ...opts, length: Number(e.target.value) })} />
      </label>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {[["upper", "Upper case (A-Z)"], ["digits", "Digits (2-9)"], ["symbols", "Symbols (!@#$…)"], ["noAmbiguous", "Avoid look-alikes (l, 1, O, 0)"]].map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="accent-cyan-400" checked={opts[key]} onChange={toggle(key)} /> {label}
          </label>
        ))}
      </div>
      <Button onClick={generate}>Generate password</Button>
      {est && <p className="text-sm" style={{ color: est.color }}>Generated strength: {est.level} ({est.score}/100)</p>}
    </Card>
  );
}

function HashTool() {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">✅ Password Habits Checklist</h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
        <li>Use a different password for each important account (email, bank, UPI).</li>
        <li>Turn on two-factor authentication (2FA) everywhere it is offered.</li>
        <li>Never share OTPs, CVVs or PINs; no real bank or company will ask for them.</li>
        <li>Change passwords immediately after any breach notice, and check <a className="text-cyan-300 underline" href="https://haveibeenpwned.com" target="_blank" rel="noopener noreferrer">Have I Been Pwned</a>.</li>
        <li>Store passwords in a reputable manager instead of a note or a text file.</li>
      </ul>
    </Card>
  );
}

export default function Tools() {
  return (
    <div className="space-y-5">
      <Title title="Security Tools" subtitle="Free, offline tools that run fully in your browser. Nothing you type here is stored or sent to a server." />
      <div className="grid gap-5 lg:grid-cols-2">
        <PasswordChecker />
        <PasswordGenerator />
      </div>
      <HashTool />
    </div>
  );
}
