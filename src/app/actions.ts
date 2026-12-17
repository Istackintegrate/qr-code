"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp, cookieOptions, createSession, destroySession, requireUser } from "@/lib/auth";
import { createCode, updateDestination } from "@/lib/codes";
import { hashPassword, randomToken, sha256, verifyPassword } from "@/lib/crypto";
import { audit, databaseReady, db } from "@/lib/db";
import { emailReady, sendEmail } from "@/lib/email";
import { cleanStyle } from "@/lib/qr-svg";
import { rateLimit } from "@/lib/ratelimit";
import { findCode, recordScan, unavailableReason, unlockCookie, unlockValue } from "@/lib/scan";
import { removeObject, storageReady } from "@/lib/storage";
import { appUrl } from "@/lib/url";

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const secret = (form: FormData, key: string) => String(form.get(key) ?? "");
const back = (path: string, key: "error" | "ok", message: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}`);
const password = z.string().min(10, "Use at least 10 characters for your password.").max(200);

function ensureDatabase(path: string) {
  if (!databaseReady()) back(path, "error", "The database is not connected yet. Accounts will work once it is.");
}

async function emailToken(userId: string, email: string, type: "reset" | "verify") {
  const token = randomToken();
  const hours = type === "reset" ? 1 : 48;
  await db.authToken.deleteMany({ where: { userId, type } });
  await db.authToken.create({ data: { id: sha256(token), userId, type, expiresAt: new Date(Date.now() + hours * 3_600_000) } });
  const link = `${await appUrl()}/${type}/${token}`;
  return sendEmail(email, type === "reset" ? "Reset your QRVault password" : "Verify your QRVault email", `Open this link within ${hours} hour(s):\n\n${link}\n\nIf you did not ask for this, ignore this email.`);
}

export async function register(form: FormData) {
  ensureDatabase("/register");
  if (!(await rateLimit(`register:${await clientIp()}`, 10, 3600))) back("/register", "error", "Too many attempts. Try again later.");
  const parsed = z
    .object({ name: z.string().min(1, "Enter your name.").max(100), email: z.string().email("Enter a valid email address.").max(200), password })
    .safeParse({ name: field(form, "name"), email: field(form, "email").toLowerCase(), password: secret(form, "password") });
  if (!parsed.success) return back("/register", "error", parsed.error.issues[0].message);
  const { name, email } = parsed.data;
  if (await db.user.findUnique({ where: { email } })) back("/register", "error", "An account with that email already exists.");
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(parsed.data.password) } });
  if (emailReady()) await emailToken(user.id, email, "verify");
  await createSession(user.id);
  await audit(user.id, "Created account");
  redirect("/dashboard");
}

export async function login(form: FormData) {
  ensureDatabase("/login");
  const email = field(form, "email").toLowerCase();
  const ok = (await rateLimit(`login:${await clientIp()}`, 20, 900)) && (await rateLimit(`login:${sha256(email)}`, 10, 900));
  if (!ok) back("/login", "error", "Too many attempts. Try again in 15 minutes.");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(secret(form, "password"), user.passwordHash))) return back("/login", "error", "Email or password is incorrect.");
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function forgotPassword(form: FormData) {
  ensureDatabase("/forgot");
  if (!emailReady()) back("/forgot", "error", "Password reset email is not configured on this server yet.");
  if (!(await rateLimit(`forgot:${await clientIp()}`, 5, 3600))) back("/forgot", "error", "Too many attempts. Try again later.");
  const user = await db.user.findUnique({ where: { email: field(form, "email").toLowerCase() } });
  if (user) await emailToken(user.id, user.email, "reset");
  back("/forgot", "ok", "If that email has an account, a reset link is on its way.");
}

export async function resetPassword(form: FormData) {
  const token = field(form, "token");
  const path = `/reset/${encodeURIComponent(token)}`;
  ensureDatabase(path);
  const parsed = password.safeParse(secret(form, "password"));
  if (!parsed.success) return back(path, "error", parsed.error.issues[0].message);
  const row = await db.authToken.findUnique({ where: { id: sha256(token) } });
  if (!row || row.type !== "reset" || row.expiresAt < new Date()) return back(path, "error", "This reset link is invalid or has expired.");
  await db.$transaction([
    db.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(parsed.data), emailVerifiedAt: new Date() } }),
    db.authToken.deleteMany({ where: { userId: row.userId } }),
    db.session.deleteMany({ where: { userId: row.userId } }),
  ]);
  back("/login", "ok", "Password changed. Sign in with the new one.");
}

export async function verifyEmail(form: FormData) {
  ensureDatabase("/login");
  const row = await db.authToken.findUnique({ where: { id: sha256(field(form, "token")) } });
  if (!row || row.type !== "verify" || row.expiresAt < new Date()) return back("/login", "error", "This verification link is invalid or has expired.");
  await db.$transaction([
    db.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } }),
    db.authToken.delete({ where: { id: row.id } }),
  ]);
  back("/login", "ok", "Email verified.");
}

export async function resendVerification() {
  const user = await requireUser();
  const sent = (await rateLimit(`verify:${user.id}`, 3, 3600)) && (await emailToken(user.id, user.email, "verify"));
  back("/dashboard/settings", sent ? "ok" : "error", sent ? "Verification email sent." : "Could not send the email.");
}

export async function newCode(form: FormData) {
  const user = await requireUser();
  const input = Object.fromEntries(form.entries());
  let id = "";
  try {
    id = (await createCode(user, input)).id;
  } catch (e) {
    back(`/dashboard/create?type=${encodeURIComponent(field(form, "type"))}`, "error", (e as Error).message);
  }
  redirect(`/dashboard/codes/${id}?ok=${encodeURIComponent("QR code created.")}`);
}

async function ownCode(id: string) {
  const user = await requireUser();
  const code = await db.qrCode.findFirst({ where: { id, userId: user.id } });
  if (!code) redirect("/dashboard/codes");
  return { user, code };
}

export async function changeDestination(form: FormData) {
  const { user, code } = await ownCode(field(form, "id"));
  const path = `/dashboard/codes/${code.id}`;
  try {
    await updateDestination(user.id, code.id, Object.fromEntries(form.entries()));
  } catch (e) {
    back(path, "error", (e as Error).message);
  }
  back(path, "ok", "Destination updated. The printed code stays the same.");
}

export async function changeSettings(form: FormData) {
  const { user, code } = await ownCode(field(form, "id"));
  const path = `/dashboard/codes/${code.id}`;
  const expires = field(form, "expiresAt");
  const expiresAt = expires ? new Date(`${expires}T23:59:59Z`) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) back(path, "error", "Enter a valid expiry date.");
  const newPassword = secret(form, "password");
  if (newPassword && newPassword.length < 6) back(path, "error", "Access passwords need at least 6 characters.");
  const campaignId = field(form, "campaignId");
  const campaign = campaignId ? await db.campaign.findFirst({ where: { id: campaignId, userId: user.id } }) : null;
  await db.qrCode.update({
    where: { id: code.id },
    data: {
      name: field(form, "name").slice(0, 120) || code.name,
      expiresAt,
      campaignId: campaign?.id ?? null,
      allowDownload: form.get("allowDownload") === "on",
      passwordHash: form.get("removePassword") === "on" ? null : newPassword ? await hashPassword(newPassword) : code.passwordHash,
    },
  });
  await audit(user.id, "Updated QR settings", code.name);
  back(path, "ok", "Settings saved.");
}

export async function toggleCode(form: FormData) {
  const { user, code } = await ownCode(field(form, "id"));
  await db.qrCode.update({ where: { id: code.id }, data: { active: !code.active } });
  await audit(user.id, code.active ? "Paused QR code" : "Reactivated QR code", code.name);
  revalidatePath("/dashboard", "layout");
}

export async function deleteCode(form: FormData) {
  const { user, code } = await ownCode(field(form, "id"));
  if (form.get("confirm") !== "on") back(`/dashboard/codes/${code.id}`, "error", "Tick the box to confirm deletion.");
  await db.qrCode.delete({ where: { id: code.id } });
  await audit(user.id, "Deleted QR code", code.name);
  back("/dashboard/codes", "ok", "QR code deleted.");
}

export async function saveStyle(id: string, style: unknown) {
  const { code } = await ownCode(id);
  await db.qrCode.update({ where: { id: code.id }, data: { style: cleanStyle(style) } });
  revalidatePath(`/dashboard/codes/${code.id}`);
}

export async function editAsset(form: FormData) {
  const user = await requireUser();
  const where = { id: field(form, "id"), userId: user.id };
  const intent = field(form, "intent");
  if (intent === "trash" || intent === "restore") {
    await db.asset.updateMany({ where, data: { deletedAt: intent === "trash" ? new Date() : null } });
  } else if (intent === "purge") {
    const asset = await db.asset.findFirst({ where: { ...where, deletedAt: { not: null } }, include: { versions: true } });
    if (asset) {
      if (storageReady()) await Promise.all(asset.versions.map((v) => removeObject(v.key)));
      await db.asset.delete({ where: { id: asset.id } });
    }
  } else {
    const name = field(form, "name").slice(0, 160);
    if (name) await db.asset.updateMany({ where, data: { name, description: field(form, "description").slice(0, 500), folder: field(form, "folder").slice(0, 60) } });
  }
  await audit(user.id, `Asset ${intent || "update"}`);
  revalidatePath("/dashboard/assets");
}

export async function saveCollection(form: FormData) {
  const user = await requireUser();
  const intent = field(form, "intent");
  const id = field(form, "id");
  const collection = id ? await db.collection.findFirst({ where: { id, userId: user.id } }) : null;
  if (intent === "create") {
    const name = field(form, "name").slice(0, 100);
    if (name) await db.collection.create({ data: { userId: user.id, name, description: field(form, "description").slice(0, 400) } });
  } else if (collection && intent === "delete") {
    await db.collection.delete({ where: { id: collection.id } });
  } else if (collection && intent === "share") {
    await db.collection.update({ where: { id: collection.id }, data: { shareSlug: collection.shareSlug ? null : randomToken(12) } });
  } else if (collection && (intent === "add" || intent === "remove")) {
    const code = await db.qrCode.findFirst({ where: { id: field(form, "qrId"), userId: user.id } });
    if (code && intent === "add") {
      await db.collectionItem.createMany({ data: [{ collectionId: collection.id, qrId: code.id }], skipDuplicates: true });
    } else if (code) {
      await db.collectionItem.deleteMany({ where: { collectionId: collection.id, qrId: code.id } });
    }
  }
  revalidatePath("/dashboard/collections");
}

export async function saveCampaign(form: FormData) {
  const user = await requireUser();
  if (field(form, "intent") === "delete") {
    await db.campaign.deleteMany({ where: { id: field(form, "id"), userId: user.id } });
  } else {
    const name = field(form, "name").slice(0, 100);
    if (name) await db.campaign.create({ data: { userId: user.id, name, description: field(form, "description").slice(0, 400) } });
  }
  revalidatePath("/dashboard/campaigns");
}

export async function createApiKey(_: { key: string }, form: FormData) {
  const user = await requireUser();
  if ((await db.apiKey.count({ where: { userId: user.id, revokedAt: null } })) >= 5) return { key: "" };
  const key = `qrv_${randomToken(24)}`;
  await db.apiKey.create({ data: { userId: user.id, name: field(form, "name").slice(0, 60) || "API key", prefix: key.slice(0, 10), hash: sha256(key) } });
  await audit(user.id, "Created API key");
  revalidatePath("/dashboard/api-keys");
  return { key };
}

export async function revokeApiKey(form: FormData) {
  const user = await requireUser();
  await db.apiKey.updateMany({ where: { id: field(form, "id"), userId: user.id }, data: { revokedAt: new Date() } });
  await audit(user.id, "Revoked API key");
  revalidatePath("/dashboard/api-keys");
}

export async function updateProfile(form: FormData) {
  const user = await requireUser();
  const name = field(form, "name").slice(0, 100);
  if (name) await db.user.update({ where: { id: user.id }, data: { name } });
  back("/dashboard/settings", "ok", "Profile saved.");
}

export async function changePassword(form: FormData) {
  const user = await requireUser();
  const path = "/dashboard/settings";
  if (!(await rateLimit(`password:${user.id}`, 10, 900))) back(path, "error", "Too many attempts. Try again later.");
  if (!(await verifyPassword(secret(form, "current"), user.passwordHash))) back(path, "error", "Your current password is incorrect.");
  const parsed = password.safeParse(secret(form, "password"));
  if (!parsed.success) return back(path, "error", parsed.error.issues[0].message);
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data) } });
  await db.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);
  back(path, "ok", "Password changed. Other devices were signed out.");
}

export async function deleteAccount(form: FormData) {
  const user = await requireUser();
  const path = "/dashboard/settings";
  if (!(await rateLimit(`password:${user.id}`, 10, 900))) back(path, "error", "Too many attempts. Try again later.");
  if (!(await verifyPassword(secret(form, "password"), user.passwordHash))) back(path, "error", "Password is incorrect.");
  const versions = await db.assetVersion.findMany({ where: { asset: { userId: user.id } } });
  const photos = await db.registration.findMany({ where: { event: { userId: user.id }, photoKey: { not: "" } }, select: { photoKey: true } });
  if (storageReady()) await Promise.all([...versions.map((v) => v.key), ...photos.map((p) => p.photoKey)].map((key) => removeObject(key)));
  await destroySession();
  await db.user.delete({ where: { id: user.id } });
  redirect("/");
}

export async function unlock(form: FormData) {
  const slug = field(form, "slug");
  const path = `/s/${encodeURIComponent(slug)}`;
  if (!(await rateLimit(`unlock:${slug}:${await clientIp()}`, 8, 900))) back(path, "error", "Too many attempts. Try again in 15 minutes.");
  const code = await findCode(slug);
  if (!code || unavailableReason(code) || !code.passwordHash) redirect(path);
  if (!(await verifyPassword(secret(form, "password"), code.passwordHash))) back(path, "error", "Incorrect password.");
  (await cookies()).set(unlockCookie(code.slug), unlockValue(code), { ...cookieOptions, maxAge: 3600 });
  await recordScan(code);
  redirect(path);
}
