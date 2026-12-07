import { useState } from "react";
import { api } from "../api.js";
import { Alert, Button, Card, Field, Title } from "../components/ui.jsx";

export default function Contact({ user }) {
  const empty = { name: user?.name || "", email: user?.email || "", message: "" };
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await api("/contact", { method: "POST", body: form });
      setForm({ ...empty, message: "" });
      setStatus({ tone: "success", text: "Message saved. Thank you!" });
    } catch (problem) {
      setStatus({ tone: "error", text: problem.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Title title="Contact" subtitle="Feedback or a wrong result? Tell the project team." />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Name" value={form.name} onChange={set("name")} required minLength={2} maxLength={60} />
            <Field label="Email" type="email" value={form.email} onChange={set("email")} required maxLength={254} />
            <label className="block"><span className="mb-1.5 block text-sm text-slate-300">Message</span>
              <textarea className="field min-h-32" value={form.message} onChange={set("message")} required minLength={10} maxLength={2000} />
            </label>
            {status && <Alert tone={status.tone}>{status.text}</Alert>}
            <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</Button>
          </form>
          <p className="mt-3 text-xs text-slate-500">Messages are stored in the local database of this installation. No email is sent.</p>
        </Card>
        <Card className="space-y-4 text-sm text-slate-300">
          <h2 className="text-lg font-semibold">Victim of cyber fraud in India?</h2>
          <p>Call the cyber crime helpline <a href="tel:1930" className="font-bold text-cyan-300">1930</a> and contact your bank immediately.</p>
          <p>File a complaint at <a className="text-cyan-300 underline" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a>.</p>
          <p>Report suspicious calls and messages through <a className="text-cyan-300 underline" href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noopener noreferrer">Chakshu on Sanchar Saathi</a>.</p>
        </Card>
      </div>
    </div>
  );
}
