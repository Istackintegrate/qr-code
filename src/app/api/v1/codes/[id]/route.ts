import { NextResponse } from "next/server";
import { apiError, present, withKey } from "@/lib/api";
import { updateDestination } from "@/lib/codes";
import { db } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export const GET = (request: Request, { params }: Context) =>
  withKey(request, async (user) => {
    const code = await db.qrCode.findFirst({ where: { id: (await params).id, userId: user.id } });
    return code ? NextResponse.json({ data: await present(code) }) : apiError("Not found.", 404);
  });

export const PATCH = (request: Request, { params }: Context) =>
  withKey(request, async (user) => {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const code = await db.qrCode.findFirst({ where: { id, userId: user.id } });
    if (!code) return apiError("Not found.", 404);
    if (!body || typeof body !== "object") return apiError("Send a JSON body.", 400);
    try {
      if (body.content) await updateDestination(user.id, id, { assetId: code.assetId, ...body.content, ...(body.assetId ? { assetId: body.assetId } : {}) });
    } catch (e) {
      return apiError((e as Error).message, 400);
    }
    const updated = await db.qrCode.update({ where: { id }, data: typeof body.active === "boolean" ? { active: body.active } : {} });
    return NextResponse.json({ data: await present(updated) });
  });
