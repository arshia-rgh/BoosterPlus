# ui-ux-pro-max: review of BT-01 (foundations)

Re-checked on the review servers on `uxpro.localhost` (5301 / 5302 / 5303, BT-01 build), signed in through the environment.md §4 shortcuts as Maya, the owner and the booster.

- **Viewports:** 1440×900 DPR 2, 1024×768, 768×1024, 390×844 DPR 2.
- **Routes:**
  - customer: `/orders`, `/support`, `/account`, `/account/wallet`, `/notifications`, `/orders/…0004`, `/orders/…0004/progress`;
  - admin: `/admin`, `/admin/orders`, `/admin/customers`, `/admin/finance/withdrawals`, `/admin/calendar`;
  - booster: `/booster`, `/booster/orders`, `/booster/calendar`, `/booster/earnings`;
  - public: news, accounts, shop, `/terms`, `/how-it-works`, `/`;
  - the configurator, for R-042.
- **Browser:** plain headless Chromium (computed styles, DOM and keyboard only; BT-01 claims no 3D or motion playback). Labelled **Static tier (headless)**.
- **Evidence:** `ui-ux-pro-max/review-BT-01/` holds the scripts (`bt01.mjs`, `bt01b.mjs`), `report.json`, `report-b.json` and 42 screenshots.

Judged against each item's final spec in `register.md`, the owner answers and the BT-01 acceptance in `implementation-plan.md`. Page layouts that wait for later batches are not judged.

| Item | Result | What I checked | Notes |
|---|---|---|---|
| R-002 | **PASS** | Pictures on accounts, hub and home: radius 12 px; frame shadow `inset 0 0 0 1px` transparent (`--image-hairline`); no jade box-shadow on any picture on any checked route (`jadeShadows` scan). Full-bleed images have radius 0 and no frame. | The only jade box-shadows left are the admin rail's current-page marker (2 px inset, selection) and a 3 px inset accent on `/support` inbox rows (the unread treatment, which is R-016, BT-02). Neither is a picture rim. |
| R-003 | **PASS** (for BT-01's scope) | Gutters: h1 left minus `main` left = 64 / 32 / 24 / 16 at 1440 / 1024 / 768 / 390 on every workspace and admin route (the order record measures 63 / 31 / 23 / 15, a 1 px sub-pixel border, not a defect). The `/orders` Filters dialog radius is 16 px (`1440_orders_filters_dialog.png`). `--radius-md` 12, `--radius-lg` 16. | "No card in a card" is deferred to the batches that rebuild those page families, as B's §6 says. I accept that and will judge it per batch. |
| R-004 | **PASS** | `/orders`, `/support`, `/admin/orders`, `/booster/orders` at all four widths: transparent background, word in `--text` at 13 px (contrast 14.4–15.9:1), one mark per row. Neutral working = 8 px dot `rgb(134,160,148)`. Done ("Resolved", "Completed") = 8 px dot `#4CC38A`, never a fill or green text. Amber ("Awaiting payment", "Waiting for you") and rose ("On hold") = a 14 px icon in place of the dot. No jade status anywhere. | The icon replaces the dot for amber and rose. I accept that reading: it keeps "one indicator per row", and the word still carries the meaning without colour. Staff tone on `/admin/orders` ("Awaiting payment" neutral, because it is the customer's move) is correct for "your move" from the staff side. "Admin tables omit the default state": accepted as done for the people table; the orders table has no shared default state. |
| R-005 | **PASS** | Body-copy links on `/terms` and `/how-it-works` are jade and underlined. The remaining non-jade links on the checked pages are all of one kind: whole-row links (`inbox-row`, `overview-row`, `data-table-row-link`, `immersive-link`), tab bars, the "← Order list" back link, and footer navigation lists (muted, no underline). | Whole-row links are R-016's pattern (BT-02). Tabs, back links and footer navigation are navigation, not next-step links set as body text, which is what R-005 fixes. No next-step link in running text is body-coloured. All link contrast ≥ 9.7:1. |
| R-006 | **PASS** | Across all routes and widths there are no US-style dates, no seconds, no AM/PM, no slash dates and no current-year "2026". Examples seen: "Updated 15 Nov, 15:52"; admin "Refreshed 4 Nov, 10:23"; booster session "Fri 13 Nov, 12:33–Thu 19 Nov, 05:43 · Asia/Jakarta"; forecast "Wed 4 Nov, 09:23 GMT+7 – Thu 19 Nov, 09:13 GMT+7" (a weekday on a schedule; the zone appears because the headless browser's zone differs from the session's). The order timeline shows absolute "14 Nov, 04:10" for events older than 24 h; no relative time outside the timeline or "Latest update". | The fixture's random date values (inverted windows) are not judged (environment §5). Relative times under 24 h with `title` / `aria-label` are covered by B's unit test; none occurred in the fixture data I saw. |
| R-014 | **PASS** | Every workspace and admin route at all four widths: h1 32 px / 600 / 36.8 px (1.15), inside a 64 px `.page-heading` row with a 1 px bottom line. Public pages keep their own display h1 (not in R-014's scope). | |
| R-042 interim | **PASS** | Configurator at 1440: current Epic → target Mythic → current Mythical Glory leaves Mythic checked and disabled. The summary names no climb ("Choose your goal …"). Keyboard: Tab from the current group goes through the stars controls into the target group at "Mythical Glory", the first enabled rank, so the group is still reachable. Continue does not advance (URL unchanged), shows "Choose a target above your current rank." and focuses the target radio. Screenshots `r042-1440-after-current-glory.png`, `r042-1440-after-continue.png`. | Chromium only, as B noted. Each disabled rank still repeats "Pick a rank above your current one". That is R-053, fixed by the ladder in BT-03, not a BT-01 fault. |
| Motion tokens (A, I-3) | **PASS** | Computed on `/terms`: `--ease-out` = `cubic-bezier(0.16,1,0.3,1)`, `--dur-hover` .14 s, `--dur-value` .32 s, `--dur-fill` .6 s. Under `reducedMotion: "reduce"`, `data-motion="reduce"` stays and all three durations are 0.01 ms. | I agree with A's reason for 0.01 ms (the `transitionend` / `animationend` sequencing for D8 and R-078). It is perceptually instant, which is what reduced motion requires. |

**Cross-cutting checks (all PASS):**
- No horizontal page scroll on any checked route at any width.
- No console errors except the known `GET /api/v1/games` 404 on accounts pages (R-071, BT-07).
- No hydration warnings.
- Keyboard focus on `/admin` is visible on every stop: 2 px jade-light outline on links and buttons. The "Find a module" field shows its ring on the wrapper through `:focus-within` (`1440_admin_search_focus.png`).

**FAILs: none.**

**Notes for later batches (not BT-01 failures):**
- The "Refresh" button on `/orders`, the jade "Unread messages" badge and the 3 px jade inset accent on `/support` rows: R-013 and R-016, BT-02.
- Order list titles reading "Mobile Legends": R-076, BT-08.
- The 1200 px breakpoint allow-list (B §6, A §6): please decide it at the start of BT-03, because PR-1 and R-046 need it there.
