import { newCode } from "@/app/actions";
import { Choices } from "@/components/choices";
import { ContentFields } from "@/components/content-fields";
import { Field, Notice, PageTitle } from "@/components/ui";
import { Uploader } from "@/components/uploader";
import { requireUser } from "@/lib/auth";
import { findChoice, mimesFor } from "@/lib/choices";
import { db } from "@/lib/db";
import { storageReady } from "@/lib/storage";

export const metadata = { title: "Create QR code" };

export default async function Create({ searchParams }: { searchParams: Promise<{ choice?: string; type?: string; asset?: string; error?: string }> }) {
  const user = await requireUser();
  const query = await searchParams;
  // `type` is what the form's error redirect sends back.
  const choice = findChoice(query.choice) ?? findChoice(query.type === "file" ? "document" : query.type === "url" ? "website" : query.type);
  const isFile = choice?.type === "file";
  const group = isFile && query.choice ? choice.id : undefined;
  const assets = isFile
    ? await db.asset.findMany({
        where: { userId: user.id, deletedAt: null, versions: { some: { ready: true, mime: { in: mimesFor(group) } } } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const uploads = storageReady();

  return (
    <>
      <PageTitle title="Create QR code" hint="Choose what people should get when they scan. You can change it later without reprinting." />
      <Notice error={query.error} />
      <Choices selected={choice?.id} />
      {choice && (
        <div id="details" className="mt-5 max-w-xl scroll-mt-24 space-y-4">
          {isFile && (
            <div className="card">
              <h2 className="mb-3 font-semibold">1. {choice.label}</h2>
              {uploads ? (
                <Uploader group={group} next={`/dashboard/create?choice=${choice.id}&asset=`} label="Choose a file from your device" />
              ) : (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  File uploads are not switched on yet because file storage is not connected. Links, text, contact, business and product codes work now.
                </p>
              )}
            </div>
          )}
          {(!isFile || assets.length > 0) && (
            <form key={`${choice.id}-${query.asset ?? ""}`} action={newCode} className="card space-y-4">
              <h2 className="font-semibold">{isFile ? "2. Create the QR code" : choice.label}</h2>
              <input type="hidden" name="type" value={choice.type} />
              <Field label="Name (only you see this)" name="label" maxLength={120} />
              <ContentFields type={choice.type} assets={assets} assetId={query.asset} />
              <button className="btn w-full">Generate QR code</button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
