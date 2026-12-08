import type { QrCode, User } from "@prisma/client";
import { NextResponse } from "next/server";
import { sha256 } from "./crypto";
import { databaseReady, db } from "./db";
import { rateLimit } from "./ratelimit";
import { appUrl } from "./url";

export const apiError = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function withKey(request: Request, handler: (user: User) => Promise<Response>) {
  if (!databaseReady()) return apiError("Service is not configured yet.", 503);
  const key = request.headers.get("authorization")?.match(/^Bearer (qrv_[\w-]+)$/)?.[1];
  const record = key ? await db.apiKey.findUnique({ where: { hash: sha256(key) }, include: { user: true } }) : null;
  if (!record || record.revokedAt) return apiError("Missing or invalid API key.", 401);
  if (!(await rateLimit(`api:${record.userId}`, 120, 60))) return apiError("Rate limit: 120 requests per minute.", 429);
  await db.apiKey.update({ where: { id: record.id }, data: { requests: { increment: 1 }, lastUsedAt: new Date() } });
  return handler(record.user);
}

/** Public shape of a code. Never includes hashes or salts. */
export async function present(code: QrCode) {
  return {
    id: code.id,
    name: code.name,
    type: code.type,
    content: code.content,
    assetId: code.assetId,
    url: `${await appUrl()}/r/${code.slug}`,
    active: code.active,
    passwordProtected: Boolean(code.passwordHash),
    expiresAt: code.expiresAt,
    createdAt: code.createdAt,
  };
}
