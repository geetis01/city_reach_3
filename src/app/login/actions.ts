"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp, createSession, destroySession, verifyCredentials } from "@/lib/auth";
import { rateLimit, clearRateLimit } from "@/lib/ratelimit";
import { runAsOwner } from "@/lib/db";
import { logActivity, ACTIONS } from "@/lib/activity";
import { sendVerificationEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";
import type { ActionResult } from "@/lib/action";

export async function loginAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const login = String(fd.get("username") ?? "").slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const ip = clientIp(await headers());
  const ipKey = `login:ip:${ip}`;
  const userKey = `login:user:${login.trim().toLowerCase()}`;
  // 5 attempts per 15 minutes per IP, and 10 per account (stops distributed guessing).
  const allowed = (await rateLimit(ipKey, 5, 900)) && (await rateLimit(userKey, 10, 900));
  if (!allowed) return { ok: false, error: "Too many sign-in attempts. Wait 15 minutes and try again." };
  const user = await verifyCredentials(login, password);
  if (!user) return { ok: false, error: "Incorrect username or password." };
  if (user.disabledAt) return { ok: false, error: `This account is disabled. Contact ${SUPPORT_EMAIL} for help.` };
  if (!user.emailVerifiedAt) {
    if (user.email && (await rateLimit(`verify:resend:${user.id}`, 3, 3600))) {
      try {
        await sendVerificationEmail({ id: user.id, email: user.email, username: user.username, name: user.name });
      } catch {
        return { ok: false, error: `Please confirm your email first. We couldn't send a new link right now; contact ${SUPPORT_EMAIL}.` };
      }
      return { ok: false, error: `Please confirm your email first. We've sent a new link to ${user.email}.` };
    }
    return { ok: false, error: "Please confirm your email first, using the link we sent you." };
  }
  await clearRateLimit(ipKey);
  await clearRateLimit(userKey);
  await createSession(user.id);
  await runAsOwner(user.id, () => logActivity(ACTIONS.AUTH, "user", user.id, "Signed in", { ip }));
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
