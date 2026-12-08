import { NextResponse } from "next/server";
import { apiError, present, withKey } from "@/lib/api";
import { createCode } from "@/lib/codes";
import { db } from "@/lib/db";

export const GET = (request: Request) =>
  withKey(request, async (user) => {
    const codes = await db.qrCode.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ data: await Promise.all(codes.map(present)) });
  });

export const POST = (request: Request) =>
  withKey(request, async (user) => {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return apiError("Send a JSON body.", 400);
    try {
      return NextResponse.json({ data: await present(await createCode(user, body)) }, { status: 201 });
    } catch (e) {
      return apiError((e as Error).message, 400);
    }
  });
