"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { createQueue, markQueueItem, QueueSetup, queueTargetsWhere, updateHistoryStatus } from "@/lib/posting";
import { metaStatus, publishToPage } from "@/lib/meta";
import { logActivity, ACTIONS } from "@/lib/activity";
import { isHttpUrl } from "@/lib/url";

function setupFrom(fd: FormData) {
  const b = (k: string) => fd.get(k) === "on";
  return QueueSetup.safeParse({
    name: String(fd.get("name") ?? ""),
    postId: fd.get("source")?.toString().startsWith("post:") ? fd.get("source")!.toString().slice(5) : "",
    serviceAdId: fd.get("source")?.toString().startsWith("ad:") ? fd.get("source")!.toString().slice(3) : "",
    campaignId: String(fd.get("campaignId") ?? ""),
    stateIds: fd.getAll("stateIds").map(String).filter(Boolean),
    cityIds: fd.getAll("cityIds").map(String).filter(Boolean),
    nicheIds: fd.getAll("nicheIds").map(String).filter(Boolean),
    type: String(fd.get("type") ?? ""),
    downDirty: b("downDirty"), favorites: b("favorites"), promoApproved: b("promoApproved"),
    eligibleToday: b("eligibleToday"), joinedOnly: b("joinedOnly"), campaignOnly: b("campaignOnly"),
  });
}

export async function countTargetsAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const p = setupFrom(fd);
  if (!p.success) return fail("Invalid selection");
  const n = await prisma.opportunity.count({ where: await queueTargetsWhere(p.data) });
  return ok(`${n} active opportunit${n === 1 ? "y matches" : "ies match"} this selection.`, { data: n });
}

export async function createQueueAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  if (fd.get("intent") === "count") return countTargetsAction(_, fd);
  const p = setupFrom(fd);
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  try {
    const q = await createQueue(p.data);
    revalidatePath("/posting-center");
    return ok("Queue created", { id: q.id });
  } catch (e) {
    return fail((e as Error).message);
  }
}

const Mark = z.object({
  status: z.enum(["POSTED", "PENDING_APPROVAL", "REJECTED", "SKIPPED", "FAILED"]),
  facebookPostUrl: z.string().trim().max(1000).optional().refine((v) => !v || isHttpUrl(v), "Post URL must start with https://"),
  notes: z.string().trim().max(2000).optional(),
});

export async function markItemAction(itemId: string, input: z.infer<typeof Mark>): Promise<ActionResult> {
  await requireOwner();
  const p = Mark.safeParse(input);
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  try {
    await markQueueItem(itemId, { ...p.data, method: "MANUAL" });
    revalidatePath("/", "layout");
    return ok("Recorded");
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function editItemContentAction(itemId: string, content: string): Promise<ActionResult> {
  await requireOwner();
  if (content.length > 63206) return fail("Too long for Facebook");
  const item = await prisma.postingQueueItem.findUnique({ where: { id: itemId } });
  if (!item) return fail("Not found");
  if (item.status === "POSTED") return fail("Already posted. The recorded content cannot be changed.");
  await prisma.postingQueueItem.update({ where: { id: itemId }, data: { renderedContent: content } });
  revalidatePath(`/posting-center/${item.queueId}`);
  return ok("Post text updated for this opportunity");
}

export async function resetItemAction(itemId: string): Promise<ActionResult> {
  await requireOwner();
  const item = await prisma.postingQueueItem.findUnique({ where: { id: itemId } });
  if (!item) return fail("Not found");
  if (item.status === "POSTED") return fail("Posted items cannot be reset. Change the status in Posting History if needed.");
  await prisma.postingQueueItem.update({ where: { id: itemId }, data: { status: "READY_TO_POST" } });
  revalidatePath(`/posting-center/${item.queueId}`);
  return ok("Moved back to ready");
}

export async function publishViaMetaAction(itemId: string): Promise<ActionResult> {
  const me = await requireOwner();
  // Page tokens in the server settings belong to the site owner, so only admins can publish with them.
  if (!me.isAdmin) return fail("Publishing through Meta's API is not available for member accounts. Post manually with Open Facebook and Copy Post.");
  const item = await prisma.postingQueueItem.findUnique({ where: { id: itemId }, include: { opportunity: true, queue: { include: { post: true } } } });
  if (!item) return fail("Not found");
  if (item.opportunity.type !== "PAGE") return fail("Only Facebook Pages can be published through Meta's API. Groups are always posted manually.");
  const st = await metaStatus(item.opportunity.metaPageId);
  if (!st.ready) return fail(st.reason ?? "Meta integration not ready");
  try {
    const r = await publishToPage(item.opportunity.metaPageId!, item.renderedContent, item.queue.post?.websiteUrl);
    await markQueueItem(itemId, { status: "POSTED", method: "META_API", facebookPostUrl: r.url, notes: `Meta post id ${r.id}` });
    revalidatePath("/", "layout");
    return ok("Published through Meta's API and recorded.");
  } catch (e) {
    await markQueueItem(itemId, { status: "FAILED", method: "META_API", notes: (e as Error).message });
    revalidatePath("/", "layout");
    return fail((e as Error).message);
  }
}

export async function closeQueueAction(queueId: string, close: boolean): Promise<ActionResult> {
  await requireOwner();
  const q = await prisma.postingQueue.update({ where: { id: queueId }, data: { status: close ? "CLOSED" : "OPEN" } });
  await logActivity(ACTIONS.POSTING, "queue", queueId, `${close ? "Closed" : "Reopened"} posting queue "${q.name}"`);
  revalidatePath("/posting-center", "layout");
  return ok(close ? "Queue closed" : "Queue reopened");
}

export async function updateHistoryStatusAction(historyId: string, status: string, note?: string): Promise<ActionResult> {
  await requireOwner();
  const s = z.enum(["DRAFT", "SCHEDULED_INTERNAL", "READY_TO_POST", "POSTED", "PENDING_APPROVAL", "REJECTED", "SKIPPED", "FAILED"]).safeParse(status);
  if (!s.success) return fail("Invalid status");
  try {
    await updateHistoryStatus(historyId, s.data, note?.slice(0, 500));
    revalidatePath("/", "layout");
    return ok("Status updated");
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function setHistoryUrlAction(historyId: string, url: string): Promise<ActionResult> {
  await requireOwner();
  if (url && !isHttpUrl(url)) return fail("URL must start with https://");
  await prisma.postingHistory.update({ where: { id: historyId }, data: { facebookPostUrl: url || null } });
  revalidatePath("/history");
  return ok("Saved");
}
