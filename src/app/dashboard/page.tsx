import Link from "next/link";
import { PageTitle, Stat, TrendChart } from "@/components/ui";
import { analytics } from "@/lib/analytics";
import { requireUser } from "@/lib/auth";
import { TYPES } from "@/lib/content";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/files";
import { planFor } from "@/lib/plans";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const user = await requireUser();
  const [codes, assets, storage, activity, scans, stats] = await Promise.all([
    db.qrCode.count({ where: { userId: user.id } }),
    db.asset.count({ where: { userId: user.id, deletedAt: null } }),
    db.assetVersion.aggregate({ where: { ready: true, asset: { userId: user.id } }, _sum: { size: true } }),
    db.auditLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6 }),
    db.scanEvent.count({ where: { qr: { userId: user.id } } }),
    analytics({ userId: user.id, days: 30 }),
  ]);
  return (
    <>
      <PageTitle title={`Welcome, ${user.name}`}><Link href="/dashboard/create" className="btn">Create QR code</Link></PageTitle>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="QR codes" value={codes} />
        <Stat label="Total scans" value={scans} />
        <Stat label="Stored assets" value={assets} />
        <Stat label={`Storage of ${formatBytes(planFor(user.plan).storageBytes)}`} value={formatBytes(storage._sum.size ?? 0)} />
      </div>
      <div className="card mt-4">
        <h2 className="mb-3 font-semibold">Scans, last 30 days</h2>
        <TrendChart series={stats.series} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Popular codes</h2>
          {stats.top.length === 0 && <p className="muted">No scans yet.</p>}
          <ul className="space-y-2 text-sm">
            {stats.top.map((c) => <li key={c.id} className="flex justify-between"><Link href={`/dashboard/codes/${c.id}`} className="truncate underline">{c.name}</Link><span>{c.n}</span></li>)}
          </ul>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Recent activity</h2>
          <ul className="space-y-2 text-sm">
            {activity.map((a) => <li key={a.id}>{a.action}{a.detail && `: ${a.detail}`}<span className="muted block">{a.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC</span></li>)}
          </ul>
        </div>
      </div>
      <div className="card mt-4">
        <h2 className="mb-3 font-semibold">Quick create</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(TYPES).map(([type, label]) => <Link key={type} href={`/dashboard/create?type=${type}`} className="btn-ghost">{label}</Link>)}
        </div>
      </div>
    </>
  );
}
