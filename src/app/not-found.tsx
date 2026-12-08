import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">Nothing here</h1>
      <p className="muted">This page or QR code does not exist.</p>
    </main>
  );
}
