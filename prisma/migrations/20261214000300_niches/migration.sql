-- Niche marketing: interests/audiences for groups and pages, plus a Nationwide / online location.

CREATE TABLE "Niche" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Niche_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Niche_ownerId_name_key" ON "Niche"("ownerId", "name");
CREATE INDEX "Niche_ownerId_idx" ON "Niche"("ownerId");
-- Shared niche names are unique too (NULLs are distinct in the index above).
CREATE UNIQUE INDEX "Niche_shared_name_key" ON "Niche"("name") WHERE "ownerId" IS NULL;

CREATE TABLE "OpportunityNiche" (
    "opportunityId" TEXT NOT NULL,
    "nicheId" TEXT NOT NULL,
    CONSTRAINT "OpportunityNiche_pkey" PRIMARY KEY ("opportunityId", "nicheId")
);
CREATE INDEX "OpportunityNiche_nicheId_idx" ON "OpportunityNiche"("nicheId");
ALTER TABLE "OpportunityNiche" ADD CONSTRAINT "OpportunityNiche_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OpportunityNiche" ADD CONSTRAINT "OpportunityNiche_nicheId_fkey" FOREIGN KEY ("nicheId") REFERENCES "Niche"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 25 starter niches shared by all members.
INSERT INTO "Niche" ("id", "ownerId", "name")
SELECT gen_random_uuid()::text, NULL, v.name FROM (VALUES
  ('Pets & animals'), ('Dog lovers'), ('Cat lovers'), ('Fitness & exercise'), ('Health & wellness'),
  ('Weight loss & nutrition'), ('Moms & parenting'), ('Homeschooling'), ('Small business owners'),
  ('Entrepreneurs & side hustles'), ('Real estate'), ('Home improvement & DIY'), ('Gardening & homesteading'),
  ('Crafts & handmade'), ('Cooking & recipes'), ('Travel & RV'), ('Hunting & fishing'),
  ('Cars, trucks & motorcycles'), ('Faith & church'), ('Veterans & military'), ('Seniors & retirement'),
  ('Weddings & events'), ('Beauty & self-care'), ('Jobs & careers'), ('Sports & recreation')
) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM "Niche" n WHERE n."ownerId" IS NULL AND n."name" = v.name);

-- A location for groups and pages that are not tied to one place.
INSERT INTO "State" ("id", "countryId", "name", "abbreviation")
SELECT gen_random_uuid()::text, c."id", 'Nationwide / online', 'Online' FROM "Country" c WHERE c."code" = 'US'
ON CONFLICT DO NOTHING;
