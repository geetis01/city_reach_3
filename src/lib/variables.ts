/** Dynamic posting variables: {{city}}, {{state}}, … */

export const VARIABLES = [
  "city", "state", "county", "niche", "business_name", "website", "offer", "price", "contact_email", "phone", "call_to_action",
] as const;
export type VariableName = (typeof VARIABLES)[number];
export type VariableValues = Partial<Record<VariableName, string | null | undefined>>;

const RE = /\{\{\s*([a-zA-Z_]+)\s*\}\}/g;

export function findVariables(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(RE)) out.add(m[1].toLowerCase());
  return [...out];
}

/**
 * Replace variables. Variables with no value are left in place (e.g. "{{price}}") so the
 * owner sees what is missing — nothing is invented.
 */
export function renderTemplate(text: string, values: VariableValues): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const out = text.replace(RE, (whole, name: string) => {
    const key = name.toLowerCase() as VariableName;
    const v = values[key];
    if (v === undefined || v === null || String(v).trim() === "") {
      missing.add(key);
      return whole;
    }
    return String(v);
  });
  return { text: out, missing: [...missing] };
}

export type VariableContext = {
  city?: { name: string } | null;
  state?: { name: string } | null;
  county?: { name: string } | null;
  /** The group's first niche, e.g. "Dog lovers". */
  niche?: { name: string } | null;
  campaign?: {
    businessName?: string | null; website?: string | null; offer?: string | null; price?: string | null;
    contactEmail?: string | null; phone?: string | null; callToAction?: string | null;
  } | null;
  brand?: { name: string; website?: string | null; contactEmail?: string | null; phone?: string | null; defaultCta?: string | null } | null;
  post?: { websiteUrl?: string | null; callToAction?: string | null } | null;
};

/** Campaign values win, then post values, then brand defaults. */
export function buildValues(ctx: VariableContext): VariableValues {
  const c = ctx.campaign ?? {};
  const b = ctx.brand;
  return {
    city: ctx.city?.name,
    state: ctx.state?.name,
    county: ctx.county?.name,
    niche: ctx.niche?.name,
    business_name: c.businessName || b?.name,
    website: c.website || ctx.post?.websiteUrl || b?.website,
    offer: c.offer,
    price: c.price,
    contact_email: c.contactEmail || b?.contactEmail,
    phone: c.phone || b?.phone,
    call_to_action: c.callToAction || ctx.post?.callToAction || b?.defaultCta,
  };
}

/** Full post text: body + call to action + website (when not already in the body) + hashtags. */
export function composeText(body: string, cta: string, website: string, hashtags: string) {
  const extra: string[] = [];
  if (cta && !body.includes(cta)) extra.push(cta);
  if (website && !body.includes(website) && !body.includes("{{website}}")) extra.push(website);
  return [body.trim(), extra.join(" "), hashtags.trim()].filter(Boolean).join("\n\n");
}

