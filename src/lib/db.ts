import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Member data isolation.
 *
 * `prisma` (the client the app uses) automatically limits every member-owned table to the signed-in
 * member: reads and writes get `ownerId = <member id>` added, and new rows get `ownerId` set.
 * If no member can be determined, member-owned queries throw instead of running unscoped.
 *
 * `rawPrisma` is NOT scoped. Use it only for: authentication, the shared Master List
 * (Opportunity rows with ownerId = NULL), the admin screens, and whole-database backups.
 */

/** Tables whose rows belong to one member. Everything else (geography, categories, users) is shared. */
export const OWNED_MODELS = new Set([
  "Region", "Opportunity", "Brand", "MediaAsset", "ServiceAd", "Post", "Campaign",
  "PostingQueue", "PostingHistory", "ActivityLog", "AppSetting", "FilterPreset", "BackupRecord",
]);

/**
 * Tables with shared rows (ownerId NULL, managed by admins) plus each member's private rows.
 * Members read shared + their own, and can only change their own.
 */
export const SHARED_OR_OWNED_MODELS = new Set(["Niche"]);

/**
 * Link tables without their own owner column. They are scoped through a parent that has one,
 * and every id they point at must belong to the member.
 */
const CHILD_MODELS: Record<string, { parent: string; parentModel: string; refs: Record<string, string> }> = {
  PostingQueueItem: { parent: "queue", parentModel: "PostingQueue", refs: { queueId: "PostingQueue", opportunityId: "Opportunity" } },
  CampaignOpportunity: { parent: "campaign", parentModel: "Campaign", refs: { campaignId: "Campaign", opportunityId: "Opportunity" } },
  CampaignTemplate: { parent: "campaign", parentModel: "Campaign", refs: { campaignId: "Campaign", postId: "Post" } },
  CampaignState: { parent: "campaign", parentModel: "Campaign", refs: { campaignId: "Campaign" } },
  CampaignCity: { parent: "campaign", parentModel: "Campaign", refs: { campaignId: "Campaign" } },
  PostImage: { parent: "post", parentModel: "Post", refs: { postId: "Post", assetId: "MediaAsset" } },
  RegionCity: { parent: "region", parentModel: "Region", refs: { regionId: "Region" } },
  OpportunityNiche: { parent: "opportunity", parentModel: "Opportunity", refs: { opportunityId: "Opportunity", nicheId: "Niche" } },
};

/** Foreign keys on member-owned tables that point at other member-owned tables. */
const OWNED_REFS: Record<string, Record<string, string>> = {
  Post: { brandId: "Brand", campaignId: "Campaign" },
  Campaign: { brandId: "Brand" },
  ServiceAd: { imageId: "MediaAsset", brandId: "Brand" },
  Brand: { logoId: "MediaAsset" },
  MediaAsset: { brandId: "Brand" },
  PostingQueue: { postId: "Post", serviceAdId: "ServiceAd", campaignId: "Campaign" },
  PostingHistory: { brandId: "Brand", campaignId: "Campaign", postId: "Post", opportunityId: "Opportunity" },
};

type Scope = { ownerId: string } | { unscoped: true };
// One store per process, even if the bundler loads this module more than once.
const g = globalThis as unknown as { __crScope?: AsyncLocalStorage<Scope>; __crResolver?: () => Promise<string | null> };
const scopeStore = (g.__crScope ??= new AsyncLocalStorage<Scope>());

/**
 * Run `fn` with every member-owned query limited to `ownerId`.
 * The result is awaited inside the scope, because Prisma queries only run when awaited.
 */
export function runAsOwner<T>(ownerId: string, fn: () => T | Promise<T>): Promise<T> {
  return scopeStore.run({ ownerId }, async () => await fn());
}
/** Run `fn` with no member scoping. Admin and maintenance code only. */
export function runUnscoped<T>(fn: () => T | Promise<T>): Promise<T> {
  return scopeStore.run({ unscoped: true }, async () => await fn());
}
/** Set the member scope for the rest of the current request. Called by requireOwner(). */
export function enterOwnerScope(ownerId: string) {
  scopeStore.enterWith({ ownerId });
}

/** auth.ts registers how to find the signed-in member from the session cookie. */
export function setOwnerResolver(fn: () => Promise<string | null>) {
  g.__crResolver = fn;
}

/** The registered resolver, loading auth.ts on demand if no page has imported it yet. */
async function resolveOwner(): Promise<string | null> {
  if (!g.__crResolver) {
    try {
      await import("./auth"); // registers the resolver as a side effect
    } catch {
      return null; // outside a web request (scripts): no member
    }
  }
  return g.__crResolver ? g.__crResolver() : null;
}

async function currentScope(model: string): Promise<Scope> {
  const s = scopeStore.getStore();
  if (s) return s;
  let id: string | null = null;
  try {
    id = await resolveOwner();
  } catch {
    id = null;
  }
  // Automated tests only: vitest sets CITY_REACH_TEST_OWNER (never set in production).
  if (!id && process.env.VITEST && process.env.CITY_REACH_TEST_OWNER) id = process.env.CITY_REACH_TEST_OWNER;
  if (!id) throw new Error(`Refusing to query ${model} without a signed-in member`);
  return { ownerId: id };
}

type Args = Record<string, unknown> & { where?: Record<string, unknown>; data?: unknown; create?: Record<string, unknown> };

function scopeArgs(operation: string, args: Args, ownerId: string): Args {
  const a: Args = { ...(args ?? {}) };
  switch (operation) {
    case "findUnique":
    case "findUniqueOrThrow":
    case "findFirst":
    case "findFirstOrThrow":
    case "findMany":
    case "count":
    case "aggregate":
    case "groupBy":
    case "update":
    case "updateMany":
    case "updateManyAndReturn":
    case "delete":
    case "deleteMany":
      a.where = { ...(a.where ?? {}), ownerId };
      break;
    case "create":
      a.data = { ...((a.data as Record<string, unknown>) ?? {}), ownerId };
      break;
    case "createMany":
    case "createManyAndReturn":
      a.data = Array.isArray(a.data)
        ? (a.data as Record<string, unknown>[]).map((d) => ({ ...d, ownerId }))
        : { ...((a.data as Record<string, unknown>) ?? {}), ownerId };
      break;
    case "upsert":
      a.where = { ...(a.where ?? {}), ownerId };
      a.create = { ...(a.create ?? {}), ownerId };
      break;
    default:
      throw new Error(`Unsupported operation ${operation} on a member-owned table`);
  }
  return a;
}

const WRITE_OPS = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "updateManyAndReturn", "upsert"]);

function dataRows(operation: string, args: Args): Record<string, unknown>[] {
  if (operation === "upsert") return [args.create ?? {}, (args.update as Record<string, unknown>) ?? {}];
  const d = args.data;
  if (Array.isArray(d)) return d as Record<string, unknown>[];
  return d && typeof d === "object" ? [d as Record<string, unknown>] : [];
}

/** Throws unless every referenced id in a write belongs to the member. */
async function assertRefsOwned(refs: Record<string, string>, operation: string, args: Args, ownerId: string) {
  const wanted = new Map<string, Set<string>>();
  for (const row of dataRows(operation, args)) {
    for (const [field, model] of Object.entries(refs)) {
      const v = row[field];
      if (typeof v === "string") {
        if (!wanted.has(model)) wanted.set(model, new Set());
        wanted.get(model)!.add(v);
      }
    }
  }
  for (const [model, ids] of wanted) {
    const delegate = (rawPrisma as unknown as Record<string, { count: (a: unknown) => Promise<number> }>)[model.charAt(0).toLowerCase() + model.slice(1)];
    const visible = SHARED_OR_OWNED_MODELS.has(model) ? { OR: [{ ownerId }, { ownerId: null }] } : { ownerId };
    const n = await delegate.count({ where: { id: { in: [...ids] }, ...visible } });
    if (n !== ids.size) throw new Error("Not found");
  }
}

function create() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { rawPrisma?: PrismaClient };
export const rawPrisma: PrismaClient = globalForPrisma.rawPrisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.rawPrisma = rawPrisma;

export const prisma = rawPrisma.$extends({
  name: "member-scope",
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const child = CHILD_MODELS[model];
        const shared = SHARED_OR_OWNED_MODELS.has(model);
        if (!OWNED_MODELS.has(model) && !child && !shared) return query(args);
        const scope = await currentScope(model);
        if ("unscoped" in scope) return query(args);
        const ownerId = scope.ownerId;
        const a = (args ?? {}) as Args;
        if (child) {
          if (WRITE_OPS.has(operation)) await assertRefsOwned(child.refs, operation, a, ownerId);
          if (operation.startsWith("create")) return query(args);
          // Reads, updates and deletes only see rows whose parent belongs to the member.
          const scoped: Args = { ...a, where: { ...(a.where ?? {}), [child.parent]: { ownerId } } };
          return query(scoped as typeof args);
        }
        if (shared && ["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"].includes(operation)) {
          // Reads: shared rows plus the member's own.
          // Added as an extra AND condition so findUnique keeps its unique field at the top level.
          const w = (a.where ?? {}) as Record<string, unknown>;
          const and = Array.isArray(w.AND) ? w.AND : w.AND ? [w.AND] : [];
          return query({ ...a, where: { ...w, AND: [...and, { OR: [{ ownerId }, { ownerId: null }] }] } } as typeof args);
        }
        if (WRITE_OPS.has(operation) && OWNED_REFS[model]) await assertRefsOwned(OWNED_REFS[model], operation, a, ownerId);
        return query(scopeArgs(operation, a, ownerId) as typeof args);
      },
    },
  },
});

export type Db = typeof prisma;
