import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { audit, db } from "@/lib/db";
import { matchesSignature } from "@/lib/files";
import { sameOrigin } from "@/lib/origin";
import { inspectObject, removeObject } from "@/lib/storage";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Confirms an upload only after checking the stored bytes. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked.", 403);
  const user = await currentUser();
  if (!user) return fail("Sign in first.", 401);
  const version = await db.assetVersion.findFirst({ where: { id: (await params).id, ready: false, asset: { userId: user.id } }, include: { asset: true } });
  if (!version) return fail("Upload not found.", 404);
  const stored = await inspectObject(version.key).catch(() => null);
  if (!stored) return fail("The file did not reach storage.");
  if (stored.size !== version.size || !matchesSignature(version.mime, stored.head)) {
    await removeObject(version.key);
    await db.assetVersion.delete({ where: { id: version.id } });
    return fail("The file contents do not match its type, so it was rejected.");
  }
  await db.assetVersion.update({ where: { id: version.id }, data: { ready: true } });
  await audit(user.id, "Uploaded file", version.asset.name);
  return NextResponse.json({ ok: true });
}
