"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mimesFor } from "@/lib/choices";
import { maxBytes } from "@/lib/files";

type Props = { assetId?: string; label?: string; group?: string; next?: string };

export function Uploader({ assetId, label = "Upload file", group, next }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState("");

  async function upload(file: File) {
    try {
      if (!mimesFor(group).includes(file.type)) throw new Error("That file type is not supported.");
      if (file.size > maxBytes(file.type)) throw new Error(`This file is too large. The limit is ${maxBytes(file.type) / 1024 / 1024} MB.`);
      setStatus("Uploading…");
      const start = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, mime: file.type, size: file.size, assetId }),
      });
      const info = await start.json();
      if (!start.ok) throw new Error(info.error);
      const put = await fetch(info.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("Storage rejected the upload.");
      const done = await fetch(`/api/uploads/${info.versionId}`, { method: "POST" });
      if (!done.ok) throw new Error((await done.json()).error);
      setStatus("Uploaded.");
      if (next) router.push(next + info.assetId);
      router.refresh();
    } catch (e) {
      setStatus((e as Error).message || "Upload failed.");
    }
  }

  return (
    <div>
      <label className="label">{label}
        <input type="file" className="input" accept={mimesFor(group).join(",")} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {status && <p role="status" className="muted">{status}</p>}
    </div>
  );
}
