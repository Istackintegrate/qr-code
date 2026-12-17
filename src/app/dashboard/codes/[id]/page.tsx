import { PasswordField } from "@/components/password-field";
import Link from "next/link";
import { notFound } from "next/navigation";
import { changeDestination, changeSettings, deleteCode, toggleCode } from "@/app/actions";
import { ContentFields } from "@/components/content-fields";
import { Designer } from "@/components/designer";
import { Field, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { TYPES, type Content, type QrType } from "@/lib/content";
import { db } from "@/lib/db";
import { cleanStyle } from "@/lib/qr-svg";
import { appUrl } from "@/lib/url";

export const metadata = { title: "Manage QR code" };

export default async function Code({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const code = await db.qrCode.findFirst({
    where: { id, userId: user.id },
    include: { history: { orderBy: { createdAt: "desc" }, take: 5 }, _count: { select: { scans: true } } },
  });
  if (!code) notFound();
  const [assets, campaigns, base] = await Promise.all([
    db.asset.findMany({ where: { userId: user.id, deletedAt: null, versions: { some: { ready: true } } } }),
    db.campaign.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    appUrl(),
  ]);
  const hidden = <input type="hidden" name="id" value={code.id} />;
  return (
    <>
      <PageTitle title={code.name} hint={`${TYPES[code.type as QrType]} · ${code._count.scans} scans · ${code.active ? "Active" : "Paused"}`}>
        <div className="flex gap-2">
          <Link className="btn-ghost" href={`/dashboard/analytics?qr=${code.id}`}>Analytics</Link>
          <a className="btn-ghost" href={`/r/${code.slug}`} target="_blank">Open</a>
          <form action={toggleCode}>{hidden}<button className="btn-ghost">{code.active ? "Pause" : "Reactivate"}</button></form>
        </div>
      </PageTitle>
      <Notice {...await searchParams} />
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
        <Designer id={code.id} url={`${base}/r/${code.slug}`} name={code.name} initial={cleanStyle(code.style)} />
        <div className="space-y-4">
          <form key={code.updatedAt.getTime()} action={changeDestination} className="card space-y-4">
            <h2 className="font-semibold">Destination</h2>
            {hidden}
            <ContentFields type={code.type} value={code.content as Content} assets={assets} assetId={code.assetId} />
            <button className="btn">Update destination</button>
          </form>
          <form action={changeSettings} className="card space-y-4">
            <h2 className="font-semibold">Settings and access</h2>
            {hidden}
            <Field label="Name" name="name" defaultValue={code.name} />
            <Field label="Expires after (UTC)" name="expiresAt" type="date" defaultValue={code.expiresAt?.toISOString().slice(0, 10)} />
            <PasswordField label={code.passwordHash ? "New access password" : "Access password (optional)"} name="password" autoComplete="new-password" />
            {code.passwordHash && <label className="flex gap-2 text-sm"><input type="checkbox" name="removePassword" /> Remove password protection</label>}
            {code.type === "file" && <label className="flex gap-2 text-sm"><input type="checkbox" name="allowDownload" defaultChecked={code.allowDownload} /> Show a download button</label>}
            {code.type !== "file" && <input type="hidden" name="allowDownload" value="on" />}
            <label className="block">
              <span className="label">Campaign</span>
              <select name="campaignId" defaultValue={code.campaignId ?? ""} className="input">
                <option value="">None</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <button className="btn">Save settings</button>
          </form>
          <div className="card">
            <h2 className="mb-2 font-semibold">Destination history</h2>
            <ul className="space-y-1 text-sm">
              {code.history.map((h) => <li key={h.id} className="break-all"><span className="muted">{h.createdAt.toISOString().slice(0, 16).replace("T", " ")} · </span>{Object.values(h.content as Content).filter(Boolean)[0] ?? "File"}</li>)}
            </ul>
          </div>
          <form action={deleteCode} className="card space-y-3">
            <h2 className="font-semibold">Delete this code</h2>
            {hidden}
            <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" required /> Printed copies will stop working, and its scan history is erased.</label>
            <button className="btn-danger">Delete permanently</button>
          </form>
        </div>
      </div>
    </>
  );
}
