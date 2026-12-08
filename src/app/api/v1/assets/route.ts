import { NextResponse } from "next/server";
import { withKey } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = (request: Request) =>
  withKey(request, async (user) => {
    const assets = await db.asset.findMany({
      where: { userId: user.id, deletedAt: null, versions: { some: { ready: true } } },
      select: { id: true, name: true, description: true, folder: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ data: assets });
  });
