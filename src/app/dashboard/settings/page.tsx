import { PasswordField } from "@/components/password-field";
import { changePassword, deleteAccount, resendVerification, updateProfile } from "@/app/actions";
import { Field, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { formatBytes } from "@/lib/files";
import { planFor } from "@/lib/plans";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireUser();
  const plan = planFor(user.plan);
  return (
    <>
      <PageTitle title="Settings" />
      <Notice {...await searchParams} />
      <div className="max-w-xl space-y-4">
        <form action={updateProfile} className="card space-y-4">
          <h2 className="font-semibold">Profile</h2>
          <p className="muted">{user.email} · {user.emailVerifiedAt ? "verified" : "not verified"}</p>
          <Field label="Name" name="name" defaultValue={user.name} required />
          <button className="btn">Save profile</button>
        </form>
        {!user.emailVerifiedAt && emailReady() && <form action={resendVerification}><button className="btn-ghost">Send verification email</button></form>}
        <div className="card">
          <h2 className="font-semibold">Plan</h2>
          <p className="muted mt-1">{plan.name}: up to {plan.codes} QR codes and {formatBytes(plan.storageBytes)} of storage. Paid plans are not on sale yet.</p>
        </div>
        <form action={changePassword} className="card space-y-4">
          <h2 className="font-semibold">Password</h2>
          <PasswordField label="Current password" name="current" autoComplete="current-password" required />
          <PasswordField label="New password" name="password" autoComplete="new-password" minLength={10} required />
          <button className="btn">Change password</button>
        </form>
        <form action={deleteAccount} className="card space-y-4">
          <h2 className="font-semibold">Delete account</h2>
          <p className="muted">This permanently erases your codes, files and analytics.</p>
          <PasswordField label="Enter your password to confirm" name="password" required />
          <button className="btn-danger">Delete my account</button>
        </form>
      </div>
    </>
  );
}
