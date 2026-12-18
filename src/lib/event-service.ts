import { Prisma } from "@prisma/client";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { newPassCode, normalizeEmail, parsePass, registrationState } from "./events";
import { computeEventStats, type EventStats } from "./event-stats";

type Attendee = { name: string; email: string; phone: string };
export type RegisterResult =
  | { status: "ok"; token: string }
  | { status: "not_open"; reason: "closed" | "full" | "ended" }
  | { status: "duplicate" }
  | { status: "busy" };

/** Creates a pass. The capacity check and insert run together so the last seat cannot be taken twice. */
export async function registerAttendee(eventId: string, input: Attendee, photoKey = ""): Promise<RegisterResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = randomToken(24);
    try {
      return await db.$transaction(
        async (tx) => {
          const event = await tx.event.findUnique({ where: { id: eventId }, include: { _count: { select: { registrations: true } } } });
          if (!event) return { status: "not_open", reason: "closed" } as const;
          const state = registrationState(event, event._count.registrations);
          if (state !== "open") return { status: "not_open", reason: state } as const;
          await tx.registration.create({
            data: { eventId, name: input.name, email: normalizeEmail(input.email), phone: input.phone, passHash: sha256(token), code: newPassCode(), photoKey },
          });
          return { status: "ok", token } as const;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        const target = String(e.meta?.target ?? "");
        if (e.code === "P2002" && target.includes("email")) return { status: "duplicate" };
        if (e.code === "P2002" || e.code === "P2034") continue; // a code clash or a concurrent signup: try again
      }
      throw e;
    }
  }
  return { status: "busy" };
}

export type CheckInResult =
  | { status: "checked_in"; name: string; id: string; hasPhoto: boolean }
  | { status: "already"; name: string; at: Date; id: string; hasPhoto: boolean }
  | { status: "not_found" }
  | { status: "invalid" };

/** Only the event's organiser can check people in. Marking is atomic, so a pass works once. */
export async function checkIn(eventId: string, userId: string, input: string): Promise<CheckInResult> {
  const pass = parsePass(input);
  if (!pass) return { status: "invalid" };
  const found = await db.registration.findFirst({
    where: { eventId, event: { userId }, ...("token" in pass ? { passHash: sha256(pass.token) } : { code: pass.code }) },
  });
  if (!found) return { status: "not_found" };
  const marked = await db.registration.updateMany({ where: { id: found.id, checkedInAt: null }, data: { checkedInAt: new Date() } });
  if (marked.count === 1) return { status: "checked_in", name: found.name, id: found.id, hasPhoto: Boolean(found.photoKey) };
  const again = await db.registration.findUnique({ where: { id: found.id } });
  return { status: "already", name: found.name, at: again?.checkedInAt ?? new Date(), id: found.id, hasPhoto: Boolean(found.photoKey) };
}

const STATS_ROW_LIMIT = 100_000;

/** Attendance numbers for the organiser's own event. Null when the event does not exist or belongs to someone else. */
export async function getEventStats(eventId: string, userId: string): Promise<(EventStats & { title: string }) | null> {
  const event = await db.event.findFirst({
    where: { id: eventId, userId },
    select: { title: true, capacity: true, registrations: { select: { createdAt: true, checkedInAt: true }, take: STATS_ROW_LIMIT } },
  });
  if (!event) return null;
  return { title: event.title, ...computeEventStats(event.registrations, event.capacity) };
}
