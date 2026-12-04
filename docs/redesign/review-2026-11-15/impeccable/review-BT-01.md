# Impeccable: BT-01 re-check (15 November 2026)

## What I checked and how
- **What I judged.** Only what BT-01 claims to change, against three sources: the register's final spec for each item, the owner answers, and the BT-01 and pre-step acceptance in `implementation-plan.md`. Page layouts that later batches rebuild are not failed here.
- **Where.** The review servers on `impeccable.localhost` (5301 storefront, 5302 admin, 5303 booster), serving the BT-01 build. I signed in with the shortcut as maya, admin and booster.
- **Browser.** The built-in browser pane at 1440×900, 1024×768, 768×1024 and 375×812 (the mobile preset). Measurements are from computed styles and bounding boxes.
- **Reduced motion.** Checked with A's probe (`BT-01-A/motion-tokens-probe.mjs`), run unchanged against 5301 in headless Chromium. Computed tokens need no GPU. Output: `screenshots/bt01/motion-tokens-5301.json`.
- **Keyboard.** Real Tab and arrow presses in the pane.
- **Source.** `frontend/app/ui/tokens.css`, `list-rows.css`, `list-filters.css`, `format.ts` and `fulfillment/forecast.tsx`, plus a grep for `--success` and `--info` readers.
- **Screenshots:** `screenshots/bt01/`.

**Result: 6 PASS, 3 FAIL.** All three FAILs are small, contained fixes listed below; none touches business logic.

| Item | Verdict |
|---|---|
| Pre-step (R-042 interim) | **PASS** |
| R-002 Jade rim | **PASS** |
| R-003 Spacing and radius | **FAIL** (small) |
| R-004 Status system | **FAIL** (small) |
| R-005 Links | **PASS** |
| R-006 Date formatter | **FAIL** (small) |
| R-014 Workspace and admin h1 | **PASS** |
| Motion tokens (A, I-3) | **PASS** |
| B's §6 open points | Answered in §3 |

## 1. PASS items, with what I measured

**Pre-step (R-042 interim): PASS.**
- Reproduced at 1440 in the plan's order: current Epic, target Mythic, then current Mythical Glory.
- Every target from Warrior to Mythical Honor is disabled. Mythic is `checked` and disabled.
- The summary reads "Choose your goal and required preferences to see an estimate". No "From … to …" text appears anywhere in the body (regex over `innerText`).
- Continue leaves the URL on step 1. It shows "Choose a target above your current rank." and moves focus to the first enabled target (Mythical Glory).
- Keyboard: Tab from the current group passes through the current-stars stepper and lands on Mythical Glory in the target group. ArrowRight selects Mythical Immortal with a visible 2 px `--focus` ring. So the uncheck fallback is not needed.
- Note for BT-03 (not a fail): the "Your goal" picture panel still draws Mythical Glory and Mythic side by side as a pair (`r042-stage-still-shows-inverted-pair-1440.jpg`). The interim acceptance covers only the summary, and that panel is retired in BT-03.

**R-002 Jade rim: PASS.**
- No picture has a jade frame. Shop immersive media: radius 12, `::after` hairline `0 0 0 1px` transparent.
- Hub hero stage: radius 12, `::after` hairline transparent. The poster inside has no frame.
- A whole-page scan of the home page found no jade `box-shadow`, `::after` or `::before` shadow, outline, or jade border on any element that contains an image. The only jade borders and outlines are on links and buttons.
- `--rim-outer` and `--rim-inner` have no readers.

**R-005 Links: PASS.**
- `/admin` at 1440: 28 links. Every one is jade or underlined except the three `.btn` shortcuts, which render as bordered buttons (`r005-admin-overview-1440.jpg`).
- `/booster` Today: the only non-jade links are the four whole-row `.overview-row` links (R-016, BT-02). `/account` shows the same pattern.

**R-014 Workspace and admin h1: PASS.**
- Sizes: 32 px, weight 600, line-height 36.8 px (1.15).
- `.page-heading` is 64 px tall with a 1 px bottom border and `space-between`.
- Checked on `/orders`, `/support`, `/account`, `/account/wallet`, `/admin`, `/admin/orders`, `/admin/finance`, `/booster` and `/booster/orders`.
- On `/booster/orders` it holds at 1440, 1024, 768 and 375, and still holds when the h1 wraps at 375 (`r014-booster-orders-375.jpg`).
- Gutters (h1 left minus `main` left): 64 at 1440, 32 at 1024, 24 at 768 and 16 at 375. No horizontal scroll at any width.

**Motion tokens (A, I-3): PASS.**
- No preference: `--ease-out` is `cubic-bezier(.16,1,.3,1)`, with durations 140, 320 and 600 ms.
- Device reduce, and `data-motion="reduce"` set by hand: all three durations are `.01ms`.
- Server HTML: `<html lang="en" data-motion="reduce">`.
- In the pane, the attribute is removed after hydration on a no-preference device.
- I agree with A's 0.01 ms over 0 s, so that `transitionend` still fires for D8 and R-078.

## 2. FAIL items: repro, viewport, evidence, required fix

### R-003 Spacing and radius: FAIL (small)
- **What passes.** Tokens 8 / 12 / 16, dialogs at 16 from 1024 up, buttons and inputs at 8, order cards at 12, and the gutters (§1).
- **What fails.** B reports that the filter dialog takes `--radius-panel`. It does not below 1024, and two controls inside it use the card radius.
- **Repro.**
  1. Open `/orders` at 375×812 and press **Filters**. The dialog is `12px 12px 0 0` and fills the screen (rect 0, 0, 375, 812).
  2. At 768–1023 the side panel is `12px 0 0 12px`.
  3. At every width, the close button `.list-filter-close` (44×44) is 12 px.
  4. The filter chips `.list-filter-chip` are 12 px.
- **Evidence:** `r003-filter-dialog-375.jpg`; `app/ui/list-filters.css` lines 57, 108, 315 and 324.
- **Required fix**, in `app/ui/list-filters.css`:
  - Change line 315 to `border-radius: var(--radius-panel) var(--radius-panel) 0 0`. If the phone dialog stays full-screen, use `0` instead: a full-screen dialog has no corners.
  - Change line 324 to `border-radius: var(--radius-panel) 0 0 var(--radius-panel)`.
  - Set `.list-filter-close` and `.list-filter-chip` to `var(--radius-control)`.
  - After the fix, a sweep of visible `button`, `input`, `select` and `a.btn` elements on `/orders` should show only 8 / 0 / 999 / 50%. Today it shows one 12 px control, the close button.
- **Not failed here.** The "no card in a card" clause: I agree it is judged per batch (§3).

### R-004 Status system: FAIL (small)
- **What passes.**
  - `/orders`, `/support`, `/admin/orders` and `/booster/orders` show the word in `--text` at 13 px with one mark.
  - Neutral 8 px dot for working, green 8 px dot for done, and a 14 px amber or rose icon in place of the dot.
  - Ended is muted text with no mark. No list pill has a background.
  - The admin tone shows amber only where staff must act ("Submitted"). The admin people table omits "active".
  - Contrast on the card surface: words 14.4:1, muted ended 8.2:1, marks 5.8–9.2:1 (`r004-orders-word-dot-1440.jpg`).
- **What fails.** Changing `--success` to the done green turned two non-dot icons green. The final spec says green is "a dot only (never a fill, pill, text colour or button)" and that "14 px icons [are] only on amber and rose".
- **Repro 1:** `/orders/208636ff-…0004?section=payment` at 1440. The check icon beside "Paid USD 36.00 from your wallet" is 20 px in `rgb(76,195,138)` (`r004-green-paid-icon-1440.jpg`). Source: `app/payments/checkout.css:236`, `.order-paid-icon { color: var(--success) }`.
- **Repro 2:** `/games/mobile-legends/reviews` at 1440. The six "Verified buyer" icons are 16 px green. Source: `app/reviews/public.css:174`, `.review-meta .icon { color: var(--success) }`.
- **Required fix:**
  - Set both icons to `color: var(--text-muted)`. The paid line may instead use the 8 px done dot.
  - After that, `--success` has no readers except the status mark. Add a design-rule assertion that `var(--success)`, `var(--status-done)` and `var(--green-dot)` appear only in `list-rows.css`, so no new readers slip in.

### R-006 Date formatter: FAIL (small)
- **What passes.**
  - List meta is absolute: "Updated 15 Nov, 15:52", with no relative time in lists.
  - Session times carry the weekday: "Mon 16 Nov, 15:40 GMT+7" on `/account`, "Confirmed session: Sun 1 Nov, 18:14 GMT+7" on `/booster/orders`.
  - "Latest update" and the timeline read "1 h ago" with `title` and `aria-label` "15 Nov, 15:52". Older values fall back to absolute ("By PLAYORA support · 14 Nov, 04:10").
  - No seconds, no "Sept", no year in the current year. The console showed no hydration warning on the record I opened.
- **What fails.** The range rule. The register names `/orders/:id` Progress & sessions as the clearest place for R-006, and its forecast still prints each end of a range in full, zone included.
- **Repro:** `/orders/208636ff-0de7-4000-8000-000000000004?section=progress` at 1440 (viewer zone Asia/Tehran, order zone Asia/Jakarta):
  - "Estimated start window: Wed 4 Nov, 09:23 GMT+7 – Thu 19 Nov, 09:13 GMT+7"
  - "Estimated finish window: Thu 19 Nov, 08:29 GMT+7 – Thu 19 Nov, 15:09 GMT+7"
- **Evidence:** `r006-forecast-range-1440.jpg`, `r006-forecast-range-zoom-1440.png`.
- **Cause:** `app/fulfillment/forecast.tsx` formats each end with `formatDate(…, { style: "session" })` instead of the range helper the calendar already uses (`calendar-range.ts`: "Wed 4 Nov, 10:00–11:00").
- **Required fix:** format both windows with that range helper, so they read:
  - "Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13 GMT+7"
  - "Thu 19 Nov, 08:29–15:09 GMT+7"

  The zone appears once per range and only when it differs from the viewer's. A same-day range does not repeat the day.

  Add the two cases to `calendar-range.test.ts` or a `forecast` test.
- **Same file, same fix:** `ForecastRange` calls `localZone()` during render. `format.ts` says it is "never during SSR", and `useTimeZone()` exists for this case. Use `useTimeZone()`. Otherwise, if this block ever renders on the server, a server zone that differs from the viewer's toggles the "GMT+7" suffix between server and client and causes a hydration mismatch.
- **Not failed here:**
  - The "Operating zone … using rule …" sentence and the "Delivery forecast needs review: execution or assigned capacity changed" copy are R-077 (BT-08).
  - The booster Today range "Fri 13 Nov, 12:33–Thu 19 Nov, 05:43 · Asia/Jakarta" prints the IANA name where every other place prints "GMT+7". B defers that block to R-094. Please use the formatter's short zone name there when R-094 rebuilds it.

## 3. B's §6 open points

| Point | My answer |
|---|---|
| R-003 card in card | **Agree:** judge per batch. Still visible: payment "Paid" box inside the Payment card (BT-08), progress block inside the record (BT-08). |
| R-002 hairline token | **Agree:** transparent by default, set by a container on `--surface-1`. I found no picture on `--surface-1` in the routes I opened. |
| R-004 admin orders default state | **Agree:** no single state is shared by every order row, so nothing to omit. |
| R-004 icon in place of the dot | **Agree:** one mark per row (round-1 settled rule) is the correct reading. Don't add the dot beside the icon. |
| Unread badge (jade fill) | **Agree:** BT-02, R-016. It is still a jade-filled status-like badge on `/orders` and `/support` until then. |
| 1200 px breakpoint | **Agree:** add it in BT-03 with a recorded reason. PR-1 (bottom bar at 1024–1199) needs it. |
| Booster session zone | **Agree:** R-094, with the short-name note above. |
| Raw `rank_boost` | **Agree:** R-093 (BT-09, needs backend). |
| Measurement swings (±600 ms main thread) | **Accept as variance:** BT-01 changes no script on home or the configurator, transfer is +2 KB initial and −53 KB full-scroll, and CLS is unchanged. No action. |

## 4. Not BT-01 (seen in passing, for their batches)
- `/admin` cards "Oldest: 0 min · 13 Nov, 00:19" against "Refreshed 4 Nov, 10:23": `observed_at` is earlier than `oldest_at` in the fixture. This is a fixture artefact, not a formatter fault.
- The active record tab ("Progress & sessions", "Payment") is a jade-filled pill. Jade for selection is allowed, but check it in BT-08 against the record-shell spec.
- "Paid USD 36.00" in the payment box is body white, not champagne (money rule, BT-08).
