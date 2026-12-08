import { NextResponse } from "next/server";
import { analytics, rangeDays } from "@/lib/analytics";
import { apiError, withKey } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  withKey(request, async (user) => {
    const code = await db.qrCode.findFirst({ where: { id: (await params).id, userId: user.id } });
    if (!code) return apiError("Not found.", 404);
    const days = rangeDays(new URL(request.url).searchParams.get("days"));
    const { top: _, ...data } = await analytics({ userId: user.id, days, qrId: code.id });
    return NextResponse.json({ data });
  });
