-- Every niche a member adds joins the shared niche list. Record who added it.
ALTER TABLE "Niche" ADD COLUMN "createdById" TEXT;

-- 1. A private niche whose name matches a shared one (any letter case): move its tags to the shared niche, then drop it.
INSERT INTO "OpportunityNiche" ("opportunityId", "nicheId")
SELECT x."opportunityId", s."id"
FROM "OpportunityNiche" x
JOIN "Niche" p ON p."id" = x."nicheId" AND p."ownerId" IS NOT NULL
JOIN "Niche" s ON s."ownerId" IS NULL AND lower(s."name") = lower(p."name")
ON CONFLICT DO NOTHING;
DELETE FROM "Niche" p
WHERE p."ownerId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "Niche" s WHERE s."ownerId" IS NULL AND lower(s."name") = lower(p."name"));

-- 2. Private niches with the same name from different members: keep the oldest, move the others' tags to it.
CREATE TEMP TABLE "_niche_keep" AS
SELECT DISTINCT ON (lower("name")) lower("name") AS lname, "id" AS keep_id
FROM "Niche" WHERE "ownerId" IS NOT NULL
ORDER BY lower("name"), "createdAt", "id";
INSERT INTO "OpportunityNiche" ("opportunityId", "nicheId")
SELECT x."opportunityId", k.keep_id
FROM "OpportunityNiche" x
JOIN "Niche" p ON p."id" = x."nicheId" AND p."ownerId" IS NOT NULL
JOIN "_niche_keep" k ON k.lname = lower(p."name") AND k.keep_id <> p."id"
ON CONFLICT DO NOTHING;
DELETE FROM "Niche" p
USING "_niche_keep" k
WHERE p."ownerId" IS NOT NULL AND k.lname = lower(p."name") AND k.keep_id <> p."id";
DROP TABLE "_niche_keep";

-- 3. The remaining private niches become shared, remembering who added them.
UPDATE "Niche" SET "createdById" = "ownerId", "ownerId" = NULL WHERE "ownerId" IS NOT NULL;

-- Shared niche names are unique whatever the letter case.
CREATE UNIQUE INDEX "Niche_shared_lower_name_key" ON "Niche" (lower("name")) WHERE "ownerId" IS NULL;
