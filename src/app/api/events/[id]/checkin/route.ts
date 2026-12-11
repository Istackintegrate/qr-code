import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { checkIn } from "@/lib/event-service";
import { sameOrigin } from "@/lib/origin";
import { rateLimit } from "@/lib/ratelimit";

const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return fail(403, "forbidden", "Request blocked.");
  const user = await currentUser();
  if (!user) return fail(401, "unauthorized", "Sign in again to keep scanning.");
  if (!(await rateLimit(`checkin:${user.id}`, 240, 60))) return fail(429, "rate_limited", "Slow down a little.");
  const body = (await request.json().catch(() => null)) as { input?: unknown } | null;
  if (typeof body?.input !== "string" || body.input.length > 300) return fail(400, "invalid_input", "Nothing to check in.");
  const { id } = await params;
  const result = await checkIn(id, user.id, body.input);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
