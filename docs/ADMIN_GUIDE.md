# City Reach 2.0 — Administrator Guide

For Kelly Donner, MK Enterprise. This guide walks through every screen in the order you'll usually use them.

## Signing in and out

- Go to `/login`. There is one owner account and no sign-up page.
- Five wrong attempts from one network (or ten against one username) lock sign-in for 15 minutes.
- **Sign out** is at the top right. *Settings → Sign out all other sessions* ends every other device. Changing your password does the same.

## The color code

| Color | Approval meaning |
|---|---|
| 🟢 Green | No approval required (confirmed) |
| 🔴 Red | Approval required |
| 🟡 Yellow | Not checked yet |
| ⚪ Gray | Not applicable |

The same colors are used for membership (Joined = green, Request pending = yellow, Declined = red) and for rule permissions (Yes / No / Unknown).

## Daily routine (about 10 minutes)

1. **Dashboard** — check *Posts today*, *Pending posts* and *opportunities eligible today*.
2. **Posting Center → Down & Dirty eligible today** (or *Favorites eligible today*).
3. Pick the post or ad, optionally a campaign, and **Build posting queue**.
4. For each group: **Open Facebook** → **Copy Post** → paste on Facebook → come back and click **Mark Posted** (or *Pending Approval*, *Rejected*, *Skip*). Paste the Facebook post link if you want it saved.
5. Later, in **Posting History**, change *Pending approval* entries to *Posted* or *Rejected* when the group admins decide.

Opening Facebook and copying never count as posting. Only *Mark Posted* records a post.

## Adding Facebook opportunities

**Add opportunity** (Dashboard, Master List, or any city page):

- **Name, Facebook URL, type, state** are required. The URL is checked as you type; if the same group is already saved under any URL variation, you'll see a link to it and saving is blocked.
- **City**: pick one, or add a new city right in the form.
- **Approvals and membership** start as *Not checked*. Change them only after you've checked on Facebook.
- **What the rules allow** (business promotions, affiliate promotions, links, images, video) start as *Unknown*.
- **Posting restrictions**: tick allowed weekdays only if the rules limit days; enter *minimum days between posts* if the rules state it. Leave empty otherwise — City Reach then uses your default interval from Settings.
- **Group rules**: paste or summarize them; they're shown in the Posting Center while you post.

**Discovery** builds Facebook search links for a state/city/county and topics (buy & sell, community, events, networking, classifieds, services, food, pets, or any business category). Open them while signed in to Facebook, read each group's rules, then use *Save a result* or *Quick save*.

## Master List, Groups, Pages, Favorites

- **Search** looks across names, URLs, notes, rules, state, city, county, category, campaign and brand.
- **Filters** combine (state, city, category, type, membership, both approvals, campaign, brand, region, record status, confirmed permissions, eligible today, favorites, Down & Dirty).
- Click column headers to **sort**; choose 25–200 rows per page.
- **Save current filters** as a named preset; presets appear as chips you can click or delete.
- Click the ☆ to **favorite**. Favorites are the same records — edits anywhere update everywhere.
- **Bulk actions**: tick rows (or the header box for the whole page) → assign category, state or city, add to campaign, favorite/unfavorite, update joining or posting approval, export selected, archive or restore. Archive and restore ask for confirmation.
- **Archive** hides a record from lists, queues and the dashboard without deleting it or its history. Use *More filters → Record status → Archived* to find and restore archived records.

## Down & Dirty

Shows only **groups** whose joining **and** posting approval are both confirmed *No approval*. A group with either approval *Not checked* never appears. Use *More filters* to also require confirmed permission for business promotions, links, images or video, and the *Eligible today* toggle. Sort by state, city, members, last posted or next eligible.

## States, Cities and Regions

- **States** lists states in use with group/page/Down & Dirty counts (*Show all states* for the full list). Add states or provinces in other countries.
- **Cities** lists cities with counts and lets you add cities (with county).
- **Regions** group nearby communities (e.g. *Grayling area* = Grayling, Frederic, Roscommon). Regions link cities — nothing is copied. Use a region in campaigns or as a Master List filter.

## Post Builder

- **Title** is internal. **Main post text** shows a live character count.
- Click a variable chip to insert `{{city}}`, `{{state}}`, `{{county}}`, `{{business_name}}`, `{{website}}`, `{{offer}}`, `{{price}}`, `{{contact_email}}`, `{{phone}}` or `{{call_to_action}}`.
- **Values come from** the opportunity's location, then the campaign, then the post's website/CTA, then the brand. A variable with no value stays visible as `{{offer}}` in the preview with a yellow note — City Reach never makes up a value.
- **Preview for city** shows the post as it will read in any city. Choosing a campaign lists **every localized version** for the campaign's cities, each with its own copy button.
- **Images**: add several, reorder or remove. **Video**: paste a link (upload the video itself on Facebook).
- **Save post**, **Save as draft**, **Duplicate**, **Copy post**, **Send to Posting Center**, **Archive**.
- Tick **Reusable template** to keep it as a template.
- **AI writing assistant** (optional; Settings → AI): write from notes, rewrite, shorter, longer, localize, fix spelling & grammar, headlines, calls to action, audience variations, hashtags. Results appear for review; nothing replaces your text until you click *Replace post text*. *Suggest hashtags* without AI builds tags from the city, state and brand names only.

## Service Ads and Brands

- **Service Ads**: name, headline, description, price, website, call to action, image, brand, category. The three starting ads (Cheapest / Hardest Working / Smartest Employee — $99) have only their names and price filled in; add the copy yourself. The preview uses only what you entered. *Post this ad* starts a posting session.
- **Brands**: logo, website, description, contact email, phone, colors, default call to action and a saved image library. Each brand page lists its campaigns, posts and ads.

## Campaign Manager

- **New campaign**: name, brand, status, dates, posting goal, audience, description, states, cities (or whole regions), template variable values (business name, website, offer, price, email, phone, CTA), templates and notes.
- **Opportunities tab → Add matching opportunities** adds every active record in the campaign's cities (or states when no city is chosen), optionally only Down & Dirty, joined or favorites. You can also add records from the Master List with the bulk action. Removing a record from a campaign never changes the master record.
- **Overview** shows verified statistics only: posted, groups reached, pending approval, ready in queue, rejected and progress toward the goal, plus posted-by-city.
- **Calendar view** shows campaigns across their dates and confirmed posts per day.
- **Start posting session** builds a queue for the campaign.

## Posting Center

- **New posting session**: choose a post, template or ad; optional campaign; and narrow by campaign opportunities, Down & Dirty, favorites, approved for business promotion, eligible today, joined, type, states and cities. **Count matches** shows how many records qualify before you build.
- The **queue** shows every opportunity with its status. The workspace shows the name, place, URL, approvals, membership, posting restrictions and rules, last posted date, and the localized post.
- Warnings appear when similar content was sent to the same group in the last 30 days, or when the group's recorded rules don't allow promotions, links or images.
- **Edit text** changes the post for that one group only. **Back to ready** reopens a skipped/rejected item.
- **Publish via Meta API** appears only for **Pages** with a Meta Page ID and a configured token (Settings → Meta). Successful API posts are recorded as *Meta API (official)*; failures are recorded as *Failed*.
- **Close session** when done (it can be reopened).

## Posting History and Activity Log

- **Posting History** is permanent: date/time, brand, campaign, opportunity, city, state, content, method, status, Facebook post URL and notes. Change a status with the *Change…* menu — the change is appended to the entry's notes and the opportunity's last-posted date and next eligible date are recalculated. Export as CSV.
- **Activity Log** records additions, edits, archives, approval and membership changes, posting, campaigns, imports, exports, backups, restores, settings and sign-ins, each with a timestamp and a link to the record.

## Import / Export

1. **Upload** a CSV or JSON file (download the template first if you're starting fresh).
2. **Map columns** — common headings are matched automatically; required: name, Facebook URL, state.
3. **Preview** the first rows exactly as they'll be read; choose what happens to URLs that already exist (skip, or update with non-empty values).
4. **Validate** — every row is marked New, Update (with each change listed), Duplicate, Duplicate in file, or Error (with the reason and the file line number).
5. **Confirm** — tick the review box and import. A safety snapshot is saved first.
6. **Summary** — counts of added, updated, skipped, errors, and new cities/counties/categories.

Accepted values: approvals — *No approval / none / no*, *Approval required / required / yes*, *Not checked / unknown / blank*, *Not applicable / n/a*. Permissions — *Yes / No / Unknown*. Days — *Mon, Wed, Sat*. Dates — `2026-12-13` or `12/13/2026`. Member counts — `1,234` or `1.2k`. States must already exist (all US states are preloaded).

**Export** the whole master list (CSV or JSON), filtered results from any list, or selected rows. Cells that start with `=`, `+`, `-` or `@` are prefixed with `'` so spreadsheets can't run them as formulas; importing removes that prefix again.

## Settings

Owner name, company, default country/state/city, time zone, default brand, default posting interval, theme, rows per page, AI provider, Meta integration, backup reminder and number of restore points, password change, categories. Changing the time zone or default interval recalculates every next-eligible date.
