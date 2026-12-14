"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { filesFrom, saveImage } from "@/lib/media";
import { isHttpUrl } from "@/lib/url";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const Ad = z.object({
  name: z.string().trim().min(1, "Advertisement name is required").max(200),
  headline: opt(300),
  description: opt(10000),
  price: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[$,\s]/g, ""));
    if (!isFinite(n) || n < 0 || n > 99999999) { ctx.addIssue({ code: "custom", message: "Price must be a number" }); return z.NEVER; }
    return n.toFixed(2);
  }),
  website: opt(500).refine((v) => !v || isHttpUrl(v), "Website must start with http:// or https://"),
  callToAction: opt(300),
  brandId: opt(50),
  category: opt(100),
  imageId: opt(50),
});

export async function saveAdAction(id: string | null, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const p = Ad.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  try {
    const upload = filesFrom(fd, "image")[0];
    const data = { ...p.data };
    if (upload) data.imageId = (await saveImage(upload, { brandId: p.data.brandId })).id;
    if (fd.get("removeImage") === "on") data.imageId = null;
    const ad = id ? await prisma.serviceAd.update({ where: { id }, data }) : await prisma.serviceAd.create({ data });
    await logActivity(ACTIONS.CONTENT_CHANGED, "serviceAd", ad.id, `${id ? "Updated" : "Created"} service ad ${ad.name}`);
    revalidatePath("/service-ads", "layout");
    return ok(id ? "Advertisement saved" : "Advertisement created", { id: ad.id });
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function archiveAdAction(id: string, archive: boolean): Promise<ActionResult> {
  await requireOwner();
  const ad = await prisma.serviceAd.update({ where: { id }, data: { status: archive ? "ARCHIVED" : "ACTIVE" } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "serviceAd", id, `${archive ? "Archived" : "Restored"} service ad ${ad.name}`);
  revalidatePath("/service-ads", "layout");
  return ok(archive ? "Archived" : "Restored");
}

export async function duplicateAdAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const a = await prisma.serviceAd.findUnique({ where: { id } });
  if (!a) return fail("Not found");
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = a;
  const copy = await prisma.serviceAd.create({ data: { ...rest, name: `${a.name} (copy)` } });
  revalidatePath("/service-ads", "layout");
  return ok("Duplicated", { id: copy.id });
}
