"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { rawPrisma as prisma } from "@/lib/db";
import { clientIp, createSession, hashPassword, validatePasswordStrength } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import type { ActionResult } from "@/lib/action";

/** The first address in ADMIN_EMAILS. */
export async function adminSetupEmail() {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).find(Boolean) ?? null;
}

/** Open only while ADMIN_SETUP=1, an admin email is configured, and no admin account exists yet. */
export async function adminSetupOpen() {
  if (process.env.ADMIN_SETUP !== "1") return false;
  if (!(await adminSetupEmail())) return false;
  return (await prisma.user.count({ where: { isAdmin: true } })) === 0;
}

const Input = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/, "Username: 3–30 letters, numbers, dots, dashes or underscores"),
  password: z.string().max(200),
  confirm: z.string().max(200),
});

export async function setupAdminAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const ip = clientIp(await headers());
  if (!(await rateLimit(`setup-admin:${ip}`, 5, 900))) return { ok: false, error: "Too many attempts. Wait 15 minutes." };
  if (!(await adminSetupOpen())) return { ok: false, error: "Admin setup is closed. Sign in on the normal sign-in page." };
  const p = Input.safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form." };
  if (p.data.password !== p.data.confirm) return { ok: false, error: "The two passwords don't match." };
  const weak = validatePasswordStrength(p.data.password);
  if (weak) return { ok: false, error: weak };
  const email = (await adminSetupEmail())!;
  if (await prisma.user.findUnique({ where: { username: p.data.username } })) return { ok: false, error: "That username is taken." };
  const existing = await prisma.user.findUnique({ where: { email } });
  const data = {
    name: p.data.name, username: p.data.username, passwordHash: await hashPassword(p.data.password),
    // The address comes from the server settings the site owner controls, so it counts as confirmed.
    emailVerifiedAt: new Date(), isAdmin: true, level: "PRO" as const, termsAcceptedAt: new Date(), disabledAt: null,
  };
  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data: { ...data, email } });
  await createSession(user.id);
  redirect("/admin");
}
