import Link from "next/link";
import { saveCampaign } from "@/app/actions";
import { Bars, Empty, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Campaigns" };

export default async function Campaigns() {
  const user = await requireUser();
  const campaigns = await db.campaign.findMany({
    where: { userId: user.id },
    include: { codes: { include: { _count: { select: { scans: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  const total = (c: (typeof campaigns)[number]) => c.codes.reduce((sum, q) => sum + q._count.scans, 0);
  return (
    <>
      <PageTitle title="Campaigns" hint="Assign codes to a campaign from each code's settings." />
      <form action={saveCampaign} className="card mb-4 flex flex-wrap gap-2">
        <input name="name" className="input max-w-xs" placeholder="Campaign name" aria-label="Campaign name" required />
        <input name="description" className="input max-w-sm" placeholder="Description" aria-label="Description" />
        <button className="btn">Create campaign</button>
      </form>
      {campaigns.length === 0 ? (
        <Empty title="No campaigns yet" />
      ) : (
        <div className="space-y-3">
          <Bars title="All-time scans by campaign" rows={campaigns.map((c) => ({ label: c.name, n: total(c) }))} />
          {campaigns.map((c) => (
            <section key={c.id} className="card space-y-3">
              <div>
                <h2 className="font-semibold">{c.name}</h2>
                <p className="muted">{c.description}</p>
                <p className="muted">{c.codes.length} codes · {total(c)} scans</p>
              </div>
              <ul className="text-sm">
                {c.codes.map((q) => <li key={q.id} className="flex justify-between"><Link className="underline" href={`/dashboard/codes/${q.id}`}>{q.name}</Link><span>{q._count.scans}</span></li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Link className="btn-ghost" href={`/dashboard/analytics?campaign=${c.id}`}>Analytics</Link>
                <a className="btn-ghost" href={`/api/export?campaign=${c.id}&days=365`}>Export CSV</a>
                <form action={saveCampaign}><input type="hidden" name="intent" value="delete" /><input type="hidden" name="id" value={c.id} /><button className="btn-danger">Delete campaign</button></form>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
