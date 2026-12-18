import { currentUser } from "@/lib/auth";
import { getEventStats } from "@/lib/event-service";
import { eventStatsResponse } from "@/lib/event-stats-api";
import { rateLimit } from "@/lib/ratelimit";

/** Attendance numbers for one event: registered, checked in, rate, arrivals over time. Organiser only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return eventStatsResponse({ currentUser, rateLimit, getEventStats }, id);
}
