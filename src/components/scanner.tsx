"use client";

import jsQR from "jsqr";
import { CheckCircle2, ShieldX, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Result = { n: number; tone: "ok" | "warn" | "bad"; title: string; text: string; photo?: string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

const tones = {
  ok: { box: "border-emerald-400 bg-emerald-50 text-emerald-900", Icon: CheckCircle2 },
  warn: { box: "border-amber-400 bg-amber-50 text-amber-900", Icon: TriangleAlert },
  bad: { box: "border-red-400 bg-red-50 text-red-900", Icon: ShieldX },
};

export function Scanner({ eventId }: { eventId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef({ value: "", at: 0 });
  const busy = useRef(false);
  const count = useRef(0);
  const resultBox = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [hint, setHint] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [camera, setCamera] = useState<"idle" | "on" | "unsupported" | "denied">("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);

  const submit = useCallback(
    async (input: string) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      const show = (r: Omit<Result, "n">, buzz: number | number[]) => {
        setResult({ ...r, n: ++count.current });
        try {
          navigator.vibrate?.(buzz);
        } catch {}
      };
      try {
        const res = await fetch(`/api/events/${eventId}/checkin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input }) });
        const data = await res.json().catch(() => null);
        const photo = data?.hasPhoto ? `/api/events/${eventId}/photo/${data.id}` : undefined;
        if (!res.ok) show({ tone: "bad", title: "Could not check in", text: data?.error?.message ?? "Try again." }, [200, 80, 200]);
        else if (data.status === "checked_in") show({ tone: "ok", title: "CHECKED IN", text: data.name, photo }, 120);
        else if (data.status === "already") show({ tone: "warn", title: "ALREADY CHECKED IN", text: `${data.name} came in at ${new Date(data.at).toLocaleTimeString()}.`, photo }, [120, 80, 120]);
        else if (data.status === "invalid") show({ tone: "bad", title: "INVALID QR CODE", text: "This is not a QRVault event pass. Do not let them in on this code." }, [200, 80, 200]);
        else show({ tone: "bad", title: "NOT REGISTERED", text: "This person is not on the list for this event, so they cannot pass." }, [200, 80, 200]);
      } catch {
        show({ tone: "bad", title: "No connection", text: "Try again." }, [200, 80, 200]);
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [eventId],
  );

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) return setCamera("unsupported");
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }));
      setCamera("on");
    } catch {
      setCamera("denied");
    }
  }

  // Reads the camera picture a few times a second. Uses the phone's own QR reader when it has one and
  // falls back to a built-in decoder otherwise, so it also works on iPhone Safari and Firefox.
  useEffect(() => {
    if (!stream || !video.current) return;
    const el = video.current;
    el.srcObject = stream;
    void el.play().catch(() => {});
    const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    let detector: Detector | null = null;
    try {
      detector = Native ? new Native({ formats: ["qr_code"] }) : null;
    } catch {
      detector = null;
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let stopped = false;
    let reading = false;

    async function read(): Promise<string | null> {
      if (detector) {
        const found = await detector.detect(el).catch(() => []);
        if (found[0]?.rawValue) return found[0].rawValue;
      }
      if (!ctx || !el.videoWidth) return null;
      const scale = Math.min(1, 720 / el.videoWidth);
      canvas.width = Math.round(el.videoWidth * scale);
      canvas.height = Math.round(el.videoHeight * scale);
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "dontInvert" })?.data ?? null;
    }

    const timer = setInterval(async () => {
      if (stopped || reading || busy.current || el.readyState < 2) return;
      reading = true;
      try {
        const value = await read();
        if (!value || stopped) return;
        if (value === last.current.value && Date.now() - last.current.at < 3000) return;
        last.current = { value, at: Date.now() };
        void submit(value);
      } finally {
        reading = false;
      }
    }, 250);
    return () => {
      stopped = true;
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
    };
  }, [stream, submit]);

  useEffect(() => {
    if (result) resultBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [result]);

  const tone = result ? tones[result.tone] : null;
  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <h2 className="font-semibold">Scan a pass</h2>
        {camera === "on" ? (
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-black">
            <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
            <div className="pointer-events-none absolute inset-[12%] rounded-3xl border-4 border-white/80 shadow-[0_0_0_999px_rgba(13,31,74,0.35)]">
              <div className="scanline absolute inset-x-0 h-1 rounded bg-sun/90" />
            </div>
          </div>
        ) : (
          <button className="btn" onClick={startCamera}>Start scanning</button>
        )}
        {camera === "on" && <p className="muted">Hold the guest&apos;s QR code inside the frame. It checks them in by itself.</p>}
        {camera === "unsupported" && <p className="muted">This browser cannot open the camera. Open this page in Chrome, or type the pass code below.</p>}
        {camera === "denied" && <p className="muted">Camera permission was denied. Allow it in your browser settings, or type the pass code below.</p>}
      </section>

      {result && tone && (
        <div ref={resultBox} key={result.n} role="status" aria-live="assertive" className={`anim-pop flex flex-col items-center gap-4 rounded-[22px] border-4 px-5 py-6 text-center ${tone.box}`}>
          {result.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.photo} alt="Photo of this person" width={192} height={192} className="size-48 shrink-0 rounded-2xl border-4 border-white object-cover shadow-soft" />
          )}
          <tone.Icon className="size-12" aria-hidden />
          <p className="text-3xl font-extrabold tracking-tight">{result.title}</p>
          <p className="text-lg font-semibold">{result.text}</p>
          <button className="btn-ghost" onClick={() => setResult(null)}>Clear</button>
        </div>
      )}

      <form
        className="card space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const input = new FormData(form).get("input");
          if (typeof input !== "string" || !input.trim()) return setHint("Type the guest's 8-character pass code first, then tap Check in.");
          setHint("");
          form.reset();
          void submit(input);
        }}
      >
        <div className="flex flex-wrap gap-2">
          <label className="min-w-0 flex-1">
            <span className="label">Or type the pass code</span>
            <input name="input" className="input font-mono uppercase" placeholder="ABCD2345" autoComplete="off" autoCapitalize="characters" maxLength={300} onChange={() => hint && setHint("")} />
          </label>
          <button className="btn self-end" disabled={pending}>{pending ? "Checking…" : "Check in"}</button>
        </div>
        {hint && <p role="alert" className="text-sm font-semibold text-red-700">{hint}</p>}
      </form>
    </div>
  );
}
