import { z } from "zod";

export const TYPES = {
  url: "Website or video link",
  text: "Text",
  contact: "Contact card",
  business: "Business profile or portfolio",
  product: "Product information",
  file: "Image or document",
} as const;
export type QrType = keyof typeof TYPES;
export type Content = Record<string, string>;

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

/** Returns a normalised http(s) URL, or throws with a message safe to show the user. */
export function safeUrl(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error("Enter a URL.");
  if (raw.length > 2000) throw new Error("That URL is too long.");
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("That is not a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http and https links are allowed.");
  if (url.username || url.password) throw new Error("Links containing a username or password are not allowed.");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal"))
    throw new Error("Links to local network addresses are not allowed.");
  if (host.startsWith("[")) throw new Error("Use a domain name rather than an IPv6 address.");
  if (!host.includes(".")) throw new Error("Enter a full domain name.");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) && PRIVATE_V4.some((r) => r.test(host)))
    throw new Error("Links to local network addresses are not allowed.");
  return url.toString();
}

const text = (max: number) => z.string().trim().max(max).default("");
const required = (max: number, label: string) => z.string({ required_error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max);
const optionalUrl = text(2000).transform((v, ctx) => {
  if (!v) return "";
  try {
    return safeUrl(v);
  } catch (e) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: (e as Error).message });
    return z.NEVER;
  }
});
const optionalEmail = text(200).refine((v) => !v || z.string().email().safeParse(v).success, "Enter a valid email address.");

const schemas = {
  url: z.object({ url: required(2000, "URL").pipe(optionalUrl) }),
  text: z.object({ text: required(5000, "Text") }),
  contact: z.object({ name: required(120, "Name"), title: text(120), company: text(120), phone: text(40), email: optionalEmail, website: optionalUrl, address: text(300) }),
  business: z.object({ name: required(120, "Name"), about: text(2000), phone: text(40), email: optionalEmail, website: optionalUrl, address: text(300) }),
  product: z.object({ name: required(120, "Product name"), about: text(2000), price: text(60), sku: text(60), website: optionalUrl }),
  file: z.object({ note: text(500) }),
};

export function parseContent(type: string, input: Record<string, unknown>): Content {
  if (!(type in schemas)) throw new Error("Unknown QR code type.");
  const result = schemas[type as QrType].safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data as Content;
}

export function vcard(c: Content) {
  const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${esc(c.name)}`, `N:${esc(c.name)};;;;`];
  const fields: [string, string | undefined][] = [["TITLE", c.title], ["ORG", c.company], ["TEL", c.phone], ["EMAIL", c.email], ["URL", c.website]];
  for (const [key, value] of fields) if (value) lines.push(`${key}:${esc(value)}`);
  if (c.address) lines.push(`ADR:;;${esc(c.address)};;;;`);
  lines.push("END:VCARD");
  return lines.join("\r\n") + "\r\n";
}
