import { logout } from "@/app/actions";
import { Sidebar } from "@/components/sidebar";
import { SignOut } from "@/components/sign-out";
import { Logo } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar
        brand={<Logo light href="/dashboard" />}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="truncate">{user.name}</span>
            <SignOut action={logout} />
          </div>
        }
      />
      <main className="mx-auto w-full max-w-5xl min-w-0 px-5 py-8">{children}</main>
    </div>
  );
}
