# City Reach 2.0 — Implementation Plan

## Architecture

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript | Server components for reads, Server Actions for writes |
| Styling | Tailwind CSS 4 with shadcn/ui-style components | Components live in `src/components/ui` (written in the shadcn pattern; no runtime CLI needed) |
| Database | PostgreSQL 14+ | Hosted (Neon / Supabase) on Vercel |
| ORM | Prisma 7 with the `pg` driver adapter | Schema in `prisma/schema.prisma`, migrations in `prisma/migrations` |
| Auth | Single owner, bcrypt password hash, DB-backed sessions | No registration routes exist |
| Media | Images stored in PostgreSQL (`MediaAsset.data`) | Survives serverless redeploys; served through an authenticated route |
| AI | Optional, modular provider (`src/lib/ai`) | Anthropic or OpenAI-compatible; keys only in server env vars |
| Meta | Optional Graph API publishing for **Pages only** (`src/lib/meta`) | Groups are always manual |

## Security model

- Every page under `src/app/(app)` calls `requireOwner()`, which validates the session against the database. Middleware additionally redirects requests with no session cookie.
- Every Server Action starts with `requireOwner()`. All data changes go through Server Actions, which Next.js protects against CSRF (POST-only, Origin must match Host). Route handlers are read-only downloads (export, backup, media) and check the session.
- Session cookie: random 256-bit token, `HttpOnly`, `SameSite=Lax`, `Secure` in production. Only its SHA-256 is stored.
- Rate limiting is stored in the database (works across serverless instances): login, AI calls, import and restore.
- All input is validated with Zod on the server. React escapes output; no raw HTML is rendered from user data.
- Soft deletion: opportunities, brands, ads, posts and campaigns are archived, not deleted. Posting history is permanent.
- Backups carry a SHA-256 checksum and a format version, which are verified before any restore. Every restore and import first writes an automatic safety snapshot.

## Core rules carried from the spec

- Unknown values stay unknown: approval fields default to `NOT_CHECKED`, permission fields to `UNKNOWN`, counts to empty.
- **Down & Dirty** = type Group, active, `joinApproval = NO_APPROVAL` **and** `postApproval = NO_APPROVAL`. `NOT_CHECKED` never qualifies.
- Facebook URLs are normalized (host, `www./m./web./mbasic.`, `fb.com`, tracking parameters, trailing paths such as `/about`, `/posts/...`) and stored in a unique `normalizedUrl` column.
- Opening Facebook or copying a post never records a post. Only **Mark Posted** (owner confirmation) or a successful official Meta API response does.
- Next eligible posting date = last posted + recorded minimum days between posts (or the default interval from Settings when none is recorded), moved forward to the next allowed weekday when weekdays are recorded.
- Similar-content warning: Jaccard similarity of word trigrams ≥ 0.6 (or identical normalized text) against the same opportunity's posts in the last 30 days.

## Build phases

1. Schema + migration + seed (countries, 50 states + DC, Michigan/Crawford County/Grayling, categories, 8 brands, 3 service ads, example template, settings).
2. App shell: login, sessions, middleware, sidebar, theme.
3. Geography + opportunities: CRUD, duplicate detection, master list filters/sort/pagination/presets, bulk actions, Down & Dirty, Favorites, Discovery.
4. Brands, Service Ads, media, Post Builder + templates + variables + AI.
5. Campaign Manager (list + calendar), regions.
6. Posting Center queues, Posting History, Activity Log, Dashboard.
7. Import/Export wizard, Backups/Restore, Settings.
8. Testing (unit + end-to-end against a real PostgreSQL), fixes, docs.
