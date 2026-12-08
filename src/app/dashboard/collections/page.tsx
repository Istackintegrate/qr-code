import { saveCollection } from "@/app/actions";
import { Empty, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/url";

export const metadata = { title: "Collections" };

function Hidden({ id, intent, qrId }: { id: string; intent: string; qrId?: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="intent" value={intent} />
      {qrId && <input type="hidden" name="qrId" value={qrId} />}
    </>
  );
}

export default async function Collections() {
  const user = await requireUser();
  const [collections, codes, base] = await Promise.all([
    db.collection.findMany({ where: { userId: user.id }, include: { items: { include: { qr: true } } }, orderBy: { createdAt: "desc" } }),
    db.qrCode.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    appUrl(),
  ]);
  return (
    <>
      <PageTitle title="Collections" hint="Group codes and share a collection with a private link." />
      <form action={saveCollection} className="card mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="intent" value="create" />
        <input name="name" className="input max-w-xs" placeholder="Collection name" aria-label="Collection name" required />
        <input name="description" className="input max-w-sm" placeholder="Description" aria-label="Description" />
        <button className="btn">Create collection</button>
      </form>
      {collections.length === 0 && <Empty title="No collections yet" />}
      <div className="space-y-3">
        {collections.map((c) => (
          <section key={c.id} className="card space-y-3">
            <div>
              <h2 className="font-semibold">{c.name}</h2>
              <p className="muted">{c.description}</p>
              {c.shareSlug && <p className="muted break-all">Anyone with this link can view: <a className="underline" href={`/c/${c.shareSlug}`}>{base}/c/{c.shareSlug}</a></p>}
            </div>
            <ul className="space-y-1 text-sm">
              {c.items.map((i) => (
                <li key={i.qrId} className="flex justify-between gap-2">
                  <a className="truncate underline" href={`/dashboard/codes/${i.qrId}`}>{i.qr.name}</a>
                  <form action={saveCollection}><Hidden id={c.id} intent="remove" qrId={i.qrId} /><button className="muted cursor-pointer underline">Remove</button></form>
                </li>
              ))}
            </ul>
            <form action={saveCollection} className="flex gap-2">
              <Hidden id={c.id} intent="add" />
              <select name="qrId" className="input max-w-xs" aria-label="QR code to add" required>
                <option value="">Add a QR code…</option>
                {codes.filter((q) => !c.items.some((i) => i.qrId === q.id)).map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
              </select>
              <button className="btn-ghost">Add</button>
            </form>
            <div className="flex gap-2">
              <form action={saveCollection}><Hidden id={c.id} intent="share" /><button className="btn-ghost">{c.shareSlug ? "Stop sharing" : "Create share link"}</button></form>
              <form action={saveCollection}><Hidden id={c.id} intent="delete" /><button className="btn-danger">Delete collection</button></form>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
