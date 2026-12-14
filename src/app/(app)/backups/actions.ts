"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin as requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { createSnapshot, packBackup, restoreBackup, verifyBackup } from "@/lib/backup";
import { filesFrom } from "@/lib/media";
import { rateLimit } from "@/lib/ratelimit";
import { refreshAllEligibility } from "@/lib/opportunities";

export async function createBackupAction(): Promise<ActionResult> {
  await requireOwner();
  const rec = await createSnapshot("MANUAL", "Manual backup");
  revalidatePath("/backups");
  return ok("Backup created", { id: rec.id });
}

/** Upload a backup file: it is verified and stored as a restore point. Nothing is restored yet. */
export async function uploadBackupAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  if (!(await rateLimit("backup-upload", 10, 3600))) return fail("Too many uploads. Try again later.");
  const file = filesFrom(fd, "file")[0];
  if (!file) return fail("Choose a backup file");
  const buf = Buffer.from(await file.arrayBuffer());
  const v = verifyBackup(buf);
  if (!v.ok) return fail(`Backup rejected: ${v.error}`);
  const data = buf[0] === 0x1f && buf[1] === 0x8b ? buf : packBackup(v.envelope);
  const rec = await prisma.backupRecord.create({
    data: { kind: "MANUAL", filename: file.name.slice(0, 200), sizeBytes: data.length, sha256: v.envelope.sha256, recordCounts: v.envelope.counts, data, note: `Uploaded file (created ${v.envelope.createdAt})` },
  });
  revalidatePath("/backups");
  return ok(`Verified "${file.name}": checksum and record counts match. It is now listed below — choose Restore to use it.`, { id: rec.id });
}

export async function verifyStoredAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const b = await prisma.backupRecord.findUnique({ where: { id } });
  if (!b?.data) return fail("Backup data not available");
  const v = verifyBackup(Buffer.from(b.data));
  return v.ok ? ok("Integrity verified: checksum and record counts match.") : fail(v.error);
}

export async function restoreAction(id: string, typed: string): Promise<ActionResult> {
  await requireOwner();
  if (typed.trim().toUpperCase() !== "RESTORE") return fail('Type RESTORE to confirm.');
  if (!(await rateLimit("restore", 5, 3600))) return fail("Too many restores in the last hour.");
  const b = await prisma.backupRecord.findUnique({ where: { id } });
  if (!b?.data) return fail("Backup data not available");
  const v = verifyBackup(Buffer.from(b.data));
  if (!v.ok) return fail(`Integrity check failed, nothing was changed: ${v.error}`);
  try {
    const r = await restoreBackup(v.envelope, b.filename);
    await refreshAllEligibility();
    revalidatePath("/", "layout");
    return ok(`Restored. A safety snapshot of the previous data was saved first.`, { id: r.safetyId });
  } catch (e) {
    return fail(`Restore failed and was rolled back: ${(e as Error).message}`);
  }
}

export async function deleteBackupAction(id: string): Promise<ActionResult> {
  await requireOwner();
  await prisma.backupRecord.delete({ where: { id } });
  revalidatePath("/backups");
  return ok("Backup deleted");
}
