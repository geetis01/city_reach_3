import type { ServiceAd } from "@/generated/prisma/client";

/** Plain post text built only from the fields the owner filled in. Nothing is added. */
export function adToText(a: Pick<ServiceAd, "headline" | "description" | "price" | "callToAction" | "website">) {
  const price = a.price !== null && a.price !== undefined ? `$${Number(a.price).toFixed(2).replace(/\.00$/, "")}` : null;
  return [
    a.headline ? (price ? `${a.headline} — ${price}` : a.headline) : price,
    a.description,
    [a.callToAction, a.website].filter(Boolean).join(" "),
  ].filter((x) => x && String(x).trim()).join("\n\n");
}
