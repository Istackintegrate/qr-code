"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Result = { tone: "ok" | "warn" | "bad"; text: string; photo?: string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

export function Scanner({ eventId }: { eventId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef({ value: "", at: 0 });
  const busy = useRef(false);
  const [result, setResult] = useState<Result | null>(null);
  const [camera, setCamera] = useState<"idle" | "on" | "unsupported" | "denied">("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);

  const submit = useCallback(
    async (input: string) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const res = await fetch(`/api/events/${eventId}/checkin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input }) });
        const data = await res.json().catch(() => null);
        if (!res.ok) setResult({ tone: "bad", text: data?.error?.message ?? "Could not check in. Try again." });
        else if (data.status === "checked_in") setResult({ tone: "ok", text: `Welcome, ${data.name}. Checked in.`, photo: data.hasPhoto ? `/api/events/${eventId}/photo/${data.id}` : undefined });
        else if (data.status === "already") setResult({ tone: "warn", text: `${data.name} was already checked in at ${new Date(data.at).toLocaleTimeString()}.`, photo: data.hasPhoto ? `/api/events/${eventId}/photo/${data.id}` : undefined });
        else setResult({ tone: "bad", text: "Not a valid pass for this event." });
      } catch {
        setResult({ tone: "bad", text: "No connection. Try again." });
      } finally {
        busy.current = false;
      }
    },
    [eventId],
  );

  async function startCamera() {
    const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) return setCamera("unsupported");
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }));
      setCamera("on");
    } catch {
      setCamera("denied");
    }
  }

  useEffect(() => {
    if (!stream || !video.current) return;
    const el = video.current;
    el.srcObject = stream;
    void el.play();
    const Detector = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Detector({ formats: ["qr_code"] });
    const timer = setInterval(async () => {
      if (el.readyState < 2) return;
      const found = await detector.detect(el).catch(() => []);
      const value = found[0]?.rawValue;
      if (!value || (value === last.current.value && Date.now() - last.current.at < 4000)) return;
      last.current = { value, at: Date.now() };
      void submit(value);
    }, 300);
    return () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
    };
  }, [stream, submit]);

  const tones = { ok: "border-emerald-300 bg-emerald-50 text-emerald-900", warn: "border-amber-300 bg-amber-50 text-amber-900", bad: "border-red-300 bg-red-50 text-red-900" };
  return (
    <div className="space-y-4">
      {result && (
        <div key={`${result.tone}-${result.text}`} role="status" aria-live="polite" className={`anim-pop flex flex-col items-center gap-4 rounded-[22px] border-2 px-5 py-5 text-center sm:flex-row sm:text-left ${tones[result.tone]}`}>
          {result.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.photo} alt="Photo of this person" width={192} height={192} className="size-44 shrink-0 rounded-2xl border-4 border-white object-cover shadow-soft sm:size-48" />
          )}
          <p className="text-xl font-extrabold">{result.text}</p>
        </div>
      )}
      <section className="card space-y-3">
        <h2 className="font-semibold">Camera</h2>
        {camera === "on" ? <video ref={video} playsInline muted className="w-full max-w-md rounded-xl bg-black" /> : <button className="btn" onClick={startCamera}>Start camera</button>}
        {camera === "unsupported" && <p className="muted">This browser cannot scan QR codes from the camera. Use Chrome on Android or a desktop, or type the pass code below.</p>}
        {camera === "denied" && <p className="muted">Camera permission was denied. Allow it in your browser settings, or type the pass code below.</p>}
      </section>
      <form
        className="card flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const input = new FormData(e.currentTarget).get("input");
          if (typeof input === "string" && input.trim()) void submit(input);
          e.currentTarget.reset();
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="label">Pass code</span>
          <input name="input" className="input font-mono uppercase" placeholder="ABCD2345" autoComplete="off" autoCapitalize="characters" maxLength={300} />
        </label>
        <button className="btn self-end">Check in</button>
      </form>
    </div>
  );
}
