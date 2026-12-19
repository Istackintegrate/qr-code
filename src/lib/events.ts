import { randomBytes } from "node:crypto";
import { z } from "zod";
import { matchesSignature } from "./files";

/** Pure event rules: no database, so they are easy to test. */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I, easy to read out loud
export const MAX_EVENTS_PER_USER = 25;
export const MAX_CAPACITY = 10_000;

export function newPassCode() {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** The organiser types a clock time; it is shown to everyone exactly as typed (no time zone conversion). */
export function parseFloatingTime(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d && h < 24 && mi < 60 ? date : null;
}

export const formatEventTime = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(date);

const text = (max: number) => z.string().trim().max(max);

export const eventInput = z.object({
  title: text(120).min(2, "Give the event a title."),
  description: text(2000),
  location: text(200),
  startsAt: z.string().transform((v, ctx) => {
    const d = parseFloatingTime(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Pick a valid date and time." });
    return d ?? new Date(0);
  }),
  capacity: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= MAX_CAPACITY), `Capacity must be a whole number from 1 to ${MAX_CAPACITY}, or empty for no limit.`),
});

export const registrationInput = z.object({
  name: text(100).min(2, "Please enter your name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: text(30).regex(/^[+\d\s()-]*$/, "Phone numbers can only contain digits, spaces, + ( ) and -."),
});

/** Raising or lowering the number of people you expect. It can never go below who is already registered. */
export function capacityChange(raw: string, registered: number): { capacity: number | null } | { error: string } {
  const parsed = eventInput.shape.capacity.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data !== null && parsed.data < registered) return { error: `${registered} people are already registered, so the limit cannot be lower than ${registered}.` };
  return { capacity: parsed.data };
}

export type RegistrationState = "open" | "closed" | "full" | "ended";

/** An event stops taking registrations once closed, full, or a day after it starts. */
export function registrationState(event: { closed: boolean; capacity: number | null; startsAt: Date }, registered: number, now = new Date()): RegistrationState {
  if (now.getTime() > event.startsAt.getTime() + 86_400_000) return "ended";
  if (event.closed) return "closed";
  if (event.capacity !== null && registered >= event.capacity) return "full";
  return "open";
}

/** What a scanner or a typed entry can contain: a pass link, the raw pass token, or the short code. */
export function parsePass(input: string): { token: string } | { code: string } | null {
  const value = input.trim();
  const link = /\/pass\/([A-Za-z0-9_-]{32})(?:[/?#]|$)/.exec(value);
  if (link) return { token: link[1] };
  if (/^[A-Za-z0-9_-]{32}$/.test(value)) return { token: value };
  const code = value.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code) ? { code } : null;
}

export const MAX_PHOTO_BYTES = 1_500_000;
const PHOTO_TYPES = [
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
] as const;

/** Decides the real type from the file's first bytes, never from what the browser claims. */
export function detectPhoto(head: Uint8Array) {
  const hit = PHOTO_TYPES.find(([mime]) => matchesSignature(mime, head));
  return hit ? { mime: hit[0], ext: hit[1] } : null;
}
