import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Alert, Button, Card, Spinner, Title } from "../components/ui.jsx";

const SOURCE = {
  "knowledge-base": "Offline knowledge base",
  "external-llm": "External AI model",
  scanner: "CyberKavach scanner",
  "no-match": "No match",
  "built-in": "Built-in reply",
};

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState({ external_llm: false, suggestions: [] });
  const box = useRef(null);

  useEffect(() => { api("/assistant/info").then(setInfo).catch((e) => setError(e.message)); }, []);
  useEffect(() => { box.current.scrollTop = box.current.scrollHeight; }, [messages, busy]);

  async function send(question) {
    const text = question.trim();
    if (!text || busy) return;
    const history = messages.map((m) => ({ role: m.role, text: m.text }));
    setMessages([...messages, { role: "user", text }]);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const reply = await api("/assistant", { method: "POST", body: { question: text, history } });
      setMessages((all) => [...all, { role: "assistant", text: reply.answer, source: reply.source, topic: reply.topic }]);
    } catch (problem) {
      setError(problem.message);
      setInput(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title title="Cyber Safety Assistant" subtitle={info.external_llm ? "Powered by your configured AI model, with an offline fallback." : "Offline mode: answers are retrieved from a built-in knowledge base using TF-IDF similarity."} />
      {info.external_llm && <Alert tone="info">Questions are sent to your external AI provider (numbers and emails are hidden first).</Alert>}
      <Card className="flex flex-col gap-4">
        <div ref={box} aria-live="polite" className="h-[26rem] space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 && <p className="py-16 text-center text-slate-500">Ask a question, or paste a link to check it. Never type real passwords or OTPs here.</p>}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div data-testid={m.role} className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm break-words whitespace-pre-line ${m.role === "user" ? "bg-gradient-to-r from-blue-600 to-cyan-600" : "border border-sky-300/15 bg-black/30"}`}>
                {m.text}
                {m.source && <p className="mt-2 text-xs text-cyan-300/80">Source: {SOURCE[m.source]}{m.topic && ` · ${m.topic}`}</p>}
              </div>
            </div>
          ))}
          {busy && <Spinner label="Thinking…" />}
        </div>
        <div className="flex flex-wrap gap-2">
          {info.suggestions.map((s) => <button type="button" key={s} onClick={() => send(s)} disabled={busy} className="cursor-pointer rounded-full border border-sky-300/20 px-3 py-1 text-xs hover:border-cyan-300">{s}</button>)}
        </div>
        {error && <Alert>{error}</Alert>}
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
          <input aria-label="Your question" className="field" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} placeholder="Type your cyber safety question…" />
          <Button type="submit" disabled={busy || !input.trim()}>Send</Button>
          <Button variant="ghost" disabled={busy || !messages.length} onClick={() => setMessages([])}>Clear</Button>
        </form>
      </Card>
    </div>
  );
}
