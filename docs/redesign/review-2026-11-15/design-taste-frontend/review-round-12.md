# design-taste-frontend · Review round 12, build 14: round-11 re-checks (21 November 2026)

**What I checked:** build 14 against `implementation/round-brief-12.md`, `round-11-fixes.md`, `R11-B-notes.md`, `R11-B.md` and `BT-10b-A.md` ("Resumed" and "Build 14 results"), with the "Don't fail" lists of briefs 8–11.

**Interruption:** this round was interrupted once by the usage limit, right after I read the inputs (`review-round-12-status.md` records it). It resumed on the parent's request with the servers unchanged. Every measurement below was taken after the resume.

**Servers:** all six answered (HTTP 200): 5301, 5302, 5303 and 5304 on `taste.localhost`, and fixtures 8100 and 8101. I signed in fresh after the 03:10 restart:
- storefront 5301 as Maya;
- admin 5302 as owner;
- booster 5303 as Kairo;
- moments storefront 5304 as Maya.

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844. At 390 I measured twice: with phone emulation (touch, mobile user agent, DPR 2–3) and as a plain narrow window.

**Motion and coin evidence: headless GPU (checks passed), per `environment.md` §10.** Recorded in the same run at 1440 and at 1024 (`r12/coin.json`):
- `visibilityState` visible;
- rAF 122 frames in 2 s;
- `document.timeline` advanced 1,000 ms in 1 s;
- a test IntersectionObserver fired in 1 ms;
- two canvases mounted, none lost;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.

**Everything else:** headless Chromium DOM, computed-style, accessibility-tree and PerformanceObserver measurements.

**Evidence:**
- scripts: `measurements/r12-*.mjs`;
- raw output: `r12/*.json`;
- screenshots: `r12/`.

**Coverage:**
- cold-load CLS on 14 routes × 5 viewport modes, two fresh contexts each, worst kept (`r12/cls.json`);
- a 66-route admin phone-lock sweep with the extended verbs and a decision-field rule (`r12/lock.json`);
- an item probe on 18 surfaces × 4 viewports (`r12/items.json`);
- the 50-route × 4-viewport regression sweep from round 11, re-run on build 14 (200 page loads, `r12/sweep.json`);
- keyboard walks at 390 with reduced motion;
- the coin run.

## Part 1 · Round-11 items

| # | Verdict | Evidence |
|---|---|---|
| **J1** false "choosing your booster" | **PASS** | No surface at any width says "choosing your booster". On `…0004` the customer status card reads "Kairo is working on your order: 60%. Updates appear here." at all four widths, matching the admin card ("Booster's turn · Kairo is working: 60%"). The tolerant schema and the "Progress can't load" fallback are covered by B's tests; the fixture never sent a failed work read in my runs, so I didn't see the fallback line. |
| **J2** admin phone decision forms | **PASS** | I re-measured this myself (see *J2 detail* below). |
| **J3** `/admin/alerts` at 390 | **PASS** | `scrollWidth` equals the viewport at all four widths. The phone shows cards: title link, status pill, 8-character mono reference with "copy full ID", and last sent. Statuses are capitalised ("Active", "Unsubscribed", "Suppressed"). Cold-load CLS is 0. Screenshot: `r12/j2-_admin_alerts-390.png`. |
| **J4** `/admin/finance` CLS | **PASS** | Cold-load CLS is 0 at 1440, 1024, 768 and 390 (phone). A plain 390 window reads 0.0057: one shift of `div.staff-refresh` (y 398→440), within the ≤ 0.01 acceptance. Round 11 measured 0.29–0.46. |
| **J5** customer record CLS and the phone h1 | **PASS** | I re-measured this myself. Cold-load CLS is **0** on `…0003`, `…0004`, `…0007/progress`, `…0009`, `…0010` and `…0011` at 1440, 1024, 768 and 390, both emulated and plain. `…0003/payment` reads 0.0010 at 768 and 0.0015 at plain 390. Round 11 measured 0.06 on `…0004` at 390. The long title now renders with no shift (see K8 for its size). |
| **J6** shop item price colour | **PASS** | "USD 1.10" on `/games/mobile-legends/shop/…0100` is `rgb(232, 201, 138)` at all four widths. That is the same champagne as the package and the account detail ("USD 105.00"). |
| **J7** review actions | **PASS** | I checked `…0007/progress` on 5304 at 1440 and 390. The status card reads "Your order is finished. See the proof and your review.", with no "Leave a review". In the review section, **Edit and resubmit my review** is the one jade primary. **Withdraw my review** is a secondary (transparent ground, rose text `rgb(255, 143, 128)`). Pressing it by keyboard opens "Withdraw your review? It will no longer be shown." with **Keep my review** as the safe primary. Focus moves into the confirm, and Escape returns it to the Withdraw button. Screenshots: `r12/j7-review-1440.png` and `r12/j7-confirm-1440.png`. |
| **K1** "·" at line starts | **PASS** | No "·" starts a line on any of the 72 surface/viewport pairs I probed: h1, customer list, "Pay for" rows, admin phone cards, the alerts card and the shop delivery lines. Titles carry a no-break space before each "·". |
| **K2** admin phone cards show the product | **PASS** | The card line reads, for example, "Maya Lestari `c0ffee00` · Legend to Mythic · 25-star climb · account play · Mobile Legends" (`r12/crop-admin-orders-390.png`). Custom requests read "Custom rank boost", because those orders have no title. |
| **K3** admin record title | **PASS** (note 1) | The visible record heading on `/admin/orders/208636ff…` is "Mythic to Honor · 25-star climb · account play". The ref stays in the status line ("In progress · Mobile Legends · 208636ff"). Screenshot: `r12/h1-admin-1440.png`. |
| **K4** admin catalog, shop and record CLS | **PASS** | Cold-load CLS at four widths: `/admin/catalog` 0; `/admin/shop` 0 (0.0002 at 1440); admin record `…0004` 0 (round 11: 0.25 at 390 warm, 0.12–0.15 cold). |
| **K5** customer shop delivery record | **PASS** | `…0009/delivery` and `…0010/delivery` read 0 at all widths (round 11: 0.068 and 0.32). |
| **K6** customer record tabs on phones | **PASS** (note 3) | The tabs are one row at 390 that scrolls sideways (`tabRows` 1, overflow scroll) on all six customer records, and one row without scrolling from 768 up. |
| **K7** shop delivery actions | **PASS** | On `…0009/delivery` the section's buttons are secondary: "Refresh delivery" and "View my authorized recipient details". The only jade fills are the status card's "See delivery" and the active tab. The Order and Delivery status tiles are gone (`r12/crop-shop-delivery-390-top.png`). |
| **K8** phone order h1 one token smaller | **FAIL** (P3, non-blocking) | The type step doesn't take effect. Details under *K8 detail* below. |
| **Coins: the unchanged endpoint draws at most once during the other's turn** | **PASS** | The scene draws in one WebGL canvas and copies each frame into the endpoint's 2D canvas, so I counted copies per endpoint canvas. In 8 turns (home and configurator, at 1440 and 1024), **only the turning endpoint received copies** (20–21 frames, plus its single first copy). The unchanged endpoint received **0**. Each click logged exactly one entry in `__playoraMedallions.turns()`. No draws at rest afterwards. |
| **Coins: the turn ends within 360 ms on its own clock** | **PASS** | Turn durations from `turns()`: 338, 339, 340, 340, 341, 341, 342 and 343 ms, each 22 frames. The largest frame gap was 18–24 ms (limit 50). The first draw came 14–55 ms after the click. The money slots showed 0 animations during every turn. |

**Tier checks (same headless GPU run):**
- **390 (phone) and 768:** 0 canvases on `/` and on the configurator (Light, by design).
- **Device reduced motion:** 0 canvases and 0 running animations.
- **Preferences "Reduce motion" and scenes Off:** 0 canvases and 0 running animations.

### J2 detail (re-measured)

- **At 390, with phone emulation:**
  - **Submission review** (`/admin/submissions/6008cc5b…?section=overview`): the "Review decision" card shows "Editing needs a larger screen. Open this page on a computer to make changes." and "Status: Awaiting review" (`r12/j2-_admin_submissions_6008cc5b_5b17_4000_80-390.png`). It has no Approve, Reject, Request or Prepare control, no textarea or checkbox, and no sideways scroll.
  - **Audit view** (`/admin?view=audit`): the notice card, with 0 decision fields. The only button is "Load recovery requests", a read action.
- **At 1024:** both forms are present, with 4 decisions and a textarea, and 5 "Resolve recovery" forms. The lock is the phone's, as intended.
- **My own extended sweep (66 admin routes):**
  - It adds the decision verbs and a rule for visible textareas, checkboxes and radios outside filters, composers and dialogs.
  - It finds no decision field on any admin route at 390. The only checkboxes are on the staff member's own `/admin/account/preferences`, which isn't an admin editor.
  - Its verb hits are all false positives: the "Request & decisions" tab, notification text, and **Prepare quote** on `/admin/orders/7d8c169a…`. That last one is a link to the record's Quote section, which renders no decision control at 390.

### K8 detail

- **Repro:** Maya, 390×844, phone emulation, `/orders/208636ff-0de7-4000-8000-000000000004` (also `…0003` and `…0007`) (`r12/h1-orders-390.png`).
- **Measured:** the h1 computes to **32 px**, the same as at 1440, and takes **three lines** (110 px). `min-block-size` is 73.6 px (`2lh`), so the K8 rule matches, but its `font-size` loses.
- **Cause:** the order-record rule is `.page-heading h1:has(+ .page-heading-after)`, specificity (0,2,1), in `orders/order-workspace.css`. The workspace header rule in `ui/workspace.css` is `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *)`, which sets `--fs-h1: 2rem` with a higher specificity. The record h1 ends up at 32 px. At 390, `--fs-h2` resolves to 24 px, which would give two lines.
- **Effect:** none on CLS (0). The title fits the two-line reservation in its first line-box and then grows to three in the same paint. But a three-line 32 px title is exactly what K8 set out to remove. The reservation (2 lines) and the result (3 lines) disagree.
- **Fix:** raise the K8 rule's specificity, or set `--fs-h1: var(--fs-h2)` inside the same `@media (width < 768px)` block on the workspace header. Either lets the token step apply.
- **Acceptance:** the record h1 computes to `--fs-h2` (about 24 px) at 390 and takes at most two lines for the current titles.
- **Why non-blocking:** K8 is a non-blocking P3, and B's call per the brief.

## Part 2 · My round-11 FAILs and notes, on build 14

### Round-11 FAILs

| Round-11 item | Build 14 | Status |
|---|---|---|
| H1: submission review and recovery decisions live on phones | Locked behind the notice card with a read-only status (J2) | **Fixed** |
| P2-1: `/admin/alerts` scrolls 65 px sideways at 390 | 0 px; reference and copy in place of the UUID (J3) | **Fixed** |
| P2-2: `/admin/finance` CLS 0.39 | 0 at all widths (0.0057 at plain 390) (J4) | **Fixed** |
| P2-3: customer record title shift at 390 (0.06) | 0, emulated and plain (J5) | **Fixed** |
| P3-1: shop order record CLS 0.038–0.042 | 0 | **Fixed** |
| P3-2: admin shop 0.05–0.14 and catalog 0.08–0.10 | 0 (0.0002) | **Fixed** |
| P3-3: two jade primaries, one destructive, in the review | One primary, danger secondary behind a confirm (J7) | **Fixed** |

### Regression sweep (200 loads, same routes as round 11)

Across all 200 loads:
- no sideways scroll;
- no broken images;
- no console errors;
- no 4xx or 5xx responses;
- no raw tokens;
- one h1 on every page;
- canvases only on `/` and the configurator at 1440 and 1024.

The fixes left no regression anywhere they reached:
- the customer record and its sections;
- the shop delivery record;
- admin finance, catalog, shop, alerts, submissions and audit;
- every order-title surface: lists, h1, "Pay for" rows, admin cards and the record heading.

The only shifts above 0.01 in the sweep are on two pages the fixes didn't touch, both present in round 11 at the same values:

| Page | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/admin/customers` | 0 | 0.0145 | 0.0208 | 0.0224 |
| `/admin/coupons` | 0 | 0.0183 | 0.0167 | — |

These are warm loads in the sweep's shared context. They're recorded as note 4, not as a FAIL, because they predate this round and are small.

### New FAILs

None at P0–P2. K8 (P3, non-blocking) is the only FAIL; it is in Part 1.

### Notes (not failures)

1. **Admin record h1.**
   - **What I saw:** the document's h1 on `/admin/orders/:id` is still "Order 208636ff". It is a 1 px-wide element, not visible. The visible product title is an **h2** (`header.record-heading > h2`), and the page title is "Order 208636ff — PLAYORA".
   - **Effect:** sighted staff see the product; a screen-reader user lands on "Order 208636ff" as the page heading, then meets the product as a second-level heading.
   - **Suggestion:** make the visible title the h1 (or give the hidden h1 the same text), so the two agree. K3 asked for the visible heading, which is done.
2. **Money colour across surfaces** (round-11 note 2, unchanged).
   - **Body white:** the customer orders list, the record's "Accepted total" and the wallet's secondary figures.
   - **Champagne:** the admin orders list, booster cards, payment and checkout, and now the shop item (J6).
   - **Status:** the rule permits this. One rule would read as one system: champagne for every primary amount, body white only inside running sentences such as "Regional upgrade · Quantity 1 · USD 64.00".
3. **The focused tab isn't fully scrolled into view on phones.**
   - **What I saw:** in the customer record's scrolling tab row at 390, Tab-focusing "Progress & sessions" leaves it at x 224–401, 11 px past the 390 px viewport and 27 px past the 16 px gutter. The row only scrolls further on the next tab.
   - **Suggestion:** `scroll-padding-inline: var(--space-4)` on the row, or `scrollIntoView({ inline: "nearest" })` on focus. Focus rings are visible on every stop (2 px jade).
4. **`/admin/customers` and `/admin/coupons` shift 0.015–0.022 on load at ≤ 1024** (see the sweep table). These pages predate this round and the fixes didn't touch them. A skeleton like K4's would bring them to 0.
5. **Alerts card focus ring.** On phones, focusing a card's title link outlines the whole card. That's good, but the outline sits flush with the text, so "Legend V to Mythic boost" touches the left edge of the ring (`r12/kbd-alerts-title-390.png`). An inset (`outline-offset` or card padding) would give it air. The "Suppressed" status uses a hand icon where its siblings use dots; it reads fine, but it's the one mixed marker in the list.
6. **Submission record header on phones.** "← Submissions" and "← Submission queue" are two back links one above the other. "Admin workspace · Account sale 6008cc5b" repeats the h1 in a second bar (`r12/j2-_admin_submissions_…-390.png`). One back link and one header would be calmer. This predates this round.
7. **Destructive first in the review stack.** "Withdraw my review" (secondary) sits above "Edit and resubmit my review" (primary). Putting the primary first, or the two side by side with the primary on the right as in the confirm, would match the rest of the product. This is a P3 suggestion; J7 itself passes.
8. **Fixture artefacts seen and not failed:**
   - the customer "Order details" card on `…0004` ("The goal · Mobile Legends → Mobile Legends", "Player · Epic to Legend package · Reviewed") comes from the contract-generated `shared` array of the customer fulfillment read, as brief 8 lists; admin and booster read curated values;
   - "Kairo started the boost" on a shop order's timeline, and the "USD 64.00 / Indonesia · Mobile · Europe" lines in the shop delivery card, are contract-generated filler.
9. **Not re-observed:** the J1 "Progress can't load right now" line. The fixture sent no failed work read in my runs, so I rely on B's tests for it. Natural trackpad scrolling remains the open gap that `environment.md` §11 records.

## Verdict

Every round-11 blocking item is fixed on build 14, measured myself where I raised it:
- **J2:** no decision control on admin phones;
- **J5:** cold-load CLS 0 on every customer record at every width.

The other blocking items hold as well:
- **J1:** no false "choosing your booster";
- **J3:** alerts fit at 390;
- **J4:** finance doesn't jump;
- **J6:** the shop price is champagne;
- **J7:** one review primary, with the destructive action behind a confirm.

The coin turns end in 338–343 ms, and the unchanged coin doesn't redraw. All seven of my round-11 FAILs are fixed, and the 200-load sweep found no regression. What remains is K8, a non-blocking P3 where the phone title's type step is overridden by a more specific rule, plus notes.

**AGREE**
