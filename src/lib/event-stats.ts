/**
 * Attendance numbers for one event. Pure functions: no database, so every rule here is unit-tested.
 *
 * Time zones: an event's start time is a clock time the organiser typed (stored as if it were UTC and shown exactly as typed),
 * while registration and check-in times are real moments. The two cannot be compared, so nothing here measures
 * "late" or "early" against the start time. Check-ins are grouped by when they happened instead.
 */

export type StatRegistration = { createdAt: Date; checkedInAt: Date | null };
export type CountBucket = { start: Date; n: number };
export type DayCount = { day: string; n: number };

export type EventStats = {
  registered: number;
  checkedIn: number;
  notYet: number;
  /** Share of registered people who have checked in, 0 to 100 with one decimal. Null until someone registers. */
  attendanceRate: number | null;
  capacity: number | null;
  /** Share of the capacity that is registered, 0 to 100 with one decimal. Null when there is no limit. */
  capacityUsed: number | null;
  firstCheckInAt: Date | null;
  lastCheckInAt: Date | null;
  arrivals: { bucketMinutes: number; buckets: CountBucket[] };
  busiest: CountBucket | null;
  signups: DayCount[];
};

const BUCKET_CHOICES = [5, 10, 15, 30, 60, 180, 1440];
const MAX_BUCKETS = 24;
const MAX_SIGNUP_DAYS = 60;
const MINUTE = 60_000;
const DAY = 86_400_000;

const percent = (part: number, whole: number) => Math.round((part / whole) * 1000) / 10;

/** Smallest and largest of a non-empty list. A loop, because spreading a huge list into Math.min can overflow the stack. */
function range(values: number[]): { min: number; max: number } {
  let min = values[0];
  let max = values[0];
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

/** The smallest bucket size that keeps the chart to at most 24 bars. */
export function pickBucketMinutes(spanMs: number): number {
  for (const minutes of BUCKET_CHOICES) {
    if (Math.floor(spanMs / (minutes * MINUTE)) + 1 <= MAX_BUCKETS) return minutes;
  }
  return BUCKET_CHOICES[BUCKET_CHOICES.length - 1];
}

/** Counts moments into equal time buckets from the first to the last, including empty ones in between. */
export function bucketTimes(times: Date[]): { bucketMinutes: number; buckets: CountBucket[] } {
  if (times.length === 0) return { bucketMinutes: BUCKET_CHOICES[0], buckets: [] };
  const stamps = times.map((t) => t.getTime());
  const { min: first, max: last } = range(stamps);
  const bucketMinutes = pickBucketMinutes(last - first);
  const size = bucketMinutes * MINUTE;
  const origin = Math.floor(first / size) * size;
  const count = Math.floor((last - origin) / size) + 1;
  const counts = new Array<number>(count).fill(0);
  for (const stamp of stamps) counts[Math.floor((stamp - origin) / size)]++;
  return { bucketMinutes, buckets: counts.map((n, i) => ({ start: new Date(origin + i * size), n })) };
}

/** The bucket with the most people. On a tie the earliest one wins. */
export function busiestBucket(buckets: CountBucket[]): CountBucket | null {
  let best: CountBucket | null = null;
  for (const bucket of buckets) if (bucket.n > 0 && (!best || bucket.n > best.n)) best = bucket;
  return best;
}

/** Registrations per UTC day from the first to the last day, with quiet days as zero. Only the latest 60 days are kept. */
export function signupsByDay(times: Date[]): DayCount[] {
  if (times.length === 0) return [];
  const days = new Map<number, number>();
  for (const t of times) {
    const day = Math.floor(t.getTime() / DAY);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  const { min, max: last } = range([...days.keys()]);
  const first = Math.max(min, last - (MAX_SIGNUP_DAYS - 1));
  const series: DayCount[] = [];
  for (let day = first; day <= last; day++) series.push({ day: new Date(day * DAY).toISOString().slice(0, 10), n: days.get(day) ?? 0 });
  return series;
}

export function computeEventStats(registrations: StatRegistration[], capacity: number | null): EventStats {
  const registered = registrations.length;
  const checkInTimes = registrations.flatMap((r) => (r.checkedInAt ? [r.checkedInAt] : []));
  const checkedIn = checkInTimes.length;
  const stamps = checkInTimes.map((t) => t.getTime());
  const span = checkedIn ? range(stamps) : null;
  const arrivals = bucketTimes(checkInTimes);
  return {
    registered,
    checkedIn,
    notYet: registered - checkedIn,
    attendanceRate: registered > 0 ? percent(checkedIn, registered) : null,
    capacity,
    capacityUsed: capacity && capacity > 0 ? Math.min(100, percent(registered, capacity)) : null,
    firstCheckInAt: span ? new Date(span.min) : null,
    lastCheckInAt: span ? new Date(span.max) : null,
    arrivals,
    busiest: busiestBucket(arrivals.buckets),
    signups: signupsByDay(registrations.map((r) => r.createdAt)),
  };
}
