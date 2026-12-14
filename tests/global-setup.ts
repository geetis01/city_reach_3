import { execSync } from "child_process";
import { Client } from "pg";

/** Resets the TEST database (never the real one) and seeds reference data. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/cityreach_test";
  if (!/test/i.test(url)) throw new Error("Refusing to run tests against a database whose name does not contain 'test'");
  const c = new Client({ connectionString: url });
  await c.connect();
  const { rows } = await c.query(`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`);
  if (rows.length) await c.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(",")} CASCADE`);
  await c.end();
  execSync("npx tsx prisma/seed.ts", { env: { ...process.env, DATABASE_URL: url, OWNER_USERNAME: "kelly", OWNER_PASSWORD: "TestPassword!2026" }, stdio: "inherit" });
}
