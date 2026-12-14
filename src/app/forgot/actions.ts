"use server";
import { headers } from "next/headers";
import { rawPrisma as prisma } from "@/lib/db";
import { clientIp } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { emailConfigured, sendPasswordResetEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";
import type { ActionResult } from "@/lib/action";

const DONE = "If an account uses that address, we've emailed it a link to choose a new password. The link expires in 1 hour.";

export async function forgotAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const ip = clientIp(await headers());
  if (!(await rateLimit(`forgot:ip:${ip}`, 5, 3600))) return { ok: false, error: "Too many requests. Try again in an hour." };
  if (!email.includes("@")) return { ok: false, error: "Enter your email address." };
  if (!emailConfigured()) return { ok: false, error: `Password reset emails aren't switched on yet. Please contact ${SUPPORT_EMAIL}.` };
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && !user.disabledAt && user.email && (await rateLimit(`forgot:user:${user.id}`, 3, 3600))) {
    try {
      await sendPasswordResetEmail({ id: user.id, email: user.email, username: user.username });
    } catch {
      /* Same answer either way, so the page never reveals whether an account exists. */
    }
  }
  return { ok: true, message: DONE };
}
