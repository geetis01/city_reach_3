# Security

| Control | Implementation |
|---|---|
| Single owner, no registration | Only `/login` is public. There are no sign-up, invite or membership routes. The owner is created by the seed or `npm run set-password`. |
| Password storage | bcrypt, cost 12. Minimum 12 characters with upper-case, lower-case and a number when changed in the app. Unknown usernames are compared against a dummy hash so timing doesn't reveal valid usernames. |
| Sessions | 256-bit random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). Only the token's SHA-256 is stored. Expires after `SESSION_DAYS` (default 7). Password change or *Sign out all other sessions* revokes the rest. |
| Server-side authorization | Middleware redirects requests without a session cookie; every page, server action and download route then validates the session against the database (`requireOwner` / `ownerOrNull`). |
| CSRF | All changes go through Next.js Server Actions (POST only; the framework rejects requests whose `Origin` doesn't match the host). Route handlers are read-only downloads. |
| Rate limiting | Stored in PostgreSQL (works across serverless instances): sign-in 5 per 15 min per address and 10 per 15 min per username; password change 5 / 15 min; AI 30 / 10 min; imports 20 / hour; backup uploads 10 / hour; restores 5 / hour. |
| Input validation & sanitization | Zod schemas on every action; enum values whitelisted; URLs restricted to http(s) and Facebook URLs normalized; lengths capped. React escapes all output; no user HTML is rendered. CSV exports neutralize formula cells. |
| Uploads | Images limited to 4 MB, type detected from file content (PNG/JPEG/GIF/WebP), stored in the database, served only to the signed-in owner with `nosniff` and a restrictive CSP. |
| Headers | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS; `X-Powered-By` removed; search engines told not to index. |
| Secrets | API keys and Meta page tokens live only in server environment variables. They are never sent to the browser or stored in the database. |
| Soft deletion | Opportunities, brands, ads, posts and campaigns are archived. Posting history is never deleted by the app. Destructive actions require confirmation; restore requires typing `RESTORE`. |
| Backups | SHA-256 checksums, record counts and reference checks before any restore; safety snapshot first; single transaction. |

## Facebook platform compliance

City Reach does **not**: log in to Facebook, store Facebook passwords, scrape pages, automate a browser, post to groups automatically, create accounts, solve or bypass CAPTCHAs, call undocumented APIs, or try to evade platform limits.

The optional Meta integration uses the official Graph API endpoint `POST /{page-id}/feed` for **Pages you manage**, with page access tokens you obtain from Meta and store in `META_PAGE_TOKENS`. It is clearly labeled in the Posting Center and in history (*Meta API (official)* vs *Manual (owner confirmed)*).

## Notes

- Sign-in rate limiting uses the `X-Forwarded-For` address supplied by the host (Vercel sets this). Per-username limiting also applies, so spoofing an address does not allow unlimited guessing.
- Keep the repository private and never commit `.env`.
