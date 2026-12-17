"use client";

import { BarChart3, CalendarCheck, FolderOpen, Home, KeyRound, Layers, Megaphone, Menu, PlusCircle, QrCode, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const nav = [
  ["/dashboard", "Overview", Home],
  ["/dashboard/create", "Create QR Code", PlusCircle],
  ["/dashboard/events", "Events and Passes", CalendarCheck],
  ["/dashboard/codes", "My QR Codes", QrCode],
  ["/dashboard/assets", "Uploads and Files", FolderOpen],
  ["/dashboard/collections", "Collections", Layers],
  ["/dashboard/campaigns", "Campaigns", Megaphone],
  ["/dashboard/analytics", "Analytics", BarChart3],
  ["/dashboard/api-keys", "API Keys", KeyRound],
  ["/dashboard/settings", "Settings", Settings],
] as const;

export function Sidebar({ brand, footer }: { brand: React.ReactNode; footer: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    document.body.style.overflow = "hidden"; // the page behind the menu stays put
    return () => {
      window.removeEventListener("keydown", close);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <aside className="sticky top-0 z-20 bg-ink bg-[linear-gradient(180deg,#142d65_0%,#0d1f4a_100%)] text-slate-300 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col">
      <div className="flex items-center justify-between px-5 py-4">
        {brand}
        <button
          type="button"
          className="cursor-pointer rounded-xl p-2 text-white hover:bg-white/10 lg:hidden"
          aria-expanded={open}
          aria-controls="dashboard-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}
        </button>
      </div>
      {open && <button type="button" tabIndex={-1} aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-x-0 top-[4.5rem] bottom-0 cursor-default bg-ink/50 backdrop-blur-[2px] lg:hidden" />}
      <div id="dashboard-menu" className={`${open ? "menu-in block" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto rounded-b-3xl bg-deep shadow-lift lg:static lg:flex lg:max-h-none lg:flex-1 lg:flex-col lg:rounded-none lg:bg-transparent lg:shadow-none`}>
        <nav aria-label="Dashboard" className="flex flex-col gap-1 px-3 pb-3 text-sm">
          {nav.map(([href, label, Icon]) => {
            const current = href === "/dashboard" ? path === href : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={current ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition hover:bg-white/10 hover:text-white ${current ? "bg-white/12 font-bold text-white shadow-[inset_3px_0_0_var(--color-sun)]" : ""}`}
              >
                <Icon size={18} aria-hidden className={current ? "text-sun" : ""} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 px-5 py-3 text-sm lg:mt-auto">{footer}</div>
      </div>
    </aside>
  );
}
