import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import Result from "../components/Result.jsx";
import { Alert, Badge, Button, Card, LEVEL_STYLE, LinkButton, Spinner, Title } from "../components/ui.jsx";

function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span>{r.label}</span><span className="font-semibold">{r.value}</span></div>
          <div className="h-2 rounded-full bg-slate-800"><div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} /></div>
        </li>
      ))}
    </ul>
  );
}

function Activity({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div>
      <div className="flex h-32 items-end gap-1.5">
        {days.map((d) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.date}: ${d.count} scan(s)`}>
            <span className="text-[10px] text-slate-400">{d.count || ""}</span>
            <div className="w-full rounded-t bg-gradient-to-t from-blue-600 to-cyan-400" style={{ height: `${Math.max(2, (d.count / max) * 80)}%`, opacity: d.count ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500"><span>{days[0].date}</span><span>{days.at(-1).date} (UTC)</span></div>
    </div>
  );
}

export default function Dashboard({ onUser }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("All");
  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState("");

  const run = useCallback(async (action) => {
    try {
      setError("");
      await action();
    } catch (problem) {
      if (problem.status === 401) onUser(null);
      else setError(problem.message);
    }
  }, [onUser]);

  const load = useCallback(() => run(async () => setData(await api("/dashboard"))), [run]);
  useEffect(() => { load(); }, [load]);

  if (!data) return error ? <div className="space-y-3"><Alert>{error}</Alert><Button onClick={load}>Retry</Button></div> : <Spinner label="Loading dashboard…" />;

  const { totals, levels, types, categories, activity, recent } = data;
  const shown = recent.filter((s) => filter === "All" || s.risk_level === filter);
  const stats = [
    ["Total scans", totals.total, "text-cyan-300"], ["Safe (Low)", totals.safe, "text-emerald-300"],
    ["Suspicious (Medium)", totals.suspicious, "text-amber-300"], ["High-risk (High + Critical)", totals.high_risk, "text-rose-300"],
  ];

  const view = (id) => run(async () => {
    setSelected(await api(`/scans/${id}`));
    setTimeout(() => document.getElementById("detail")?.scrollIntoView(), 50);
  });
  const remove = (id) => run(async () => {
    await api(`/scans/${id}`, { method: "DELETE" });
    if (selected?.scan_id === id) setSelected(null);
    await load();
  });
  const clear = () => run(async () => {
    await api("/scans", { method: "DELETE" });
    setConfirm(false); setSelected(null);
    await load();
  });
  const deleteAccount = (event) => {
    event.preventDefault();
    run(async () => {
      await api("/auth/account", { method: "DELETE", body: { password } });
      onUser(null);
      window.location.hash = "/";
    });
  };

  function exportCsv() {
    // The leading quote stops spreadsheet programs treating text as a formula.
    const cell = (v) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const keys = ["id", "created_at", "scan_type", "risk_score", "risk_level", "classification", "preview"];
    const csv = [keys.join(","), ...shown.map((s) => keys.map((k) => cell(s[k])).join(","))].join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "cyberkavach-history.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-5">
      <Title title="Security Dashboard" subtitle="Calculated from your own saved scans." />
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([label, value, color]) => (
          <Card key={label}><p className="text-sm text-slate-400">{label}</p><p data-testid={label} className={`mt-1 text-4xl font-bold ${color}`}>{value}</p></Card>
        ))}
      </div>

      {totals.total === 0 ? (
        <Card className="py-12 text-center">
          <h2 className="text-xl font-semibold">No scans yet</h2>
          <p className="mt-1 mb-5 text-slate-400">Run your first scan and your statistics will appear here.</p>
          <div className="flex flex-wrap justify-center gap-3"><LinkButton href="#/url-scanner">Scan a URL</LinkButton><LinkButton href="#/message-scanner" variant="ghost">Scan a message</LinkButton></div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><h2 className="mb-4 font-semibold">Risk levels</h2><Bars rows={Object.entries(LEVEL_STYLE).map(([label, style]) => ({ label, value: levels[label], color: style.color }))} /></Card>
          <Card><h2 className="mb-4 font-semibold">Threat types (Medium risk and above)</h2>
            {categories.length ? <Bars rows={categories.map((c) => ({ label: c.name, value: c.count, color: "#22d3ee" }))} /> : <p className="text-sm text-slate-500">No threats recorded.</p>}
          </Card>
          <Card><h2 className="mb-4 font-semibold">Scans in the last 14 days</h2><Activity days={activity} /></Card>
          <Card><h2 className="mb-4 font-semibold">Scan types</h2><Bars rows={[{ label: "URL scans", value: types.url, color: "#3b82f6" }, { label: "Message scans", value: types.message, color: "#a78bfa" }]} /></Card>
        </div>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Recent scan history (latest 50)</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Filter by risk level" className="field w-auto py-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["All", "Low", "Medium", "High", "Critical"].map((o) => <option key={o}>{o}</option>)}
            </select>
            <Button variant="ghost" onClick={load}>Refresh</Button>
            <Button variant="ghost" onClick={exportCsv} disabled={!shown.length}>Export CSV</Button>
            {confirm ? (
              <><Button variant="danger" onClick={clear}>Yes, delete all</Button><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button></>
            ) : <Button variant="danger" onClick={() => setConfirm(true)} disabled={!recent.length}>Clear history</Button>}
          </div>
        </div>
        {shown.length === 0 ? <p className="text-sm text-slate-500">Nothing to show.</p> : (
          <ul className="divide-y divide-sky-300/10">
            {shown.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-16 text-xs text-slate-500 uppercase">{s.scan_type}</span>
                <div className="min-w-0 flex-1 basis-52">
                  <p className="truncate text-sm">{s.preview}</p>
                  <p className="text-xs text-slate-500">{s.classification} · {new Date(s.created_at.replace(" ", "T") + "Z").toLocaleString()}</p>
                </div>
                <span className="text-sm font-semibold">{s.risk_score}</span>
                <Badge level={s.risk_level} />
                <Button variant="ghost" onClick={() => view(s.id)}>View</Button>
                <Button variant="danger" onClick={() => remove(s.id)}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {selected && (
        <div id="detail" className="scroll-mt-24 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Saved result #{selected.scan_id}</h2><Button variant="ghost" onClick={() => setSelected(null)}>Close</Button></div>
          <Result result={selected} />
        </div>
      )}

      <details className="glass p-5">
        <summary className="cursor-pointer text-sm text-slate-400">Delete my account</summary>
        <form onSubmit={deleteAccount} className="mt-3 flex flex-wrap gap-3">
          <input aria-label="Confirm your password" type="password" className="field max-w-xs" placeholder="Confirm your password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" variant="danger">Permanently delete account and history</Button>
        </form>
      </details>
    </div>
  );
}
