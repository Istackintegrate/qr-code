import { NextResponse } from "next/server";
import { databaseReady, db } from "@/lib/db";
import { storageReachable } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Reports only whether the services answer; no configuration or error detail. */
export async function GET() {
  const database = databaseReady() && (await db.$queryRaw`SELECT 1`.then(() => true, () => false));
  const storage = await storageReachable();
  return NextResponse.json({ database, storage }, { headers: { "Cache-Control": "no-store" } });
}
