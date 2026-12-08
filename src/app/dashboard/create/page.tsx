import Link from "next/link";
import { newCode } from "@/app/actions";
import { ContentFields } from "@/components/content-fields";
import { Field, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { TYPES } from "@/lib/content";
import { db } from "@/lib/db";

export const metadata = { title: "Create QR code" };

export default async function Create({ searchParams }: { searchParams: Promise<{ type?: string; error?: string }> }) {
  const user = await requireUser();
  const query = await searchParams;
  const type = query.type && query.type in TYPES ? query.type : "url";
  const assets = type === "file" ? await db.asset.findMany({ where: { userId: user.id, deletedAt: null, versions: { some: { ready: true } } }, orderBy: { createdAt: "desc" } }) : [];
  return (
    <>
      <PageTitle title="Create QR code" hint="Every code is dynamic: you can change its content later without reprinting." />
      <Notice error={query.error} />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(TYPES).map(([key, label]) => (
          <Link key={key} href={`/dashboard/create?type=${key}`} aria-current={key === type} className={key === type ? "btn" : "btn-ghost"}>{label}</Link>
        ))}
      </div>
      <form key={type} action={newCode} className="card max-w-xl space-y-4">
        <input type="hidden" name="type" value={type} />
        <Field label="Name (only you see this)" name="label" maxLength={120} />
        <ContentFields type={type} assets={assets} />
        <button className="btn">Generate QR code</button>
      </form>
    </>
  );
}
