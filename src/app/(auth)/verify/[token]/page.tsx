import { verifyEmail } from "@/app/actions";

export const metadata = { title: "Verify email", referrer: "no-referrer" };

// A button rather than an automatic GET, so mail scanners cannot consume the link.
export default async function Verify({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <form action={verifyEmail} className="space-y-4">
      <h1 className="text-xl font-bold">Verify your email</h1>
      <input type="hidden" name="token" value={token} />
      <button className="btn w-full">Confirm my email</button>
    </form>
  );
}
