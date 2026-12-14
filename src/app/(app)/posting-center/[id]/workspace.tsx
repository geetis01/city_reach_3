"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ExternalLink, Copy, Image as ImageIcon, Check, Clock, X, SkipForward, Pencil, Archive, ChevronRight, AlertTriangle, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { ConfirmButton } from "@/components/ui/confirm";
import { copyText } from "@/components/ui/copy-button";
import { APPROVAL, MEMBERSHIP, POST_STATUS, TRI } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { markItemAction, editItemContentAction, resetItemAction, publishViaMetaAction, closeQueueAction } from "../actions";
import { archiveOpportunityAction } from "@/app/(app)/master-list/actions";

type Tri = keyof typeof TRI;
export type WorkItem = {
  id: string; status: keyof typeof POST_STATUS; content: string;
  opp: {
    id: string; name: string; url: string; type: "GROUP" | "PAGE"; place: string; membershipStatus: keyof typeof MEMBERSHIP;
    joinApproval: keyof typeof APPROVAL; postApproval: keyof typeof APPROVAL;
    businessPromotions: Tri; affiliatePromotions: Tri; externalLinks: Tri; imagePosts: Tri; videoPosts: Tri;
    days: string; minDays: number | null; freqNote: string | null; rules: string | null; lastPosted: string | null; nextEligible: string | null;
    eligibleToday: boolean; archived: boolean; notes: string | null;
  };
};

export function QueueWorkspace({ queue, items, currentId, imageIds, similar, meta, defaultInterval }: {
  queue: { id: string; name: string; status: string; campaign: string | null; source: string; postId: string | null; videoUrl: string | null };
  items: WorkItem[]; currentId: string | null; imageIds: string[]; defaultInterval: number;
  similar: { when: string; score: number; status: string }[]; meta: { ready: boolean; reason: string };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<"all" | "ready">("all");
  const cur = items.find((i) => i.id === currentId) ?? null;
  const idx = cur ? items.indexOf(cur) : -1;
  const counts = items.reduce<Record<string, number>>((m, i) => ((m[i.status] = (m[i.status] ?? 0) + 1), m), {});
  const ready = counts.READY_TO_POST ?? 0;

  useEffect(() => { setCopied(false); setOpened(false); setPostUrl(""); setNote(""); setEditing(false); setMsg(null); }, [currentId]);

  const go = (id: string) => router.push(`/posting-center/${queue.id}?item=${id}`, { scroll: false });
  const nextReady = () => {
    const after = items.slice(idx + 1).find((i) => i.status === "READY_TO_POST") ?? items.find((i) => i.status === "READY_TO_POST" && i.id !== cur?.id);
    return after?.id ?? null;
  };
  const goNext = () => { const n = nextReady() ?? items[idx + 1]?.id; if (n) go(n); };

  const mark = (status: "POSTED" | "PENDING_APPROVAL" | "REJECTED" | "SKIPPED") => start(async () => {
    if (!cur) return;
    const r = await markItemAction(cur.id, { status, facebookPostUrl: postUrl || undefined, notes: note || undefined });
    if (!r.ok) { setMsg({ ok: false, text: r.error ?? "Failed" }); return; }
    const n = nextReady();
    setMsg({ ok: true, text: `${POST_STATUS[status].label} recorded for ${cur.opp.name}.` });
    if (n) router.push(`/posting-center/${queue.id}?item=${n}`, { scroll: false }); else router.refresh();
  });

  const shown = filter === "ready" ? items.filter((i) => i.status === "READY_TO_POST") : items;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <Link href="/posting-center" className="text-xs text-muted hover:text-text">← Posting Center</Link>
          <h1 className="text-xl font-semibold tracking-tight">{queue.name}</h1>
          <p className="text-xs text-muted">Source: {queue.source}{queue.campaign ? ` · Campaign: ${queue.campaign}` : ""} · {items.length} opportunit{items.length === 1 ? "y" : "ies"} · {ready} ready</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {Object.entries(counts).map(([k, n]) => <Badge key={k} tone={POST_STATUS[k as keyof typeof POST_STATUS].tone}>{POST_STATUS[k as keyof typeof POST_STATUS].label}: {n}</Badge>)}
          {queue.status === "OPEN"
            ? <ConfirmButton variant="secondary" title="Close this session?" body="Closed sessions keep their records and can be reopened." confirmLabel="Close session" onConfirm={() => closeQueueAction(queue.id, true)} onDone={() => router.push("/posting-center")}>Close session</ConfirmButton>
            : <Button size="sm" variant="secondary" onClick={() => start(async () => { await closeQueueAction(queue.id, false); router.refresh(); })}>Reopen</Button>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="rounded-lg border border-border bg-surface lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100dvh-6rem)] flex flex-col">
          <div className="flex gap-1 border-b border-border p-2 text-xs">
            <button className={cn("rounded px-2 py-1", filter === "all" ? "bg-accent-soft text-accent" : "text-muted")} onClick={() => setFilter("all")}>All ({items.length})</button>
            <button className={cn("rounded px-2 py-1", filter === "ready" ? "bg-accent-soft text-accent" : "text-muted")} onClick={() => setFilter("ready")}>Ready ({ready})</button>
          </div>
          <ol className="overflow-auto max-h-72 lg:max-h-none">
            {shown.map((i) => (
              <li key={i.id}>
                <button onClick={() => go(i.id)} aria-current={i.id === cur?.id ? "true" : undefined}
                  className={cn("flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left text-sm hover:bg-surface-2", i.id === cur?.id && "bg-accent-soft")}>
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", { POSTED: "bg-emerald-500", PENDING_APPROVAL: "bg-amber-400", REJECTED: "bg-red-500", FAILED: "bg-red-500", SKIPPED: "bg-slate-400" }[i.status as string] ?? "bg-accent")} aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block truncate">{i.opp.name}</span><span className="block truncate text-[11px] text-muted">{i.opp.place}</span></span>
                  {!i.opp.eligibleToday && i.status === "READY_TO_POST" ? <Clock size={12} className="text-amber-500" aria-label="Not eligible today" /> : null}
                </button>
              </li>
            ))}
            {!shown.length ? <li className="p-4 text-sm text-muted">Nothing left to post in this session. 🎉</li> : null}
          </ol>
        </aside>

        {cur ? (
          <section className="min-w-0 space-y-4">
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-muted">{idx + 1} of {items.length} · {cur.opp.type === "GROUP" ? "Group" : "Page"} · {cur.opp.place}</div>
                  <h2 className="text-lg font-semibold">{cur.opp.name}</h2>
                  <a href={cur.opp.url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent break-all hover:underline">{cur.opp.url}</a>
                </div>
                <Badge tone={POST_STATUS[cur.status].tone}>{POST_STATUS[cur.status].label}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone={MEMBERSHIP[cur.opp.membershipStatus].tone}>Membership: {MEMBERSHIP[cur.opp.membershipStatus].label}</Badge>
                <Badge dot tone={APPROVAL[cur.opp.joinApproval].tone}>Join: {APPROVAL[cur.opp.joinApproval].label}</Badge>
                <Badge dot tone={APPROVAL[cur.opp.postApproval].tone}>Post: {APPROVAL[cur.opp.postApproval].label}</Badge>
                {cur.opp.eligibleToday ? <Badge tone="green">Eligible today</Badge> : <Badge tone="yellow">Not eligible until {cur.opp.nextEligible}</Badge>}
                {cur.opp.archived ? <Badge tone="gray">Archived</Badge> : null}
              </div>
              <dl className="mt-3 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div><dt className="inline text-muted">Last posted: </dt><dd className="inline">{cur.opp.lastPosted ?? "Never recorded"}</dd></div>
                <div><dt className="inline text-muted">Allowed days: </dt><dd className="inline">{cur.opp.days || "Not restricted / not recorded"}</dd></div>
                <div><dt className="inline text-muted">Min days between posts: </dt><dd className="inline">{cur.opp.minDays ?? `not recorded (default ${defaultInterval})`}</dd></div>
                {([["Business promos", "businessPromotions"], ["Affiliate promos", "affiliatePromotions"], ["Links", "externalLinks"], ["Images", "imagePosts"], ["Video", "videoPosts"]] as const).map(([l, k]) => (
                  <div key={k}><dt className="inline text-muted">{l}: </dt><dd className="inline"><Badge tone={TRI[cur.opp[k]].tone}>{TRI[cur.opp[k]].label}</Badge></dd></div>
                ))}
                {cur.opp.freqNote ? <div className="sm:col-span-2 lg:col-span-3"><dt className="inline text-muted">Restriction note: </dt><dd className="inline">{cur.opp.freqNote}</dd></div> : null}
              </dl>
              {cur.opp.rules ? <details className="mt-2 text-xs"><summary className="cursor-pointer text-accent">Group rules</summary><p className="mt-1 whitespace-pre-wrap text-muted">{cur.opp.rules}</p></details> : null}
              {cur.opp.notes ? <p className="mt-2 text-xs"><span className="text-muted">Notes: </span>{cur.opp.notes}</p> : null}
            </div>

            {similar.length ? (
              <div role="alert" className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-400/10 p-3 text-sm">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" />
                <div>Similar content was already sent here recently: {similar.map((x) => `${x.when} (${x.score}% similar, ${POST_STATUS[x.status as keyof typeof POST_STATUS].label.toLowerCase()})`).join("; ")}. Consider a different post or skipping.</div>
              </div>
            ) : null}
            {cur.opp.type === "GROUP" && (cur.opp.businessPromotions === "NO" || (imageIds.length > 0 && cur.opp.imagePosts === "NO") || (/https?:\/\//.test(cur.content) && cur.opp.externalLinks === "NO")) ? (
              <div role="alert" className="flex gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" />
                <div>This group&apos;s recorded rules do not allow {[cur.opp.businessPromotions === "NO" && "business promotions", imageIds.length > 0 && cur.opp.imagePosts === "NO" && "image posts", /https?:\/\//.test(cur.content) && cur.opp.externalLinks === "NO" && "external links"].filter(Boolean).join(", ")}.</div>
              </div>
            ) : null}

            <div className="rounded-lg border border-border bg-surface">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <h3 className="text-sm font-semibold">Post for this opportunity</h3>
                {cur.status !== "POSTED" ? <button className="text-xs text-accent" onClick={() => { setDraft(cur.content); setEditing(!editing); }}>{editing ? "Cancel edit" : "Edit text"}</button> : null}
              </div>
              {editing ? (
                <div className="p-4 space-y-2">
                  <Textarea rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Edit post text" />
                  <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await editItemContentAction(cur.id, draft); setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" }); if (r.ok) { setEditing(false); router.refresh(); } })}>Save text</Button>
                </div>
              ) : <p className="whitespace-pre-wrap p-4 text-sm">{cur.content}</p>}
              {imageIds.length ? (
                <div className="flex flex-wrap gap-2 border-t border-border p-3">
                  {imageIds.map((m) => (
                    <a key={m} href={`/api/media/${m}`} target="_blank" rel="noopener noreferrer" title="View image"><img src={`/api/media/${m}`} alt="Post image" className="h-20 w-20 rounded border border-border object-cover" /></a>
                  ))}
                </div>
              ) : null}
              {queue.videoUrl ? <p className="border-t border-border px-4 py-2 text-xs text-muted">Video: <a className="text-accent" href={queue.videoUrl} target="_blank" rel="noopener noreferrer">{queue.videoUrl}</a></p> : null}
            </div>

            <div className="md:sticky bottom-0 z-20 rounded-lg border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur">
              {msg ? <p role="status" className={cn("mb-2 text-sm", msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>{msg.text}</p> : null}
              <div className="flex flex-wrap items-center gap-2">
                <a href={cur.opp.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-medium text-white hover:bg-accent-strong">
                  <ExternalLink size={15} /> Open Facebook{opened ? " ✓" : ""}
                </a>
                <Button variant="secondary" onClick={async () => { if (await copyText(cur.content)) setCopied(true); }}><Copy size={15} /> {copied ? "Copied ✓" : "Copy Post"}</Button>
                {imageIds.length ? <a href={`/api/media/${imageIds[0]}?download`} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-surface-2"><ImageIcon size={15} /> View Image{imageIds.length > 1 ? `s (${imageIds.length})` : ""}</a> : null}
                <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
                <Input value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="Facebook post URL (optional)" className="h-9 w-56" aria-label="Facebook post URL" />
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="h-9 w-40" aria-label="Note" />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button disabled={pending || cur.status === "POSTED"} onClick={() => mark("POSTED")} className="bg-emerald-600 hover:bg-emerald-700"><Check size={15} /> Mark Posted</Button>
                <Button disabled={pending || cur.status === "POSTED"} variant="secondary" onClick={() => mark("PENDING_APPROVAL")}><Clock size={15} /> Mark Pending Approval</Button>
                <Button disabled={pending || cur.status === "POSTED"} variant="secondary" onClick={() => mark("REJECTED")}><X size={15} /> Mark Rejected</Button>
                <Button disabled={pending || cur.status === "POSTED"} variant="ghost" onClick={() => mark("SKIPPED")}><SkipForward size={15} /> Skip</Button>
                {cur.opp.type === "PAGE" ? (
                  meta.ready
                    ? <ConfirmButton variant="primary" size="md" title="Publish through Meta's official API?" body="This publishes the text above to your Facebook Page now and records it as posted." confirmLabel="Publish"
                        onConfirm={() => publishViaMetaAction(cur.id)} onDone={() => router.refresh()}><Send size={15} /> Publish via Meta API</ConfirmButton>
                    : <span className="text-[11px] text-muted" title={meta.reason}>Meta API: not set up</span>
                ) : null}
                <span className="ml-auto flex flex-wrap items-center gap-2">
                  <a href={`/opportunities/${cur.opp.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-sm text-muted hover:text-text"><Pencil size={14} /> Edit Opportunity</a>
                  {!cur.opp.archived ? <ConfirmButton variant="ghost" size="md" title="Archive this opportunity?" body="It will be hidden from lists and future queues. History is kept." confirmLabel="Archive"
                    onConfirm={() => archiveOpportunityAction(cur.opp.id, true)} onDone={() => router.refresh()}><Archive size={14} /> Archive Opportunity</ConfirmButton> : null}
                  {cur.status !== "READY_TO_POST" && cur.status !== "POSTED" ? <Button variant="ghost" onClick={() => start(async () => { await resetItemAction(cur.id); router.refresh(); })}>Back to ready</Button> : null}
                  <Button variant="outline" onClick={goNext} disabled={idx >= items.length - 1 && !nextReady()}>Next Opportunity <ChevronRight size={15} /></Button>
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted">Opening Facebook or copying never records a post. Only “Mark Posted” does.</p>
            </div>
          </section>
        ) : <p className="text-sm text-muted">This queue is empty.</p>}
      </div>
    </div>
  );
}
