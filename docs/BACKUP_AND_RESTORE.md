# Backup and Restoration Guide

## What a backup is

A City Reach backup is a single compressed file (`city-reach-backup-<date>.json.gz`) containing **every table of application data**: geography, regions, categories, opportunities, brands, images, service ads, posts and templates, campaigns and their links, posting queues, posting history, activity log, settings and saved filters.

It deliberately **excludes** the owner password, sign-in sessions, rate-limit counters and the stored backups themselves. Restoring therefore never changes your login and never deletes restore points.

Each file carries a format version, the app version, per-table record counts and a **SHA-256 checksum** of the data.

## Making backups

**In the app:** Data & Backups → **Create & download backup**. The backup is saved as a restore point in the database *and* downloaded. Keep downloaded copies somewhere outside the app (a cloud drive, an external disk). The app reminds you when your last manual backup is older than the reminder interval in Settings.

**Automatic restore points** are created before every import (*Before import*) and before every restore (*Before restore*). The newest N restore points keep their data (Settings → *Restore points to keep*); older entries keep only their summary.

**From the command line** (any size, no upload limits):

```bash
DATABASE_URL="<connection string>" npm run backup:create -- ./city-reach-2026-12-13.json.gz
```

Your hosting provider's own database backups (Neon branching/point-in-time restore, Supabase backups) are an additional safety net; enable them too.

## Restoring

Every restore runs these steps, in this order:

1. **Integrity check** — format and version, record counts per table, SHA-256 checksum, and that every reference points to a record inside the backup. Any failure stops the restore with nothing changed.
2. **Safety snapshot** of the current data (*Before restore*).
3. **Replace** all application data with the backup in a single database transaction. If anything fails, the transaction rolls back and your data is unchanged.
4. **Recalculate** next eligible posting dates and log the restore in the Activity Log.

**From a restore point:** Data & Backups → *Verify* (optional) → **Restore** → type `RESTORE` → *Restore*.

**From a downloaded file:** Data & Backups → *Restore from a file* → choose the `.json.gz` → **Upload and verify**. The file is checked and added to the list; then use **Restore** on it as above. On Vercel, uploads are limited to about 4 MB.

**From the command line** (large backups, or when the site is down):

```bash
DATABASE_URL="<connection string>" npm run backup:restore -- ./city-reach-2026-12-13.json.gz
# verifies, shows a summary, asks you to type RESTORE
```

## Undoing a restore or an import

Find the *Before restore* or *Before import* snapshot in Data & Backups and restore it.

## Disaster recovery checklist

1. Create a new PostgreSQL database.
2. Set `DATABASE_URL` / `DIRECT_URL` to it; run `npm run db:migrate`.
3. Run `npm run db:seed` with `OWNER_PASSWORD` to create the owner login.
4. Run `npm run backup:restore -- <your latest downloaded backup>`.
5. Point the Vercel environment variables at the new database and redeploy.

## Application updates never destroy data

Updates only apply new migration files with `prisma migrate deploy`. Migrations in City Reach are additive. Make a backup before every update anyway.
