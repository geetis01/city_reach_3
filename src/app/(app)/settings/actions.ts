"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma, rawPrisma } from "@/lib/db";
import { requireOwner, requireAdmin, hashPassword, validatePasswordStrength, destroySession, createSession } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { saveSettings, isValidTimeZone, getSettings } from "@/lib/settings";
import { logActivity, ACTIONS } from "@/lib/activity";
import { refreshAllEligibility } from "@/lib/opportunities";
import { rateLimit } from "@/lib/ratelimit";

export async function setThemeAction(theme: string) {
  await requireOwner();
  const t = ["dark", "light", "system"].includes(theme) ? theme : "dark";
  (await cookies()).set("cr_theme", t, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  await saveSettings({ theme: t as "dark" });
  revalidatePath("/", "layout");
}

const opt = z.string().trim().optional().transform((v) => v || null);
const SettingsInput = z.object({
  ownerName: z.string().trim().min(1).max(120),
  companyName: z.string().trim().max(120),
  defaultCountryId: opt,
  defaultStateId: opt,
  defaultCityId: opt,
  timeZone: z.string().trim().refine(isValidTimeZone, "Unknown time zone"),
  defaultBrandId: opt,
  defaultPostingIntervalDays: z.coerce.number().int().min(0).max(365),
  theme: z.enum(["dark", "light", "system"]),
  aiEnabled: z.boolean(),
  aiProvider: z.enum(["anthropic", "openai"]),
  aiModel: z.string().trim().max(100),
  metaEnabled: z.boolean(),
  backupReminderDays: z.coerce.number().int().min(1).max(365),
  keepBackupSnapshots: z.coerce.number().int().min(1).max(100),
  pageSize: z.coerce.number().int().min(10).max(200),
});

export async function saveSettingsAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const raw = Object.fromEntries(fd.entries());
  const p = SettingsInput.safeParse({ ...raw, aiEnabled: fd.get("aiEnabled") === "on", metaEnabled: fd.get("metaEnabled") === "on" });
  if (!p.success) return fail(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const before = await getSettings();
  if (p.data.defaultCityId && p.data.defaultStateId) {
    const c = await prisma.city.findUnique({ where: { id: p.data.defaultCityId } });
    if (c?.stateId !== p.data.defaultStateId) return fail("Default city must be in the default state");
  }
  await saveSettings(p.data);
  (await cookies()).set("cr_theme", p.data.theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  let extra = "";
  if (before.timeZone !== p.data.timeZone || before.defaultPostingIntervalDays !== p.data.defaultPostingIntervalDays) {
    const n = await refreshAllEligibility();
    extra = ` Recalculated next eligible dates for ${n} opportunities.`;
  }
  await logActivity(ACTIONS.SETTINGS_CHANGED, "settings", null, "Updated application settings");
  revalidatePath("/", "layout");
  return ok("Settings saved." + extra);
}

export async function changePasswordAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireOwner();
  if (!(await rateLimit(`pwchange:${user.id}`, 5, 900))) return fail("Too many attempts. Try again later.");
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!(await bcrypt.compare(current, user.passwordHash))) return fail("Current password is incorrect");
  if (next !== confirm) return fail("New passwords do not match");
  const weak = validatePasswordStrength(next);
  if (weak) return fail(weak);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await destroySession();
  await createSession(user.id);
  await logActivity(ACTIONS.AUTH, "user", user.id, "Password changed; other sessions signed out");
  return ok("Password changed. All other sessions were signed out.");
}

export async function signOutEverywhereAction(): Promise<ActionResult> {
  const user = await requireOwner();
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);
  await logActivity(ACTIONS.AUTH, "user", user.id, "Signed out all other sessions");
  return ok("All other sessions were signed out.");
}

export async function addCategoryAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  // Categories are shared by every member, so only admins manage them.
  await requireAdmin();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (!name) return fail("Category name is required");
  try {
    await prisma.category.create({ data: { name } });
  } catch {
    return fail("That category already exists");
  }
  revalidatePath("/", "layout");
  return ok(`Added category ${name}`);
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const n = await rawPrisma.opportunity.count({ where: { categoryId: id } });
  if (n) return fail(`${n} opportunities use this category. Reassign them first.`);
  await prisma.category.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok("Category deleted");
}
