import { FILE_TYPES } from "./files";

/** What a user can pick on the Create page, mapped onto the stored QR types. */
export const CHOICES = [
  { id: "image", label: "Upload image", hint: "PNG, JPG, WebP, GIF", type: "file" },
  { id: "document", label: "Upload document", hint: "PDF, Word, Excel, PowerPoint", type: "file" },
  { id: "video", label: "Upload video", hint: "MP4 or WebM", type: "file" },
  { id: "website", label: "Website link", hint: "Any web address", type: "url" },
  { id: "videolink", label: "Video link", hint: "YouTube, Vimeo and others", type: "url" },
  { id: "text", label: "Text", hint: "A message or note", type: "text" },
  { id: "contact", label: "Contact card", hint: "Name, phone, email", type: "contact" },
  { id: "business", label: "Business or portfolio", hint: "A simple profile page", type: "business" },
  { id: "product", label: "Product", hint: "Details and price", type: "product" },
] as const;

export const findChoice = (id?: string) => CHOICES.find((c) => c.id === id);

const groupOf = (mime: string) => (mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "document");

export const mimesFor = (group?: string) => Object.keys(FILE_TYPES).filter((m) => !group || groupOf(m) === group);
