-- Census codes for counties and places, so the full US list can be loaded and matched exactly.
CREATE TYPE "PlaceType" AS ENUM ('INCORPORATED', 'CDP', 'CUSTOM');

ALTER TABLE "County" ADD COLUMN "geoid" TEXT;
CREATE UNIQUE INDEX "County_geoid_key" ON "County"("geoid");

ALTER TABLE "City" ADD COLUMN "geoid" TEXT, ADD COLUMN "placeType" "PlaceType" NOT NULL DEFAULT 'CUSTOM';
CREATE UNIQUE INDEX "City_geoid_key" ON "City"("geoid");
-- One state can have two places with the same name in different counties.
DROP INDEX "City_stateId_name_key";
CREATE UNIQUE INDEX "City_stateId_countyId_name_key" ON "City"("stateId", "countyId", "name");
CREATE INDEX "City_stateId_name_idx" ON "City"("stateId", "name");
