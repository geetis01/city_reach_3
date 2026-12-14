import { describe, expect, it } from "vitest";
import { normalizeFacebookUrl, facebookSearchUrl } from "@/lib/url";
import { computeNextEligible, isEligibleToday, dateKeyInZone, startOfDayInZone } from "@/lib/eligibility";
import { similarity, contentHash } from "@/lib/similarity";
import { renderTemplate, buildValues, findVariables, composeText } from "@/lib/variables";
import { safeCell, unsafeCell, parseCsv, toCsv } from "@/lib/csv";
import { autoMap } from "@/lib/import-fields";
import { adToText } from "@/lib/ad-text";

describe("Facebook URL duplicate detection", () => {
  const same = [
    "https://www.facebook.com/groups/graylingbuysell",
    "http://facebook.com/groups/GraylingBuySell/",
    "https://m.facebook.com/groups/graylingbuysell?ref=share",
    "facebook.com/groups/graylingbuysell/about",
    "https://web.facebook.com/groups/graylingbuysell/posts/123456#comments",
    "https://www.fb.com/groups/graylingbuysell",
  ];
  it("maps URL variations of one group to one key", () => {
    const keys = new Set(same.map(normalizeFacebookUrl));
    expect(keys.size).toBe(1);
    expect([...keys][0]).toBe("facebook.com/groups/graylingbuysell");
  });
  it("handles pages, vanity dots and profile ids", () => {
    expect(normalizeFacebookUrl("https://www.facebook.com/Grayling.Chamber/photos")).toBe(normalizeFacebookUrl("facebook.com/graylingchamber"));
    expect(normalizeFacebookUrl("https://www.facebook.com/profile.php?id=1000123&sk=about")).toBe("facebook.com/profile.php?id=1000123");
    expect(normalizeFacebookUrl("https://www.facebook.com/pages/Some-Name/123456789")).toBe("facebook.com/pages/123456789");
  });
  it("rejects non-Facebook and non-group/page URLs", () => {
    expect(() => normalizeFacebookUrl("https://example.com/groups/x")).toThrow();
    expect(() => normalizeFacebookUrl("https://www.facebook.com/")).toThrow();
    expect(() => normalizeFacebookUrl("https://www.facebook.com/search/groups/?q=x")).toThrow();
    expect(() => normalizeFacebookUrl("")).toThrow();
  });
  it("builds Facebook search links", () => {
    expect(facebookSearchUrl("groups", "Grayling MI pets")).toBe("https://www.facebook.com/search/groups/?q=Grayling%20MI%20pets");
  });
});

describe("Posting eligibility", () => {
  const tz = "America/Detroit";
  it("adds the recorded minimum days", () => {
    const last = new Date("2026-12-10T15:00:00Z"); // Dec 10 local
    const next = computeNextEligible({ lastPostedAt: last, minDaysBetweenPosts: 3, allowedPostingDays: [] }, tz, 7)!;
    expect(dateKeyInZone(next, tz)).toBe("2026-12-13");
    expect(next.toISOString()).toBe(startOfDayInZone("2026-12-13", tz).toISOString());
  });
  it("falls back to the default interval when none is recorded", () => {
    const next = computeNextEligible({ lastPostedAt: new Date("2026-12-10T15:00:00Z"), minDaysBetweenPosts: null, allowedPostingDays: [] }, tz, 7)!;
    expect(dateKeyInZone(next, tz)).toBe("2026-12-17");
  });
  it("moves to the next allowed weekday", () => {
    // Dec 10 2026 is a Thursday; +1 day = Fri; allowed Sat only → Sat Dec 12
    const next = computeNextEligible({ lastPostedAt: new Date("2026-12-10T15:00:00Z"), minDaysBetweenPosts: 1, allowedPostingDays: [6] }, tz, 7)!;
    expect(dateKeyInZone(next, tz)).toBe("2026-12-12");
  });
  it("never-posted groups with no day rule are eligible now", () => {
    expect(computeNextEligible({ lastPostedAt: null, minDaysBetweenPosts: 5, allowedPostingDays: [] }, tz, 7)).toBeNull();
    expect(isEligibleToday({ lastPostedAt: null, minDaysBetweenPosts: null, allowedPostingDays: [], nextEligibleAt: null }, tz)).toBe(true);
  });
  it("respects allowed days today", () => {
    const sunday = new Date("2026-12-13T17:00:00Z");
    expect(isEligibleToday({ lastPostedAt: null, minDaysBetweenPosts: null, allowedPostingDays: [6], nextEligibleAt: null }, tz, sunday)).toBe(false);
    expect(isEligibleToday({ lastPostedAt: null, minDaysBetweenPosts: null, allowedPostingDays: [0], nextEligibleAt: null }, tz, sunday)).toBe(true);
  });
  it("handles DST boundaries", () => {
    expect(startOfDayInZone("2026-03-08", tz).toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(startOfDayInZone("2026-03-09", tz).toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });
});

describe("Similar content detection", () => {
  it("scores identical and near-identical text high", () => {
    const a = "Hey Grayling business owners! Looking for an affordable way to increase your local visibility? Visit https://x.com";
    const b = "Hey Grayling business owners!! Looking for an affordable way to increase your local visibility? Visit https://y.com";
    expect(similarity(a, a)).toBe(1);
    expect(similarity(a, b)).toBe(1); // punctuation and links ignored
    expect(contentHash(a)).toBe(contentHash(b));
  });
  it("scores different text low", () => {
    expect(similarity("Fresh cherries for sale this weekend at the market", "Need a website? Our design team builds sites fast")).toBeLessThan(0.2);
  });
});

describe("Template variables", () => {
  it("fills values from city, campaign and brand, and leaves missing ones visible", () => {
    const v = buildValues({ city: { name: "Grayling" }, state: { name: "Michigan" }, campaign: { website: "https://mk.example" }, brand: { name: "MK Enterprise" } });
    const r = renderTemplate("Hey {{city}}, {{ state }}! Visit {{website}} for {{offer}} — {{business_name}}", v);
    expect(r.text).toBe("Hey Grayling, Michigan! Visit https://mk.example for {{offer}} — MK Enterprise");
    expect(r.missing).toEqual(["offer"]);
    expect(findVariables("{{city}} {{CITY}} {{phone}}")).toEqual(["city", "phone"]);
  });
  it("composes CTA, website and hashtags without duplicating", () => {
    expect(composeText("Body", "Call now", "https://a.b", "#tag")).toBe("Body\n\nCall now https://a.b\n\n#tag");
    expect(composeText("Body https://a.b", "", "https://a.b", "")).toBe("Body https://a.b");
  });
  it("builds ad text only from filled fields", () => {
    expect(adToText({ headline: "Smartest Employee", description: null, price: 99 as never, callToAction: null, website: null })).toBe("Smartest Employee — $99");
  });
});

describe("CSV safety", () => {
  it("neutralizes formula cells and round-trips them", () => {
    expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(unsafeCell("'=HYPERLINK(1)")).toBe("=HYPERLINK(1)");
    expect(unsafeCell("'quoted")).toBe("'quoted");
    const csv = toCsv(["Name", "Notes"], [["A, B", "=1+1"]]);
    const p = parseCsv(csv);
    expect(p.rows[0]).toEqual({ Name: "A, B", Notes: "=1+1" });
  });
  it("auto-maps common headers", () => {
    const m = autoMap(["Group Name", "Facebook URL", "State", "City", "Members", "Posting Approval", "Random"]);
    expect(m).toMatchObject({ "Group Name": "name", "Facebook URL": "url", State: "state", City: "city", Members: "memberCount", "Posting Approval": "postApproval", Random: "" });
  });
});
