"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FILE_TYPES, MAX_FILE_BYTES } from "@/lib/files";

export function Uploader({ assetId, label = "Upload file" }: { assetId?: string; label?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState("");

  async function upload(file: File) {
    try {
      if (!(file.type in FILE_TYPES)) throw new Error("That file type is not supported.");
      if (file.size > MAX_FILE_BYTES) throw new Error("Files can be up to 20 MB.");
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
      router.refresh();
    } catch (e) {
      setStatus((e as Error).message || "Upload failed.");
    }
  }

  return (
    <div>
      <label className="label">{label}
        <input type="file" className="input" accept={Object.keys(FILE_TYPES).join(",")} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {status && <p role="status" className="muted">{status}</p>}
    </div>
  );
}
