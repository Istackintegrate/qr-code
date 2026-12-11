import Link from "next/link";
import { notFound } from "next/navigation";
import { Scanner } from "@/components/scanner";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Scan passes" };

export default async function Scan({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await db.event.findFirst({ where: { id, userId: user.id }, select: { id: true, title: true } });
  if (!event) notFound();
  return (
    <>
      <PageTitle title="Scan passes" hint={event.title}>
        <Link href={`/dashboard/events/${event.id}`} className="btn-ghost">Back to event</Link>
      </PageTitle>
      <Scanner eventId={event.id} />
    </>
  );
}
