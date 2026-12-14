"use server";
import { redirect } from "next/navigation";
import { rawPrisma as prisma } from "@/lib/db";
import { hashPassword, validatePasswordStrength } from "@/lib/auth";
import { consumeEmailToken, sendWelcomeEmail } from "@/lib/email";
import type { ActionResult } from "@/lib/action";

export async function resetAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const confirm = String(fd.get("confirm") ?? "").slice(0, 200);
  if (password !== confirm) return { ok: false, error: "The two passwords don't match." };
  const weak = validatePasswordStrength(password);
  if (weak) return { ok: false, error: weak };
  const userId = await consumeEmailToken(token, "RESET");
  if (!userId) return { ok: false, error: "This link is invalid or has expired. Ask for a new one." };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.disabledAt) return { ok: false, error: "This account can't be reset." };
  await prisma.user.update({
    where: { id: userId },
    // Opening the emailed link also proves the address belongs to them.
    data: { passwordHash: await hashPassword(password), emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
  });
  await prisma.session.deleteMany({ where: { userId } });
  // An invited member setting their first password: this is their first confirmed sign-in, so welcome them.
  if (!user.emailVerifiedAt && user.email) {
    await sendWelcomeEmail({ email: user.email, username: user.username, name: user.name, level: user.level })
      .catch((e) => console.error("[welcome-email]", e instanceof Error ? e.message : e));
  }
  redirect("/login?note=reset");
}
