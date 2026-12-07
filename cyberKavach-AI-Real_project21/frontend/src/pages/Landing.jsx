import { useState } from "react";
import { Card, LinkButton } from "../components/ui.jsx";

const FEATURES = [
  ["🔗", "Phishing URL Detection", "Risk score from 0 to 100 with clear reasons. Links are never opened.", "#/url-scanner"],
  ["💬", "Fraud Message Detection", "Spot OTP, prize, KYC, job and delivery scams in SMS, WhatsApp or email.", "#/message-scanner"],
  ["📦", "Bulk Link Checker", "Paste up to 20 links at once and see every risk level side by side.", "#/bulk-scan"],
  ["🔳", "QR Code Scanner", "Scan a QR from a photo or your camera, then check the link inside it.", "#/qr-scanner"],
  ["📧", "Email Spoof Analyzer", "Parse raw email headers for SPF, DKIM, DMARC and Reply-To tricks.", "#/email-analyzer"],
  ["🔑", "Leak & IOC Scanner", "Check text for exposed API keys and pull threat indicators from messages.", "#/leak-scanner"],
  ["🧠", "AI Threat Analyzer", "Scikit-learn models shown side by side with transparent rule checks.", "#/about"],
  ["📊", "Security Dashboard", "Your scan totals, risk levels, threat types and history, with CSV export.", "#/dashboard"],
  ["🤖", "Cyber Safety Assistant", "Ask what to do about suspicious calls, hacked accounts and more.", "#/assistant"],
  ["🔐", "Password Tools", "Check password strength and generate secure passwords, fully offline.", "#/tools"],
  ["🎓", "Cyber Awareness", "Short guides and quizzes on phishing, OTP scams and account safety.", "#/learn"],
  ["🔒", "Privacy First", "Hashed passwords, redacted history and a delete button you control.", "#/about"],
];

const STATS = [
  ["2", "Scanners (URL + message)"],
  ["3", "Free security tools"],
  ["18", "URL features analysed"],
  ["100", "Transparent scoring"],
];

const FAQ = [
  ["Is it free to use?", "Yes. Every scanner and tool on CyberKavach AI is free. Creating an account only adds saved history and statistics."],
  ["Do you open the links I scan?", "No. Links are analysed only as text (letters, domain, structure). The website is never visited, and no page content is fetched."],
  ["What happens to my scan history?", "For logged-in users a redacted copy is stored (OTPs, card numbers, emails and URL parameters are removed). You can delete any scan or your whole history at any time."],
  ["Is the password tool safe?", "The strength checker and generator run entirely in your browser using the Web Crypto API. Nothing is transmitted or stored."],
  ["What should I do if I was scammed?", "Call the Indian cyber crime helpline 1930 immediately, inform your bank, and file a complaint at cybercrime.gov.in."],
  ["Which languages are supported?", "Message scanning currently works on English text. Other languages may be added later."],
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="glass p-5">
      <button type="button" className="flex w-full cursor-pointer items-center justify-between gap-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="font-medium">{q}</span>
        <span className="text-cyan-300">{open ? "−" : "+"}</span>
      </button>
      {open && <p className="mt-3 animate-rise text-sm text-slate-400">{a}</p>}
    </div>
  );
}

export default function Landing({ user }) {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 py-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="eyebrow mb-5">Your digital kavach (shield)</p>
          <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-6xl">
            Think before you click.<br />
            <span className="heading-gradient">Let AI check it first.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">CyberKavach AI analyses suspicious links and messages using machine learning and rule-based checks, and explains every result in plain language.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="#/url-scanner">Scan a URL</LinkButton>
            <LinkButton href="#/message-scanner" variant="ghost">Check a message</LinkButton>
            {!user && <LinkButton href="#/register" variant="ghost">Create free account</LinkButton>}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5 text-xs text-slate-500">
            <span>✓ No installation</span><span>✓ Works in your browser</span><span>✓ English messages</span><span>✓ Nothing sent without consent</span>
          </div>
        </div>
        <svg viewBox="0 0 200 200" className="animate-float mx-auto w-full max-w-sm" aria-hidden="true">
          {[90, 68, 46].map((r) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#38bdf8" strokeOpacity="0.22" />)}
          <path className="animate-sweep" d="M100 100 L100 10 A90 90 0 0 1 178 55 Z" fill="#22d3ee" fillOpacity="0.16" />
          <path d="M100 60l32 12v25c0 21-14 35-32 42-18-7-32-21-32-42V72z" fill="#0a1128" stroke="#22d3ee" strokeWidth="3" />
          <path d="M85 98l11 11 21-23" fill="none" stroke="#67e8f9" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </section>

      <section className="glass grid grid-cols-2 gap-6 p-6 sm:p-8 lg:grid-cols-4">
        {STATS.map(([value, label]) => (
          <div key={label} className="text-center">
            <p className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-4xl font-extrabold text-transparent">{value}</p>
            <p className="mt-1 text-xs text-slate-400">{label}</p>
          </div>
        ))}
      </section>

      <section>
        <p className="eyebrow mb-3 block text-center">Features</p>
        <h2 className="mb-2 text-center text-3xl font-bold tracking-tight">Everything you need to stay safe</h2>
        <p className="mx-auto mb-8 max-w-xl text-center text-slate-400">Scanners, tools and learning — all free, all explained in plain language.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([icon, title, text, href]) => (
            <a key={title} href={href} className="glass block p-6 transition hover:-translate-y-1 hover:border-cyan-300/50">
              <span className="text-3xl" aria-hidden="true">{icon}</span>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{text}</p>
              <p className="mt-3 text-xs font-semibold text-cyan-300">Open →</p>
            </a>
          ))}
        </div>
      </section>

      <Card>
        <h2 className="mb-5 text-2xl font-bold">How it works</h2>
        <ol className="grid gap-5 md:grid-cols-3">
          {[["Paste", "Add a link, a message, or many links at once."], ["Analyse", "The ML model predicts, and rules check known warning signs."], ["Act", "Read the score, the reasons and what to do next."]].map(([t, d], i) => (
            <li key={t}><span className="text-3xl font-extrabold text-cyan-300">0{i + 1}</span><h3 className="font-semibold">{t}</h3><p className="text-sm text-slate-400">{d}</p></li>
          ))}
        </ol>
      </Card>

      <section>
        <p className="eyebrow mb-3 block text-center">FAQ</p>
        <h2 className="mb-2 text-center text-3xl font-bold tracking-tight">Frequently asked questions</h2>
        <p className="mx-auto mb-8 max-w-xl text-center text-slate-400">Short answers about privacy, accuracy and what to do after a scam.</p>
        <div className="mx-auto grid max-w-3xl gap-3">
          {FAQ.map(([q, a]) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>

      <section className="glass relative overflow-hidden p-10 text-center">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-blue-600/10 to-cyan-500/10" />
        <h2 className="text-3xl font-bold">Check a link before you click it</h2>
        <p className="mx-auto mt-2 max-w-md text-slate-400">It takes ten seconds and could save your bank account.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <LinkButton href="#/url-scanner">Scan a URL now</LinkButton>
          <LinkButton href="#/learn" variant="ghost">Learn to spot scams</LinkButton>
        </div>
      </section>
    </div>
  );
}
