import Link from "next/link";
import { logout } from "@/app/actions";
import { Logo } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const nav = [
  ["/dashboard", "Overview"],
  ["/dashboard/create", "Create QR Code"],
  ["/dashboard/codes", "My QR Codes"],
  ["/dashboard/assets", "Asset Library"],
  ["/dashboard/collections", "Collections"],
  ["/dashboard/campaigns", "Campaigns"],
  ["/dashboard/analytics", "Analytics"],
  ["/dashboard/api-keys", "API Keys"],
  ["/dashboard/settings", "Settings"],
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-ink text-slate-300 lg:w-60 lg:shrink-0">
        <div className="px-5 py-5"><Logo light /></div>
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-3 pb-3 text-sm lg:flex-col">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-2 whitespace-nowrap hover:bg-navy hover:text-white">{label}</Link>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-sm">
          <span className="truncate">{user.name}</span>
          <form action={logout}><button className="cursor-pointer underline">Sign out</button></form>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-5xl min-w-0 px-5 py-8">{children}</main>
    </div>
  );
}
