import { PasswordField } from "@/components/password-field";
import { notFound } from "next/navigation";
import { unlock } from "@/app/actions";
import { Logo, Notice } from "@/components/ui";
import type { Content } from "@/lib/content";
import { databaseReady } from "@/lib/db";
import { findCode, isUnlocked, unavailableReason } from "@/lib/scan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shared with you", robots: { index: false } };

function Details({ type, content }: { type: string; content: Content }) {
  if (type === "text") return <p className="whitespace-pre-wrap break-words">{content.text}</p>;
  if (type === "url") return <a className="btn w-full" href={content.url} rel="noopener noreferrer nofollow">Continue to link</a>;
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">{content.name}</h1>
      {(content.title || content.company) && <p className="muted">{[content.title, content.company].filter(Boolean).join(" · ")}</p>}
      {content.price && <p className="text-xl font-extrabold text-brand">{content.price}</p>}
      {content.about && <p className="whitespace-pre-wrap break-words">{content.about}</p>}
      {content.sku && <p className="muted">SKU {content.sku}</p>}
      {content.address && <p>{content.address}</p>}
      <div className="grid gap-2">
        {content.phone && <a className="btn-ghost" href={`tel:${content.phone.replace(/[^+\d]/g, "")}`}>Call {content.phone}</a>}
        {content.email && <a className="btn-ghost" href={`mailto:${content.email}`}>Email</a>}
        {content.website && <a className="btn-ghost" href={content.website} rel="noopener noreferrer nofollow">Visit website</a>}
      </div>
    </div>
  );
}

export default async function Scan({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const { slug } = await params;
  if (!databaseReady()) notFound();
  const code = await findCode(slug);
  if (!code) notFound();
  const reason = unavailableReason(code);
  const unlocked = !reason && (await isUnlocked(code));
  const content = code.content as Content;
  const version = code.asset?.versions[0];
  return (
    <main className="public-page mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-8">
      <div className="card">
        {reason ? (
          <p className="py-6 text-center">{reason}</p>
        ) : !unlocked ? (
          <form action={unlock} className="space-y-4">
            <h1 className="text-xl font-bold">Password required</h1>
            <Notice {...await searchParams} />
            <input type="hidden" name="slug" value={code.slug} />
            <PasswordField label="Password" name="password" required />
            <button className="btn w-full">Unlock</button>
          </form>
        ) : code.type === "file" && version ? (
          <div className="space-y-4">
            <h1 className="text-xl font-bold break-words">{code.asset!.name}</h1>
            {content.note && <p>{content.note}</p>}
            {version.mime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/s/${code.slug}/file`} alt={code.asset!.name} className="w-full rounded-xl" />
            )}
            {version.mime.startsWith("video/") && <video src={`/s/${code.slug}/file`} controls playsInline preload="metadata" className="w-full rounded-xl bg-black" />}
            <a className="btn-ghost w-full" href={`/s/${code.slug}/file`}>Open file</a>
            {code.allowDownload && <a className="btn w-full" href={`/s/${code.slug}/file?download=1`}>Download</a>}
          </div>
        ) : (
          <div className="space-y-4">
            <Details type={code.type} content={content} />
            {code.type === "contact" && <a className="btn w-full" href={`/s/${code.slug}/file`}>Save contact</a>}
          </div>
        )}
      </div>
      <div className="mt-auto text-center"><Logo /></div>
    </main>
  );
}
