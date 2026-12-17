import { redirectIfSignedIn } from "@/lib/auth";
import { PasswordField } from "@/components/password-field";
import Link from "next/link";
import { register } from "@/app/actions";
import { Field, Notice } from "@/components/ui";

export const metadata = { title: "Create account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await redirectIfSignedIn();
  return (
    <form action={register} className="space-y-4">
      <h1 className="text-xl font-bold">Create your account</h1>
      <Notice {...await searchParams} />
      <Field label="Name" name="name" autoComplete="name" required />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <PasswordField label="Password (10+ characters)" name="password" autoComplete="new-password" minLength={10} required />
      <button className="btn w-full">Create account</button>
      <p className="muted">Already registered? <Link href="/login" className="underline">Sign in</Link></p>
    </form>
  );
}
