import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-brand-gradient flex min-h-screen flex-col items-center justify-center gap-7 px-5 py-10">
      <Logo light />
      <div className="w-full max-w-sm rounded-[26px] bg-white p-7 shadow-lift">{children}</div>
      <p className="text-sm text-white/80">Your digital world, one scan away.</p>
    </main>
  );
}
