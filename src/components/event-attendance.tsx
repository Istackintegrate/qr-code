import type { EventStats } from "@/lib/event-stats";
import { ArrivalChart, LocalTime, ProgressBar, SignupChart } from "./event-charts";

/** The organiser's attendance panel on an event page: progress, arrival times and sign-ups. */
export function AttendanceSection({ stats }: { stats: EventStats }) {
  const { registered: total, checkedIn } = stats;
  return (
    <section className="card mb-4 space-y-5" aria-labelledby="attendance-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="attendance-heading" className="font-semibold">Attendance</h2>
        <p className="muted">{checkedIn === 0 ? "No one has checked in yet" : `${checkedIn} of ${total} registered ${total === 1 ? "person has" : "people have"} arrived`}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <ProgressBar label="Checked in" value={stats.attendanceRate ?? 0} hint={total ? `${checkedIn} of ${total}` : "No registrations yet"} />
        {stats.capacityUsed !== null && stats.capacity !== null && <ProgressBar label="Seats taken" value={stats.capacityUsed} hint={`${total} of ${stats.capacity}`} />}
      </div>
      {checkedIn > 0 && stats.firstCheckInAt && stats.lastCheckInAt ? (
        <>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl bg-pale px-4 py-3">
              <dt className="muted">First arrival</dt>
              <dd className="font-display text-lg font-extrabold text-brand"><LocalTime iso={stats.firstCheckInAt.toISOString()} withDay /></dd>
            </div>
            <div className="rounded-xl bg-pale px-4 py-3">
              <dt className="muted">Latest arrival</dt>
              <dd className="font-display text-lg font-extrabold text-brand"><LocalTime iso={stats.lastCheckInAt.toISOString()} withDay /></dd>
            </div>
            {stats.busiest && (
              <div className="rounded-xl bg-pale px-4 py-3">
                <dt className="muted">Busiest time</dt>
                <dd className="font-display text-lg font-extrabold text-brand">
                  <LocalTime iso={stats.busiest.start.toISOString()} withDay={stats.arrivals.bucketMinutes >= 1440} />
                  <span className="muted ml-2 font-normal">{stats.busiest.n} {stats.busiest.n === 1 ? "person" : "people"}</span>
                </dd>
              </div>
            )}
          </dl>
          <div>
            <h3 className="mb-2 text-sm font-bold">Arrivals</h3>
            <ArrivalChart
              bucketMinutes={stats.arrivals.bucketMinutes}
              busiestStart={stats.busiest?.start.toISOString() ?? null}
              buckets={stats.arrivals.buckets.map((b) => ({ start: b.start.toISOString(), n: b.n }))}
            />
          </div>
        </>
      ) : (
        <p className="muted rounded-xl border-2 border-dashed border-line px-4 py-6 text-center">The arrivals chart appears as soon as the first person is checked in at the door.</p>
      )}
      {stats.signups.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold">Registrations per day</h3>
          <SignupChart series={stats.signups} />
        </div>
      )}
      <p className="muted">Times are shown in your own time zone. Registration days are counted in UTC.</p>
    </section>
  );
}
