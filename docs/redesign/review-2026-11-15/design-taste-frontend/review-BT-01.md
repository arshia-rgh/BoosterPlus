# design-taste-frontend · Review of BT-01 (15 November 2026)

**What I checked:**
- the BT-01 build on `taste.localhost` 5301, 5302 and 5303, against the register's final specs, the owner answers and the BT-01 and pre-step acceptance in `implementation-plan.md`;
- 25 routes at all four viewports (1440×900 DPR 2, 1024×768, 768×1024, 390×844 DPR 2);
- a further 28 workspace and admin routes at 1440;
- the R-042 interim fix in five scenarios, including keyboard.

**How:** headless Chromium (Playwright 1.63). These checks are computed style and DOM only, so I did no GPU motion pass.

**Evidence:**
- scripts in `measurements/bt01-*.mjs`;
- raw output in `bt01/bt01-audit.json`, `bt01-r042.json`, `bt01-r042-keyboard.json`, `bt01-motion.json` and `bt01-sweep.json`;
- the digest in `bt01/analysis.txt`;
- screenshots in `bt01/`.

**Scope:** only what BT-01 claims to change. Page layouts waiting on later batches are noted, not failed.

## Verdict per item

| Item | Verdict | Summary |
|---|---|---|
| R-002 rims and radius | **PASS** | No jade rim anywhere. `--rim-outer` and `--rim-inner` no longer exist. Every aperture measures 12 px with a transparent hairline. Full-bleed pictures and stage canvases have no frame. |
| R-003 spacing, radius, gutters | **PASS** (scoped) | Controls 8, cards 12, filter dialog 16 at 1440. Gutters measure 64 / 32 / 24 / 16 on every workspace and admin page. Two carry-forward notes below. |
| R-004 status | **PASS** | Word plus an 8 px dot. Amber and rose carry a 14 px icon in place of the dot. Done is a green `#4CC38A` dot. Ended is muted text with no mark. All words are 13 px `--text`. Contrast is fine. |
| R-005 links | **FAIL** | Admin overview and booster Today pass, but `/booster/wallet`'s "View earnings and agreements" is body-coloured and not underlined, in running copy. |
| R-006 dates | **PASS** | One format, no seconds, no AM/PM, no US order. Weekdays appear only on session and schedule times. Relative time appears only on "Latest update", with the absolute time in `title` and `aria-label`. No hydration warnings. Two notes below. |
| R-014 workspace and admin h1 | **PASS** | 32 / 600 / 1.15 in a 64 px row with a 1 px bottom line, on every workspace, admin and booster page I loaded (47 routes) at all four widths. |
| Pre-step: R-042 interim | **FAIL** | The plan's own repro passes, and so do the division case and the keyboard path. But a goal below the current rank by **stars** is still named in the summary, priced, and lets Continue advance to review. |
| A: motion tokens (I-3) | **PASS** | `--ease-out` is `cubic-bezier(.16,1,.3,1)`, with durations of 140, 320 and 600 ms. All are 0.01 ms under the device setting and under `data-motion="reduce"`, on all three apps. The server HTML starts with `data-motion="reduce"`. I agree with keeping 0.01 ms (it still fires `transitionend`). |

## FAIL details

### F-1 · R-005: a body-copy link styled as plain text

- **Repro:** sign in as the booster (`/api/v1/__review/signin?as=booster` on 5303) and open `http://taste.localhost:5303/booster/wallet`. The notice "USD 125.00 agreed earnings awaiting release" ends with the link "View earnings and agreements".
- **Viewport:** all four. Captured at 1440: `bt01/bt01-booster-wallet-1440.png`.
- **Measured:** colour `rgb(238, 243, 236)` (`--text`), `text-decoration: none`, parent `div.wallet-pending-notice`. It is indistinguishable from the sentence above it.
- **Cause:** `base.css` gives jade or underline only to unclassed links that are direct children of `p, dd, td, li, label, legend` or `section, article, footer`. A link directly inside a `div` falls through. That is the same gap as "View assignment" on the third build, which B fixed with a selector for that one place.
- **Required fix:** make jade the default for every unclassed link inside `main`, for example `main a:not([class])`, in the base layer at the same specificity. Then exempt only the deliberate patterns by class: whole-row links, tabs and view navs, `.btn`, and context-back links. A per-container list will keep missing cases.
- **Acceptance:** a script over every visible `<a>` in `main` on `/booster/wallet`, `/booster/earnings`, `/account/wallet` and `/account` finds every link either jade or underlined, apart from those exempt classes.

### F-2 · Pre-step (R-042 interim): a stars-only goal below the current rank is named, priced and accepted

- **Repro:**
  1. Open `http://taste.localhost:5301/games/mobile-legends/boosting/custom` with no saved draft.
  2. Choose current **Mythic** and target **Mythic**.
  3. Set Current stars **20** and Target stars **10**.
- **Viewport:** 1440. The behaviour is not width-specific.
- **Observed** (`bt01/bt01-r042.json` case C, `bt01/bt01-r042-C-1440.png`):
  - the summary reads "From Mythic, 20 stars to Mythic, 10 stars.";
  - Continue advances to `?step=review`;
  - the review summary shows "Estimate USD 5.20" for a climb that goes down.
- **Why it fails the pre-step:** the batch claims "a goal below the current rank … is never named in the summary" and that Continue does not advance. `climbWords` compares only the catalog option index (`to.index >= from.index`). A same-option goal with fewer stars passes that check.
- **Required fix** (still interim, client only):
  1. In `climbWords`, when `to.index === from.index`, also compare the units (stars), and return nothing when the goal's units are lower. Equal option and equal units is the zero-length climb (CLIMB-2). Leave that to BT-03 unless it is trivial to include.
  2. Block Continue on the same condition with the existing inline message ("Choose a target above your current rank."), as the group case already does.
  3. Add a unit test for Mythic ★20 → Mythic ★10.
- **Acceptance:** repeat the repro. The summary names no climb, Continue stays on the Goal step with the message, and no estimate figure is shown.

## What passed, with evidence

**Pre-step, plan repro (case A):**
- Epic → Mythic, then current Mythical Glory: Mythic is `checked` and `disabled`, with "Pick a rank above your current one" on the card.
- The summary drops the climb. Continue stays on the page, moves focus to the first enabled target, and shows "Choose a target above your current rank."
- At 390 the same result: `bt01-r042-A-390.png`.

**Pre-step, other cases:**
- **Division below (case B):** Epic II target with Epic I current: no climb named, Continue blocked with the same message.
- **Keyboard (case D):** Tab from Current stars lands on the first enabled target (Mythical Glory) with a 2 px ring. ArrowRight selects Mythical Immortal. After the keyboard Continue, focus is on an enabled card, not the disabled one. So the uncheck fallback is not needed.

**R-004:**
- `/orders`, `/support`, `/account`, `/admin/orders`, `/admin/customers`, `/admin/accounts`, `/booster`, `/booster/orders` and `/booster/calendar` all use the new mark.
- Measurements:
  - dot UI contrast 4.99–8.07;
  - icon contrast 7.33–10.1;
  - word contrast 12.5–15.9;
  - ended text contrast 8.18–9.03.
- Icons are `aria-hidden`; the word carries the meaning.
- Amber and rose showing the icon *instead of* the dot is the right reading of "one indicator per row": the icon is the coloured mark and adds a non-colour cue.

**R-006:** "15 Nov, 15:52" throughout. Tooltips carry the year ("15 Nov 2026, 15:52"). Sessions read "Mon 16 Nov, 15:40 GMT+7". There are no seconds, no "Nov 15, 2026" and no "11/6/2026" on any of the routes.

**R-014:**
- 47 distinct routes, including catalog, content, discounts, coupons, calendar, alerts, support, submissions, shop, news, reports, security, sessions and earnings.
- The only header taller than 64 px is `/admin/accounts` at 390 (106 px). The primary action wraps under the h1 there, which is acceptable at phone width.

**R-002 and R-003:**
- Every aperture on the hub, shop, boosting, accounts and home measures 12 px with `inset 0 0 0 1px transparent`.
- Buttons and inputs are 8 px. Order and booster work cards are 12 px. The filter dialog is 16 px at 1440.

## Notes (not failures; for later batches or a one-line tidy-up)

1. **R-003, panel radius.** `.account-panel` (wallet overview, attention panel, overview blocks) measures 12 px. These are page-level panels, which the spec gives 16 px.
   - The `wallet-pending-notice` inside the wallet panel is also 12 px, a card in a card. B deferred card-in-card removal, so it is not part of this verdict.
   - When BT-08 rebuilds these pages: panels take `--radius-panel`, and nested boxes become hairline dividers.
2. **R-003, phone filter sheet.** At 390 the filter dialog's top corners are 12 px, not 16 px (`bt01/bt01-orders-filter-dialog-390.png`). It's a one-token change; it fits BT-02's sheet pattern.
3. **R-004, admin default state.** Done on `/admin/customers` only. `/admin/accounts` shows "Published" on most rows. Published is the inventory's normal state, so by the spec it is the one to omit.
   - On the same table, "Sold" maps to "working" (neutral dot) and "Published" to "done" (green dot). "Sold" reads as done and "Published" as the default. Check the tone map when BT-09 rebuilds the inventory.
4. **R-004, order-record header.** The record header still shows the old grey bordered "Awaiting payment" badge beside a separate amber "Your turn" pill: two pills on one record, with a neutral tone where the list shows amber (`bt01/bt01-order-overview-1440.png`). `StatusPill` exists but is not wired; this belongs to BT-08 as B states. Flagged so BT-08's acceptance checks it.
5. **R-006, zone labels.**
   - The booster agenda and calendar print "· Asia/Jakarta", while the same app's order cards print "GMT+7" for the same zone. Use one form (the short "GMT+7") when R-094 rebuilds the block.
   - Featured offer end times on `/boosting` and `/accounts` render as "18 Nov, 00:40 UTC". That follows the zone rule to the letter, but it is the server's zone, not the visitor's; a visitor-local time after hydration would be clearer. Not blocking.
6. **R-005, context-back links.** "← Order list" and "← Orders" are body-coloured or muted. They are navigation, not body copy, so I don't fail them, but the F-1 fix should list them explicitly as an exemption, or make them jade, so the rule is written down.
7. **Gutter rounding.** Order record pages measure 63 / 31 / 23 / 15, one pixel inside the gutter, from a 1 px offset in the record heading. It is not visible; mention it only if BT-08 touches the record shell.
8. **Error pages.** The not-found page inside `/admin/*` keeps a 48 px display h1. It is not a data screen and R-014 doesn't target it; fine as is.
9. **Unread badge.** Still a jade fill on `/orders` (`bt01/bt01-orders-390.png`). It belongs to R-016 / BT-02, as B notes.

## One line per item

- R-002: PASS
- R-003: PASS (scoped: tokens, controls, cards, dialogs, gutters; panel radius and card-in-card carried to BT-08)
- R-004: PASS
- R-005: FAIL (`/booster/wallet` "View earnings and agreements" plain body text; fix with a default `main a:not([class])` jade rule)
- R-006: PASS
- R-014: PASS
- R-042 interim: FAIL (Mythic ★20 → ★10 is named, priced at USD 5.20 and advances to review; compare stars when the rank option is equal)
- Motion tokens (A): PASS
