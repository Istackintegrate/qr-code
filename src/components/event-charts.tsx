"use client";

import { useEffect, useState } from "react";

/** Check-in times are real moments, so they are shown in the viewer's own time zone once the page is in the browser. */
function useLocalFormat(options: Intl.DateTimeFormatOptions) {
  const [local, setLocal] = useState(false);
  useEffect(() => setLocal(true), []);
  return (iso: string) => new Intl.DateTimeFormat("en-GB", { ...options, ...(local ? {} : { timeZone: "UTC" }) }).format(new Date(iso));
}

const CLOCK: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const DAY_AND_CLOCK: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };

export function LocalTime({ iso, withDay = false }: { iso: string; withDay?: boolean }) {
  const format = useLocalFormat(withDay ? DAY_AND_CLOCK : CLOCK);
  return <time dateTime={iso}>{format(iso)}</time>;
}

export function ProgressBar({ label, value, hint }: { label: string; value: number; hint: string }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-bold">{label}</span>
        <span className="muted tabular-nums">{hint}</span>
      </div>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-pale" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
        <div className="bg-brand-gradient h-full rounded-full transition-[width] duration-700" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

type Bar = { start: string; n: number };

/** Bars of people arriving over time. The busiest bar uses the brand gradient, the others the plain brand blue. */
export function ArrivalChart({ buckets, bucketMinutes, busiestStart }: { buckets: Bar[]; bucketMinutes: number; busiestStart: string | null }) {
  const format = useLocalFormat(bucketMinutes >= 1440 ? { day: "numeric", month: "short" } : DAY_AND_CLOCK);
  const clock = useLocalFormat(CLOCK);
  const max = Math.max(1, ...buckets.map((b) => b.n));
  const total = buckets.reduce((sum, b) => sum + b.n, 0);
  const every = bucketMinutes >= 1440 ? "day" : bucketMinutes >= 60 ? `${bucketMinutes / 60} hours` : `${bucketMinutes} minutes`;
  return (
    <figure>
      <div className="flex h-40 items-end gap-1" role="img" aria-label={`${total} check-ins, grouped by ${every}`}>
        {buckets.map((b) => (
          <div key={b.start} title={`${format(b.start)}: ${b.n} ${b.n === 1 ? "person" : "people"}`} className="flex h-full min-w-0 flex-1 items-end">
            <div
              className={`w-full rounded-t ${b.start === busiestStart ? "bg-brand-gradient" : "bg-brand"}`}
              style={{ height: b.n ? `${Math.max(4, (b.n / max) * 100)}%` : "2px", opacity: b.n ? 1 : 0.25 }}
            />
          </div>
        ))}
      </div>
      <figcaption className="muted mt-2 flex justify-between gap-3">
        <span>{(bucketMinutes >= 60 ? format : clock)(buckets[0].start)}</span>
        <span>Each bar is {every}</span>
        <span>{(bucketMinutes >= 60 ? format : clock)(buckets[buckets.length - 1].start)}</span>
      </figcaption>
    </figure>
  );
}

/** Registrations per day. Quiet days stay as thin lines so the shape of the sign-up period is honest. */
export function SignupChart({ series }: { series: { day: string; n: number }[] }) {
  const max = Math.max(1, ...series.map((p) => p.n));
  const total = series.reduce((sum, p) => sum + p.n, 0);
  return (
    <figure>
      <div className="flex h-28 items-end gap-px" role="img" aria-label={`${total} registrations over ${series.length} ${series.length === 1 ? "day" : "days"}`}>
        {series.map((p) => (
          <div key={p.day} title={`${p.day}: ${p.n} ${p.n === 1 ? "registration" : "registrations"}`} className="flex h-full min-w-0 flex-1 items-end">
            <div className="w-full rounded-t bg-electric" style={{ height: p.n ? `${Math.max(4, (p.n / max) * 100)}%` : "2px", opacity: p.n ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <figcaption className="muted mt-2 flex justify-between">
        <span>{series[0].day}</span>
        <span>{series[series.length - 1].day}</span>
      </figcaption>
    </figure>
  );
}
