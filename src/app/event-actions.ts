"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clientIp, requireUser } from "@/lib/auth";
import { randomToken, sha256 } from "@/lib/crypto";
import { audit, databaseReady, db } from "@/lib/db";
import { emailReady, sendEmail } from "@/lib/email";
import { checkIn, registerAttendee, replaceAttendee } from "@/lib/event-service";
import { MAX_EVENTS_PER_USER, MAX_PHOTO_BYTES, capacityChange, detectPhoto, eventInput, formatEventTime, registrationInput, registrationState } from "@/lib/events";
import { rateLimit } from "@/lib/ratelimit";
import { putObject, removeObject, storageReady } from "@/lib/storage";
import { appUrl } from "@/lib/url";

const field = (form: FormData, key: string) => String(form.get(key) ?? "");
const back = (path: string, key: "error" | "ok", message: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}`);

export async function createEvent(form: FormData) {
  const user = await requireUser();
  const parsed = eventInput.safeParse({
    title: field(form, "title"),
    description: field(form, "description"),
    location: field(form, "location"),
    startsAt: field(form, "startsAt"),
    capacity: field(form, "capacity"),
  });
  if (!parsed.success) back("/dashboard/events", "error", parsed.error.issues[0].message);
  if ((await db.event.count({ where: { userId: user.id } })) >= MAX_EVENTS_PER_USER) back("/dashboard/events", "error", `You can have up to ${MAX_EVENTS_PER_USER} events. Delete an old one first.`);
  const data = parsed.data!;
  const event = await db.event.create({ data: { ...data, photoRequired: form.get("photoRequired") === "on", userId: user.id, slug: randomToken(9) } });
  await audit(user.id, "event.create", event.id);
  redirect(`/dashboard/events/${event.id}`);
}

async function owned(id: string) {
  const user = await requireUser();
  const event = await db.event.findFirst({ where: { id, userId: user.id } });
  if (!event) redirect("/dashboard/events");
  return { user, event };
}

/** Best effort: a leftover photo is private and unreachable, so a failure here never blocks the action. */
async function dropPhotos(keys: string[]) {
  if (!storageReady()) return;
  await Promise.allSettled(keys.map((k) => removeObject(k)));
}

export async function setEventClosed(form: FormData) {
  const { event } = await owned(field(form, "id"));
  await db.event.update({ where: { id: event.id }, data: { closed: field(form, "closed") === "1" } });
  revalidatePath(`/dashboard/events/${event.id}`);
}

export async function deleteEvent(form: FormData) {
  const { user, event } = await owned(field(form, "id"));
  const photos = await db.registration.findMany({ where: { eventId: event.id, photoKey: { not: "" } }, select: { photoKey: true } });
  await db.event.delete({ where: { id: event.id } });
  await dropPhotos(photos.map((p) => p.photoKey));
  await audit(user.id, "event.delete", event.id);
  back("/dashboard/events", "ok", "Event and its registrations deleted.");
}

/** Door staff button: toggles a person's check-in from the list. */
export async function toggleCheckIn(form: FormData) {
  const { event } = await owned(field(form, "eventId"));
  const registration = await db.registration.findFirst({ where: { id: field(form, "id"), eventId: event.id } });
  if (registration) await db.registration.update({ where: { id: registration.id }, data: { checkedInAt: registration.checkedInAt ? null : new Date() } });
  revalidatePath(`/dashboard/events/${event.id}`);
}

export async function removeRegistration(form: FormData) {
  const { event } = await owned(field(form, "eventId"));
  const gone = await db.registration.findFirst({ where: { id: field(form, "id"), eventId: event.id }, select: { photoKey: true } });
  await db.registration.deleteMany({ where: { id: field(form, "id"), eventId: event.id } });
  if (gone?.photoKey) await dropPhotos([gone.photoKey]);
  revalidatePath(`/dashboard/events/${event.id}`);
}

/** Public: anyone with the event link can register. */
export async function registerForEvent(form: FormData) {
  const slug = field(form, "slug");
  const path = `/e/${encodeURIComponent(slug)}`;
  if (!databaseReady()) back(path, "error", "Registration is not available right now.");
  const parsed = registrationInput.safeParse({ name: field(form, "name"), email: field(form, "email"), phone: field(form, "phone") });
  if (!parsed.success) back(path, "error", parsed.error.issues[0].message);
  const ip = await clientIp();
  if (!(await rateLimit(`register:${ip}`, 10, 3600)) || !(await rateLimit(`register-event:${slug}`, 600, 3600))) {
    back(path, "error", "Too many sign-ups from here. Please try again later.");
  }
  const event = await db.event.findUnique({ where: { slug } });
  if (!event) back("/", "error", "That event was not found.");
  let photoKey = "";
  const file = form.get("photo");
  const given = file instanceof File && file.size > 0 ? file : null;
  if (event!.photoRequired && !given) back(path, "error", "Please add your photo. The organiser uses it to recognise you at the door.");
  if (given) {
    if (!storageReady()) back(path, "error", "Photos cannot be saved right now. Please try again later.");
    if (given.size > MAX_PHOTO_BYTES) back(path, "error", "That photo is too large. Choose a smaller one.");
    const bytes = new Uint8Array(await given.arrayBuffer());
    const kind = detectPhoto(bytes.subarray(0, 16));
    if (!kind) back(path, "error", "Use a JPEG, PNG or WebP photo.");
    photoKey = `events/${event!.id}/${randomToken(18)}.${kind!.ext}`;
    await putObject(photoKey, bytes, kind!.mime);
  }
  const result = await registerAttendee(event!.id, parsed.data!, photoKey);
  if (result.status !== "ok" && photoKey) await dropPhotos([photoKey]);
  if (result.status === "duplicate") back(path, "error", "This email is already registered. Check your email for your pass link, or ask the organiser for your pass code.");
  if (result.status === "busy") back(path, "error", "A lot of people are signing up at once. Please try again.");
  if (result.status === "not_open") {
    const why = { closed: "Registration for this event is closed.", full: "This event is full.", ended: "This event has already taken place." }[result.reason];
    back(path, "error", why);
  }
  if (result.status !== "ok") back(path, "error", "Something went wrong. Please try again.");
  const token = (result as { token: string }).token;
  if (emailReady()) {
    const link = `${await appUrl()}/pass/${token}`;
    await sendEmail(parsed.data!.email, `Your pass for ${event!.title}`, `Hi ${parsed.data!.name},\n\nYou are registered for ${event!.title} on ${formatEventTime(event!.startsAt)}.\n\nYour pass (show the QR code at the door):\n${link}\n`).catch(() => false);
  }
  redirect(`/pass/${token}?new=1`);
}

/** Organiser opened a pass with any scanner and tapped Check in. Only the event owner can do this. */
export async function checkInFromPass(form: FormData) {
  const user = await requireUser();
  const token = field(form, "token");
  const eventId = field(form, "eventId");
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) redirect("/dashboard/events");
  const result = await checkIn(eventId, user.id, token);
  redirect(`/pass/${token}?done=${result.status}`);
}

/** The organiser changes how many people they expect, any time. It cannot go below who is already registered. */
export async function updateCapacity(form: FormData) {
  const { user, event } = await owned(field(form, "id"));
  const path = `/dashboard/events/${event.id}`;
  const registered = await db.registration.count({ where: { eventId: event.id } });
  const change = capacityChange(field(form, "capacity"), registered);
  if ("error" in change) return back(path, "error", change.error);
  await db.event.update({ where: { id: event.id }, data: { capacity: change.capacity } });
  await audit(user.id, "event.capacity", event.id);
  back(path, "ok", change.capacity === null ? "Limit removed: any number of people can register." : `Capacity is now ${change.capacity}.`);
}

async function takePhoto(form: FormData, eventId: string, required: boolean): Promise<{ key: string } | { error: string }> {
  const file = form.get("photo");
  const given = file instanceof File && file.size > 0 ? file : null;
  if (!given) return required ? { error: "Please add a photo of the person who is coming. The organiser uses it to recognise them at the door." } : { key: "" };
  if (!storageReady()) return { error: "Photos cannot be saved right now. Please try again later." };
  if (given.size > MAX_PHOTO_BYTES) return { error: "That photo is too large. Choose a smaller one." };
  const bytes = new Uint8Array(await given.arrayBuffer());
  const kind = detectPhoto(bytes.subarray(0, 16));
  if (!kind) return { error: "Use a JPEG, PNG or WebP photo." };
  const key = `events/${eventId}/${randomToken(18)}.${kind.ext}`;
  await putObject(key, bytes, kind.mime);
  return { key };
}

/** Shared by both ways of sending a representative. Returns the new pass token. */
async function passOnPlace(reg: { id: string; eventId: string }, event: { title: string; startsAt: Date }, form: FormData, path: string, photoRequired: boolean): Promise<string> {
  const parsed = registrationInput.safeParse({ name: field(form, "name"), email: field(form, "email"), phone: field(form, "phone") });
  if (!parsed.success) return back(path, "error", parsed.error.issues[0].message);
  const photo = await takePhoto(form, reg.eventId, photoRequired);
  if ("error" in photo) return back(path, "error", photo.error);
  const result = await replaceAttendee(reg.id, parsed.data, photo.key);
  if (result.status !== "ok") {
    await dropPhotos([photo.key].filter(Boolean));
    const why = {
      duplicate: "That email is already registered for this event. Use a different email for the representative.",
      locked: "This person is already checked in, so their place cannot be passed on.",
      not_found: "That registration was not found.",
      busy: "Something went wrong. Please try again.",
    }[result.status];
    return back(path, "error", why);
  }
  await dropPhotos([result.oldPhotoKey].filter(Boolean));
  if (emailReady()) {
    const link = `${await appUrl()}/pass/${result.token}`;
    await sendEmail(parsed.data.email, `Your pass for ${event.title}`, `Hi ${parsed.data.name},\n\nYou are registered to attend ${event.title} on ${formatEventTime(event.startsAt)}.\n\nYour pass (show the QR code at the door):\n${link}\n`).catch(() => false);
  }
  return result.token;
}

/** Public: the person holding a pass says "I cannot come, this person will take my place". */
export async function sendRepresentative(form: FormData) {
  const token = field(form, "token");
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) redirect("/");
  const path = `/pass/${token}`;
  if (!databaseReady()) back(path, "error", "This is not available right now.");
  if (!(await rateLimit(`swap:${await clientIp()}`, 10, 3600))) back(path, "error", "Too many tries. Please try again later.");
  const reg = await db.registration.findUnique({ where: { passHash: sha256(token) }, include: { event: true } });
  if (!reg) redirect("/");
  if (registrationState({ closed: false, capacity: null, startsAt: reg.event.startsAt }, 0) === "ended") back(path, "error", "This event has already taken place.");
  const fresh = await passOnPlace(reg, reg.event, form, path, reg.event.photoRequired);
  redirect(`/pass/${fresh}?swapped=1`);
}

/** Organiser: a registered person will not come and is sending someone else. */
export async function swapRegistration(form: FormData) {
  const { user, event } = await owned(field(form, "eventId"));
  const path = `/dashboard/events/${event.id}`;
  const reg = await db.registration.findFirst({ where: { id: field(form, "id"), eventId: event.id } });
  if (!reg) return back(path, "error", "That person was not found.");
  const fresh = await passOnPlace(reg, event, form, path, false);
  await audit(user.id, "event.swap", event.id);
  back(path, "ok", `Place passed on. New pass link: ${await appUrl()}/pass/${fresh}`);
}
