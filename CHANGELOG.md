# Changelog

All notable changes to City Reach. Versions follow semantic versioning.

## [3.0.0] — 2026-12-14

City Reach 3: a free member app.

### Added
- Member sign-up with email confirmation (link + username, never a password), sign-in by username or email, forgot/reset password by email.
- Beginner and Pro levels. Admins upgrade members; members can request Pro in the app.
- Shared Master List curated by admins. Beginners see names, places, categories and member counts; Facebook links, approvals, rules and "Add to my groups" are Pro only (never sent to Beginner browsers).
- Admin screen: members, levels, disable/enable, resend confirmation, Pro requests, verified-email CSV download (all, or opted-in only).
- Welcome page, draft Terms of Use and Privacy Policy pages.
- Per-member data isolation for every member-owned table, including link tables and cross-references.

### Changed
- Unbranded as "City Reach"; no starter brands or service ads.
- The personal list moved to "My Groups & Pages" (/my-list).
- Settings are per member. Shared categories, states and city edits are admin-only. Full backups, AI help and Meta Page publishing are admin-only.

## [2.0.0] — 2026-12-13

First release of City Reach 2.0 — Powered by MK Enterprise.

### Added
- Single-owner authentication with database sessions, password policy, sign-in rate limiting and "sign out everywhere".
- Geography: Country → State → County → City, 50 states + DC preloaded, Michigan / Crawford County / Grayling defaults, regions for nearby communities.
- Master Facebook opportunity database with every field from the specification, URL normalization and duplicate prevention, separate joining/posting approval tracking with color indicators, membership statuses, rule permissions, posting restrictions, favorites, archiving.
- Master List, Facebook Groups, Facebook Pages, Favorites and Down & Dirty screens with search, combined filters, sorting, pagination, saved filter presets and bulk actions.
- Discovery center that builds Facebook search links by place, county, topic and business category, with quick save.
- Post Builder: images (multiple, ordered), video link, website, call to action, campaign and brand, character count, live preview, per-city preview, all localized versions for a campaign, drafts, templates, duplicate, copy, hashtag suggestions, optional AI assistant (Anthropic or OpenAI-compatible).
- Dynamic variables: `{{city}}`, `{{state}}`, `{{county}}`, `{{business_name}}`, `{{website}}`, `{{offer}}`, `{{price}}`, `{{contact_email}}`, `{{phone}}`, `{{call_to_action}}`.
- Posting Center: session builder with filters and match counts, queue workspace with Open Facebook, Copy Post, View Image, Mark Posted / Pending Approval / Rejected, Skip, Edit/Archive Opportunity, Next Opportunity, per-group text edits, rule and similar-content warnings, optional Meta Graph API publishing for Pages.
- Campaign Manager with list and calendar views, variable values, templates, matching-opportunity tools and verified statistics.
- Brand management (8 MK Enterprise brands preloaded) and the Service Advertisement Library (3 starting ads at $99).
- Permanent Posting History with status changes, and a searchable Activity Log.
- Import/Export: CSV and JSON import wizard (upload, mapping, preview, duplicate detection, validation, error report, confirmation, summary), CSV/JSON export of everything, filtered results or selections, posting history export, CSV template.
- Data & Backups: checksummed full backups, automatic restore points before imports and restores, verified restore with typed confirmation, command-line backup/restore.
- Settings for owner, company, defaults, time zone, default brand, posting interval, theme, AI, Meta and backups; category management.
- Dark (navy/charcoal with electric blue) and light themes, collapsible sidebar, responsive layouts.
- Documentation, unit/integration tests and end-to-end tests.
