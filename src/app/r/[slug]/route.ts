import { NextResponse } from "next/server";
import type { Content } from "@/lib/content";
import { safeUrl } from "@/lib/content";
import { databaseReady } from "@/lib/db";
import { findCode, recordScan, unavailableReason } from "@/lib/scan";

export const dynamic = "force-dynamic";

/** The permanent address printed in every QR code. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = new URL(`/s/${encodeURIComponent(slug)}`, request.url);
  if (!databaseReady()) return NextResponse.redirect(page, 302);
  const code = await findCode(slug);
  if (!code || unavailableReason(code) || code.passwordHash) return NextResponse.redirect(page, 302);
  await recordScan(code);
  let target = page.toString();
  if (code.type === "url") {
    try {
      target = safeUrl((code.content as Content).url);
    } catch {}
  }
  return new NextResponse(null, { status: 302, headers: { Location: target, "Cache-Control": "no-store" } });
}
