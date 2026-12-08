import { apiError, present, withKey } from "@/lib/api";
import { db } from "@/lib/db";
import { qrSvg } from "@/lib/qr";
import { cleanStyle } from "@/lib/qr-svg";

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  withKey(request, async (user) => {
    const code = await db.qrCode.findFirst({ where: { id: (await params).id, userId: user.id } });
    if (!code) return apiError("Not found.", 404);
    const svg = qrSvg((await present(code)).url, cleanStyle(code.style));
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
  });
