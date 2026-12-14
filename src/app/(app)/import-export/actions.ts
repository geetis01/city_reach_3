"use server";
import { autoContribute } from "@/lib/earned-pro";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { commitImport, validateRows, MAX_IMPORT_ROWS, type MappedRow } from "@/lib/import";
import { IMPORT_FIELDS } from "@/lib/import-fields";
import { rateLimit } from "@/lib/ratelimit";

const keys = new Set<string>(IMPORT_FIELDS.map((f) => f.key));
const Row = z.record(z.string(), z.string().max(20000)).refine((o) => Object.keys(o).every((k) => keys.has(k)), "Unknown field");
const Rows = z.array(Row).max(MAX_IMPORT_ROWS);

export async function validateImportAction(rows: MappedRow[], updateExisting: boolean): Promise<ActionResult> {
  await requireOwner();
  const p = Rows.safeParse(rows);
  if (!p.success) return fail(`Rows could not be read (${p.error.issues[0]?.message}). Max ${MAX_IMPORT_ROWS} rows.`);
  try {
    const results = await validateRows(p.data as MappedRow[], { updateExisting });
    return ok("Validated", { data: results.map(({ data: _d, ...r }) => r) });
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function commitImportAction(rows: MappedRow[], updateExisting: boolean, filename: string, confirmed: boolean): Promise<ActionResult> {
  const me = await requireOwner();
  if (!confirmed) return fail("Confirm the import first.");
  if (!(await rateLimit("import", 20, 3600))) return fail("Too many imports in the last hour. Try again later.");
  const p = Rows.safeParse(rows);
  if (!p.success) return fail("Rows could not be read.");
  try {
    const { summary } = await commitImport(p.data as MappedRow[], { updateExisting, filename: filename.slice(0, 200) || "upload" });
    await autoContribute(me);
    revalidatePath("/", "layout");
    return ok("Import complete", { data: summary });
  } catch (e) {
    return fail((e as Error).message);
  }
}
