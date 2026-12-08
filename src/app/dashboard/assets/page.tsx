import Link from "next/link";
import { editAsset } from "@/app/actions";
import { Empty, PageTitle } from "@/components/ui";
import { Uploader } from "@/components/uploader";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/files";
import { planFor } from "@/lib/plans";
import { storageReady } from "@/lib/storage";

export const metadata = { title: "Asset library" };

export default async function Assets({ searchParams }: { searchParams: Promise<{ q?: string; trash?: string }> }) {
  const user = await requireUser();
  const { q = "", trash } = await searchParams;
  const [assets, used] = await Promise.all([
    db.asset.findMany({
      where: {
        userId: user.id,
        deletedAt: trash ? { not: null } : null,
        versions: { some: { ready: true } },
        ...(q
          ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { description: { contains: q, mode: "insensitive" as const } }, { folder: { contains: q, mode: "insensitive" as const } }] }
          : {}),
      },
      include: { versions: { where: { ready: true }, orderBy: { number: "desc" } }, _count: { select: { codes: true } } },
      orderBy: [{ folder: "asc" }, { createdAt: "desc" }],
    }),
    db.assetVersion.aggregate({ where: { ready: true, asset: { userId: user.id } }, _sum: { size: true } }),
  ]);
  return (
    <>
      <PageTitle title="Asset library" hint={`${formatBytes(used._sum.size ?? 0)} of ${formatBytes(planFor(user.plan).storageBytes)} used, including old versions`}>
        <Link className="btn-ghost" href={trash ? "/dashboard/assets" : "/dashboard/assets?trash=1"}>{trash ? "Back to library" : "Trash"}</Link>
      </PageTitle>
      {!trash && (
        <div className="card mb-4">
          {storageReady() ? <Uploader /> : <p className="muted">File storage is not configured yet. Add the S3 or R2 environment variables to enable uploads.</p>}
        </div>
      )}
      <form className="mb-4 flex gap-2">
        {trash && <input type="hidden" name="trash" value="1" />}
        <input name="q" defaultValue={q} placeholder="Search name, description or folder" aria-label="Search assets" className="input max-w-sm" />
        <button className="btn-ghost">Search</button>
      </form>
      {assets.length === 0 ? (
        <Empty title={trash ? "Trash is empty" : "No files found"} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {assets.map((a) => {
            const v = a.versions[0];
            return (
              <li key={a.id} className="card space-y-3">
                <div className="flex items-start gap-3">
                  {v.mime.startsWith("image/") && !trash && storageReady() ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/assets/${a.id}`} alt="" className="size-16 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-16 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold uppercase">{v.key.split(".").pop()}</span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.name}</p>
                    <p className="muted">{formatBytes(v.size)} · version {v.number} · {a._count.codes} QR codes{a.folder && ` · ${a.folder}`}</p>
                    <p className="muted">{a.description}</p>
                  </div>
                </div>
                {trash ? (
                  <div className="flex gap-2">
                    <form action={editAsset}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="intent" value="restore" /><button className="btn-ghost">Restore</button></form>
                    <details><summary className="btn-danger">Delete forever</summary><form action={editAsset} className="mt-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="intent" value="purge" /><button className="btn-danger">Confirm permanent deletion</button></form></details>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <a className="btn-ghost" href={`/api/assets/${a.id}`} target="_blank">View</a>
                      <form action={editAsset}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="intent" value="trash" /><button className="btn-danger">Move to trash</button></form>
                    </div>
                    <details>
                      <summary className="muted cursor-pointer">Edit details, replace file, history</summary>
                      <form action={editAsset} className="mt-3 space-y-2">
                        <input type="hidden" name="id" value={a.id} />
                        <input name="name" defaultValue={a.name} aria-label="Name" className="input" required />
                        <input name="description" defaultValue={a.description} placeholder="Description" aria-label="Description" className="input" />
                        <input name="folder" defaultValue={a.folder} placeholder="Folder" aria-label="Folder" className="input" />
                        <button className="btn-ghost">Save</button>
                      </form>
                      {storageReady() && <div className="mt-3"><Uploader assetId={a.id} label="Replace with a new version" /></div>}
                      <ul className="muted mt-2">
                        {a.versions.map((x) => <li key={x.id}><a className="underline" href={`/api/assets/${a.id}?v=${x.number}`} target="_blank">Version {x.number}</a> · {x.createdAt.toISOString().slice(0, 10)}</li>)}
                      </ul>
                    </details>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
