import { rawPrisma as prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { fmtBytes, fmtDateTime } from "@/lib/format";
import { uploadBackupAction } from "./actions";
import { CreateBackup, BackupRowActions } from "./backup-client";

export const metadata = { title: "Data & Backups" };

export default async function BackupsPage() {
  await requireAdmin();
  const s = await getSettings();
  const records = await prisma.backupRecord.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, createdAt: true, kind: true, filename: true, sizeBytes: true, sha256: true, recordCounts: true, note: true, data: false } });
  const withData = new Set((await prisma.backupRecord.findMany({ where: { NOT: { data: null } }, select: { id: true } })).map((r) => r.id));
  const lastManual = records.find((r) => r.kind === "MANUAL");
  const overdue = !lastManual || Date.now() - lastManual.createdAt.getTime() > s.backupReminderDays * 86400_000;
  return (
    <>
      <PageHeader title="Data & Backups" description="Complete database backups with checksums. Every backup is verified before it can be restored, and a safety snapshot is always taken first." />
      {overdue ? <p role="status" className="mb-4 rounded-md bg-amber-400/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">{lastManual ? `Your last manual backup was ${fmtDateTime(lastManual.createdAt, s.timeZone)}.` : "You have not made a manual backup yet."} Make one now and keep the file somewhere safe (outside this app).</p> : null}
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title="Backups and restore points" description={`The newest ${s.keepBackupSnapshots} keep their data here; download the ones you want to keep long-term.`} actions={<CreateBackup />} />
          {records.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-surface-2 text-left text-[11px] uppercase tracking-wide text-muted"><th className="px-3 py-2">Created</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Records</th><th className="px-3 py-2">Size</th><th className="px-3 py-2">Checksum</th><th className="px-3 py-2" /></tr></thead>
              <tbody>{records.map((r) => {
                const counts = r.recordCounts as Record<string, number>;
                return (
                  <tr key={r.id} className="border-t border-border">
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDateTime(r.createdAt, s.timeZone)}<div className="text-xs text-muted">{r.note}</div></td>
                    <td className="px-3 py-2"><Badge tone={r.kind === "MANUAL" ? "blue" : "neutral"}>{r.kind === "MANUAL" ? "Manual" : r.kind === "PRE_RESTORE" ? "Before restore" : "Before import"}</Badge></td>
                    <td className="px-3 py-2 text-xs">{(counts.Opportunity ?? 0).toLocaleString()} opportunities · {(counts.PostingHistory ?? 0).toLocaleString()} history · {Object.values(counts).reduce((a, b) => a + b, 0).toLocaleString()} total</td>
                    <td className="px-3 py-2 text-xs tabular">{fmtBytes(r.sizeBytes)}</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-muted" title={r.sha256}>{r.sha256.slice(0, 12)}…</td>
                    <td className="px-3 py-2 text-right">{withData.has(r.id) ? <BackupRowActions id={r.id} label={fmtDateTime(r.createdAt, s.timeZone)} /> : <span className="text-xs text-muted">Data pruned</span>}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          ) : <Empty>No backups yet.</Empty>}
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Restore from a file" description="Upload a .json.gz backup downloaded from City Reach." />
            <ActionForm action={uploadBackupAction} encType="multipart/form-data" resetOnSuccess className="space-y-3 p-4">
              <input type="file" name="file" accept=".gz,.json,application/gzip,application/json" required className="text-sm" aria-label="Backup file" />
              <Button type="submit" variant="secondary">Upload and verify</Button>
              <p className="text-xs text-muted">The file is checked (format, checksum, record counts, references) and added to the list. Nothing changes until you choose Restore and confirm. Hosted on Vercel, uploads are limited to about 4 MB — restore larger backups from the list above or with the command-line steps in the Backup guide.</p>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader title="What a backup contains" />
            <ul className="list-disc space-y-1 p-4 pl-8 text-xs text-muted">
              <li>All geography, opportunities, campaigns, posts, templates, ads, brands, images, posting history, activity log, settings and saved filters.</li>
              <li>Not included: your password, sign-in sessions and the stored backups themselves. Restoring never changes your login.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
