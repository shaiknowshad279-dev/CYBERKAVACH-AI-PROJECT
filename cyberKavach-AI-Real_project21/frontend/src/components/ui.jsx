// Shared UI building blocks — professional design system.
export const LEVEL_STYLE = {
  Low:      { color: "#34d399", badge: "border-emerald-400/30 bg-emerald-400/8  text-emerald-300",  icon: "✓" },
  Medium:   { color: "#fbbf24", badge: "border-amber-400/30  bg-amber-400/8   text-amber-300",    icon: "!" },
  High:     { color: "#fb923c", badge: "border-orange-400/30 bg-orange-400/8  text-orange-300",   icon: "▲" },
  Critical: { color: "#fb7185", badge: "border-rose-400/40   bg-rose-500/10   text-rose-300",     icon: "✕" },
};

export function Button({ variant = "primary", size = "md", className = "", ...props }) {
  const sizes = { md: "px-5 py-2.5 text-sm", sm: "px-3.5 py-1.5 text-xs", lg: "px-7 py-3.5 text-base" };
  const styles = {
    primary: [
      "relative overflow-hidden font-semibold text-white rounded-xl transition",
      "bg-gradient-to-r from-blue-600 to-cyan-500",
      "shadow-lg shadow-blue-700/20",
      "before:absolute before:inset-0 before:bg-white/0 hover:before:bg-white/8 before:transition",
      "hover:-translate-y-px active:translate-y-0",
    ].join(" "),
    ghost: [
      "font-medium text-slate-200 rounded-xl transition",
      "border border-sky-300/15 bg-white/4",
      "hover:bg-white/8 hover:border-sky-300/25 hover:-translate-y-px active:translate-y-0",
    ].join(" "),
    danger: [
      "font-medium text-rose-300 rounded-xl transition",
      "border border-rose-400/25 bg-rose-500/8",
      "hover:bg-rose-500/15 hover:border-rose-400/40 hover:-translate-y-px active:translate-y-0",
    ].join(" "),
  };
  return (
    <button
      type="button"
      {...props}
      className={`cursor-pointer inline-flex items-center justify-center gap-2 ${sizes[size]} ${styles[variant]} disabled:cursor-not-allowed disabled:opacity-40 disabled:!translate-y-0 ${className}`}
    />
  );
}

export function LinkButton({ href, variant = "primary", size = "md", children }) {
  const sizes = { md: "px-5 py-2.5 text-sm", sm: "px-3.5 py-1.5 text-xs", lg: "px-7 py-3.5 text-base" };
  const styles = {
    primary: "relative overflow-hidden font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 shadow-lg shadow-blue-700/20 hover:brightness-110 hover:-translate-y-px transition",
    ghost:   "font-medium text-slate-200 rounded-xl border border-sky-300/15 bg-white/4 hover:bg-white/8 hover:border-sky-300/25 hover:-translate-y-px transition",
  };
  return <a href={href} className={`inline-flex items-center justify-center gap-2 ${sizes[size]} ${styles[variant]}`}>{children}</a>;
}

export function Card({ className = "", children }) {
  return <section className={`glass p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function Badge({ level }) {
  const s = LEVEL_STYLE[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${s.badge}`}>
      <span aria-hidden="true" className="text-[10px]">{s.icon}</span>{level}
    </span>
  );
}

export function Title({ title, subtitle }) {
  return (
    <header className="mb-8">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-[0.95rem] leading-relaxed text-slate-400">{subtitle}</p>}
    </header>
  );
}

export function Alert({ children, tone = "error" }) {
  const styles = {
    error:   { wrap: "border-rose-400/30   bg-rose-500/8    text-rose-200",   icon: "⚠" },
    info:    { wrap: "border-sky-400/25    bg-sky-500/8     text-sky-100",    icon: "ℹ" },
    success: { wrap: "border-emerald-400/30 bg-emerald-500/8 text-emerald-200", icon: "✓" },
    warn:    { wrap: "border-amber-400/30  bg-amber-500/8   text-amber-100",  icon: "!" },
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles.wrap}`}>
      <span aria-hidden="true" className="mt-0.5 shrink-0 font-bold">{styles.icon}</span>
      <span>{children}</span>
    </div>
  );
}

export function Spinner({ label }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-sm text-slate-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
      {label}
    </span>
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-300">{label}</span>
      {hint && <span className="mb-1.5 block text-xs text-slate-500">{hint}</span>}
      <input className="field" {...props} />
    </label>
  );
}

export function SectionLabel({ children }) {
  return (
    <p className="mb-3 text-[0.65rem] font-semibold uppercase tracking-widest text-slate-500">
      {children}
    </p>
  );
}
