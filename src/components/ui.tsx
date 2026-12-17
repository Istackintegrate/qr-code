import Link from "next/link";

export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className={`font-display inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={32} height={32} />
      QRVault
    </Link>
  );
}

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  const message = error || ok;
  if (!message) return null;
  return (
    <p role={error ? "alert" : "status"} className={`mb-4 rounded-xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
      {message.slice(0, 200)}
    </p>
  );
}

export function PageTitle({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {hint && <p className="muted mt-1">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card border-2 border-dashed border-line bg-white/60 py-12 text-center shadow-none">
      <p className="font-semibold">{title}</p>
      <div className="muted mt-2">{children}</div>
    </div>
  );
}

export function Field({ label, name, ...props }: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} className="input" {...props} />
    </label>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="muted">{label}</p>
      <p className="font-display mt-1 text-3xl font-extrabold text-brand tabular-nums">{value}</p>
    </div>
  );
}

export function TrendChart({ series }: { series: { day: string; n: number }[] }) {
  const max = Math.max(1, ...series.map((p) => p.n));
  return (
    <figure>
      <div className="flex h-44 items-end gap-px" role="img" aria-label={`Daily scans, peak ${Math.max(0, ...series.map((p) => p.n))}`}>
        {series.map((p) => (
          <div key={p.day} title={`${p.day}: ${p.n} scans`} className="flex h-full flex-1 items-end">
            <div className="w-full rounded-t bg-brand" style={{ height: p.n ? `${Math.max(3, (p.n / max) * 100)}%` : "1px" }} />
          </div>
        ))}
      </div>
      <figcaption className="muted mt-2 flex justify-between">
        <span>{series[0]?.day}</span>
        <span>{series.at(-1)?.day}</span>
      </figcaption>
    </figure>
  );
}

export function Bars({ title, rows }: { title: string; rows: { label: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="card">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {rows.length === 0 && <p className="muted">No data in this period.</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="truncate">{r.label}</span>
              <span className="tabular-nums">{r.n}</span>
            </div>
            <div className="mt-1 h-1.5 rounded bg-slate-100">
              <div className="h-full rounded bg-brand" style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
