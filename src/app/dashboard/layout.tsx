import { logout } from "@/app/actions";
import { Sidebar } from "@/components/sidebar";
import { Logo } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar
        brand={<Logo light />}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="truncate">{user.name}</span>
            <form action={logout}><button className="cursor-pointer underline">Sign out</button></form>
          </div>
        }
      />
      <main className="mx-auto w-full max-w-5xl min-w-0 px-5 py-8">{children}</main>
    </div>
  );
}
