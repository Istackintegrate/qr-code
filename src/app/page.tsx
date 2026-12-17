import { BarChart3, CheckCircle2, FolderLock, Lock, Palette, PlusCircle, RefreshCw, Share2, Code2, Ticket, ScanLine } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { qrSvg } from "@/lib/qr";
import { DEFAULT_STYLE } from "@/lib/qr-svg";

const features = [
  [RefreshCw, "Dynamic destinations", "Change where a code points without reprinting it. Pause it or give it an expiry date."],
  [Ticket, "Events and passes", "Share a registration link. Every guest gets a pass with a QR code and their photo, and you check them in at the door."],
  [FolderLock, "Private file sharing", "Share images and documents through short-lived signed links, never public bucket URLs."],
  [BarChart3, "Honest analytics", "Scans, estimated unique visitors, devices and countries. No IP addresses are stored."],
  [Palette, "Your design", "Colours, patterns, logo and label, exported as SVG, PNG or print-ready PDF."],
  [Lock, "Access control", "Protect any code with a password and decide whether files can be downloaded."],
] as const;

const steps = [
  [PlusCircle, "Create", "Pick what to share: a link, a file, a contact, a product page or an event, then style the code."],
  [Share2, "Share", "Print it or send it. Change the destination later and every printed copy follows."],
  [ScanLine, "Measure and check in", "Watch scans come in, or scan event passes at the door and see who just arrived."],
] as const;

const siteUrl = () =>
  process.env.APP_URL?.replace(/\/+$/, "") ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://qrvault-nine.vercel.app");

const d = (seconds: number) => ({ "--d": `${seconds}s` }) as React.CSSProperties;

export default function Home() {
  const svg = qrSvg(siteUrl(), { ...DEFAULT_STYLE, ecc: "Q", fg: "#142d65" });
  return (
    <main>
      <section className="bg-brand-gradient hero-shift relative overflow-hidden text-white">
        <div aria-hidden className="drift pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden className="drift pointer-events-none absolute bottom-10 -left-24 size-80 rounded-full bg-violet/40 blur-3xl [animation-direction:alternate-reverse]" />
        <nav className="anim-rise relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5" aria-label="Main">
          <Logo light />
          <div className="flex items-center gap-2 text-sm font-bold sm:gap-3">
            <Link href="/docs" className="rounded-xl px-3 py-2 hover:bg-white/10">API</Link>
            <Link href="/login" className="rounded-full border-2 border-white/85 px-5 py-2 hover:bg-white/10">Log in</Link>
            <Link href="/register" className="hidden rounded-full bg-sun px-5 py-2.5 font-extrabold text-ink shadow-[0_10px_22px_-12px_rgba(20,45,101,0.6)] hover:brightness-95 sm:inline-flex">Get started</Link>
          </div>
        </nav>
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-44 lg:grid-cols-[1.1fr_0.9fr] lg:pt-20 lg:pb-48">
          <div>
            <span className="chip anim-rise" style={d(0.1)}>Smart QR codes and digital passes</span>
            <h1 className="mt-6 text-5xl leading-[0.98] tracking-[-0.045em] sm:text-7xl">
              <span className="anim-rise block" style={d(0.2)}>Your digital world,</span>
              <span className="anim-rise block text-sun" style={d(0.4)}>one scan away.</span>
            </h1>
            <p className="anim-rise mt-6 max-w-lg text-lg leading-relaxed text-white/90" style={d(0.6)}>QRVault turns links, files, contacts and event registrations into QR codes you can update, measure and scan, all from one place.</p>
            <div className="anim-rise mt-9 flex flex-wrap gap-3" style={d(0.75)}>
              <Link href="/register" className="btn-sun cta-ping">Create your free account</Link>
              <Link href="/login" className="btn-light">Log in</Link>
            </div>
            <p className="anim-rise mt-4 text-sm text-white/80" style={d(0.9)}>Free plan: 50 codes and 100 MB of private storage.</p>
          </div>
          <div className="anim-pop relative mx-auto w-full max-w-sm" style={d(0.35)} aria-hidden>
            <div className="absolute -inset-6 rounded-[44px] bg-white/10 blur-2xl" />
            <div className="float relative rounded-[30px] bg-white p-6 text-ink shadow-lift" style={{ "--r": "2deg", "--t": "7s" } as React.CSSProperties}>
              <div className="flex items-center justify-between text-xs font-extrabold tracking-wide uppercase">
                <span className="rounded-full bg-pale px-3 py-1 text-brand">Dynamic QR</span>
                <span className="text-grey">Live</span>
              </div>
              <div className="relative mx-auto mt-5 w-full max-w-60 overflow-hidden rounded-2xl border border-line p-2">
                <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
                <div className="scanline pointer-events-none absolute inset-x-2 h-1 rounded-full bg-gradient-to-r from-transparent via-electric to-transparent shadow-[0_0_18px_4px_rgba(8,117,249,0.55)]" />
              </div>
              <p className="font-display mt-5 text-center text-lg font-extrabold">Scan to open QRVault</p>
            </div>
            <div className="float absolute -top-11 -left-3 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-ink shadow-lift sm:-left-8" style={{ "--r": "-3deg", "--t": "5.5s", "--d": "0.4s" } as React.CSSProperties}>
              <span className="flex size-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 size={20} /></span>
              <span className="text-sm leading-tight font-extrabold">Pass checked in<br /><span className="text-xs font-medium text-grey">Welcome!</span></span>
            </div>
            <div className="float absolute -right-2 -bottom-7 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-ink shadow-lift sm:-right-8" style={{ "--r": "3deg", "--t": "6.5s", "--d": "1.1s" } as React.CSSProperties}>
              <span className="flex size-9 items-center justify-center rounded-full bg-pale text-brand"><Lock size={18} /></span>
              <span className="text-sm leading-tight font-extrabold">Private link<br /><span className="text-xs font-medium text-grey">Expires in 5 min</span></span>
            </div>
          </div>
        </div>
        <svg aria-hidden viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 block h-20 w-full text-white sm:h-28">
          <path fill="currentColor" d="M0 64c120 36 240 52 360 40s240-60 360-70 240 14 360 38 240 22 360-8v56H0z" />
        </svg>
      </section>

      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <p className="reveal text-sm font-extrabold tracking-wide text-brand uppercase">Everything in one vault</p>
          <h2 className="reveal mt-2 max-w-2xl text-3xl sm:text-4xl">Built to be shared, measured and trusted.</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([Icon, title, text], i) => (
              <div key={title} className="card reveal p-6 transition duration-200 hover:-translate-y-1 hover:shadow-lift" style={{ "--i": i % 3 } as React.CSSProperties}>
                <div className="icon-tile"><Icon size={24} aria-hidden /></div>
                <h3 className="text-lg">{title}</h3>
                <p className="muted mt-1.5 leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-mist py-20">
        <div className="mx-auto max-w-6xl px-5">
          <p className="reveal text-sm font-extrabold tracking-wide text-brand uppercase">How it works</p>
          <h2 className="reveal mt-2 text-3xl sm:text-4xl">Three steps, no reprinting.</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map(([Icon, title, text], i) => (
              <li key={title} className="card reveal relative p-6 pt-9" style={{ "--i": i } as React.CSSProperties}>
                <span className="bg-brand-gradient font-display absolute -top-5 left-6 flex size-11 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-soft">{i + 1}</span>
                <Icon className="mb-3 text-brand" size={26} aria-hidden />
                <h3 className="text-xl">{title}</h3>
                <p className="muted mt-1.5 leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-ink bg-[linear-gradient(180deg,#142d65_0%,#0d1f4a_100%)] py-20 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 md:flex-row md:items-center">
          <div className="reveal">
            <h2 className="text-3xl sm:text-4xl">Ready to put your first code to work?</h2>
            <p className="mt-2 max-w-xl text-white/80">Create an account in a minute. No card needed.</p>
          </div>
          <div className="reveal flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties}>
            <Link href="/register" className="btn-sun">Get started free</Link>
            <Link href="/docs" className="btn-light"><Code2 size={18} aria-hidden /> Developer API</Link>
          </div>
        </div>
      </section>

      <footer className="bg-deep py-8 text-center text-sm text-white/70">QRVault · Istack Integrated Solutions Ltd.</footer>
    </main>
  );
}
