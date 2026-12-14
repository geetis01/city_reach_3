import "server-only";
import { createHash } from "crypto";
import { gzipSync, gunzipSync } from "zlib";
import { rawPrisma as prisma } from "./db";
import { getSettings } from "./settings";
import { logActivity, ACTIONS } from "./activity";
import type { BackupKind } from "@/generated/prisma/client";

export const BACKUP_FORMAT = "city-reach-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const APP_VERSION = "3.0.0";

/**
 * Tables in dependency order (parents first). Users, sessions, rate limits and stored backups are
 * deliberately excluded: restoring never changes the owner login or deletes restore points.
 */
export const TABLES = [
  ["Country", "country"], ["State", "state"], ["County", "county"], ["City", "city"], ["Region", "region"], ["RegionCity", "regionCity"],
  ["Category", "category"], ["MediaAsset", "mediaAsset"], ["Brand", "brand"], ["ServiceAd", "serviceAd"], ["Post", "post"], ["PostImage", "postImage"],
  ["Campaign", "campaign"], ["CampaignState", "campaignState"], ["CampaignCity", "campaignCity"], ["CampaignTemplate", "campaignTemplate"],
  ["Opportunity", "opportunity"], ["CampaignOpportunity", "campaignOpportunity"], ["PostingQueue", "postingQueue"], ["PostingQueueItem", "postingQueueItem"],
  ["PostingHistory", "postingHistory"], ["ActivityLog", "activityLog"], ["AppSetting", "appSetting"], ["FilterPreset", "filterPreset"],
] as const;
type TableName = (typeof TABLES)[number][0];
type Rows = Record<string, unknown>[];

export type BackupEnvelope = {
  format: string;
  formatVersion: number;
  appVersion: string;
  createdAt: string;
  counts: Record<string, number>;
  sha256: string;
  tables: Record<TableName, Rows>;
};

// ── serialization (Bytes ↔ base64, Decimal → string, Date → ISO) ──
function encodeValue(v: unknown): unknown {
  if (v instanceof Uint8Array) return { $bytes: Buffer.from(v).toString("base64") };
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === "object" && "toFixed" in v && typeof (v as { toFixed: unknown }).toFixed === "function" && !(Array.isArray(v))) return String(v);
  return v;
}
function decodeValue(v: unknown): unknown {
  if (v && typeof v === "object" && !Array.isArray(v) && "$bytes" in (v as object)) return Buffer.from((v as { $bytes: string }).$bytes, "base64");
  return v;
}

/** Stable JSON so the checksum does not depend on key order. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonical((v as Record<string, unknown>)[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}

export async function buildBackup(): Promise<BackupEnvelope> {
  const tables = {} as Record<TableName, Rows>;
  const counts: Record<string, number> = {};
  for (const [name, delegate] of TABLES) {
    const rows = (await (prisma as unknown as Record<string, { findMany: () => Promise<Rows> }>)[delegate].findMany()) as Rows;
    tables[name] = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, encodeValue(v)])));
    counts[name] = rows.length;
  }
  const sha256 = createHash("sha256").update(canonical(tables)).digest("hex");
  return { format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, appVersion: APP_VERSION, createdAt: new Date().toISOString(), counts, sha256, tables };
}

export function packBackup(env: BackupEnvelope) {
  return gzipSync(Buffer.from(JSON.stringify(env)));
}

export type VerifyResult = { ok: true; envelope: BackupEnvelope } | { ok: false; error: string };

/** Integrity checks done before any restore. */
export function verifyBackup(raw: Buffer): VerifyResult {
  let text: string;
  try {
    text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  } catch {
    return { ok: false, error: "The file is not a readable backup (decompression failed)." };
  }
  let env: BackupEnvelope;
  try {
    env = JSON.parse(text);
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }
  if (env?.format !== BACKUP_FORMAT) return { ok: false, error: "This is not a City Reach backup file." };
  if (env.formatVersion > BACKUP_FORMAT_VERSION) return { ok: false, error: `Backup format ${env.formatVersion} is newer than this app supports (${BACKUP_FORMAT_VERSION}). Update the app first.` };
  if (!env.tables || typeof env.tables !== "object") return { ok: false, error: "Backup has no data tables." };
  for (const [name] of TABLES) {
    if (!Array.isArray(env.tables[name])) return { ok: false, error: `Backup is missing the ${name} table.` };
    if (env.counts?.[name] !== env.tables[name].length) return { ok: false, error: `Record count mismatch in ${name} (expected ${env.counts?.[name]}, found ${env.tables[name].length}).` };
  }
  const sha = createHash("sha256").update(canonical(env.tables)).digest("hex");
  if (sha !== env.sha256) return { ok: false, error: "Checksum mismatch: the backup file was modified or is corrupted." };
  // Referential sanity: every foreign key in the backup points at a row in the backup.
  const ids = (t: TableName) => new Set(env.tables[t].map((r) => r.id as string));
  const checks: [TableName, string, TableName][] = [
    ["State", "countryId", "Country"], ["City", "stateId", "State"], ["Opportunity", "stateId", "State"], ["Opportunity", "countryId", "Country"],
    ["PostingQueueItem", "queueId", "PostingQueue"], ["PostingQueueItem", "opportunityId", "Opportunity"], ["CampaignOpportunity", "opportunityId", "Opportunity"],
    ["CampaignOpportunity", "campaignId", "Campaign"], ["PostImage", "assetId", "MediaAsset"], ["PostImage", "postId", "Post"],
  ];
  for (const [t, fk, parent] of checks) {
    const p = ids(parent);
    const bad = env.tables[t].find((r) => r[fk] && !p.has(r[fk] as string));
    if (bad) return { ok: false, error: `Broken reference: ${t}.${fk} points to a missing ${parent}.` };
  }
  return { ok: true, envelope: env };
}

/** Saves a gzipped snapshot as a BackupRecord (a restore point inside the database). */
export async function createSnapshot(kind: BackupKind, note?: string) {
  const env = await buildBackup();
  const data = packBackup(env);
  const rec = await prisma.backupRecord.create({
    data: {
      kind, note, filename: `city-reach-backup-${env.createdAt.replace(/[:.]/g, "-")}.json.gz`, sizeBytes: data.length,
      sha256: env.sha256, recordCounts: env.counts, data,
    },
  });
  await pruneSnapshots();
  if (kind === "MANUAL") await logActivity(ACTIONS.BACKUP_CREATED, "backup", rec.id, `Created backup (${Object.values(env.counts).reduce((a, b) => a + b, 0)} records)`);
  return rec;
}

/** Keep the newest N snapshots' data; older records keep their metadata. */
async function pruneSnapshots() {
  const s = await getSettings();
  const old = await prisma.backupRecord.findMany({ where: { NOT: { data: null } }, orderBy: { createdAt: "desc" }, skip: s.keepBackupSnapshots, select: { id: true } });
  if (old.length) await prisma.backupRecord.updateMany({ where: { id: { in: old.map((o) => o.id) } }, data: { data: null } });
}

/** Replace all application data with the backup's data, after taking a safety snapshot. */
export async function restoreBackup(env: BackupEnvelope, sourceLabel: string) {
  const safety = await createSnapshot("PRE_RESTORE", `Before restoring ${sourceLabel}`);
  const quoted = TABLES.map(([n]) => `"${n}"`).join(", ");
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`TRUNCATE ${quoted} CASCADE`);
    const d = tx as unknown as Record<string, { createMany: (a: { data: Rows }) => Promise<unknown>; update: (a: unknown) => Promise<unknown> }>;
    for (const [name, delegate] of TABLES) {
      let rows = env.tables[name].map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, decodeValue(v)])));
      if (name === "MediaAsset") rows = rows.map((r) => ({ ...r, brandId: null })); // re-linked after brands exist
      if (name === "ActivityLog") rows = rows.map(({ details, ...r }) => (details === null || details === undefined ? r : { ...r, details }));
      for (let i = 0; i < rows.length; i += 500) await d[delegate].createMany({ data: rows.slice(i, i + 500) });
    }
    for (const m of env.tables.MediaAsset) {
      if (m.brandId) await tx.mediaAsset.update({ where: { id: m.id as string }, data: { brandId: m.brandId as string } });
    }
    await logActivity(ACTIONS.BACKUP_RESTORED, "backup", safety.id,
      `Restored backup from ${sourceLabel} (created ${env.createdAt}). Safety snapshot saved first.`, { counts: env.counts, safetySnapshotId: safety.id }, tx);
  }, { timeout: 300_000, maxWait: 10_000 });
  return { safetyId: safety.id };
}
