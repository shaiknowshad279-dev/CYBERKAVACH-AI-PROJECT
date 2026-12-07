import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Button } from "./ui.jsx";

const GROUPS = [
  {
    label: "Scanners",
    links: [
      ["/url-scanner", "URL Scanner"],
      ["/message-scanner", "Message Scanner"],
      ["/bulk-scan", "Bulk Checker"],
      ["/qr-scanner", "QR Scanner"],
      ["/email-analyzer", "Email Analyzer"],
    ],
  },
  {
    label: "Learn",
    links: [
      ["/learn", "Cyber Awareness"],
      ["/assistant", "Assistant"],
      ["/tools", "Security Tools"],
      ["/leak-scanner", "Leak & IOC Scanner"],
    ],
  },
  {
    label: "Company",
    links: [
      ["/about", "About"],
      ["/contact", "Contact"],
    ],
  },
];

const ALL_LINKS = GROUPS.flatMap((g) => g.links);

export function Logo({ compact }) {
  return (
    <a href="#/" className="group flex items-center gap-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl border border-cyan-300/20 bg-gradient-to-br from-blue-600/30 to-cyan-500/20 transition group-hover:border-cyan-300/40">
        <img src="/favicon.svg" alt="" className="h-5.5 w-5.5" />
      </span>
      <span className="leading-tight">
        <span className={`block font-bold ${compact ? "text-base" : "text-lg"}`}>
          CyberKavach <span className="heading-gradient">AI</span>
        </span>
        <span className="block text-[0.6rem] font-medium tracking-widest text-slate-500 uppercase">Threat Detection Platform</span>
      </span>
    </a>
  );
}

function NavLink({ route, path, label }) {
  return (
    <a href={`#${path}`} aria-current={route === path ? "page" : undefined}
      className={`relative rounded-lg px-3 py-2 text-sm font-medium transition ${route === path ? "text-cyan-300" : "text-slate-400 hover:text-white"}`}>
      {label}
      {route === path && <span className="absolute inset-x-3 -bottom-0.5 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />}
    </a>
  );
}

function Dropdown({ route, group }) {
  const active = group.links.some(([p]) => route === p);
  return (
    <div className="group relative">
      <button type="button"
        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${active ? "text-cyan-300" : "text-slate-400 hover:text-white"}`}>
        {group.label}
        <span className="text-[9px] text-slate-500 transition-transform duration-200 group-hover:rotate-180">▼</span>
      </button>
      <div className="invisible absolute left-0 top-full z-30 w-52 translate-y-1 rounded-xl border border-sky-300/12 bg-navy-900/97 p-1.5 opacity-0 shadow-2xl shadow-black/60 backdrop-blur-xl transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
        <p className="px-3 pt-1.5 pb-1 text-[0.6rem] font-semibold tracking-widest text-slate-500 uppercase">{group.label}</p>
        {group.links.map(([path, label]) => (
          <a key={path} href={`#${path}`} aria-current={route === path ? "page" : undefined}
            className={`block rounded-lg px-3 py-2 text-sm transition ${route === path ? "bg-cyan-400/8 text-cyan-300" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}

export function Navbar({ route, user, onUser }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => setOpen(false), [route]);

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      onUser(null);
      setProblem("");
      window.location.hash = "/";
    } catch (error) {
      setProblem(error.message);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-sky-300/8 bg-navy-950/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-7">
          <Logo />
          <div className="hidden items-center gap-0.5 lg:flex">
            <NavLink route={route} path="/" label="Home" />
            <NavLink route={route} path="/dashboard" label="Dashboard" />
            {GROUPS.map((g) => <Dropdown key={g.label} route={route} group={g} />)}
          </div>
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <span className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/6 py-1 pr-3 pl-1.5 text-xs">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-[0.6rem] font-bold text-white">
                  {(user.name || user.email || "?").charAt(0).toUpperCase()}
                </span>
                <span className="max-w-36 truncate text-slate-300">{user.name || user.email}</span>
              </span>
              <Button variant="ghost" size="sm" onClick={logout} title={user.email}>Log out</Button>
            </>
          ) : (
            <>
              <a href="#/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-400 transition hover:text-white">Log in</a>
              <a href="#/register"
                className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4.5 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-700/25 transition hover:-translate-y-px hover:brightness-110">
                Get started free
              </a>
            </>
          )}
        </div>

        <Button variant="ghost" size="sm" className="lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "✕ Close" : "☰ Menu"}
        </Button>

        <div className={`${open ? "grid" : "hidden"} w-full gap-1 rounded-xl border border-sky-300/10 bg-navy-900/60 p-3 lg:hidden`}>
          <NavLink route={route} path="/" label="Home" />
          <NavLink route={route} path="/dashboard" label="Dashboard" />
          {ALL_LINKS.map(([path, label]) => <NavLink key={path} route={route} path={path} label={label} />)}
          {user ? (
            <Button variant="ghost" size="sm" className="mt-1" onClick={logout} title={user.email}>Log out</Button>
          ) : (
            <a href="#/login" className="mt-1 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-center text-sm font-semibold">Log in</a>
          )}
        </div>

        {problem && <p role="alert" className="w-full text-sm text-rose-300">{problem}</p>}
      </nav>
    </header>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-sky-300/8 bg-navy-950/60 px-4 pt-12 pb-8 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 text-sm md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo compact />
          <p className="mt-4 max-w-sm leading-relaxed text-slate-400">
            Your digital kavach (shield). Free tools that analyse suspicious links and messages
            with machine learning, and explain every result in plain language.
          </p>
          <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            All systems operational · educational project
          </div>
        </div>
        <div className="md:col-span-3">
          <p className="mb-3.5 text-[0.65rem] font-semibold tracking-widest text-slate-500 uppercase">Tools</p>
          <ul className="space-y-2.5 text-slate-400">
            {[["/url-scanner", "URL Scanner"], ["/message-scanner", "Message Scanner"], ["/bulk-scan", "Bulk Checker"], ["/qr-scanner", "QR Scanner"], ["/tools", "Password Tools"], ["/assistant", "Assistant"]].map(([p, l]) => (
              <li key={p}><a className="transition hover:text-cyan-300" href={`#${p}`}>{l}</a></li>
            ))}
          </ul>
        </div>
        <div className="md:col-span-2">
          <p className="mb-3.5 text-[0.65rem] font-semibold tracking-widest text-slate-500 uppercase">Learn</p>
          <ul className="space-y-2.5 text-slate-400">
            {[["/learn", "Awareness"], ["/about", "About"], ["/contact", "Contact"], ["/dashboard", "Dashboard"]].map(([p, l]) => (
              <li key={p}><a className="transition hover:text-cyan-300" href={`#${p}`}>{l}</a></li>
            ))}
          </ul>
        </div>
        <div className="md:col-span-2">
          <p className="mb-3.5 text-[0.65rem] font-semibold tracking-widest text-slate-500 uppercase">Emergency</p>
          <ul className="space-y-2.5 text-slate-400">
            <li><a className="font-semibold text-cyan-300 hover:text-cyan-200" href="tel:1930">Helpline 1930</a></li>
            <li><a className="transition hover:text-cyan-300" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a></li>
            <li><a className="transition hover:text-cyan-300" href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noopener noreferrer">Chakshu report</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-6xl border-t border-sky-300/8 pt-5">
        <div className="flex flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row">
          <p>© {year} CyberKavach AI · Built for education and awareness</p>
          <p className="text-center">Automated detection can produce false positives and false negatives.</p>
        </div>
      </div>
    </footer>
  );
}
