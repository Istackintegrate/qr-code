import { redirectIfSignedIn } from "@/lib/auth";
import { forgotPassword } from "@/app/actions";
import { Field, Notice } from "@/components/ui";

export const metadata = { title: "Reset password" };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await redirectIfSignedIn();
  return (
    <form action={forgotPassword} className="space-y-4">
      <h1 className="text-xl font-bold">Reset your password</h1>
      <Notice {...await searchParams} />
      <Field label="Email" name="email" type="email" required />
      <button className="btn w-full">Send reset link</button>
    </form>
  );
}
