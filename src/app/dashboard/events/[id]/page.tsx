import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEvent, removeRegistration, setEventClosed, swapRegistration, toggleCheckIn, updateCapacity } from "@/app/event-actions";
import { PhotoInput } from "@/components/photo-input";
import { AttendanceSection } from "@/components/event-attendance";
import { Notice, PageTitle, Stat } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEventStats } from "@/lib/event-service";
import { MAX_CAPACITY, formatEventTime, registrationState } from "@/lib/events";
import { qrSvg } from "@/lib/qr";
import { DEFAULT_STYLE } from "@/lib/qr-svg";
import { appUrl } from "@/lib/url";

export const metadata = { title: "Event" };
const LIST_LIMIT = 2000;

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, userId: user.id },
    include: { registrations: { orderBy: { createdAt: "desc" }, take: LIST_LIMIT } },
  });
  if (!event) notFound();
  const stats = await getEventStats(event.id, user.id);
  if (!stats) notFound();
  const { registered: total, checkedIn } = stats;
  const state = registrationState(event, total);
  const link = `${await appUrl()}/e/${event.slug}`;
  const svg = qrSvg(link, { ...DEFAULT_STYLE, ecc: "Q" });
  return (
    <>
      <PageTitle title={event.title} hint={`${formatEventTime(event.startsAt)}${event.location ? ` · ${event.location}` : ""}`}>
        <Link href="/dashboard/events" className="btn-ghost">All events</Link>
      </PageTitle>
      <Notice {...await searchParams} />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Registered" value={event.capacity ? `${total}/${event.capacity}` : total} />
        <Stat label="Checked in" value={checkedIn} />
        <Stat label="Not yet" value={stats.notYet} />
        <Stat label="Attendance" value={stats.attendanceRate === null ? "–" : `${stats.attendanceRate}%`} />
      </div>
      <AttendanceSection stats={stats} />
      <form action={updateCapacity} className="card mb-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={event.id} />
        <label className="min-w-48 flex-1">
          <span className="label">Number of people you expect (capacity)</span>
          <input key={event.capacity ?? "none"} name="capacity" type="number" inputMode="numeric" min={Math.max(total, 1)} max={MAX_CAPACITY} defaultValue={event.capacity ?? ""} placeholder="No limit" className="input" />
        </label>
        <button className="btn">Save capacity</button>
        <p className="muted w-full">{total} registered so far. Change this any time, up or down, but not below who has already registered. Leave it empty for no limit.</p>
      </form>
      <section className="card mb-4 grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <h2 className="font-semibold">Registration link</h2>
          <p className="muted">Share this link or print the QR code. Anyone who registers gets a pass with its own QR code.</p>
          <p className="select-all break-all rounded-xl bg-slate-100 px-3 py-2 font-mono text-sm">{link}</p>
          <p className="text-sm">Status: <strong>{{ open: "Open", closed: "Closed by you", full: "Full", ended: "Ended" }[state]}</strong></p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/dashboard/events/${event.id}/scan`} className="btn">Scan passes at the door</Link>
            <a href={`/api/events/${event.id}/export`} className="btn-ghost">Download list (CSV)</a>
            <form action={setEventClosed}>
              <input type="hidden" name="id" value={event.id} />
              <input type="hidden" name="closed" value={event.closed ? "0" : "1"} />
              <button className="btn-ghost">{event.closed ? "Reopen registration" : "Close registration"}</button>
            </form>
          </div>
        </div>
        <div className="mx-auto w-40 overflow-hidden rounded-xl border border-slate-200 [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="QR code for the registration link" dangerouslySetInnerHTML={{ __html: svg }} />
      </section>
      <section className="card mb-4">
        <h2 className="mb-3 font-semibold">People ({total})</h2>
        {event.registrations.length === 0 ? (
          <p className="muted">Nobody has registered yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {event.registrations.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="flex min-w-0 items-center gap-3">
                  {r.photoKey ? (
                    <a href={`/api/events/${event.id}/photo/${r.id}`} target="_blank" rel="noopener noreferrer" aria-label={`Open the photo of ${r.name}`} className="shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/events/${event.id}/photo/${r.id}`} alt={`Photo of ${r.name}`} loading="lazy" width={64} height={64} className="size-16 rounded-full border-2 border-line object-cover transition hover:scale-105" />
                    </a>
                  ) : (
                    <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-full bg-pale text-lg font-bold text-brand">{r.name.slice(0, 1).toUpperCase()}</span>
                  )}
                  <div className="min-w-0">
                  <p className="font-medium break-words">{r.name} {r.checkedInAt && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Checked in</span>}</p>
                  <p className="muted break-all">{r.email}{r.phone ? ` · ${r.phone}` : ""} · <span className="font-mono">{r.code}</span></p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <form action={toggleCheckIn}>
                    <input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="id" value={r.id} />
                    <button className="btn-ghost">{r.checkedInAt ? "Undo check-in" : "Check in"}</button>
                  </form>
                  <form action={removeRegistration}>
                    <input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="id" value={r.id} />
                    <button className="btn-danger" aria-label={`Remove ${r.name}`}>Remove</button>
                  </form>
                </div>
                {!r.checkedInAt && (
                  <details className="w-full rounded-xl bg-mist px-3 py-2">
                    <summary className="cursor-pointer text-sm font-semibold text-brand">Not coming? Send a representative instead</summary>
                    <form action={swapRegistration} className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="id" value={r.id} />
                      <label><span className="label">Representative&apos;s name</span><input name="name" className="input" required minLength={2} maxLength={100} /></label>
                      <label><span className="label">Email</span><input name="email" type="email" className="input" required maxLength={200} /></label>
                      <label><span className="label">Phone (optional)</span><input name="phone" type="tel" className="input" maxLength={30} /></label>
                      <div className="sm:col-span-3"><PhotoInput required={false} /></div>
                      <p className="muted sm:col-span-3">{r.name}&apos;s pass stops working and the new person gets a fresh pass. You will see the new pass link here.</p>
                      <button className="btn sm:col-span-3">Replace {r.name.split(" ")[0]}</button>
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        {total > LIST_LIMIT && <p className="muted mt-3">Showing the newest {LIST_LIMIT}. The CSV has everyone.</p>}
      </section>
      <form action={deleteEvent}>
        <input type="hidden" name="id" value={event.id} />
        <button className="btn-danger">Delete event and all registrations</button>
      </form>
    </>
  );
}
