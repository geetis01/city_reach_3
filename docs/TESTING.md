# Testing — City Reach 2.0.0

> **City Reach 3 note (2026-12-14):** member isolation is checked by `npm run test:isolation` (run against an empty test
> database; 23 checks). The older integration tests in `tests/integration.test.ts` were written for the single-owner
> version (they expect the MK starter brands and service ads) and need updating before they pass. Set
> `CITY_REACH_TEST_OWNER` to a test member's id when running them.


Test date: December 13, 2026. Environment: Node.js 22, PostgreSQL 16, Google Chrome (headless), production build (`next build` + `next start`).

## How to run

```bash
# Unit + database integration tests. Uses a separate database; the runner refuses any
# database whose name does not contain "test", and resets it before running.
TEST_DATABASE_URL="postgresql://…/cityreach_test" npm test

# End-to-end browser tests against a production build (Chrome must be installed,
# or set PW_CHANNEL=chromium after `npx playwright install chromium`).
npm run build
TEST_DATABASE_URL="postgresql://…/cityreach_test" npm run test:e2e
```

All test records are labeled `[TEST]`, live only in the test database, and nothing contacts Facebook (requests to facebook.com are blocked during e2e runs). AI and Meta API calls are tested against mocked responses.

## Results

| Suite | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | ✅ no errors |
| Production build (`next build`) | ✅ compiled with no warnings |
| Unit tests (Vitest) | ✅ 17 / 17 |
| Database integration tests (Vitest + PostgreSQL) | ✅ 17 / 17 |
| End-to-end tests (Playwright + Chrome) | ✅ 15 / 15, run 3 times in a row with no failures |
| Command-line backup → restore | ✅ verified backup, typed confirmation, safety snapshot created |

## Coverage of the required verification list

| Requirement | Verified by |
|---|---|
| Authentication | e2e: protected pages redirect, APIs return 401, wrong password message, no registration route, `HttpOnly`/`SameSite` session cookie, sign-out ends the session |
| Database persistence | every e2e step reads back what earlier steps saved (across page loads and a server restart between runs) |
| Opportunity creation and editing | e2e: add with Grayling defaults; integration: defaults stay *Not checked/Unknown*, county derived from city, cross-state city rejected, edits logged |
| Geographic organization | integration + e2e: Country → State → County → City, counts on States/Cities, campaign cities, imports creating missing cities/counties |
| Approval tracking | integration: approval and membership changes logged; e2e: colored badges, bulk approval update |
| Down & Dirty filtering | integration: only groups with BOTH approvals confirmed qualify (half-checked, approval-required and pages excluded), joined + promotion filters; e2e: unchecked group never appears |
| Duplicate prevention | unit: 6 URL variations → one key, pages/profile ids; integration: variant rejected; e2e: live duplicate warning blocks saving; import: duplicates in DB and inside the file |
| Post localization | unit: variables from city/campaign/brand, missing values left visible; integration: queue text "Hey Grayling (Crawford County, Michigan)…"; e2e: per-city preview |
| Posting queue operation | integration + e2e: queue building with filters, archived excluded, eligible-today honored; Copy and Open Facebook record nothing; Mark Posted records history, updates totals and next eligible date; similar-content warning; Skip |
| Campaign management | e2e: create with Grayling, add matching opportunities; integration: history linked to campaign and brand; dashboard/campaign stats from records |
| Posting history | integration: pending → posted status change recalculates last posted / next eligible and appends a note; e2e: history row with method and status |
| CSV import and export | integration: validation, errors with reasons, duplicates, no invented data, safety snapshot, update mode lists each change; e2e: full 6-step wizard; export download contains records; unit: formula neutralization round-trip |
| Backup and restoration | integration: full round-trip incl. image bytes, brand logo, decimals; tampered/truncated/foreign files rejected; pruning; owner login untouched; e2e: create & download, upload & verify, typed RESTORE, data returned to backup state, safety snapshot and activity entry |
| Responsive layouts | e2e: no horizontal page overflow at 390, 820 and 1440 px on Dashboard, Master List, Posting Center and Settings; mobile navigation drawer; screenshots reviewed manually |
| Security controls | e2e: sign-in rate limit (6th attempt blocked even with the right password); unit/integration: DB rate limiter; headers checked (`X-Frame-Options`, `nosniff`, HSTS, referrer policy); audit that every server action calls `requireOwner` |

## Manual review

Every screen was opened in the production build and checked for console errors (none) and visual layout at desktop width; the Dashboard, Master List, Add Opportunity, Post Builder, Posting Center workspace and Settings were also reviewed at phone width.

## Problems found during testing and fixed

1. React 19 resets forms after a server action, which cleared the posting-session form after *Count matches* (and would have cleared input after validation errors). Forms now submit without the automatic reset.
2. The import validator rejected partial rows (schema required every field). Fixed to accept any subset of known fields.
3. Form labels were not programmatically linked to their selects. Every field now has an associated label.
4. The dashboard chart pushed the page wider than a phone screen. Grid children are now constrained.
5. Posting controls covered half the screen on phones; they are now sticky only on tablet and desktop.

## Not verified here (needs your environment)

- **`prisma migrate deploy` with the Prisma 7 CLI.** The build sandbox could not download Prisma's native migration engine. The migration SQL was generated by Prisma's own schema engine and applied to PostgreSQL 16 with `psql`; every test above ran against those tables. On your computer or on Vercel, `npm run db:migrate` / `vercel-build` downloads the engine normally. Run it once against an empty database before going live.
- **Live AI and Meta Graph API calls** (tested with mocked responses only; no keys or network access were used).
- **Deployment to Vercel** — not performed; it requires your approval and your accounts.
- Browsers other than Chrome.
