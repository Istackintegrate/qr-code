import type { Prisma } from "@prisma/client";
import { parseContent } from "./content";
import { randomToken } from "./crypto";
import { audit, db } from "./db";
import { planFor } from "./plans";

async function ownedAsset(userId: string, assetId: unknown) {
  const asset = await db.asset.findFirst({
    where: { id: String(assetId ?? ""), userId, deletedAt: null, versions: { some: { ready: true } } },
  });
  if (!asset) throw new Error("Choose a file from your asset library.");
  return asset.id;
}

export async function createCode(user: { id: string; plan: string }, input: Record<string, unknown>) {
  const name = String(input.label ?? "").trim().slice(0, 120);
  const type = String(input.type ?? "url");
  const content = parseContent(type, input);
  const assetId = type === "file" ? await ownedAsset(user.id, input.assetId) : null;
  if ((await db.qrCode.count({ where: { userId: user.id } })) >= planFor(user.plan).codes)
    throw new Error("You have reached your plan's QR code limit.");
  const code = await db.qrCode.create({
    data: {
      userId: user.id,
      slug: randomToken(9),
      salt: randomToken(16),
      name: name || content.name || content.url?.slice(0, 80) || "Untitled",
      type,
      content,
      assetId,
      history: { create: { type, content } },
    },
  });
  await audit(user.id, "Created QR code", code.name);
  return code;
}

/** Changes what a code points to. The slug, and so the printed code, never changes. */
export async function updateDestination(userId: string, id: string, input: Record<string, unknown>) {
  const code = await db.qrCode.findFirst({ where: { id, userId } });
  if (!code) throw new Error("QR code not found.");
  const content = parseContent(code.type, input);
  const data: Prisma.QrCodeUncheckedUpdateInput = { content, history: { create: { type: code.type, content } } };
  if (code.type === "file") data.assetId = await ownedAsset(userId, input.assetId);
  await db.qrCode.update({ where: { id: code.id }, data });
  await audit(userId, "Changed destination", code.name);
}
