# Impeccable: review round 12 (round-11 re-checks, build 14)

21 November 2026, build 14. This session was interrupted once by a usage limit before it had checked anything; `round-12-status.md` records that. Everything below comes from the resumed run.

**Servers on `impeccable.localhost`:** 5301 storefront and 5304 moments (fixtures 8100 and 8101, not restarted), 5302 admin, 5303 booster. All answered (5302 `/` is a 404 by design).

**Sign-in:** `/api/v1/__review/signin` as maya, owner and booster, one fresh browser context per page load.

**Browser:** Playwright Chromium 1.63, new headless mode, launched with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. Motion and coin evidence is **headless GPU (checks passed)** per `environment.md` §10:
- **Renderer:** `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
- **Liveness, at 1440 and 1024:** `visible`; rAF 121–122 in 2 s; `document.timeline` advanced 1,000 ms; a test IntersectionObserver fired in 0–2 ms; both coin canvases mounted.
- Natural trackpad scrolling is still not covered (see `environment.md` §11).

**Coverage:**
- 30 routes across the four apps at 1440 × 900 (DPR 2), 1024 × 768, 768 × 1024 and 390 × 844 (phone emulation): 120 cold loads.
- Each load measured CLS, sideways overflow, h1 text and size, line-start "·", "undefined"/"NaN", decision fields on admin phones, button text, money colour and console/HTTP errors.
- Targeted captures, the J1 failure paths, the coin turn, keyboard order on the customer record, and reduced motion (device setting, Preferences "Reduce motion", and "Animated scenes: Off").
- I ran `check-admin-phone-lock.mjs` myself.

**Evidence:**
- Screenshots: `screenshots/r12/`.
- Scripts, data and logs: `r12-evidence/` (`r12-sweep.mjs`, `sweep.json`, `r12-sweep.log`, `phonelock.log`, `r12-coin.mjs`, `r12-j1.mjs` and others).
- Full-page sweep captures at 1440 and 390: `r12-evidence/sweep/`.

**Result:**
- **Part 1:** J1–J7 PASS. K1–K7 PASS. K8 FAILs as a P3: its rule loses on specificity, so the font size never changes. Both coin items PASS.
- **Part 2:** all my round-11 FAILs are fixed. Five new P3 findings, nothing blocking.

---

## Part 1: round-11 items

| # | Item | Verdict |
|---|---|---|
| J1 | No false "choosing your booster" | **PASS** |
| J2 | No decision forms on admin phones | **PASS** |
| J3 | `/admin/alerts` at 390 | **PASS** |
| J4 | `/admin/finance` CLS | **PASS** |
| J5 | Customer record CLS and phone h1 | **PASS** (CLS). The phone h1 part depends on K8. |
| J6 | Shop item price colour | **PASS** |
| J7 | Review actions | **PASS** |
| K1 | No "·" at line start | **PASS** |
| K2 | Admin phone cards show the product | **PASS** |
| K3 | Admin record heading | **PASS** |
| K4 | Admin catalog, shop and record CLS | **PASS** |
| K5 | Shop delivery record CLS at 768 | **PASS** |
| K6 | Customer record tabs in one row | **PASS** (focus ring note: N3) |
| K7 | Delivery section buttons and tiles | **PASS** |
| K8 | Phone order h1 one token smaller | **FAIL, P3** (not blocking) |
| Coin 1 | The unchanged endpoint stays still during the other's turn | **PASS** |
| Coin 2 | The turn ends within 360 ms on its own clock | **PASS** |

### J1: PASS
- **Real data** (`…0004`, all four widths): "Kairo is working on your order: 60%." (`j1-0004-1440.png`). The phrase "choosing your booster" appears on no record in the sweep.
- **Malformed optional fields injected:** I intercepted `/api/v1/fulfillment/208636ff…` and replaced `service_name` with a number and `rank_route` with junk. The card still says "Kairo is working on your order: 60%.", so the bad fields are dropped and the read survives.
- **Work read failing outright** (scenario `error&endpoint=/fulfillment&status=500`, 1440 and 390): the card says "**Progress can't load right now.** Refresh the page, or try again in a moment." The pill, the Latest update and the ladder still show the real state (`j1-work-500-1440.png`).
- **B's note (no Refresh button):** agreed. The line tells the customer what to do, the read retries by itself, and a second button would compete with the card's own action.

### J2: PASS
- **Phone-lock check:** `node scripts/check-admin-phone-lock.mjs http://impeccable.localhost:5302` reported "81 admin routes at 390 × 844 · Admin phone lock: PASS", exit 0. It covers the wallet page `/admin/finance/wallets/c0ffee00…`, every submission section and `/admin/?view=audit`.
- **My own sweep at 390:** both submission reviews and the audit view show no textarea, checkbox or radio. The only buttons left are Refresh and identity references.
- **Audit view:** the notice card "Editing needs a larger screen" sits above the read-only lines, e.g. "Recovery for `5eed00a2`: requested destination tom.becker@example.test." The references are 8 characters, and the page doesn't scroll sideways (`j2-audit-390.png`).
- **Submission review:** no decision controls (`j2-submission-390.png`).
- **At 1440:** all of them are back ("Request account information", "Reject…", "Approve…", "Prepare sale proposal", and the five "Resolve recovery" forms).

### J3: PASS
At 390 the alerts are cards, and the page width is 0 px wider than the screen at all four widths (`j3-alerts-390.png`). Each card has:
- the title;
- a status dot with a capitalised status ("Active", "Unsubscribed", "Suppressed");
- the 8-character reference and the last-sent date.

**B's note (reference, not name):** accepted. The alerts read has no name. The reference is a copyable `IdentityRef` and doesn't overflow.

### J4: PASS
- **CLS:** 0 on cold loads at all four widths.
- **First paint:** the selected view ("Order payments" queue) appears first, with no sections collapsing (`j4-finance-1440.png`, `j4-finance-390.png`).

### J5: PASS for layout shift
- **CLS 0 at every width** on `…0003` (overview and payment), `…0004` (overview and progress), `…0007` (overview and progress), `…0009`, `…0009/delivery`, `…0008/delivery`, `…0010/delivery`, `…0011` and `…0001`, and on 5304 `…0005/payment` and `…0007/progress`.
- **Phone h1:** "Latest update" and the title don't jump. The type-size half is K8 below.

### J6: PASS
The shop item's "USD 5.20" is `rgb(232, 201, 138)` at 1440 and 390. That matches the shop card, the package and the account detail.

### J7: PASS
On `…0007/progress` (5301 and 5304, all widths):
- **Status card:** "Your order is finished. See the proof and your review.", with no action and no "Leave a review" (`j7-0007-status-1440.png`).
- **Review section:** "Withdraw my review" is outlined with danger text. "Edit and resubmit my review" is the one jade primary (`j7-0007-review-1440.png`).
- **Shop and account deliveries with a review** (`…0008/delivery`, `…0010/delivery`): the same pair, and no "Leave a review".

### K1: PASS
- **Detector:** found no line-start "·" in any of the 120 loads.
- **Visual check:** the h1, the list cards (`k1-orders-390.png`), the "Pay for" row, the admin phone cards and the alerts cards all keep the "·" at the end of the line.

### K2: PASS
At 390 the admin order card's second line is "Maya Lestari `c0ffee00` · Mythical Glory 60★ · 4 Legend skins · Mobile Legends" (`k2-admin-orders-390.png`).

### K3: PASS
The admin record shows "Mythic to Honor · 25-star climb · account play" as its visible heading, with "In progress · Mobile Legends · `208636ff`" under it. The page's accessible h1 (visually hidden) and the tab title still read "Order 208636ff". The spec asked only for the visible title, so this is a note.

### K4 and K5: PASS
Cold-load CLS is 0 at all four widths on:
- `/admin/catalog`, `/admin/shop` and the admin record `…0004`;
- `…0009/delivery` (K5).

### K6: PASS
- **Layout:** at 390 the five tabs share one row (one `top`), and the row scrolls (552 px of content in 358 px). The page doesn't scroll sideways.
- **Keyboard:** Tab reaches every tab and each has a visible ring. The clipped ring is N3.

### K7: PASS
- **Delivery section:** "Refresh delivery" and "View my authorized recipient details" are both secondary.
- **One primary:** "See delivery" in the status card.
- **Status tiles:** gone (`k7-0009-delivery-1440.png`).

### K8: FAIL (P3, not blocking)
- **Repro:** `…0004` or `…0003/payment` at 390 × 844 (`k8-0004-390.png`, `k1-pay-0003-390.png`).
- **Expected (B's notes):** on phones the record h1 steps down to `--fs-h2` (24 px at 390) and takes two lines at most.
- **Observed:** it renders at **32 px over three lines** (110 px tall).
- **Cause:** the K8 rule (`order-workspace.css` ~1132) is `.page-heading h1:has(+ .page-heading-after)`, specificity 0,2,1. `workspace.css:216` sets `font-size: var(--fs-h1)` with `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *) h1`, specificity 0,3,1, in the same `features` layer, so it wins.
  - The rule's `min-block-size: 2lh` does apply (73.6 px).
  - So the reserved two lines are shorter than the three the title takes.
- **Why it doesn't block:** CLS is 0 because the record waits behind its skeleton.
- **Fix (either one):**
  - set the size through the token on that h1: `.page-heading h1:has(+ .page-heading-after) { --fs-h1: var(--fs-h2); }`;
  - or raise the rule's specificity to match the workspace rule.

### Coins: PASS (headless GPU, checks passed)
Configurator `/games/mobile-legends/boosting/custom`: Epic → Legend first, then the goal moved to Mythic. The turn is read from `window.__playoraMedallions.turns()`, and draws are counted on `drawImage` into the coin canvases.

| Run | Goal turns logged | Turn, own clock | Frames | Current endpoint draws during the turn | Max frame gap | Draws at rest (2 s) |
|---|---|---|---|---|---|---|
| 1440 #1 | 1 | 339.7 ms | 22 | 0 | 19 ms | 0 |
| 1440 #2 | 1 | 336.2 ms | 22 | 0 | 19 ms | 0 |
| 1440 #3 | 1 | 341.5 ms | 22 | 0 | 18–19 ms | 0 |
| 1024 #1 | 1 | 337.6 ms | 22 | 0 | 18 ms | 0 |

- **Within 360 ms:** every turn ends under 360 ms on its own clock, with no frame of slack needed (build 13: 357–365 ms).
- **The unchanged endpoint:** it no longer redraws during the other's turn (build 13: 23 draws).
- **Visually:** the turn still reads as one coin turning and settling face-on (`coin-turn-early-1440.png`, `coin-rest-1440.png`).

---

## Part 2: my round-11 FAILs and notes, on build 14

| Round 11 | Now |
|---|---|
| P1-1 false "choosing your booster" | **Fixed** (J1) |
| P2-1 `/admin/alerts` sideways at 390 | **Fixed** (J3) |
| P2-2 shop item price white | **Fixed** (J6) |
| P3-1 admin phone cards show the kind | **Fixed** (K2) |
| P3-2 "·" at line start | **Fixed** (K1) |
| P3-3 customer tabs wrap on phones | **Fixed** (K6) |
| P3-4 three jade primaries and tiles in delivery | **Fixed** (K7) |
| P3-5 staff CLS: finance, admin record, catalog, shop | **Fixed** (J4, K4) |
| P3-6 customer delivery CLS at 768 | **Fixed** (K5) |
| P3-7 booster titles "Custom rank boost" | For the owner (needs backend); not judged. Still visible: the booster record reads "Assignment 208636ff". |
| Note: H1 wallet grant on phones | **Resolved:** the grant is hidden on phones, and the check covers `/admin/finance/wallets/:id`. |

**Other re-checks with no new issue:**
- **Booster:** `/booster` and its record show 0 CLS, no overflow and no errors at four widths.
- **Moments (5304):** both pages show 0 CLS.
- **Sweep-wide:** no "undefined" or "NaN", no console errors and no failed requests.

### New findings (all P3, none blocking)

**N1 · K8 not in effect.** See Part 1.

**N2 · The admin submission review shifts on load at 768 and wider.**
- **Repro:** `/admin/submissions/6008cc5b…?section=overview` and `/7d68d2d8…?section=overview`, cold load.
- **CLS:** 0.067 at 1440, 0.067 at 1024, **0.129 at 768**; the other submission reads 0.039, 0.011 and 0.080. 0 at 390.
- **What moves:** at about 90 ms a block moves 542 → 866 px and the decision buttons ("Request…", "Reject…", "Approve…") are displaced.
- **Same family:** `/admin/?view=audit` reads 0.014 at 1440 and 0.040 at 768 (a paragraph and h3 at about 76 ms).
- **Fix:** J2 touched these pages and K4 didn't list them. Reserve the decision block's and the recovery list's height with a skeleton, as K4 did for catalog and shop.
- **Why P3:** the shift happens before anyone could click, but a page with Reject next to Approve shouldn't move.

**N3 · The focused last tab's ring is clipped at 390.**
- **Repro:** `…0004` at 390; Tab to "Help" in the record tabs (`k6-tabs-focus-help-390.png`).
- **Problem:** the scroll row scrolls to the edge and cuts the right side of the focus ring. The tab is still clearly focused.
- **Fix:** `scroll-padding-inline` and a few px of inline padding on the scrolling row, so the ring has room at both ends.

**N4 · The customer order list shows totals in white; every other total is champagne.**
- **Repro:** `/orders` at any width (`orders-1440.png`, `k1-orders-390.png`): "Accepted total **USD 283.50**" is `rgb(238,243,236)`.
- **Elsewhere, champagne:** the same totals on `/admin/orders`, the record's "Amount due" and the wallet chip.
- **Cause:** champagne is opt-in (`.ui-price[data-tone="champagne"]`), and `orders/list.tsx` renders `data-size="inline"` without the tone.
- **Fix:** add `data-tone="champagne"`, as J6 did for the shop item.
- **Note:** I didn't flag this in round 11 and can't show it changed. It's the same money-colour rule as J6.

**N5 · `/admin/finance` opens with its tab row scrolled, cutting the first tab.**
- **Repro:** cold load at 1440 (`j4-finance-1440.png`).
- **Problem:** the row scrolls to show the selected "Order payments", so the first tab reads "thdrawals", cut at the left edge with no fade. At 1440 the eleven tabs don't fit.
- **Fix:** start the row unscrolled when the selected tab is already visible, or add an edge fade so the cut reads as scrollable.

**N6 · A finished boost's step track leaves "In progress" without a check.**
- **Repro:** `…0007` (Completed), all widths (`j7-0007-status-1440.png`).
- **Problem:** the track shows "Ordered ✓, Paid ✓, In progress, Done ✓", with all four bars filled. On a finished order the third step reads unfinished.
- **Fix:** check every step before the current one.
- **Note:** possibly older than this build; I didn't record it before.

### Notes (not FAILs)
- **Submission record header** (`j2-submission-1440.png`): it stacks a breadcrumb, a second "← Submission queue" link, an "Admin workspace" eyebrow, the title, and a sub-bar that repeats "Admin workspace · Account sale 6008cc5b · Awaiting review". "Refresh submission" is a jade primary beside "Prepare sale proposal". The admin order record has the cleaner pattern: one title, a secondary Refresh. Worth aligning when convenient.
- **Admin record document title:** it still reads "Order 208636ff — PLAYORA" (K3 note above).
- **Phone Pay button** on `…0003/payment`: "Pay USD 20.00" is disabled at 0.45 opacity until the payment section's conditions are met. That's intended behaviour; I mention it only because, at a glance, it reads like a muted jade.
- **Reduced motion:**
  - Device setting "reduce": no canvas and no running animation on `/`, the configurator or the record. No coin chunk is requested; only the small medallion slot loads.
  - Preferences "Reduce motion" (`playora.motion = reduce`): `data-motion="reduce"` is set, with no canvas and nothing running on the same three pages.
  - "Animated scenes: Off": no canvas; only the header's scroll-edge animation runs.
- **Keyboard:** the first Tab is "Skip to content" on the storefront record. The order then follows the visual order through the header, the back link, Copy, the card action and the five tabs, with a visible ring on each.
- **Carried notes:**
  - "Mythical Honor" and "Mythical Glory" still run together on the 1440 ladder.
  - "Mobile Legends → Mobile Legends" in Order details is fixture data (a don't-fail item).
  - The booster wording for packages is for the owner.
- **Fixture artefacts seen, not judged:** "Kairo started the boost" on the shop order `…0009`; random forecast dates.

---

**AGREE**: the redesign is done apart from notes. J1–J7 and the coin items pass, as do K1–K7, and every round-11 FAIL of mine is fixed. What remains is P3 and doesn't block: N1 (K8's rule loses on specificity), N2 (submission review CLS at 768 and wider), N3 (clipped focus ring on the last phone tab), N4 (white totals on the customer order list), N5 (finance tab row opening scrolled), N6 (unchecked "In progress" step on a finished boost).
