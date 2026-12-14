-- City Reach members: levels, email verification, per-member data, shared Master List.

-- CreateEnum
CREATE TYPE "MemberLevel" AS ENUM ('BEGINNER', 'PRO');
CREATE TYPE "EmailTokenKind" AS ENUM ('VERIFY', 'RESET');

-- User
ALTER TABLE "User" ADD COLUMN "email" TEXT,
  ADD COLUMN "name" TEXT,
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "level" "MemberLevel" NOT NULL DEFAULT 'BEGINNER',
  ADD COLUMN "isAdmin" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "emailConsent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "disabledAt" TIMESTAMP(3),
  ADD COLUMN "upgradeRequestedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- EmailToken
CREATE TABLE "EmailToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "EmailTokenKind" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmailToken_tokenHash_key" ON "EmailToken"("tokenHash");
CREATE INDEX "EmailToken_userId_kind_idx" ON "EmailToken"("userId", "kind");
ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Region
ALTER TABLE "Region" ADD COLUMN "ownerId" TEXT;
DROP INDEX "Region_name_key";
CREATE UNIQUE INDEX "Region_ownerId_name_key" ON "Region"("ownerId", "name");
CREATE INDEX "Region_ownerId_idx" ON "Region"("ownerId");

-- Opportunity (ownerId NULL = shared Master List entry)
ALTER TABLE "Opportunity" ADD COLUMN "ownerId" TEXT, ADD COLUMN "sourceMasterId" TEXT;
DROP INDEX "Opportunity_normalizedUrl_key";
CREATE UNIQUE INDEX "Opportunity_ownerId_normalizedUrl_key" ON "Opportunity"("ownerId", "normalizedUrl");
CREATE INDEX "Opportunity_ownerId_idx" ON "Opportunity"("ownerId");
-- Only one Master List entry per Facebook URL (NULLs are distinct in the index above).
CREATE UNIQUE INDEX "Opportunity_master_normalizedUrl_key" ON "Opportunity"("normalizedUrl") WHERE "ownerId" IS NULL;

-- Brand
ALTER TABLE "Brand" ADD COLUMN "ownerId" TEXT;
DROP INDEX "Brand_name_key";
CREATE UNIQUE INDEX "Brand_ownerId_name_key" ON "Brand"("ownerId", "name");
CREATE INDEX "Brand_ownerId_idx" ON "Brand"("ownerId");

-- Simple owner columns
ALTER TABLE "MediaAsset" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "MediaAsset_ownerId_idx" ON "MediaAsset"("ownerId");
ALTER TABLE "ServiceAd" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "ServiceAd_ownerId_idx" ON "ServiceAd"("ownerId");
ALTER TABLE "Post" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "Post_ownerId_idx" ON "Post"("ownerId");
ALTER TABLE "Campaign" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "Campaign_ownerId_idx" ON "Campaign"("ownerId");
ALTER TABLE "PostingQueue" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "PostingQueue_ownerId_idx" ON "PostingQueue"("ownerId");
ALTER TABLE "PostingHistory" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "PostingHistory_ownerId_idx" ON "PostingHistory"("ownerId");
ALTER TABLE "ActivityLog" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "ActivityLog_ownerId_idx" ON "ActivityLog"("ownerId");
ALTER TABLE "BackupRecord" ADD COLUMN "ownerId" TEXT;
CREATE INDEX "BackupRecord_ownerId_idx" ON "BackupRecord"("ownerId");

-- FilterPreset
ALTER TABLE "FilterPreset" ADD COLUMN "ownerId" TEXT;
DROP INDEX "FilterPreset_scope_name_key";
CREATE UNIQUE INDEX "FilterPreset_ownerId_scope_name_key" ON "FilterPreset"("ownerId", "scope", "name");

-- AppSetting becomes per member. The new database has no settings rows yet; any old global rows are dropped.
DELETE FROM "AppSetting";
ALTER TABLE "AppSetting" DROP CONSTRAINT "AppSetting_pkey";
ALTER TABLE "AppSetting" ADD COLUMN "ownerId" TEXT NOT NULL;
ALTER TABLE "AppSetting" ADD CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("ownerId", "key");

-- Starter business data from the single-owner version is not used by member accounts.
DELETE FROM "ServiceAd" WHERE "ownerId" IS NULL;
DELETE FROM "Post" WHERE "ownerId" IS NULL;
DELETE FROM "Brand" WHERE "ownerId" IS NULL;
