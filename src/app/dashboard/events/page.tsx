import Link from "next/link";
import { createEvent } from "@/app/event-actions";
import { Empty, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatEventTime } from "@/lib/events";

export const metadata = { title: "Events and Passes" };

export default async function Events({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const user = await requireUser();
  const events = await db.event.findMany({
    where: { userId: user.id },
    orderBy: { startsAt: "desc" },
    include: { _count: { select: { registrations: true } } },
  });
  const checkedIn = await db.registration.groupBy({ by: ["eventId"], where: { event: { userId: user.id }, checkedInAt: { not: null } }, _count: true });
  const inCount = new Map(checkedIn.map((r) => [r.eventId, r._count]));
  return (
    <>
      <PageTitle title="Events and Passes" hint="Create an event, share its registration link, and scan each person's pass at the door." />
      <Notice {...await searchParams} />
      <form action={createEvent} className="card mb-6 grid gap-3 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">New event</h2>
        <label className="block sm:col-span-2"><span className="label">Title</span><input name="title" className="input" required maxLength={120} placeholder="Annual meetup" /></label>
        <label className="block"><span className="label">Date and time</span><input name="startsAt" type="datetime-local" className="input" required /></label>
        <label className="block"><span className="label">Capacity (empty = no limit)</span><input name="capacity" type="number" inputMode="numeric" min={1} max={10000} className="input" /></label>
        <label className="block sm:col-span-2"><span className="label">Location</span><input name="location" className="input" maxLength={200} placeholder="Venue and address" /></label>
        <label className="block sm:col-span-2"><span className="label">Description</span><textarea name="description" className="input min-h-24" maxLength={2000} /></label>
        <label className="flex items-center gap-2.5 text-sm font-medium sm:col-span-2"><input name="photoRequired" type="checkbox" defaultChecked className="size-5 accent-brand" /> Ask each person for a photo when they register</label>
        <div className="sm:col-span-2"><button className="btn">Create event and get link</button></div>
      </form>
      {events.length === 0 ? (
        <Empty title="No events yet">Create one above. You will get a link to share and a page to scan passes.</Empty>
      ) : (
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.id} className="card">
              <Link href={`/dashboard/events/${e.id}`} className="font-semibold underline">{e.title}</Link>
              <p className="muted">{formatEventTime(e.startsAt)}</p>
              <p className="muted">{e._count.registrations} registered{e.capacity ? ` of ${e.capacity}` : ""} · {inCount.get(e.id) ?? 0} checked in{e.closed ? " · registration closed" : ""}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
