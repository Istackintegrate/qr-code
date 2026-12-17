import { redirectIfSignedIn } from "@/lib/auth";
import { PasswordField } from "@/components/password-field";
import Link from "next/link";
import { login } from "@/app/actions";
import { Field, Notice } from "@/components/ui";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await redirectIfSignedIn();
  return (
    <form action={login} className="space-y-4">
      <h1 className="text-xl font-bold">Sign in</h1>
      <Notice {...await searchParams} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <PasswordField label="Password" name="password" autoComplete="current-password" required />
      <button className="btn w-full">Sign in</button>
      <p className="muted flex justify-between"><Link href="/forgot">Forgot password?</Link><Link href="/register">Create account</Link></p>
    </form>
  );
}
