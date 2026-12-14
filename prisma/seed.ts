/**
 * Idempotent seed of shared reference data (the same data the 20261214000100_reference_data
 * migration inserts). It creates no members, brands, ads or Facebook groups.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const US_STATES: [string, string][] = [
  ["Alabama", "AL"], ["Alaska", "AK"], ["Arizona", "AZ"], ["Arkansas", "AR"], ["California", "CA"], ["Colorado", "CO"],
  ["Connecticut", "CT"], ["Delaware", "DE"], ["District of Columbia", "DC"], ["Florida", "FL"], ["Georgia", "GA"],
  ["Hawaii", "HI"], ["Idaho", "ID"], ["Illinois", "IL"], ["Indiana", "IN"], ["Iowa", "IA"], ["Kansas", "KS"],
  ["Kentucky", "KY"], ["Louisiana", "LA"], ["Maine", "ME"], ["Maryland", "MD"], ["Massachusetts", "MA"],
  ["Michigan", "MI"], ["Minnesota", "MN"], ["Mississippi", "MS"], ["Missouri", "MO"], ["Montana", "MT"],
  ["Nebraska", "NE"], ["Nevada", "NV"], ["New Hampshire", "NH"], ["New Jersey", "NJ"], ["New Mexico", "NM"],
  ["New York", "NY"], ["North Carolina", "NC"], ["North Dakota", "ND"], ["Ohio", "OH"], ["Oklahoma", "OK"],
  ["Oregon", "OR"], ["Pennsylvania", "PA"], ["Rhode Island", "RI"], ["South Carolina", "SC"], ["South Dakota", "SD"],
  ["Tennessee", "TN"], ["Texas", "TX"], ["Utah", "UT"], ["Vermont", "VT"], ["Virginia", "VA"], ["Washington", "WA"],
  ["West Virginia", "WV"], ["Wisconsin", "WI"], ["Wyoming", "WY"],
];

const CATEGORIES = [
  "Buy and sell", "Community", "Local events", "Business networking", "Classified advertisements",
  "Local services", "Food and restaurants", "Pets and animals",
];

async function main() {
  const us = await prisma.country.upsert({
    where: { code: "US" }, update: {}, create: { name: "United States", code: "US" },
  });
  for (const [name, abbreviation] of US_STATES) {
    await prisma.state.upsert({
      where: { countryId_name: { countryId: us.id, name } }, update: {}, create: { countryId: us.id, name, abbreviation },
    });
  }
  const mi = await prisma.state.findUniqueOrThrow({ where: { countryId_name: { countryId: us.id, name: "Michigan" } } });
  const crawford = await prisma.county.upsert({
    where: { stateId_name: { stateId: mi.id, name: "Crawford" } }, update: {}, create: { stateId: mi.id, name: "Crawford" },
  });
  const grayling = await prisma.city.upsert({
    where: { stateId_name: { stateId: mi.id, name: "Grayling" } }, update: {},
    create: { stateId: mi.id, name: "Grayling", countyId: crawford.id },
  });

  for (const name of CATEGORIES) await prisma.category.upsert({ where: { name }, update: {}, create: { name } });

  console.log("Seed complete: country, states, Crawford County / Grayling, categories.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
