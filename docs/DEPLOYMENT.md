# Deployment — Vercel + hosted PostgreSQL

This guide deploys City Reach to **Vercel** with a hosted PostgreSQL database (**Neon** or **Supabase**). Nothing here is public: there is no sign-up page, and every screen requires the owner login.

> Do not deploy until you have read this guide end to end. Deploying to production is your decision; City Reach never deploys or publishes itself.

## 1. Create the database

**Neon** (neon.tech) → create a project → database `cityreach`. From *Connection details* copy two strings:

- **Pooled** connection (host contains `-pooler`) → this is `DATABASE_URL`
- **Direct** connection (no `-pooler`) → this is `DIRECT_URL` (used only for migrations)

Both should end with `?sslmode=require`.

**Supabase** → Project settings → Database → Connection string:
- *Transaction pooler* (port 6543) → `DATABASE_URL`
- *Session / direct* (port 5432) → `DIRECT_URL`

## 2. Put the code in a Git repository

Push this folder to a **private** GitHub repository (`.env` is git-ignored and must never be committed).

## 3. Import the project in Vercel

1. Vercel → *Add New… → Project* → choose the repository.
2. Framework preset: **Next.js** (detected automatically). Under *Build and Output Settings*, set **Build Command** to `npm run vercel-build` — it generates the Prisma client, applies migrations, then builds.
3. **Environment Variables** (Production, and Preview only if you use a separate preview database):

| Name | Value |
|---|---|
| `DATABASE_URL` | pooled connection string |
| `DIRECT_URL` | direct connection string |
| `SESSION_DAYS` | `7` (optional) |
| `AI_API_KEY`, `AI_PROVIDER`, `AI_MODEL` | optional, see Settings → AI |
| `META_PAGE_TOKENS`, `META_GRAPH_VERSION` | optional, see Settings → Meta |

> **Preview deployments run migrations too.** If you connect Preview deployments to your production database, any migration in a preview branch is applied to production. Either use a separate Neon branch for Preview, or turn Preview deployments off.

4. Deploy.

## 4. Create the owner account (once)

From your own computer, in the project folder:

```bash
npm install
DATABASE_URL="<DIRECT_URL value>" OWNER_USERNAME=kelly OWNER_PASSWORD='<a strong password>' npm run db:seed
```

The seed is idempotent: it adds the 50 states + DC, Michigan → Crawford County → Grayling, the 8 categories, the 8 MK Enterprise brands, the 3 service ads, an example template and default settings. It creates the owner only if none exists. It never creates Facebook groups or pages.

Afterwards, clear `OWNER_PASSWORD` from your shell history if needed. To change the password later: `npm run set-password -- kelly` (with `DATABASE_URL` set), or Settings → Change password.

## 5. First sign-in

Open `https://<your-project>.vercel.app/login`, sign in, then:

1. **Settings** → confirm owner, company, Michigan / Grayling defaults and time zone `America/Detroit`.
2. **Data & Backups** → *Create & download backup* to confirm backups work.
3. Optional: attach your own domain in Vercel → Domains.

## 6. Updating the application safely

1. **Download a backup first** (Data & Backups).
2. Push the new version. Vercel runs `prisma migrate deploy`, which only applies new migration files in order. City Reach migrations are additive; they never drop your data.
3. If a deployment fails, Vercel keeps serving the previous version. Fix and redeploy.

## Limits to know on Vercel

| Limit | Effect | What to do |
|---|---|---|
| Request bodies ≈ 4.5 MB | Image uploads are capped at 4 MB; backup *uploads* above ~4 MB are rejected | Restore large backups from the list in Data & Backups (stored in the database), or use the command-line restore in BACKUP_AND_RESTORE.md |
| Function duration | Very large restores/imports may exceed the default timeout on the Hobby plan | Import in batches (≤ 5,000 rows each); for very large restores use the command-line method |
| Ephemeral disk | Nothing is stored on disk | Images and backups are stored in PostgreSQL by design |

## Running elsewhere (optional)

Any Node.js 20.19+ host works:

```bash
npm ci
npm run db:migrate
npm run build
npm start            # port 3000; put HTTPS (a reverse proxy) in front of it
```

The session cookie is `Secure` in production, so serve over HTTPS.
