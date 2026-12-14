import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { rawPrisma as prisma, enterOwnerScope, setOwnerResolver } from "./db";
import type { User } from "@/generated/prisma/client";

export const SESSION_COOKIE = "cr_session";
const SESSION_DAYS = Number(process.env.SESSION_DAYS ?? 7);

let dummyHash: string | undefined;
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 12) return "Password must be at least 12 characters.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return "Use upper-case, lower-case and a number.";
  return null;
}

/** Emails listed in ADMIN_EMAILS (comma-separated) become admins once verified. */
export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export function isPro(user: Pick<User, "level" | "isAdmin">) {
  return user.isAdmin || user.level === "PRO";
}

/** Sign in with username or email. */
export async function verifyCredentials(login: string, password: string) {
  const key = login.trim().toLowerCase();
  const user = key.includes("@")
    ? await prisma.user.findUnique({ where: { email: key } })
    : await prisma.user.findUnique({ where: { username: key } });
  // Compare against a dummy hash when the user is missing to keep timing similar.
  dummyHash ??= bcrypt.hashSync(randomBytes(16).toString("hex"), 12);
  const hash = user?.passwordHash ?? dummyHash;
  const ok = await bcrypt.compare(password, hash);
  return ok && user ? user : null;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await prisma.session.create({
    data: {
      id: sha256(token),
      userId,
      expiresAt,
      ip: clientIp(h),
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  // Housekeeping: drop expired sessions.
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

/** The signed-in member, or null. Disabled or unverified accounts count as signed out. Cached per request. */
export const getOwner = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  const u = session.user;
  if (u.disabledAt || !u.emailVerifiedAt) return null;
  return u;
});

// Member-owned tables are scoped to whoever getOwner() returns.
setOwnerResolver(async () => (await getOwner())?.id ?? null);

/** Call at the top of every protected page, action and route handler. */
export async function requireOwner() {
  const user = await getOwner();
  if (!user) redirect("/login");
  enterOwnerScope(user.id);
  return user;
}

/** Admin-only pages and actions. */
export async function requireAdmin() {
  const user = await requireOwner();
  if (!user.isAdmin) redirect("/");
  return user;
}

/** For route handlers: returns null instead of redirecting. */
export async function ownerOrNull() {
  const user = await getOwner();
  if (user) enterOwnerScope(user.id);
  return user;
}

export function clientIp(h: Headers): string {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}
