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

// ───────────── Invite and delete ─────────────

async function uniqueUsername(base: string) {
  const root = (base.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "member").slice(0, 26).padEnd(3, "0");
  for (let i = 0; i < 1000; i++) {
    const u = i ? `${root}${i + 1}` : root;
    if (!(await prisma.user.findUnique({ where: { username: u } }))) return u;
  }
  throw new Error("Could not pick a username");
}

/** Admin invites a member by email; they choose their own password from the emailed link. */
export async function inviteMemberAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (!emailConfigured()) return fail("Email sending isn't set up yet, so invitations can't be sent. Add SMTP_PASSWORD in Vercel first.");
  const name = String(fd.get("name") ?? "").trim().slice(0, 100);
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const level = fd.get("level") === "PRO" ? "PRO" : "BEGINNER";
  if (!name) return fail("Enter the member's name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.");
  if (await prisma.user.findUnique({ where: { email } })) return fail("A member with this email already exists.");
  const username = await uniqueUsername(email.split("@")[0]);
  const { randomBytes } = await import("crypto");
  const { hashPassword } = await import("@/lib/auth");
  const user = await prisma.user.create({
    // Unusable random password until the member chooses one from the invitation.
    data: { name, email, username, level, passwordHash: await hashPassword(randomBytes(32).toString("hex")), termsAcceptedAt: null },
  });
  try {
    const { sendInviteEmail } = await import("@/lib/email");
    await sendInviteEmail({ id: user.id, email, username, name });
  } catch (e) {
    await prisma.user.delete({ where: { id: user.id } });
    return fail(`The invitation email could not be sent: ${(e as Error).message}`);
  }
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", user.id, `Invited ${email} as ${level === "PRO" ? "Pro" : "Beginner"}`);
  revalidatePath("/admin");
  return ok(`Invitation sent to ${email} (username ${username}). The link works for 7 days.`);
}

/** Permanently delete a member and everything they saved. Admin accounts can't be deleted here. */
export async function deleteMemberAction(id: string, confirmText: string): Promise<ActionResult> {
  const me = await requireAdmin();
  if (confirmText.trim().toUpperCase() !== "DELETE") return fail('Type DELETE to confirm.');
  if (id === me.id) return fail("You can't delete your own account.");
  const u = await target(id);
  if (u.isAdmin) return fail("Admin accounts can't be deleted here.");
  const where = { ownerId: id };
  await prisma.$transaction(async (tx) => {
    // Children of these rows are removed by the database's cascade rules.
    await tx.postingQueue.deleteMany({ where });
    await tx.postingHistory.deleteMany({ where });
    await tx.campaign.deleteMany({ where });
    await tx.post.deleteMany({ where });
    await tx.serviceAd.deleteMany({ where });
    await tx.opportunity.deleteMany({ where });
    await tx.region.deleteMany({ where });
    await tx.filterPreset.deleteMany({ where });
    await tx.appSetting.deleteMany({ where });
    await tx.activityLog.deleteMany({ where });
    await tx.backupRecord.deleteMany({ where });
    await tx.brand.deleteMany({ where });
    await tx.mediaAsset.deleteMany({ where });
    await tx.niche.deleteMany({ where }); // any private niches (tags cascade)
    await tx.niche.updateMany({ where: { createdById: id }, data: { createdById: null } }); // shared niches they added stay
    await tx.opportunity.updateMany({ where: { ownerId: null, contributedById: id }, data: { contributedById: null } }); // Master List entries they shared stay
    await tx.user.delete({ where: { id } }); // sessions and email links cascade
  }, { timeout: 60_000 });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", null, `Permanently deleted member ${u.username} (${u.email ?? "no email"}) and their data`);
  revalidatePath("/admin");
  return ok(`Deleted ${u.username} and all their data.`);
}

/** Admin: send a test email to check the SMTP settings. Shows the mail server's error if it fails (never the password). */
export async function sendTestEmailAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireAdmin();
  const to = String(fd.get("to") ?? "").trim() || me.email || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return fail("Type an email address to send the test to.");
  if (!emailConfigured()) return fail("Email isn't set up: SMTP_HOST, SMTP_USER and SMTP_PASSWORD must all be set in Vercel, then redeploy.");
  let reply = "";
  try {
    const info = await sendEmail({
      to,
      subject: "City Reach test email",
      text: `This is a test from City Reach (${await appUrl()}).\n\nIf you can read this, sign-up confirmations, password resets and invites will be delivered.\n\nSent through ${process.env.SMTP_HOST} as ${process.env.SMTP_USER}.`,
    });
    reply = String(info.response ?? "").slice(0, 200);
    if (info.rejected?.length) return fail(`The mail server refused the address ${to}. Its reply: ${reply}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[test-email]", msg);
    return fail(`The mail server refused it: ${msg.slice(0, 300)}`);
  }
  await logActivity(ACTIONS.MEMBER_ADMIN, "email", null, `Sent a test email to ${to}`);
  return ok(`The mail server accepted the test email for ${to}. Server reply: ${reply || "(none)"} — check the inbox and spam folder. If it doesn't arrive, search for the id in that reply in cPanel → Track Delivery.`);
}
