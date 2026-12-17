import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { downloadUrl, storageReady } from "@/lib/storage";

/** Organiser only: sends the browser to a signed link that works for one minute. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; reg: string }> }) {
  const user = await currentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const { id, reg } = await params;
  const found = await db.registration.findFirst({ where: { id: reg, eventId: id, event: { userId: user.id } }, select: { photoKey: true } });
  if (!found?.photoKey || !storageReady()) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(await downloadUrl(found.photoKey, "photo.jpg", false, 60), { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
