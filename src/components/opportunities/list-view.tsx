import { getOwner } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getRefData } from "@/lib/refdata";
import { buildOrder, buildWhere, parseFilters, OPP_LIST_INCLUDE, type OppFilters } from "@/lib/opportunity-query";
import { isEligibleToday } from "@/lib/eligibility";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { OpportunityTable } from "./table";
import { FilterBar } from "./filter-bar";
import type { OppRow } from "./types";

type SP = Record<string, string | string[] | undefined>;

export async function OpportunityListView({ searchParams, fixed = {}, hide = [], scope, emptyText, showPromo }: {
  searchParams: SP; fixed?: Partial<OppFilters>; hide?: string[]; scope: string; emptyText?: React.ReactNode; showPromo?: boolean;
}) {
  const s = await getSettings();
  const f = { ...parseFilters(searchParams), ...fixed };
  if (!("size" in searchParams)) f.size = s.pageSize;
  const where = buildWhere(f, s.timeZone);
  const [rows, total, presets, ref] = await Promise.all([
    prisma.opportunity.findMany({ where, orderBy: buildOrder(f), skip: (f.page! - 1) * f.size!, take: f.size, include: OPP_LIST_INCLUDE }),
    prisma.opportunity.count({ where }),
    prisma.filterPreset.findMany({ where: { scope }, orderBy: { name: "asc" } }),
    getRefData(),
  ]);
  const data: OppRow[] = rows.map((r) => ({
    id: r.id, name: r.name, url: r.url, type: r.type, category: r.category?.name ?? null, niches: r.niches.map((n) => n.niche.name), city: r.city?.name ?? null,
    state: r.state.name, stateAbbr: r.state.abbreviation, memberCount: r.memberCount, membershipStatus: r.membershipStatus,
    joinApproval: r.joinApproval, postApproval: r.postApproval, lastPostedAt: r.lastPostedAt?.toISOString() ?? null,
    nextEligibleAt: r.nextEligibleAt?.toISOString() ?? null, eligibleToday: isEligibleToday(r, s.timeZone),
    isFavorite: r.isFavorite, status: r.status, totalPosts: r.totalPosts,
  }));
  const pages = Math.max(1, Math.ceil(total / f.size!));
  const qs = (page: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v) p.set(k, v);
    p.set("page", String(page));
    return `?${p}`;
  };
  const exportParams = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...Object.fromEntries(Object.entries(searchParams).filter(([, v]) => typeof v === "string")), ...fixed })) {
    if (v !== undefined && v !== "" && k !== "page") exportParams.set(k, String(v));
  }
  exportParams.set("format", "csv");

  const options = {
    states: ref.stateOptions,
    cities: ref.cityOptions,
    categories: ref.categories.map((c) => ({ value: c.id, label: c.name })),
    niches: ref.nicheOptions,
    campaigns: ref.campaigns.map((c) => ({ value: c.id, label: c.name })),
    brands: ref.brands.map((b) => ({ value: b.id, label: b.name })),
    regions: ref.regions.map((r) => ({ value: r.id, label: r.name })),
  };

  return (
    <Card>
      <FilterBar options={options} hide={hide} presets={presets} scope={scope} showPromo={showPromo} />
      <div className="flex items-center justify-between px-3 py-2 text-xs text-muted">
        <span><strong className="text-text tabular">{total.toLocaleString("en-US")}</strong> record{total === 1 ? "" : "s"}</span>
        <span className="flex items-center gap-1">
          Rows
          {[25, 50, 100, 200].map((n) => {
            const p = new URLSearchParams();
            for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v && k !== "page") p.set(k, v);
            p.set("size", String(n));
            return <Link key={n} href={`?${p}`} className={n === f.size ? "text-accent font-semibold px-1" : "px-1 hover:text-text"}>{n}</Link>;
          })}
        </span>
      </div>
      {data.length ? (
        <OpportunityTable rows={data} timeZone={s.timeZone} exportHref={`/api/export?${exportParams}`}
          bulk={{ categories: options.categories, states: options.states, cities: options.cities, campaigns: options.campaigns, niches: options.niches, isAdmin: Boolean((await getOwner())?.isAdmin) }} />
      ) : (
        <Empty>{emptyText ?? "No opportunities match these filters."}</Empty>
      )}
      {pages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between border-t border-border px-3 py-2 text-sm">
          {f.page! > 1 ? <Link href={qs(f.page! - 1)} className="text-accent hover:underline">← Previous</Link> : <span />}
          <span className="text-muted text-xs">Page {f.page} of {pages}</span>
          {f.page! < pages ? <Link href={qs(f.page! + 1)} className="text-accent hover:underline">Next →</Link> : <span />}
        </nav>
      ) : null}
    </Card>
  );
}
