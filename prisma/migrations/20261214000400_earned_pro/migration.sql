-- Earned Pro: members who confirm enough Down & Dirty groups claim Pro, an admin reviews, and their
-- Down & Dirty groups are shared on the Master List from then on.

ALTER TABLE "User" ADD COLUMN "shareConsentAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "proEarnedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "proClaimDeclinedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "proClaimNote" TEXT;

-- The member who added a Master List entry (null for entries an admin published before this change).
ALTER TABLE "Opportunity" ADD COLUMN "contributedById" TEXT;
CREATE INDEX "Opportunity_contributedById_idx" ON "Opportunity"("contributedById");

CREATE TYPE "ReportReason" AS ENUM ('NEEDS_APPROVAL', 'BROKEN_LINK', 'NOT_RELEVANT', 'OTHER');

CREATE TABLE "MasterReport" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    CONSTRAINT "MasterReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MasterReport_opportunityId_idx" ON "MasterReport"("opportunityId");
CREATE INDEX "MasterReport_resolvedAt_idx" ON "MasterReport"("resolvedAt");
ALTER TABLE "MasterReport" ADD CONSTRAINT "MasterReport_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MasterReport" ADD CONSTRAINT "MasterReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
