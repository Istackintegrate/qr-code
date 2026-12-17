"use client";

import { Camera, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const MAX_SIDE = 640;

/** Shrinks a photo in the browser (and drops its location data) so uploads are small and fast. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("no image");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export function PhotoInput({ required }: { required: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function chosen(file: File | undefined) {
    setProblem("");
    if (!file) return setPreview("");
    try {
      const small = await shrink(file);
      const transfer = new DataTransfer();
      transfer.items.add(small);
      if (input.current) input.current.files = transfer.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      if (input.current) input.current.value = "";
      setPreview("");
      setProblem("That photo could not be read. Try a JPEG or PNG.");
    }
  }

  return (
    <div>
      <span className="label">Your photo{required ? "" : " (optional)"}</span>
      <div className="flex items-center gap-4">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-line bg-mist text-grey">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt="Your photo preview" className="size-full object-cover" /> : <Camera size={28} aria-hidden />}
        </div>
        <label className="btn-ghost relative">
          <ImagePlus size={18} aria-hidden />
          {preview ? "Change photo" : "Take or choose a photo"}
          <input
            ref={input}
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={required}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={(e) => void chosen(e.target.files?.[0])}
          />
        </label>
      </div>
      <p className="muted mt-2">A clear photo of your face. The organiser sees it when you check in.</p>
      {problem && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{problem}</p>}
    </div>
  );
}
