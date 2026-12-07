import { useState } from "react";
import { api } from "../api.js";
import { Alert, Button, Card, Field } from "../components/ui.jsx";

// Used for both the login page and the registration page.
export default function Auth({ mode, onUser, stay = false }) {
  const registering = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    if (registering && form.password !== form.confirm) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const { name, email, password } = form;
      const data = await api(`/auth/${mode}`, { method: "POST", body: { name, email, password } });
      onUser(data.user);
      if (!stay) window.location.hash = "/dashboard";
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Card>
        <h1 className="text-2xl font-bold">{registering ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-1 mb-5 text-sm text-slate-400">{registering ? "Save your scan history and see your dashboard." : "Log in to open your security dashboard."}</p>
        <form onSubmit={submit} className="space-y-4">
          {registering && <Field label="Full name" value={form.name} onChange={set("name")} required minLength={2} maxLength={60} autoComplete="name" />}
          <Field label="Email" type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" />
          <Field label="Password" type={show ? "text" : "password"} value={form.password} onChange={set("password")} required maxLength={128} minLength={registering ? 8 : 1} autoComplete={registering ? "new-password" : "current-password"} />
          {registering && <Field label="Confirm password" type={show ? "text" : "password"} value={form.confirm} onChange={set("confirm")} required maxLength={128} autoComplete="new-password" />}
          <label className="flex items-center gap-2 text-sm text-slate-400">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
          </label>
          {registering && <p className="text-xs text-slate-500">At least 8 characters with a letter and a number. Only a salted hash is stored.</p>}
          {error && <Alert>{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Please wait…" : registering ? "Register" : "Log in"}</Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-400">
          {registering ? "Already registered? " : "New here? "}
          <a className="text-cyan-300 underline" href={registering ? "#/login" : "#/register"}>{registering ? "Log in" : "Create an account"}</a>
        </p>
      </Card>
    </div>
  );
}
