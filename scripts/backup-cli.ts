/**
 * Command-line backup and restore (for large databases or disaster recovery).
 *
 *   npm run backup:create  -- ./my-backup.json.gz
 *   npm run backup:restore -- ./my-backup.json.gz        (asks you to type RESTORE)
 *
 * Uses DATABASE_URL (or DIRECT_URL when set). Restore verifies the file first and saves a
 * safety snapshot of the current data before replacing anything.
 */
import "dotenv/config";
import fs from "fs";
import readline from "readline";

if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

async function main() {
  const { buildBackup, packBackup, verifyBackup, restoreBackup } = await import("../src/lib/backup");
  const { refreshAllEligibility } = await import("../src/lib/opportunities");
  const { prisma } = await import("../src/lib/db");
  const [cmd, file] = process.argv.slice(2);
  if (cmd === "create") {
    const out = file || `city-reach-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json.gz`;
    const env = await buildBackup();
    fs.writeFileSync(out, packBackup(env));
    console.log(`Backup written to ${out} (${Object.values(env.counts).reduce((a, b) => a + b, 0)} records, sha256 ${env.sha256.slice(0, 12)}…)`);
  } else if (cmd === "restore") {
    if (!file) throw new Error("Give the backup file path");
    const v = verifyBackup(fs.readFileSync(file));
    if (!v.ok) throw new Error(`Backup rejected: ${v.error}`);
    console.log(`Verified backup created ${v.envelope.createdAt}: ${v.envelope.counts.Opportunity} opportunities, ${v.envelope.counts.PostingHistory} history entries.`);
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise<string>((r) => rl.question("This replaces ALL City Reach data. Type RESTORE to continue: ", r));
    rl.close();
    if (answer.trim() !== "RESTORE") { console.log("Cancelled. Nothing changed."); return; }
    const r = await restoreBackup(v.envelope, file);
    await refreshAllEligibility();
    console.log(`Restored. Safety snapshot of the previous data: backup record ${r.safetyId}.`);
  } else {
    console.log("Usage: backup-cli create [file] | restore <file>");
  }
  await prisma.$disconnect();
}

import("../src/lib/db").then(({ runUnscoped }) => runUnscoped(() => main())).catch((e) => { console.error(e.message ?? e); process.exit(1); });
