import { ownerOrNull } from "@/lib/auth";
import { countyLabel } from "@/lib/format";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Cities (incorporated places and Census-designated places) for one state, for pickers. */
export async function GET(req: Request) {
  if (!(await ownerOrNull())) return new Response("Unauthorized", { status: 401 });
  const stateId = new URL(req.url).searchParams.get("state") ?? "";
  if (!stateId || stateId.length > 50) return Response.json([]);
  const rows = await prisma.city.findMany({
    where: { stateId }, orderBy: { name: "asc" },
    select: { id: true, name: true, stateId: true, county: { select: { name: true } } },
  });
  return Response.json(
    rows.map((c) => ({ value: c.id, label: c.name, hint: c.county ? countyLabel(c.county.name) : "", stateId: c.stateId })),
    { headers: { "Cache-Control": "private, max-age=3600" } },
  );
}
