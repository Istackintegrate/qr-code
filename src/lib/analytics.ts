import { Prisma } from "@prisma/client";
import { db } from "./db";

export type Filter = { userId: string; days: number; qrId?: string; campaignId?: string };

export const rangeDays = (value: unknown) => ([7, 30, 90, 365].includes(Number(value)) ? Number(value) : 30);

export async function analytics({ userId, days, qrId, campaignId }: Filter) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));
  const where: Prisma.ScanEventWhereInput = {
    createdAt: { gte: since },
    qr: { userId, ...(qrId ? { id: qrId } : {}), ...(campaignId ? { campaignId } : {}) },
  };
  const filters = Prisma.sql`q."userId" = ${userId} AND s."createdAt" >= ${since}
    ${qrId ? Prisma.sql`AND q."id" = ${qrId}` : Prisma.empty}
    ${campaignId ? Prisma.sql`AND q."campaignId" = ${campaignId}` : Prisma.empty}`;
  const from = Prisma.sql`FROM "ScanEvent" s JOIN "QrCode" q ON q."id" = s."qrId" WHERE ${filters}`;

  const [total, unique, daily, devices, browsers, countries, referrers, top] = await Promise.all([
    db.scanEvent.count({ where }),
    db.$queryRaw<{ n: number }[]>`SELECT COUNT(DISTINCT s."visitorHash")::int AS n ${from}`,
    db.$queryRaw<{ day: string; n: number }[]>`SELECT to_char(s."createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS n ${from} GROUP BY 1`,
    db.scanEvent.groupBy({ by: ["device"], where, _count: { _all: true } }),
    db.scanEvent.groupBy({ by: ["browser"], where, _count: { _all: true } }),
    db.scanEvent.groupBy({ by: ["country"], where, _count: { _all: true } }),
    db.scanEvent.groupBy({ by: ["referrer"], where, _count: { _all: true } }),
    db.$queryRaw<{ id: string; name: string; n: number }[]>`SELECT q."id", q."name", COUNT(*)::int AS n ${from} GROUP BY q."id", q."name" ORDER BY n DESC LIMIT 8`,
  ]);

  const byDay = new Map(daily.map((d) => [d.day, d.n]));
  const series = Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { day, n: byDay.get(day) ?? 0 };
  });
  const rank = <T extends { _count: { _all: number } }>(rows: T[], label: (r: T) => string) =>
    rows.map((r) => ({ label: label(r), n: r._count._all })).sort((a, b) => b.n - a.n).slice(0, 8);

  return {
    since,
    total,
    unique: unique[0]?.n ?? 0,
    series,
    top,
    devices: rank(devices, (r) => r.device),
    browsers: rank(browsers, (r) => r.browser),
    countries: rank(countries, (r) => r.country ?? "Unknown"),
    referrers: rank(referrers, (r) => r.referrer ?? "Direct or camera"),
  };
}
