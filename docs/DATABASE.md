# Database

PostgreSQL, managed with Prisma 7. Source of truth: [`prisma/schema.prisma`](../prisma/schema.prisma). Migrations: `prisma/migrations/` (apply with `npm run db:migrate`).

## Tables

| Spec table | Model(s) | Notes |
|---|---|---|
| Users | `User`, `Session`, `RateLimit` | One owner; sessions store a token hash |
| Countries / States / Counties / Cities | `Country`, `State`, `County`, `City` | Unique per parent (`[countryId,name]`, `[stateId,name]`) |
| (Regions) | `Region`, `RegionCity` | Nearby communities, linked not copied |
| Facebook opportunities | `Opportunity` | `normalizedUrl` unique; indexes on state, city, county, category, status, type, favorite, approvals, membership, next eligible, name |
| Categories | `Category` | |
| Brands | `Brand` | Optional logo → `MediaAsset` |
| Service advertisements | `ServiceAd` | `price` is `DECIMAL(10,2)` |
| Media assets | `MediaAsset` | Image bytes in `bytea`, SHA-256 for de-duplication |
| Post templates | `Post` (+ `PostImage`) | `isTemplate`, `isDraft`, ordered images |
| Campaigns | `Campaign`, `CampaignState`, `CampaignCity`, `CampaignTemplate` | Variable values stored on the campaign |
| Campaign opportunities | `CampaignOpportunity` | |
| Posting queues | `PostingQueue`, `PostingQueueItem` | Rendered text per opportunity |
| Posting history | `PostingHistory` | Snapshots names/places so history stays readable after edits |
| Activity logs | `ActivityLog` | |
| Application settings | `AppSetting` | Key/value JSON |
| Backup records | `BackupRecord` | Gzipped snapshot + checksum + counts |
| (Saved filters) | `FilterPreset` | |

## Enumerations

- `ApprovalStatus`: `NO_APPROVAL`, `APPROVAL_REQUIRED`, `NOT_CHECKED` (default), `NOT_APPLICABLE`
- `MembershipStatus`: `NOT_JOINED`, `JOINED`, `REQUEST_PENDING`, `REQUEST_DECLINED`, `NOT_APPLICABLE`, `NOT_CHECKED` (default)
- `TriState` (rule permissions): `YES`, `NO`, `UNKNOWN` (default)
- `PostStatus`: `DRAFT`, `SCHEDULED_INTERNAL`, `READY_TO_POST`, `POSTED`, `PENDING_APPROVAL`, `REJECTED`, `SKIPPED`, `FAILED`
- `PostingMethod`: `MANUAL`, `META_API`
- `CampaignStatus`, `RecordStatus`, `OpportunityType`, `QueueStatus`, `BackupKind`

## Relationship rules

- Geography uses `ON DELETE RESTRICT` (a state with cities or opportunities can't be deleted).
- Deleting a city is only allowed when it has no opportunities; county/city links on opportunities use `SET NULL`.
- History rows keep working if an opportunity, campaign, post or brand is removed (`SET NULL` + snapshots).
- Join tables cascade with their campaign or region; master records are never removed by them.

## Changing the schema

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate:dev -- --name describe_change` against a development database (creates a new migration folder).
3. Review the SQL — it must not drop or truncate data that matters.
4. Commit; production applies it on the next deploy (`prisma migrate deploy`).
