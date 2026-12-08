import { BarChart3, FolderLock, Lock, Palette, RefreshCw, Code2 } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";

const features = [
  [RefreshCw, "Dynamic destinations", "Change where a code points without reprinting it. Pause it or give it an expiry date."],
  [FolderLock, "Private file sharing", "Share images and documents through short-lived signed links, never public bucket URLs."],
  [BarChart3, "Honest analytics", "Scans, estimated unique visitors, devices and countries. No IP addresses are stored."],
  [Palette, "Your design", "Colours, patterns, logo and label, exported as SVG, PNG or print-ready PDF."],
  [Lock, "Access control", "Protect any code with a password and decide whether files can be downloaded."],
  [Code2, "Developer API", "Create codes and read analytics from your own systems with revocable API keys."],
] as const;

export default function Home() {
  return (
    <main>
      <section className="bg-ink bg-[radial-gradient(60rem_30rem_at_80%_-10%,rgba(16,185,129,0.25),transparent)] text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo light />
          <div className="flex items-center gap-4 text-sm">
            <Link href="/docs">API</Link>
            <Link href="/login">Sign in</Link>
            <Link href="/register" className="btn">Get started</Link>
          </div>
        </nav>
        <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <h1 className="max-w-3xl text-4xl leading-tight font-bold sm:text-6xl">Your digital world, <span className="text-brand">one scan away.</span></h1>
          <p className="mt-5 max-w-xl text-lg text-slate-300">QRVault turns links, files, contacts and product pages into QR codes you can update and measure from one place.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn">Create your free account</Link>
            <Link href="/login" className="btn-ghost">Sign in</Link>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([Icon, title, text]) => (
          <div key={title} className="card">
            <Icon className="mb-3 text-brand-dark" size={24} aria-hidden />
            <h2 className="font-semibold">{title}</h2>
            <p className="muted mt-1">{text}</p>
          </div>
        ))}
      </section>
      <footer className="muted border-t border-slate-200 py-8 text-center">QRVault · Istack Integrated Solutions Ltd.</footer>
    </main>
  );
}
