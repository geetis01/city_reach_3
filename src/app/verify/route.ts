import { NextResponse, type NextRequest } from "next/server";
import { rawPrisma as prisma } from "@/lib/db";
import { consumeEmailToken, sendWelcomeEmail } from "@/lib/email";
import { createSession, isAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Email confirmation link: confirms the address, signs the member in and opens the app. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const userId = await consumeEmailToken(token, "VERIFY");
  const to = (path: string) => NextResponse.redirect(new URL(path, req.nextUrl.origin));
  if (!userId) return to("/login?note=badlink");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.disabledAt) return to("/login?note=badlink");
  await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: user.emailVerifiedAt ?? new Date(), isAdmin: user.isAdmin || isAdminEmail(user.email) },
  });
  // Welcome email on the first confirmation only. A sending problem never blocks sign-in.
  if (!user.emailVerifiedAt && user.email) {
    await sendWelcomeEmail({ email: user.email, username: user.username, name: user.name, level: user.level })
      .catch((e) => console.error("[welcome-email]", e instanceof Error ? e.message : e));
  }
  await createSession(userId);
  return to("/welcome");
}
