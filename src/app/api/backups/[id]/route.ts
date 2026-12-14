import { ownerOrNull } from "@/lib/auth";
import { rawPrisma as prisma } from "@/lib/db";
import { logActivity, ACTIONS } from "@/lib/activity";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await ownerOrNull();
  if (!me?.isAdmin) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const b = await prisma.backupRecord.findUnique({ where: { id } });
  if (!b?.data) return new Response("Backup data not available", { status: 404 });
  await logActivity(ACTIONS.EXPORT, "backup", id, `Downloaded backup ${b.filename}`);
  return new Response(new Uint8Array(b.data), {
    headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${b.filename}"`, "Cache-Control": "no-store", "Content-Length": String(b.data.length) },
  });
}
