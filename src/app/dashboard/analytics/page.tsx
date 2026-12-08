import Link from "next/link";
import { Bars, PageTitle, Stat, TrendChart } from "@/components/ui";
import { analytics, rangeDays } from "@/lib/analytics";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Analytics" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string; qr?: string; campaign?: string }> }) {
  const user = await requireUser();
  const { days: raw, qr, campaign } = await searchParams;
  const days = rangeDays(raw);
  const data = await analytics({ userId: user.id, days, qrId: qr, campaignId: campaign });
  const query = (n: number) => new URLSearchParams({ days: String(n), ...(qr ? { qr } : {}), ...(campaign ? { campaign } : {}) }).toString();
  return (
    <>
      <PageTitle title="Analytics" hint={qr ? "One QR code" : campaign ? "One campaign" : "All your QR codes"}>
        <div className="flex flex-wrap gap-2">
          {[7, 30, 90, 365].map((n) => <Link key={n} href={`?${query(n)}`} className={n === days ? "btn" : "btn-ghost"}>{n} days</Link>)}
          <a className="btn-ghost" href={`/api/export?${query(days)}`}>Export CSV</a>
        </div>
      </PageTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Scans" value={data.total} />
        <Stat label="Estimated unique daily visitors" value={data.unique} />
      </div>
      <div className="card mt-4"><TrendChart series={data.series} /></div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Bars title="Top codes" rows={data.top.map((c) => ({ label: c.name, n: c.n }))} />
        <Bars title="Devices" rows={data.devices} />
        <Bars title="Browsers" rows={data.browsers} />
        <Bars title="Countries" rows={data.countries} />
        <Bars title="Referrers" rows={data.referrers} />
      </div>
    </>
  );
}
