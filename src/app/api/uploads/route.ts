import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { FILE_TYPES, maxBytes } from "@/lib/files";
import { sameOrigin } from "@/lib/origin";
import { planFor } from "@/lib/plans";
import { rateLimit } from "@/lib/ratelimit";
import { storageReady, uploadUrl } from "@/lib/storage";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked.", 403);
  const user = await currentUser();
  if (!user) return fail("Sign in first.", 401);
  if (!storageReady()) return fail("File storage is not configured yet.", 503);
  if (!(await rateLimit(`upload:${user.id}`, 60, 3600))) return fail("Too many uploads. Try again later.", 429);
  const body = await request.json().catch(() => null);
  const mime = String(body?.mime ?? "");
  const size = Number(body?.size);
  const name = String(body?.name ?? "").trim().slice(0, 160);
  if (!name || !(mime in FILE_TYPES)) return fail("That file type is not supported.");
  if (!Number.isInteger(size) || size <= 0 || size > maxBytes(mime)) return fail("That file is too large.");
  // Pending uploads count towards the quota, so parallel requests cannot overshoot it.
  const used = await db.assetVersion.aggregate({ where: { asset: { userId: user.id } }, _sum: { size: true } });
  if ((used._sum.size ?? 0) + size > planFor(user.plan).storageBytes) return fail("This would exceed your storage limit.");

  const asset = body.assetId
    ? await db.asset.findFirst({ where: { id: String(body.assetId), userId: user.id, deletedAt: null } })
    : await db.asset.create({ data: { userId: user.id, name } });
  if (!asset) return fail("Asset not found.", 404);
  const last = await db.assetVersion.aggregate({ where: { assetId: asset.id }, _max: { number: true } });
  const key = `${user.id}/${randomToken(24)}.${FILE_TYPES[mime]}`;
  const version = await db.assetVersion.create({ data: { assetId: asset.id, number: (last._max.number ?? 0) + 1, key, mime, size } });
  return NextResponse.json({ assetId: asset.id, versionId: version.id, url: await uploadUrl(key, mime, size) });
}
