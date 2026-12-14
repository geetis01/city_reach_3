"use server";
import { revalidatePath } from "next/cache";
import { rawPrisma as prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { sendVerificationEmail, sendEmail, appUrl, emailConfigured } from "@/lib/email";

async function target(id: string) {
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) throw new Error("Member not found");
  return u;
}

export async function setLevelAction(id: string, level: "BEGINNER" | "PRO"): Promise<ActionResult> {
  await requireAdmin();
  if (level !== "BEGINNER" && level !== "PRO") return fail("Invalid level");
  const u = await target(id);
  await prisma.user.update({ where: { id }, data: { level, upgradeRequestedAt: level === "PRO" ? null : u.upgradeRequestedAt } });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", id, `${u.username} set to ${level === "PRO" ? "Pro" : "Beginner"}`);
  if (level === "PRO" && u.email && u.emailVerifiedAt && emailConfigured()) {
    try {
      await sendEmail({
        to: u.email,
        subject: "You now have City Reach Pro",
        text: `Hi ${u.name ?? u.username},\n\nYour City Reach account now has Pro access. Open the Master List to see Facebook links and posting rules, and add groups to your own list:\n\n${await appUrl()}/master-list\n`,
      });
    } catch { /* level is saved even if the email fails */ }
  }
  revalidatePath("/admin");
  return ok(`${u.username} is now ${level === "PRO" ? "Pro" : "Beginner"}.`);
}

export async function setDisabledAction(id: string, disabled: boolean): Promise<ActionResult> {
  const me = await requireAdmin();
  if (id === me.id) return fail("You can't disable your own account.");
  const u = await target(id);
  await prisma.user.update({ where: { id }, data: { disabledAt: disabled ? new Date() : null } });
  if (disabled) await prisma.session.deleteMany({ where: { userId: id } });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", id, `${u.username} ${disabled ? "disabled" : "re-enabled"}`);
  revalidatePath("/admin");
  return ok(`${u.username} ${disabled ? "disabled and signed out" : "re-enabled"}.`);
}

export async function resendVerificationAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const u = await target(id);
  if (u.emailVerifiedAt) return ok("That email is already confirmed.");
  if (!u.email) return fail("This member has no email address.");
  try {
    await sendVerificationEmail({ id: u.id, email: u.email, username: u.username, name: u.name });
  } catch (e) {
    return fail(`Could not send: ${(e as Error).message}`);
  }
  return ok(`Sent a new confirmation link to ${u.email}.`);
}
