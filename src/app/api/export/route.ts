import { NextResponse } from "next/server";
import { rangeDays } from "@/lib/analytics";
import { currentUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const query = new URL(request.url).searchParams;
  const days = rangeDays(query.get("days"));
  const events = await db.scanEvent.findMany({
    where: {
      createdAt: { gte: new Date(Date.now() - days * 86_400_000) },
      qr: { userId: user.id, id: query.get("qr") ?? undefined, campaignId: query.get("campaign") ?? undefined },
    },
    include: { qr: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 20_000,
  });
  const rows = [["Time (UTC)", "QR code", "Device", "Browser", "Country", "Referrer"], ...events.map((e) => [e.createdAt.toISOString(), e.qr.name, e.device, e.browser, e.country, e.referrer])];
  return new NextResponse(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="qrvault-scans-${days}d.csv"` },
  });
}
