/** Import/export field definitions shared by the client wizard and the server. */

export const IMPORT_FIELDS = [
  { key: "name", label: "Facebook group or page name", required: true, aliases: ["name", "group name", "page name", "group", "title"] },
  { key: "url", label: "Facebook URL", required: true, aliases: ["url", "facebook url", "link", "facebook link", "group url", "page url"] },
  { key: "type", label: "Opportunity type (Group/Page)", aliases: ["type", "opportunity type", "group or page"] },
  { key: "country", label: "Country", aliases: ["country"] },
  { key: "state", label: "State", required: true, aliases: ["state", "st", "province", "state name"] },
  { key: "county", label: "County", aliases: ["county"] },
  { key: "city", label: "City", aliases: ["city", "town", "community"] },
  { key: "category", label: "Category", aliases: ["category", "categories"] },
  { key: "memberCount", label: "Member or follower count", aliases: ["members", "member count", "followers", "follower count", "membercount"] },
  { key: "membershipStatus", label: "Membership status", aliases: ["membership", "membership status", "membershipstatus"] },
  { key: "joinApproval", label: "Joining approval", aliases: ["joining approval", "join approval", "joinapproval", "approval to join"] },
  { key: "postApproval", label: "Posting approval", aliases: ["posting approval", "post approval", "postapproval", "approval to post"] },
  { key: "businessPromotions", label: "Business promotions allowed", aliases: ["business promotions", "business promotions allowed", "businesspromotions"] },
  { key: "affiliatePromotions", label: "Affiliate promotions allowed", aliases: ["affiliate promotions", "affiliate promotions allowed", "affiliatepromotions"] },
  { key: "externalLinks", label: "External links allowed", aliases: ["external links", "links allowed", "external links allowed", "externallinks"] },
  { key: "imagePosts", label: "Image posts allowed", aliases: ["image posts", "images allowed", "image posts allowed", "imageposts"] },
  { key: "videoPosts", label: "Video posts allowed", aliases: ["video posts", "videos allowed", "video posts allowed", "videoposts"] },
  { key: "allowedPostingDays", label: "Allowed posting days", aliases: ["allowed posting days", "posting days", "days", "allowedpostingdays"] },
  { key: "minDaysBetweenPosts", label: "Minimum days between posts", aliases: ["min days between posts", "minimum days between posts", "mindaysbetweenposts", "posting interval"] },
  { key: "postingFrequencyNote", label: "Posting frequency restrictions", aliases: ["posting frequency", "posting frequency restrictions", "frequency", "postingfrequencynote"] },
  { key: "groupRules", label: "Group rules", aliases: ["rules", "group rules", "grouprules"] },
  { key: "lastVerifiedAt", label: "Last verified date", aliases: ["last verified", "last verified date", "verified", "lastverifiedat"] },
  { key: "isFavorite", label: "Favorite", aliases: ["favorite", "favourite", "isfavorite", "starred"] },
  { key: "status", label: "Active or archived", aliases: ["status", "record status", "active"] },
  { key: "notes", label: "Personal notes", aliases: ["notes", "personal notes", "comments"] },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];

export function autoMap(headers: string[]): Record<string, ImportFieldKey | ""> {
  const norm = (s: string) => s.toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
  const used = new Set<string>();
  const out: Record<string, ImportFieldKey | ""> = {};
  for (const h of headers) {
    const n = norm(h);
    const f = IMPORT_FIELDS.find((f) => !used.has(f.key) && (norm(f.label) === n || (f.aliases as readonly string[]).includes(n) || f.key.toLowerCase() === n.replace(/ /g, "")));
    out[h] = f ? f.key : "";
    if (f) used.add(f.key);
  }
  return out;
}

/** Header row used by exports and the import template (same order as IMPORT_FIELDS). */
export const EXPORT_HEADERS = ["Record ID", ...IMPORT_FIELDS.map((f) => f.label), "Last posted date", "Next eligible posting date", "Total completed posts", "Date added", "Date updated"];
