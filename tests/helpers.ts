import { prisma } from "@/lib/db";

/** All test records are clearly labeled [TEST]. */
export async function ids() {
  const mi = await prisma.state.findFirstOrThrow({ where: { name: "Michigan" } });
  const oh = await prisma.state.findFirstOrThrow({ where: { name: "Ohio" } });
  const grayling = await prisma.city.findFirstOrThrow({ where: { name: "Grayling", stateId: mi.id } });
  return { mi, oh, grayling };
}

let n = 0;
export function testUrl(kind: "group" | "page" = "group") {
  n++;
  const slug = `crtest${Date.now().toString(36)}${n}`;
  return kind === "group" ? `https://www.facebook.com/groups/${slug}` : `https://www.facebook.com/${slug}`;
}
