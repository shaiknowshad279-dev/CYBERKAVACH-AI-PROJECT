import { useState } from "react";
import { Alert, Card, LinkButton, Title } from "../components/ui.jsx";

const GUIDES = [
  {
    id: "phishing",
    icon: "🎣",
    title: "Phishing & Fake Links",
    summary: "Fraudsters craft URLs that look like real websites to steal your login details.",
    color: "text-rose-300",
    points: [
      "Check the full domain carefully — sbi-secure.in is NOT the same as sbi.co.in.",
      "Hover over any link before clicking to see the real destination.",
      "Real banks never ask for your password or OTP via email or SMS.",
      "Padlock (HTTPS) means the connection is encrypted, not that the site is safe.",
      "Shortened URLs (bit.ly, tinyurl) can hide dangerous destinations — use a URL expander first.",
    ],
    quiz: [
      { q: "An SMS says your bank account is frozen. It has a link. What do you do?", opts: ["Click the link immediately", "Call the official bank number from their website", "Reply with your account number"], ans: 1 },
      { q: "Which URL is safer for State Bank of India's official site?", opts: ["http://sbi-secure.com/login", "https://onlinesbi.sbi/", "https://sbi-india.net"], ans: 1 },
      { q: "A padlock (🔒) on a website means:", opts: ["The website is definitely safe and trustworthy", "The connection between you and the site is encrypted", "The site belongs to a government"], ans: 1 },
    ],
  },
  {
    id: "otp",
    icon: "📱",
    title: "OTP & KYC Scams",
    summary: "Scammers pretend to be bank staff, delivery agents or government officials to get your one-time password.",
    color: "text-amber-300",
    points: [
      "No legitimate organisation will EVER ask you to share an OTP over a call.",
      "KYC updates are done inside official bank apps, not by phone calls or Telegram.",
      "If someone says 'screen share to verify', hang up — they want your OTP.",
      "Remote access apps (AnyDesk, TeamViewer) are used to steal OTPs silently.",
      "Delivery apps never need payment to 'release' a parcel — that's a scam.",
    ],
    quiz: [
      { q: "Someone calls claiming to be HDFC bank, asks you to share the OTP to 'save your account'. You should:", opts: ["Share it quickly to protect your account", "Hang up and call HDFC official helpline", "Share your Aadhaar number instead"], ans: 1 },
      { q: "A WhatsApp message says your Paytm KYC will expire in 24 hours and gives a phone number to call. It is probably:", opts: ["A real Paytm alert — call the number", "A scam — check Paytm app directly", "Safe because it came via WhatsApp"], ans: 1 },
    ],
  },
  {
    id: "job-scams",
    icon: "💼",
    title: "Job & Investment Scams",
    summary: "Too-good-to-be-true offers asking for upfront fees or small 'task' payments that lead to larger fraud.",
    color: "text-violet-300",
    points: [
      "'Work from home and earn ₹5,000 a day' offers always require a registration fee — that is the scam.",
      "Telegram 'task' groups that pay small amounts first are designed to build trust before stealing large sums.",
      "Crypto investment platforms with guaranteed returns are almost always Ponzi schemes.",
      "Real employers do not ask for Aadhaar, PAN or bank details before an interview.",
      "If you have to pay to get paid, it is fraud.",
    ],
    quiz: [
      { q: "A Telegram group says you can earn ₹2,000 per hour liking YouTube videos, but need to deposit ₹500 to unlock tasks. This is:", opts: ["A real freelance opportunity", "A scam — stop immediately and block", "Safe as long as you deposit only ₹500"], ans: 1 },
      { q: "A trading app shows you earning ₹80,000 profit. When you try to withdraw, they ask for a 10% 'tax fee'. You should:", opts: ["Pay the fee to release your money", "Report to cybercrime.gov.in and do not pay", "Pay half the fee to test"], ans: 1 },
    ],
  },
  {
    id: "account-safety",
    icon: "🛡️",
    title: "Account & Device Safety",
    summary: "Securing your digital accounts protects your identity, money and privacy.",
    color: "text-emerald-300",
    points: [
      "Enable 2FA (two-factor authentication) on email, bank, and social media accounts.",
      "Use a different password for each account — a password manager makes this easy.",
      "Lock your phone with a strong PIN, not just a 4-digit one; biometrics are great too.",
      "Check App Permissions regularly — a flashlight app does not need your contacts.",
      "Log out of banking apps after every session and avoid them on public Wi-Fi.",
    ],
    quiz: [
      { q: "What is the main benefit of enabling 2FA on your email account?", opts: ["Faster login", "Even if your password is stolen, attackers cannot log in without your phone", "It makes the password stronger"], ans: 1 },
      { q: "You are connected to a free public Wi-Fi. The safest action for banking is:", opts: ["Use your bank app as normal", "Wait and use your mobile data or home Wi-Fi", "It is fine if you use HTTPS"], ans: 1 },
    ],
  },
];

function QuizBlock({ questions }) {
  const [answers, setAnswers] = useState({});
  const [revealed, setRevealed] = useState(false);

  const score = revealed
    ? questions.reduce((n, q, i) => n + (answers[i] === q.ans ? 1 : 0), 0)
    : null;

  return (
    <div className="mt-4 space-y-4">
      <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">Quick Quiz</p>
      {questions.map((q, qi) => (
        <div key={qi} className="rounded-xl border border-sky-300/10 bg-black/20 p-4 space-y-2">
          <p className="text-sm font-medium">{q.q}</p>
          <div className="grid gap-1.5">
            {q.opts.map((opt, oi) => {
              const chosen = answers[qi] === oi;
              const correct = oi === q.ans;
              let cls = "cursor-pointer rounded-lg border border-sky-300/10 bg-black/20 px-3 py-2 text-sm text-left transition hover:bg-white/5";
              if (revealed) {
                if (correct) cls += " border-emerald-400/50 bg-emerald-500/10 text-emerald-200";
                else if (chosen && !correct) cls += " border-rose-400/40 bg-rose-500/10 text-rose-300";
              } else if (chosen) {
                cls += " border-cyan-400/50 bg-cyan-500/10 text-cyan-200";
              }
              return (
                <button key={oi} type="button" className={cls} disabled={revealed}
                  onClick={() => setAnswers({ ...answers, [qi]: oi })}>
                  {revealed && correct ? "✓ " : revealed && chosen && !correct ? "✕ " : "○ "}{opt}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {!revealed ? (
        <button type="button" onClick={() => setRevealed(true)}
          disabled={Object.keys(answers).length < questions.length}
          className="cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold transition disabled:opacity-40 hover:brightness-110">
          Check answers
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className={`text-sm font-semibold ${score === questions.length ? "text-emerald-300" : score >= questions.length / 2 ? "text-amber-300" : "text-rose-300"}`}>
            {score}/{questions.length} correct
          </span>
          <button type="button" onClick={() => { setAnswers({}); setRevealed(false); }}
            className="cursor-pointer rounded-xl border border-sky-300/20 bg-white/5 px-4 py-2 text-sm transition hover:bg-white/10">
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

function Guide({ guide }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="space-y-3">
      <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="text-3xl" aria-hidden="true">{guide.icon}</span>
        <div className="flex-1">
          <h2 className={`text-lg font-semibold ${guide.color}`}>{guide.title}</h2>
          <p className="text-sm text-slate-400">{guide.summary}</p>
        </div>
        <span className="mt-1 text-slate-400 text-lg">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="animate-rise space-y-3">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {guide.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <QuizBlock questions={guide.quiz} />
        </div>
      )}
    </Card>
  );
}

export default function Learn() {
  return (
    <div className="space-y-5">
      <Title title="Cyber Awareness" subtitle="Learn how common online threats work, then test yourself with quick quizzes." />
      <Alert tone="info">Select any topic to read a brief guide, then take the quiz. Answers are marked instantly, right in your browser.</Alert>
      <div className="space-y-4">
        {GUIDES.map((g) => <Guide key={g.id} guide={g} />)}
      </div>
      <Card className="grid gap-4 sm:grid-cols-3 text-center">
        <div>
          <p className="text-3xl font-bold text-rose-300">1930</p>
          <p className="text-sm text-slate-400">India Cyber Crime helpline</p>
        </div>
        <div>
          <p className="text-xl font-bold text-cyan-300">cybercrime.gov.in</p>
          <p className="text-sm text-slate-400">File a complaint online</p>
        </div>
        <div>
          <p className="text-xl font-bold text-emerald-300">sancharsaathi.gov.in</p>
          <p className="text-sm text-slate-400">Report suspicious calls/SMS</p>
        </div>
      </Card>
      <div className="flex flex-wrap gap-3">
        <LinkButton href="#/url-scanner">Scan a suspicious URL</LinkButton>
        <LinkButton href="#/message-scanner" variant="ghost">Check a message</LinkButton>
        <LinkButton href="#/tools" variant="ghost">Password tools</LinkButton>
      </div>
    </div>
  );
}
