import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomToken, sha256 } from "./crypto";
import { databaseReady, db } from "./db";

const COOKIE = "qv_session";
const DAYS = 30;

export const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export async function createSession(userId: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.session.create({ data: { id: sha256(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !databaseReady()) return null;
  const session = await db.session.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  return session && session.expiresAt > new Date() ? session.user : null;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

/** Sign-in and sign-up pages are for signed-out visitors; anyone already signed in goes to the dashboard. */
export async function redirectIfSignedIn() {
  if (await currentUser()) redirect("/dashboard");
}
