import { cookies, headers } from "next/headers";
import { clientIp } from "./auth";
import { hmac, safeEqual } from "./crypto";
import { db } from "./db";
import { classifyAgent } from "./useragent";

export const findCode = (slug: string) =>
  db.qrCode.findUnique({
    where: { slug },
    include: { asset: { include: { versions: { where: { ready: true }, orderBy: { number: "desc" }, take: 1 } } } },
  });
type Code = NonNullable<Awaited<ReturnType<typeof findCode>>>;

export const unavailableReason = (code: Code) =>
  !code.active
    ? "This QR code has been paused by its owner."
    : code.expiresAt && code.expiresAt <= new Date()
      ? "This QR code has expired."
      : code.type === "file" && (!code.asset || code.asset.deletedAt || !code.asset.versions[0])
        ? "The file linked to this QR code is no longer available."
        : "";

export const unlockCookie = (slug: string) => `qv_unlock_${slug}`;
// Keyed by the password hash, so changing the password revokes earlier unlocks.
export const unlockValue = (code: { slug: string; passwordHash: string | null }) => hmac(code.passwordHash ?? "", code.slug);

export async function isUnlocked(code: Code) {
  if (!code.passwordHash) return true;
  const value = (await cookies()).get(unlockCookie(code.slug))?.value;
  return Boolean(value && safeEqual(value, unlockValue(code)));
}

/** Privacy: no IP or full user agent is stored. Visitors who send Do Not Track or GPC are only counted. */
export async function recordScan(code: { id: string; salt: string }) {
  try {
    const h = await headers();
    const ua = h.get("user-agent") ?? "";
    const optOut = h.get("dnt") === "1" || h.get("sec-gpc") === "1";
    const { device, browser } = classifyAgent(ua);
    if (device === "Bot") return;
    let referrer: string | null = null;
    try {
      referrer = new URL(h.get("referer") ?? "").hostname;
    } catch {}
    const day = new Date().toISOString().slice(0, 10);
    await db.scanEvent.create({
      data: {
        qrId: code.id,
        device: optOut ? "Private" : device,
        browser: optOut ? "Private" : browser,
        referrer: optOut ? null : referrer,
        country: optOut ? null : h.get("x-vercel-ip-country"),
        visitorHash: optOut ? null : hmac(code.salt, `${day}|${await clientIp()}|${ua}`).slice(0, 32),
      },
    });
  } catch (e) {
    console.error("Could not record scan", e);
  }
}
