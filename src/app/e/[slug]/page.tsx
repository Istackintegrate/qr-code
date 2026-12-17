import { notFound } from "next/navigation";
import { registerForEvent } from "@/app/event-actions";
import { PhotoInput } from "@/components/photo-input";
import { Field, Logo, Notice } from "@/components/ui";
import { databaseReady, db } from "@/lib/db";
import { formatEventTime, registrationState } from "@/lib/events";

export const dynamic = "force-dynamic";
export const metadata = { title: "Register", robots: { index: false } };

const CLOSED = { closed: "Registration for this event is closed.", full: "This event is full.", ended: "This event has already taken place." } as const;

export default async function Register({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const { slug } = await params;
  if (!databaseReady()) notFound();
  const event = await db.event.findUnique({ where: { slug }, include: { _count: { select: { registrations: true } } } });
  if (!event) notFound();
  const state = registrationState(event, event._count.registrations);
  const left = event.capacity === null ? null : Math.max(event.capacity - event._count.registrations, 0);
  return (
    <main className="public-page mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-8">
      <div className="card space-y-4">
        <div>
          <h1 className="text-2xl font-bold break-words">{event.title}</h1>
          <p className="mt-1 font-bold text-brand">{formatEventTime(event.startsAt)}</p>
          {event.location && <p className="muted mt-1 break-words">{event.location}</p>}
        </div>
        {event.description && <p className="whitespace-pre-wrap break-words text-sm">{event.description}</p>}
        {state === "open" ? (
          <form action={registerForEvent} className="space-y-4 border-t border-slate-200 pt-4">
            <h2 className="font-semibold">Register to get your pass</h2>
            <Notice error={(await searchParams).error} />
            <input type="hidden" name="slug" value={event.slug} />
            <Field label="Full name" name="name" autoComplete="name" required maxLength={100} />
            <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={200} />
            <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={30} />
            <PhotoInput required={event.photoRequired} />
            <button className="btn w-full">Get my pass</button>
            {left !== null && <p className="muted text-center">{left} {left === 1 ? "place" : "places"} left</p>}
            <p className="muted text-center">Your details go only to the organiser of this event.</p>
          </form>
        ) : (
          <p className="rounded-xl bg-slate-100 px-4 py-3 text-center font-medium">{CLOSED[state]}</p>
        )}
      </div>
      <div className="mt-auto text-center"><Logo /></div>
    </main>
  );
}
