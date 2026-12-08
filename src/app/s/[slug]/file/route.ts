import { NextResponse } from "next/server";
import { vcard, type Content } from "@/lib/content";
import { findCode, isUnlocked, unavailableReason } from "@/lib/scan";
import { downloadUrl, storageReady } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const code = await findCode((await params).slug);
  if (!code || unavailableReason(code) || !(await isUnlocked(code))) return new NextResponse("Not available", { status: 404 });
  if (code.type === "contact")
    return new NextResponse(vcard(code.content as Content), {
      headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="contact.vcf"' },
    });
  const version = code.type === "file" ? code.asset?.versions[0] : undefined;
  if (!version || !storageReady()) return new NextResponse("Not available", { status: 404 });
  const attachment = code.allowDownload && new URL(request.url).searchParams.has("download");
  const filename = `${code.asset!.name.replace(/\.[a-z0-9]+$/i, "")}.${version.key.split(".").pop()}`;
  return NextResponse.redirect(await downloadUrl(version.key, filename, attachment, version.mime.startsWith("video/") ? 3600 : 300), 302);
}
