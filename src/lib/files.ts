export const maxBytes = (mime: string) => (mime.startsWith("video/") ? 50 : 20) * 1024 * 1024;

export const FILE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

/** Checks the first bytes of an upload against its declared type. */
export function matchesSignature(mime: string, head: Uint8Array) {
  const at = (offset: number, ...bytes: number[]) => bytes.every((b, i) => head[offset + i] === b);
  switch (mime) {
    case "image/png":
      return at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return at(0, 0xff, 0xd8, 0xff);
    case "image/gif":
      return at(0, 0x47, 0x49, 0x46, 0x38);
    case "image/webp":
      return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50);
    case "video/mp4":
      return at(4, 0x66, 0x74, 0x79, 0x70); // "ftyp"
    case "video/webm":
      return at(0, 0x1a, 0x45, 0xdf, 0xa3);
    case "application/pdf":
      return at(0, 0x25, 0x50, 0x44, 0x46, 0x2d);
    default:
      return mime in FILE_TYPES && at(0, 0x50, 0x4b, 0x03, 0x04); // Office files are zip archives
  }
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
