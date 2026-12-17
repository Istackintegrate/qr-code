import { NextResponse } from "next/server";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { downloadUrl, storageReady } from "@/lib/storage";

/** The pass holder's own photo, found through the secret pass link. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32}$/.test(token) || !storageReady()) return new NextResponse("Not found", { status: 404 });
  const found = await db.registration.findUnique({ where: { passHash: sha256(token) }, select: { photoKey: true } });
  if (!found?.photoKey) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(await downloadUrl(found.photoKey, "photo.jpg", false, 60), { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
