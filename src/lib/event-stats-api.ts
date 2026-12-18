import { NextResponse } from "next/server";
import type { EventStats } from "./event-stats";

export type StatsDeps = {
  currentUser: () => Promise<{ id: string } | null>;
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>;
  getEventStats: (eventId: string, userId: string) => Promise<(EventStats & { title: string }) | null>;
};

const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

/** The checks behind the attendance endpoint: signed in, not hammering it, and the event belongs to the caller. */
export async function eventStatsResponse(deps: StatsDeps, eventId: string): Promise<Response> {
  const user = await deps.currentUser();
  if (!user) return fail(401, "unauthorized", "Sign in to see attendance.");
  if (!(await deps.rateLimit(`event-stats:${user.id}`, 60, 60))) return fail(429, "rate_limited", "Slow down a little.");
  const stats = await deps.getEventStats(eventId, user.id);
  if (!stats) return fail(404, "not_found", "Event not found.");
  return NextResponse.json(stats, { headers: { "Cache-Control": "no-store" } });
}
