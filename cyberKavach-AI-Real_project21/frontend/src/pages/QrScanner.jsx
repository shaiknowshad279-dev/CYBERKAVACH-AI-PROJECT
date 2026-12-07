import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { api } from "../api.js";
import Result from "../components/Result.jsx";
import { Alert, Button, Card, Spinner, Title } from "../components/ui.jsx";

const URL_RE = /(https?:\/\/[^\s"'<>()]+)/gi;

function decodeImage(source) {
  // source: HTMLImageElement (already loaded). Returns decoded text or null.
  const canvas = document.createElement("canvas");
  canvas.width = source.naturalWidth || source.width;
  canvas.height = source.naturalHeight || source.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data.data, canvas.width, canvas.height)?.data ?? null;
}

function loadAndDecode(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(decodeImage(img)); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read that image.")); };
    img.src = url;
  });
}

export default function QrScanner({ user }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const video = useRef(null);
  const stream = useRef(null);
  const frame = useRef(0);

  const links = text ? [...new Set(text.match(URL_RE) || [])] : [];

  function reset() {
    setText(null); setError(""); setResult(null);
  }

  async function fromFile(file) {
    if (!file || !file.type.startsWith("image/")) { setError("Please choose an image file (PNG, JPG, screenshot)."); return; }
    reset(); setBusy(true);
    try {
      const decoded = await loadAndDecode(file);
      if (decoded) setText(decoded);
      else setError("No QR code found in that image. Try a clearer or bigger picture.");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function fromSample(which) {
    reset(); setBusy(true);
    try {
      const response = await fetch(`/qr-sample-${which}.png`);
      const blob = await response.blob();
      const decoded = await loadAndDecode(new File([blob], "sample.png", { type: "image/png" }));
      if (decoded) setText(decoded);
      else setError("Sample could not be decoded.");
    } catch {
      setError("Could not load the sample QR.");
    } finally {
      setBusy(false);
    }
  }

  function stopCamera() {
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setScanning(false);
  }
  useEffect(() => stopCamera, []);

  async function startCamera() {
    reset();
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.current.srcObject = stream.current;
      await video.current.play();
      setScanning(true);
      setError("");
      const tick = () => {
        if (!stream.current) return;
        const v = video.current;
        if (v.readyState === v.HAVE_ENOUGH_DATA) {
          const canvas = document.createElement("canvas");
          canvas.width = v.videoWidth; canvas.height = v.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(v, 0, 0);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(data.data, canvas.width, canvas.height)?.data;
          if (decoded) { setText(decoded); stopCamera(); return; }
        }
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    } catch {
      setError("Camera not available or permission denied. Upload an image instead — it works the same.");
    }
  }

  async function scanLink(url) {
    setBusy(true); setError(""); setResult(null);
    try {
      setResult(await api("/scan/url", { method: "POST", body: { url } }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Title title="QR Code Scanner" subtitle="Scan a QR code from a photo, screenshot or your camera. Decoding happens in your browser; only the link inside is checked — nothing is opened." />

      <Card className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); fromFile(e.dataTransfer.files[0]); }}
            className="grid cursor-pointer place-items-center rounded-xl border-2 border-dashed border-sky-300/25 bg-black/20 p-8 text-center transition hover:border-cyan-300/50"
            onClick={() => document.getElementById("qr-file")?.click()}>
            <div>
              <span className="text-4xl" aria-hidden="true">🖼️</span>
              <p className="mt-2 text-sm font-bold">Upload or drop a QR image</p>
              <p className="text-xs text-slate-500">PNG, JPG or a screenshot</p>
            </div>
            <input id="qr-file" type="file" accept="image/*" className="hidden" onChange={(e) => fromFile(e.target.files[0])} />
          </div>
          <div className="grid place-items-center rounded-xl border border-sky-300/15 bg-black/20 p-8 text-center">
            <div>
              <span className="text-4xl" aria-hidden="true">📷</span>
              <p className="mt-2 text-sm font-bold">Or use your camera</p>
              <p className="mb-3 text-xs text-slate-500">Point at the QR code; it auto-detects</p>
              <Button size="sm" onClick={scanning ? stopCamera : startCamera}>{scanning ? "Stop camera" : "Start camera"}</Button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Try a sample:</span>
          <button type="button" onClick={() => fromSample("safe")} disabled={busy}
            className="cursor-pointer rounded-full border border-sky-300/20 px-3 py-1 text-slate-300 transition hover:border-cyan-300 hover:text-cyan-200">Safe link QR</button>
          <button type="button" onClick={() => fromSample("fake")} disabled={busy}
            className="cursor-pointer rounded-full border border-sky-300/20 px-3 py-1 text-slate-300 transition hover:border-cyan-300 hover:text-cyan-200">Suspicious link QR</button>
          {busy && <Spinner label="Decoding…" />}
        </div>
      </Card>

      {scanning && (
        <Card>
          <video ref={video} playsInline muted className="mx-auto max-h-72 rounded-xl" />
        </Card>
      )}

      {error && <Alert>{error}</Alert>}

      {text && (
        <Card className="space-y-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-slate-500">Decoded QR content</p>
          <p className="rounded-lg bg-black/30 p-3 font-mono text-sm break-all">{text}</p>
          {links.length ? (
            <div className="space-y-2">
              <p className="text-sm">{links.length} link{links.length > 1 ? "s" : ""} found in this QR code:</p>
              {links.map((l) => (
                <div key={l} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/20 p-3">
                  <span className="min-w-0 flex-1 font-mono text-xs break-all">{l}</span>
                  <Button size="sm" disabled={busy} onClick={() => scanLink(l)}>Check this link</Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No link found in this QR code — the text above is everything it contains.</p>
          )}
          <Button variant="ghost" size="sm" onClick={reset}>Scan another code</Button>
        </Card>
      )}

      {result?.saved && <Alert tone="success">Saved to your <a href="#/dashboard" className="underline">dashboard</a>.</Alert>}
      {!user && <Alert tone="info">You are scanning as a guest, so results are not saved. <a href="#/login" className="underline">Log in</a> to keep history.</Alert>}
      {result && <Result result={result} />}

      <Alert tone="info">Safety tip: QR codes in posters, parking tickets and delivery boxes can be stickered over by scammers. Always check the link before it opens.</Alert>
    </div>
  );
}
