"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { filesFrom, saveImage, saveImages } from "@/lib/media";
import { isHttpUrl } from "@/lib/url";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const color = opt(9).refine((v) => !v || /^#[0-9a-fA-F]{6}$/.test(v), "Colors must look like #1f6bff");
const Brand = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(120),
  website: opt(500).refine((v) => !v || isHttpUrl(v), "Website must start with http:// or https://"),
  description: opt(5000),
  contactEmail: opt(200).refine((v) => !v || z.string().email().safeParse(v).success, "Contact email is not valid"),
  phone: opt(40),
  primaryColor: color,
  secondaryColor: color,
  defaultCta: opt(300),
});

export async function saveBrandAction(id: string | null, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const p = Brand.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  try {
    const brand = id
      ? await prisma.brand.update({ where: { id }, data: p.data })
      : await prisma.brand.create({ data: p.data });
    const logo = filesFrom(fd, "logo")[0];
    if (logo) {
      const asset = await saveImage(logo, { brandId: brand.id });
      await prisma.brand.update({ where: { id: brand.id }, data: { logoId: asset.id } });
    }
    await logActivity(ACTIONS.CONTENT_CHANGED, "brand", brand.id, `${id ? "Updated" : "Created"} brand ${brand.name}`);
    revalidatePath("/", "layout");
    return ok(id ? "Brand saved" : "Brand created", { id: brand.id });
  } catch (e) {
    const m = (e as Error).message;
    return fail(m.includes("Unique") ? "Another brand already has that name" : m);
  }
}

export async function uploadBrandImagesAction(brandId: string, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  try {
    const ids = await saveImages(filesFrom(fd, "images"), { brandId });
    await prisma.mediaAsset.updateMany({ where: { id: { in: ids } }, data: { brandId } });
    revalidatePath(`/brands/${brandId}`);
    return ok(`Uploaded ${ids.length} image${ids.length === 1 ? "" : "s"}`);
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function deleteMediaAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const usage = await prisma.mediaAsset.findUnique({ where: { id }, include: { _count: { select: { postImages: true, serviceAds: true } }, logoOf: true } });
  if (!usage) return fail("Image not found");
  if (usage._count.postImages || usage._count.serviceAds || usage.logoOf) return fail("This image is used by a post, ad or brand logo. Remove it there first.");
  await prisma.mediaAsset.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok("Image deleted");
}

export async function archiveBrandAction(id: string, archive: boolean): Promise<ActionResult> {
  await requireOwner();
  const b = await prisma.brand.update({ where: { id }, data: { status: archive ? "ARCHIVED" : "ACTIVE" } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "brand", id, `${archive ? "Archived" : "Restored"} brand ${b.name}`);
  revalidatePath("/", "layout");
  return ok(archive ? "Brand archived" : "Brand restored");
}
