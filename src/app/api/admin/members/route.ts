import { ownerOrNull } from "@/lib/auth";
import { rawPrisma as prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { logActivity, ACTIONS } from "@/lib/activity";

export const dynamic = "force-dynamic";

/** Admin download of members with a confirmed email address. ?consent=1 limits it to members who opted in to emails. */
export async function GET(req: Request) {
  const me = await ownerOrNull();
  if (!me?.isAdmin) return new Response("Unauthorized", { status: 401 });
  const consentOnly = new URL(req.url).searchParams.get("consent") === "1";
  const users = await prisma.user.findMany({
    where: { emailVerifiedAt: { not: null }, email: { not: null }, ...(consentOnly ? { emailConsent: true } : {}) },
    orderBy: { createdAt: "asc" },
  });
  const csv = toCsv(
    ["Name", "Email", "Username", "Level", "Email consent", "Signed up", "Email confirmed", "Last sign-in", "Disabled"],
    users.map((u) => [
      u.name ?? "", u.email, u.username, u.isAdmin ? "Admin" : u.level === "PRO" ? "Pro" : "Beginner", u.emailConsent ? "Yes" : "No",
      u.createdAt, u.emailVerifiedAt, u.lastLoginAt ?? "", u.disabledAt ? "Yes" : "No",
    ]),
  );
  await logActivity(ACTIONS.EXPORT, "user", null, `Downloaded ${users.length} verified member emails${consentOnly ? " (consented only)" : ""}`);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="city-reach-members-${consentOnly ? "consented-" : ""}${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
