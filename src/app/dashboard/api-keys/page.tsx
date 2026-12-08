import Link from "next/link";
import { revokeApiKey } from "@/app/actions";
import { ApiKeyForm } from "@/components/api-key-form";
import { Empty, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "API keys" };

export default async function ApiKeys() {
  const user = await requireUser();
  const keys = await db.apiKey.findMany({ where: { userId: user.id, revokedAt: null }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageTitle title="API keys"><Link href="/docs" className="btn-ghost">API documentation</Link></PageTitle>
      <ApiKeyForm />
      {keys.length === 0 ? (
        <Empty title="No active keys" />
      ) : (
        <ul className="space-y-2">
          {keys.map((k) => (
            <li key={k.id} className="card flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{k.name}</p>
                <p className="muted">{k.prefix}… · {k.requests} requests · last used {k.lastUsedAt?.toISOString().slice(0, 10) ?? "never"}</p>
              </div>
              <form action={revokeApiKey}><input type="hidden" name="id" value={k.id} /><button className="btn-danger">Revoke</button></form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
