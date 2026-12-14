import { test, expect, type Page } from "@playwright/test";
import fs from "fs";
import path from "path";
import os from "os";

/**
 * End-to-end functional test of City Reach against a running production build and a TEST database.
 * All records created here are labeled [TEST]. Facebook is never contacted: requests to facebook.com are blocked.
 */
test.describe.configure({ mode: "serial" });

const PASSWORD = "TestPassword!2026";
const GROUP_URL = "https://www.facebook.com/groups/crtest-grayling-swap";
let page: Page;

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.route(/facebook\.com/, (r) => r.abort());
  page = await ctx.newPage();
});

async function login(p: Page) {
  await p.goto("/login");
  await p.fill("#username", "kelly");
  await p.fill("#password", PASSWORD);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.waitForURL("/");
}

test("authentication: protected routes, wrong password, rate limiting, sign-in", async ({ request }) => {
  expect((await request.get("/master-list", { maxRedirects: 0 })).status()).toBe(307);
  expect((await request.get("/api/export")).status()).toBe(401);
  expect((await request.get("/api/media/x")).status()).toBe(401);
  expect((await request.get("/register")).url()).toMatch(/\/login$/); // no registration route exists

  await page.goto("/login");
  await page.fill("#username", "kelly");
  await page.fill("#password", "wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText(/Incorrect username or password/);

  // Six attempts from one address: the sixth is blocked even with the right password.
  const ctx = await page.context().browser()!.newContext({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.9" } });
  const p2 = await ctx.newPage();
  for (let i = 0; i < 5; i++) {
    await p2.goto("/login");
    await p2.fill("#username", "someone");
    await p2.fill("#password", "nope");
    await p2.getByRole("button", { name: "Sign in" }).click();
    await expect(p2.locator("p[role=alert]")).toBeVisible();
  }
  await p2.goto("/login");
  await p2.fill("#username", "kelly");
  await p2.fill("#password", PASSWORD);
  await p2.getByRole("button", { name: "Sign in" }).click();
  await expect(p2.locator("p[role=alert]")).toHaveText(/Too many sign-in attempts/);
  await ctx.close();

  await login(page);
  await expect(page.getByRole("heading", { name: "Marketing command center" })).toBeVisible();
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === "cr_session")!;
  expect(session.httpOnly).toBe(true);
  expect(session.sameSite).toBe("Lax");
});

test("add an opportunity with Grayling defaults; it qualifies for Down & Dirty", async () => {
  await page.goto("/opportunities/new");
  await page.fill("#o-name", "[TEST] Grayling Swap & Shop");
  await page.fill("#o-url", GROUP_URL);
  await expect(page.getByText("Unique · matches as facebook.com/groups/crtest-grayling-swap")).toBeVisible();
  await page.fill("#o-mem", "2,450");
  await page.getByLabel("Membership status").selectOption("JOINED");
  await page.getByLabel("Joining approval").selectOption("NO_APPROVAL");
  await page.getByLabel("Posting approval").selectOption("NO_APPROVAL");
  await page.getByLabel("Business promotions").selectOption("YES");
  await page.fill("#o-min", "3");
  await page.getByRole("button", { name: "Save opportunity" }).click();
  await page.waitForURL(/\/opportunities\/c/);
  await expect(page.getByRole("heading", { name: "[TEST] Grayling Swap & Shop" })).toBeVisible();
  await expect(page.getByText("Grayling, Crawford County, Michigan")).toBeVisible();
  await expect(page.getByText("Down & Dirty", { exact: true }).first()).toBeVisible();

  await page.goto("/down-and-dirty");
  await expect(page.getByRole("link", { name: "[TEST] Grayling Swap & Shop", exact: true })).toBeVisible();
});

test("an unchecked group never appears in Down & Dirty", async () => {
  await page.goto("/opportunities/new");
  await page.fill("#o-name", "[TEST] Unchecked Group");
  await page.fill("#o-url", "https://www.facebook.com/groups/crtest-unchecked");
  await page.getByLabel("Joining approval").selectOption("NO_APPROVAL"); // posting stays Not checked
  await page.getByRole("button", { name: "Save opportunity" }).click();
  await page.waitForURL(/\/opportunities\/c/);
  await page.goto("/down-and-dirty");
  await expect(page.getByRole("link", { name: "[TEST] Unchecked Group", exact: true })).toHaveCount(0);
  await page.goto("/master-list");
  await expect(page.getByRole("link", { name: "[TEST] Unchecked Group", exact: true })).toBeVisible();
});

test("duplicate URL variations are blocked", async () => {
  await page.goto("/opportunities/new");
  await page.fill("#o-name", "[TEST] Duplicate attempt");
  await page.fill("#o-url", "http://m.facebook.com/groups/CRTEST-grayling-swap/about?ref=share");
  await expect(page.getByText("Already saved as")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save opportunity" })).toBeDisabled();
});

test("search, favorites and bulk category assignment", async () => {
  await page.goto("/master-list?q=swap");
  await expect(page.getByRole("link", { name: "[TEST] Grayling Swap & Shop", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "[TEST] Unchecked Group", exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Add to favorites" }).first().click();
  await expect(page.getByRole("button", { name: "Remove from favorites" })).toBeVisible();
  await page.goto("/favorites");
  await expect(page.getByRole("link", { name: "[TEST] Grayling Swap & Shop", exact: true })).toBeVisible();

  await page.goto("/master-list");
  await page.getByLabel("Select all on this page").check();
  await page.getByLabel("Bulk action", { exact: true }).selectOption("category");
  await page.getByRole("region", { name: "Bulk actions" }).locator("input[role=combobox]").click();
  await page.getByRole("option", { name: "Buy and sell" }).click();
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByText(/Assigned category "Buy and sell" — 2 records/)).toBeVisible();
  await expect(page.getByText("· Buy and sell")).toHaveCount(2);
});

test("post builder: template with variables previews per city", async () => {
  await page.goto("/post-builder/new?template=1");
  await page.getByLabel("Post title (internal) *").fill("[TEST] Visibility template");
  await page.fill("#p-body", "Hey {{city}} business owners!\n\nLooking for an affordable way to increase your local visibility?\n\nVisit {{website}} to learn more.");
  await page.getByLabel("Website URL").fill("https://mk-enterprise.example");
  await expect(page.getByText("Hey Grayling business owners!")).toBeVisible();
  await expect(page.getByText("Visit https://mk-enterprise.example to learn more.").first()).toBeVisible();
  await page.getByRole("button", { name: "Save post" }).click();
  await page.waitForURL(/\/post-builder\/c/);
  await expect(page.getByText("Template", { exact: true }).first()).toBeVisible();
});

test("campaign: create for Grayling and add matching opportunities", async () => {
  await page.goto("/campaigns/new");
  await page.getByLabel("Campaign name *").fill("[TEST] Grayling winter push");
  await page.getByLabel("Status").selectOption("ACTIVE");
  await page.getByLabel("Posting goal (number of posts)").fill("10");
  await page.locator("label", { hasText: "Grayling" }).locator("input[type=checkbox]").first().check();
  await page.getByLabel("Offer").fill("a free listing review");
  await page.getByRole("button", { name: "Create campaign" }).click();
  await page.waitForURL(/\/campaigns\/c/);
  await page.getByRole("link", { name: /Opportunities \(0\)/ }).click();
  await page.getByRole("button", { name: "Add matching opportunities" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText(/Added 2 opportunities/)).toBeVisible();
});

test("posting center: copy and open do not record; Mark Posted does", async () => {
  await page.goto("/posting-center/new");
  await page.getByLabel("Saved post, template or advertisement *").selectOption({ label: "[TEST] Visibility template" });
  await page.locator("select[name=campaignId]").selectOption({ label: "[TEST] Grayling winter push" });
  await page.getByLabel("Down & Dirty opportunities").check();
  await page.getByRole("button", { name: "Count matches" }).click();
  await expect(page.getByText("1 active opportunity matches this selection.")).toBeVisible();
  await page.getByRole("button", { name: "Build posting queue" }).click();
  await page.waitForURL(/\/posting-center\/c/);

  await expect(page.getByRole("heading", { name: "[TEST] Grayling Swap & Shop" })).toBeVisible();
  await expect(page.getByText("Hey Grayling business owners!")).toBeVisible();
  await page.getByRole("button", { name: "Copy Post" }).click();
  await expect(page.getByRole("button", { name: "Copied ✓" })).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("Hey Grayling business owners!");
  const [popup] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: /Open Facebook/ }).click()]);
  await popup.close();
  await page.reload();
  await expect(page.getByText("Ready to post").first()).toBeVisible();
  await page.goto("/history");
  await expect(page.getByText("No posting history matches.")).toBeVisible();

  await page.goBack();
  await page.getByLabel("Facebook post URL").fill("https://www.facebook.com/groups/crtest-grayling-swap/posts/1");
  await page.getByRole("button", { name: "Mark Posted" }).click();
  await expect(page.getByText("Posted: 1")).toBeVisible();

  await page.goto("/history");
  await expect(page.getByRole("link", { name: "[TEST] Grayling Swap & Shop", exact: true })).toBeVisible();
  await expect(page.locator("span:visible", { hasText: /^Posted$/ }).first()).toBeVisible();
  await expect(page.getByText("Manual (owner confirmed)")).toBeVisible();

  await page.goto("/");
  const today = page.locator("a", { hasText: "Posts today" });
  await expect(today).toContainText("1");

  // Eligibility moved forward by the 3-day rule; not eligible today any more.
  await page.goto("/master-list?eligible=1");
  await expect(page.getByRole("link", { name: "[TEST] Grayling Swap & Shop", exact: true })).toHaveCount(0);
});

test("similar content warning on a repeat queue", async () => {
  await page.goto("/posting-center/new");
  await page.getByLabel("Saved post, template or advertisement *").selectOption({ label: "[TEST] Visibility template" });
  await page.locator("select[name=campaignId]").selectOption({ label: "[TEST] Grayling winter push" });
  await page.getByLabel("Down & Dirty opportunities").check();
  await page.getByRole("button", { name: "Build posting queue" }).click();
  await page.waitForURL(/\/posting-center\/c/);
  await expect(page.getByText(/Similar content was already sent here recently/)).toBeVisible();
  await expect(page.getByText(/Not eligible until/)).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByText("Skipped: 1")).toBeVisible();
});

test("CSV import with mapping, preview, validation, confirmation and summary", async () => {
  const file = path.join(os.tmpdir(), "cr-import-test.csv");
  fs.writeFileSync(file, [
    "Group Name,Facebook URL,State,City,County,Members,Joining Approval,Posting Approval",
    '"[TEST] Roscommon Neighbors",https://www.facebook.com/groups/crtest-roscommon,MI,Roscommon,Roscommon,980,No approval,Approval required',
    '"[TEST] Dupe of Swap",https://facebook.com/groups/crtest-grayling-swap,MI,Grayling,,,,',
    '"[TEST] Bad state",https://www.facebook.com/groups/crtest-bad,Atlantis,,,,,',
  ].join("\n"));
  await page.goto("/import-export");
  await page.getByLabel("Import file").setInputFiles(file);
  await expect(page.getByText("3 rows · 8 columns")).toBeVisible();
  await expect(page.getByLabel("Map Group Name")).toHaveValue("name");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("cell", { name: "[TEST] Roscommon Neighbors" })).toBeVisible();
  await page.getByRole("button", { name: "Validate" }).click();
  await expect(page.getByRole("button", { name: "New 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Duplicate 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Error 1" })).toBeVisible();
  await expect(page.getByText(/State "Atlantis" is not in the database/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "Import 1 record" })).toBeDisabled();
  await page.getByLabel("I reviewed the validation results and want to import.").check();
  await page.getByRole("button", { name: "Import 1 record" }).click();
  await expect(page.getByText("Import complete")).toBeVisible();
  await page.goto("/master-list?q=Roscommon");
  await expect(page.getByRole("link", { name: "[TEST] Roscommon Neighbors", exact: true })).toBeVisible();
});

test("CSV export contains the records with the template headers", async () => {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.goto("/import-export").then(() => page.getByRole("button", { name: "Download export" }).click())]);
  const text = fs.readFileSync((await dl.path())!, "utf8");
  expect(text).toContain("[TEST] Grayling Swap & Shop");
  expect(text).toContain("[TEST] Roscommon Neighbors");
  expect(text.split("\n")[0]).toContain("Facebook group or page name");
});

test("backup: create, verify, change data, restore with typed confirmation", async () => {
  await page.goto("/backups");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Create & download backup" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^city-reach-backup-.*\.json\.gz$/);
  const backupFile = (await dl.path())!;
  expect(fs.statSync(backupFile).size).toBeGreaterThan(500);

  // Change data after the backup: archive the Roscommon record
  await page.goto("/master-list?q=Roscommon");
  await page.getByRole("link", { name: "[TEST] Roscommon Neighbors", exact: true }).click();
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived", { exact: true }).first()).toBeVisible();

  // Upload the downloaded file (verified), then restore it
  await page.goto("/backups");
  await page.getByLabel("Backup file").setInputFiles(backupFile);
  await page.getByRole("button", { name: "Upload and verify" }).click();
  await expect(page.getByText(/checksum and record counts match/)).toBeVisible();
  await page.reload();
  const row = page.locator("tr", { hasText: "Uploaded file" }).first();
  await row.getByRole("button", { name: "Verify" }).click();
  await expect(row.getByText("Integrity verified").first()).toBeVisible();
  await row.getByRole("button", { name: "Restore" }).click();
  const dialog = row.locator("dialog");
  await expect(dialog.getByRole("button", { name: "Restore" })).toBeDisabled();
  await dialog.getByRole("textbox").fill("RESTORE");
  await dialog.getByRole("button", { name: "Restore" }).click();
  await expect(dialog.getByText(/Restored\. A safety snapshot/)).toBeVisible({ timeout: 60_000 });

  await page.goto("/master-list?q=Roscommon");
  await expect(page.getByRole("link", { name: "[TEST] Roscommon Neighbors", exact: true })).toBeVisible(); // active again
  await page.goto("/backups");
  await expect(page.getByText("Before restore").first()).toBeVisible();
  await page.goto("/activity?action=backup.restored");
  await expect(page.getByText(/Restored backup from/)).toBeVisible();
});

test("settings save and theme toggle", async () => {
  await page.goto("/settings");
  await expect(page.getByLabel("Owner name")).toHaveValue("Kelly Donner");
  await expect(page.getByLabel("Company name")).toHaveValue("MK Enterprise");
  await expect(page.getByLabel("Time zone")).toHaveValue("America/Detroit");
  await page.getByLabel("Default posting interval (days)").fill("5");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText(/Settings saved\. Recalculated next eligible dates/)).toBeVisible();

  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible(); // saved on the server
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("responsive layouts have no horizontal overflow", async () => {
  fs.mkdirSync("test-results/screens", { recursive: true });
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const p of ["/", "/master-list", "/posting-center", "/settings"]) {
      await page.goto(p);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${p} at ${w}px`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `test-results/screens/${w}${p.replace(/\//g, "_") || "_root"}.png`, fullPage: false });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Down & Dirty", exact: true }).click();
  await page.waitForURL("/down-and-dirty");
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("sign out ends the session", async () => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("/login");
  await page.goto("/master-list");
  await page.waitForURL("/login");
});
