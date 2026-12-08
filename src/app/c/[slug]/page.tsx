import { notFound } from "next/navigation";
import { Logo } from "@/components/ui";
import { databaseReady, db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shared collection", robots: { index: false } };

export default async function Shared({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!databaseReady()) notFound();
  const collection = await db.collection.findUnique({
    where: { shareSlug: slug },
    include: { items: { include: { qr: { select: { slug: true, name: true, active: true, expiresAt: true } } } } },
  });
  if (!collection) notFound();
  const live = collection.items.filter((i) => i.qr.active && (!i.qr.expiresAt || i.qr.expiresAt > new Date()));
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-2xl font-bold">{collection.name}</h1>
      <p className="muted mt-1">{collection.description}</p>
      <ul className="my-6 space-y-2">
        {live.map((i) => <li key={i.qrId}><a className="card block font-semibold hover:border-brand" href={`/r/${i.qr.slug}`}>{i.qr.name}</a></li>)}
      </ul>
      {live.length === 0 && <p className="muted">Nothing is available in this collection right now.</p>}
      <Logo />
    </main>
  );
}
