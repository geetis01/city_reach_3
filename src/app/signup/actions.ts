"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { rawPrisma as prisma } from "@/lib/db";
import { clientIp, hashPassword, validatePasswordStrength } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { emailConfigured, sendVerificationEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";
import type { ActionResult } from "@/lib/action";

const Signup = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  // Forgiving: an email typed here becomes the part before the @; spaces and other symbols are dropped.
  username: z.string().trim().toLowerCase()
    .transform((u) => (u.includes("@") ? u.split("@")[0] : u).replace(/\s+/g, "").replace(/[^a-z0-9._-]/g, "").slice(0, 30))
    .pipe(z.string().regex(/^[a-z0-9._-]{3,30}$/, "Username: use at least 3 letters or numbers (dots, dashes and underscores are fine too).")),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  password: z.string().max(200),
  confirm: z.string().max(200),
  terms: z.literal("on", { message: "Please accept the Terms of Use and Privacy Policy" }),
  consent: z.string().optional(),
});

export async function signupAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const ip = clientIp(await headers());
  if (!(await rateLimit(`signup:ip:${ip}`, 5, 3600))) {
    return { ok: false, error: "Too many sign-ups from this network. Try again in an hour." };
  }
  const p = Signup.safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form." };
  const d = p.data;
  if (d.password !== d.confirm) return { ok: false, error: "The two passwords don't match." };
  const weak = validatePasswordStrength(d.password);
  if (weak) return { ok: false, error: weak };
  if (!emailConfigured()) return { ok: false, error: `Sign-up is not open yet. Please contact ${SUPPORT_EMAIL}.` };

  if (await prisma.user.findUnique({ where: { email: d.email } })) {
    return { ok: false, error: "An account with this email already exists. Sign in, or use “Forgot password?”." };
  }
  if (await prisma.user.findUnique({ where: { username: d.username } })) {
    return { ok: false, error: `The username "${d.username}" is taken. Please choose another.` };
  }
  const user = await prisma.user.create({
    data: {
      name: d.name,
      username: d.username,
      email: d.email,
      passwordHash: await hashPassword(d.password),
      emailConsent: d.consent === "on",
      termsAcceptedAt: new Date(),
    },
  });
  try {
    await sendVerificationEmail({ id: user.id, email: d.email, username: user.username, name: user.name });
  } catch {
    return { ok: true, message: `Your account was created, but the confirmation email could not be sent. Try signing in later to get a new link, or contact ${SUPPORT_EMAIL}.` };
  }
  return { ok: true, message: `Almost done! Your username is ${user.username}. We sent a confirmation link to ${d.email}. Open it to activate your account (check your spam folder too).` };
}
