import { prisma } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, app: "City Reach", version: process.env.npm_package_version ?? "2.0.0" });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
