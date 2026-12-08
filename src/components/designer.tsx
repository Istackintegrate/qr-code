"use client";

import { useMemo, useState, useTransition } from "react";
import { saveStyle } from "@/app/actions";
import { makePdf } from "@/lib/pdf";
import { qrSvg } from "@/lib/qr";
import { cleanStyle, scanWarning, type QrStyle } from "@/lib/qr-svg";

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = src;
  });

export function Designer({ id, url, name, initial }: { id: string; url: string; name: string; initial: QrStyle }) {
  const [style, setStyle] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const svg = useMemo(() => qrSvg(url, style), [url, style]);
  const file = name.replace(/[^\w-]+/g, "-").slice(0, 50) || "qrcode";
  const set = (patch: Partial<QrStyle>) => setStyle((s) => cleanStyle({ ...s, ...patch }));

  async function canvas() {
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    const el = document.createElement("canvas");
    el.width = 2048;
    el.height = Math.round((2048 * img.height) / img.width);
    el.getContext("2d")!.drawImage(img, 0, 0, el.width, el.height);
    return el;
  }
  async function png() {
    (await canvas()).toBlob((b) => b && save(b, `${file}.png`), "image/png");
  }
  async function pdf() {
    const el = await canvas();
    const jpeg = Uint8Array.from(atob(el.toDataURL("image/jpeg", 0.95).split(",")[1]), (c) => c.charCodeAt(0));
    save(new Blob([makePdf(jpeg, el.width, el.height)], { type: "application/pdf" }), `${file}.pdf`);
  }
  async function logo(input: File) {
    const src = URL.createObjectURL(input);
    try {
      const img = await loadImage(src);
      const el = document.createElement("canvas");
      const scale = Math.min(1, 200 / Math.max(img.width, img.height));
      el.width = Math.max(1, Math.round(img.width * scale));
      el.height = Math.max(1, Math.round(img.height * scale));
      el.getContext("2d")!.drawImage(img, 0, 0, el.width, el.height);
      set({ logo: el.toDataURL("image/png") });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      URL.revokeObjectURL(src);
    }
  }
  const warning = scanWarning(style);

  return (
    <div className="card space-y-4">
      <div className="mx-auto max-w-64 overflow-hidden rounded-xl border border-slate-200 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="muted text-center break-all">{url}</p>
      {warning && <p role="alert" className="text-sm text-amber-700">{warning}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Foreground<input type="color" className="input h-11 p-1" value={style.fg} onChange={(e) => set({ fg: e.target.value })} /></label>
        <label className="label">Background<input type="color" className="input h-11 p-1" value={style.bg} onChange={(e) => set({ bg: e.target.value })} /></label>
        <label className="label">Pattern
          <select className="input" value={style.pattern} onChange={(e) => set({ pattern: e.target.value as QrStyle["pattern"] })}>
            <option value="square">Square</option>
            <option value="rounded">Rounded</option>
            <option value="dots">Dots</option>
          </select>
        </label>
        <label className="label">Error correction
          <select className="input" value={style.ecc} disabled={Boolean(style.logo)} onChange={(e) => set({ ecc: e.target.value as QrStyle["ecc"] })}>
            <option value="L">Low (7%)</option>
            <option value="M">Medium (15%)</option>
            <option value="Q">Quartile (25%)</option>
            <option value="H">High (30%)</option>
          </select>
        </label>
      </div>
      <label className="label">Label under the code<input className="input" maxLength={40} value={style.label} placeholder="Scan me" onChange={(e) => set({ label: e.target.value })} /></label>
      <label className="label">Centre logo<input type="file" accept="image/png,image/jpeg,image/webp" className="input" onChange={(e) => e.target.files?.[0] && logo(e.target.files[0])} /></label>
      {style.logo && <button type="button" className="btn-ghost" onClick={() => set({ logo: "" })}>Remove logo</button>}
      <button type="button" className="btn w-full" disabled={pending} onClick={() => start(async () => { await saveStyle(id, style); setMessage("Design saved."); })}>
        {pending ? "Saving…" : "Save design"}
      </button>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className="btn-ghost" onClick={() => save(new Blob([svg], { type: "image/svg+xml" }), `${file}.svg`)}>SVG</button>
        <button type="button" className="btn-ghost" onClick={png}>PNG</button>
        <button type="button" className="btn-ghost" onClick={pdf}>PDF</button>
      </div>
      <p className="muted">Test-scan a printed proof before a large print run.</p>
      {message && <p role="status" className="muted">{message}</p>}
    </div>
  );
}
