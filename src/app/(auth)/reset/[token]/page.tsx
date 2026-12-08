import { resetPassword } from "@/app/actions";
import { Field, Notice } from "@/components/ui";

export const metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function Reset({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  return (
    <form action={resetPassword} className="space-y-4">
      <h1 className="text-xl font-bold">Choose a new password</h1>
      <Notice {...await searchParams} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password (10+ characters)" name="password" type="password" autoComplete="new-password" minLength={10} required />
      <button className="btn w-full">Change password</button>
    </form>
  );
}
