import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { downloadUrl, storageReady } from "@/lib/storage";

/** Owner-only preview through a short-lived signed URL. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || !storageReady()) return new NextResponse("Not found", { status: 404 });
  const number = Number(new URL(request.url).searchParams.get("v")) || undefined;
  const version = await db.assetVersion.findFirst({
    where: { ready: true, number, asset: { id: (await params).id, userId: user.id } },
    orderBy: { number: "desc" },
    include: { asset: true },
  });
  if (!version) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(await downloadUrl(version.key, version.asset.name, false), 302);
}
