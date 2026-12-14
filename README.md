# City Reach 3

**Version 3.0.0** · A free member app for organizing local Facebook groups and pages. Members sign up, confirm their email, and start as Beginner; admins grant Pro (free), which unlocks the shared Master List.

City Reach organizes Facebook groups and pages by **Country → State → City**, tracks membership and approval rules for each one, and turns daily posting into a fast, organized, *manual-assisted* workflow. It records only what you confirm, and it never automates Facebook groups.

---

## What's inside

| Area | Screens |
|---|---|
| Command center | Dashboard (every number counted from the database), quick actions |
| Opportunity database | Master List, Facebook Groups, Facebook Pages, Favorites, Down & Dirty, opportunity detail/edit |
| Geography | States, Cities, Regions (nearby communities grouped without copying records) |
| Discovery | Builds Facebook search links by place and topic; quick-save of results you have reviewed |
| Content | Post Builder (images, video link, CTA, variables, preview, localized versions, drafts, templates, optional AI), Service Ads, Brands |
| Posting | Posting Center sessions/queues, Posting History (permanent), Activity Log |
| Campaigns | Campaign Manager with list and calendar views and verified statistics |
| Data | Import/Export (CSV & JSON wizard), Data & Backups (checksummed backups, verified restore), Settings |

Key rules built in:

- **Unknown stays unknown.** New records start as *Not checked* / *Unknown*. Imports never fill missing fields.
- **Down & Dirty** = a *group* where joining **and** posting are both confirmed *No approval*. *Not checked* never qualifies.
- **Duplicate protection.** Facebook URLs are normalized (`m.`/`www.`/`fb.com`, query strings, `/about`, `/posts/…`, letter case) and unique.
- **Opening Facebook or copying a post never records anything.** Only **Mark Posted** (your confirmation) or a successful official Meta API response does.
- **Next eligible date** = last posted + the group's minimum days between posts (or your default interval), moved to the next allowed weekday.
- **Similar-content warning** when the same or very similar text went to the same group in the last 30 days.

## Technology

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 with shadcn/ui-style components · PostgreSQL · Prisma 7 (pg driver adapter) · single-owner authentication with database sessions.

## Quick start (local)

Requirements: Node.js 20.19 or newer, PostgreSQL 14 or newer.

```bash
npm install                      # also generates the Prisma client
cp .env.example .env             # then set DATABASE_URL and OWNER_PASSWORD
npm run db:migrate               # create the tables
npm run db:seed                  # states, Grayling MI, brands, ads, settings, owner account
# remove OWNER_PASSWORD from .env now
npm run dev                      # http://localhost:3000
```

Sign in with `OWNER_USERNAME` (default `kelly`) and the password you set. Passwords must be at least 12 characters with upper-case, lower-case and a number when changed in the app.

To reset or create the owner password at any time: `npm run set-password -- kelly`.

## Documentation

| Document | Purpose |
|---|---|
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deploy to Vercel with Neon or Supabase PostgreSQL (step by step) |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) | How to use every screen day to day |
| [docs/BACKUP_AND_RESTORE.md](docs/BACKUP_AND_RESTORE.md) | Backups, restore points, restoring, disaster recovery |
| [docs/DATABASE.md](docs/DATABASE.md) | Schema, tables, relationships and migrations |
| [docs/SECURITY.md](docs/SECURITY.md) | Authentication, authorization, CSRF, rate limits, headers, Facebook compliance |
| [docs/TESTING.md](docs/TESTING.md) | Test suites and the latest results |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Architecture and build plan |
| [docs/csv-import-template.csv](docs/csv-import-template.csv) | Import template (also downloadable in the app) |
| [CHANGELOG.md](CHANGELOG.md) | Version history |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run vercel-build` | Used automatically by Vercel: generate client, apply migrations, build |
| `npm run db:migrate` | Apply pending migrations (`prisma migrate deploy`) — never drops data |
| `npm run db:seed` | Idempotent seed; safe to re-run, never overwrites your edits |
| `npm run set-password` | Create the owner or reset the password; signs out every session |
| `npm test` | Unit and database integration tests (uses `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Browser end-to-end tests against a production build and a test database |

## Project layout

```
prisma/              schema.prisma, migrations/, seed.ts
src/app/(app)/       every signed-in screen (server components + server actions)
src/app/api/         read-only routes: export, backup download, media, health
src/app/login/       sign-in
src/components/      UI kit (src/components/ui) and shared screens
src/lib/             business logic: opportunities, posting, import, backup, eligibility, AI, Meta
tests/               Vitest unit + integration tests
e2e/                 Playwright end-to-end tests
docs/                guides
```

## Facebook compliance

City Reach is a **manual-assisted** tool. It does not log in to Facebook, scrape, automate browsers, post to groups automatically, bypass CAPTCHAs, collect Facebook passwords or use undocumented APIs. Discovery only builds normal Facebook search links that you open while signed in. The optional Meta integration publishes only to **Pages you manage**, through Meta's official Graph API, using page tokens you provide on the server.
