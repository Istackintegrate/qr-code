import { notFound } from "next/navigation";
import { Logo } from "@/components/ui";
import { sha256 } from "@/lib/crypto";
import { databaseReady, db } from "@/lib/db";
import { formatEventTime } from "@/lib/events";
import { qrSvg } from "@/lib/qr";
import { DEFAULT_STYLE } from "@/lib/qr-svg";
import { appUrl } from "@/lib/url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your pass", robots: { index: false } };

export default async function Pass({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string }> }) {
  const { token } = await params;
  if (!databaseReady() || !/^[A-Za-z0-9_-]{32}$/.test(token)) notFound();
  const pass = await db.registration.findUnique({ where: { passHash: sha256(token) }, include: { event: true } });
  if (!pass) notFound();
  const svg = qrSvg(`${await appUrl()}/pass/${token}`, { ...DEFAULT_STYLE, ecc: "Q" });
  return (
    <main className="public-page mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-8">
      <div className="card space-y-4 text-center">
        {(await searchParams).new && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            You are registered. Save this page or take a screenshot: you will show the QR code at the door.
          </p>
        )}
        {pass.photoKey && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/pass/${token}/photo`} alt="Your photo" width={96} height={96} className="mx-auto size-24 rounded-full border-4 border-white object-cover shadow-soft" />
        )}
        <div>
          <p className="muted">Pass for</p>
          <h1 className="text-xl font-bold break-words">{pass.name}</h1>
        </div>
        <div className="mx-auto max-w-72 overflow-hidden rounded-xl border border-slate-200 [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="Your pass QR code" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="font-mono text-2xl font-bold tracking-widest">{pass.code}</p>
        <p className="muted">If the QR code will not scan, read this code to the person at the door.</p>
        <div className="border-t border-slate-200 pt-4 text-left">
          <p className="font-semibold break-words">{pass.event.title}</p>
          <p className="text-sm">{formatEventTime(pass.event.startsAt)}</p>
          {pass.event.location && <p className="muted break-words">{pass.event.location}</p>}
        </div>
        {pass.checkedInAt && <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium">Checked in. Welcome!</p>}
      </div>
      <div className="mt-auto text-center"><Logo /></div>
    </main>
  );
}
