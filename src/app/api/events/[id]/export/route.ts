import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const { id } = await params;
  const event = await db.event.findFirst({ where: { id, userId: user.id }, include: { registrations: { orderBy: { createdAt: "asc" } } } });
  if (!event) return new NextResponse("Not found", { status: 404 });
  const rows = [
    ["Name", "Email", "Phone", "Pass code", "Registered (UTC)", "Checked in (UTC)"],
    ...event.registrations.map((r) => [r.name, r.email, r.phone, r.code, r.createdAt.toISOString(), r.checkedInAt?.toISOString() ?? ""]),
  ];
  return new NextResponse(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="event-registrations.csv"' },
  });
}
