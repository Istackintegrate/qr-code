import Link from "next/link";
import { toggleCode } from "@/app/actions";
import { Empty, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { TYPES, type QrType } from "@/lib/content";
import { db } from "@/lib/db";

export const metadata = { title: "My QR codes" };

export default async function Codes({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; ok?: string }> }) {
  const user = await requireUser();
  const { q = "", type = "", ok } = await searchParams;
  const codes = await db.qrCode.findMany({
    where: { userId: user.id, ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}), ...(type ? { type } : {}) },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { scans: true } } },
    take: 200,
  });
  const status = (c: (typeof codes)[number]) => (!c.active ? "Paused" : c.expiresAt && c.expiresAt <= new Date() ? "Expired" : "Active");
  return (
    <>
      <PageTitle title="My QR codes"><Link href="/dashboard/create" className="btn">Create QR code</Link></PageTitle>
      <Notice ok={ok} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search by name" aria-label="Search by name" className="input max-w-xs" />
        <select name="type" defaultValue={type} aria-label="Type" className="input max-w-xs">
          <option value="">All types</option>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-ghost">Filter</button>
      </form>
      {codes.length === 0 ? (
        <Empty title="No QR codes found">{q || type ? "Try a different search." : "Create your first code to see it here."}</Empty>
      ) : (
        <ul className="space-y-2">
          {codes.map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <Link href={`/dashboard/codes/${c.id}`} className="font-semibold hover:underline">{c.name}</Link>
                <p className="muted">{TYPES[c.type as QrType]} · {c._count.scans} scans · {status(c)}{c.passwordHash && " · Password"}</p>
              </div>
              <form action={toggleCode}>
                <input type="hidden" name="id" value={c.id} />
                <button className="btn-ghost">{c.active ? "Pause" : "Reactivate"}</button>
              </form>
              <Link href={`/dashboard/codes/${c.id}`} className="btn-ghost">Manage</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
