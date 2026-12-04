# Impeccable: BT-01 round 2 and BT-02 (16 November 2026)

## Method
- **What I judged.** Each item against the register's final spec, the owner answers and the plan's BT-01 and BT-02 acceptance criteria.
- **Where.** The review servers on `impeccable.localhost` (5301 storefront, 5302 admin, 5303 booster), current build.
- **How.** Headless Chromium (Playwright from `frontend/node_modules`), with fresh browser contexts so fixture state and scenarios stay isolated. Before any timing or animation evidence, the liveness checks passed in every run: `document.timeline` advancing, about 360 rAF frames in 6 s. The built-in pane was hidden (timeline frozen at 0), so I used it only for static measurements.
- **Viewports:** 1440×900, 1024×768, 768×1024 and 390×844 (375×812 for the filter sheet).
- **Reduced motion** via `reducedMotion: "reduce"`.
- **Real sign-in.** The staff authenticator step was driven through the real `/admin/login` (admin@playora.test, code 000000). The MFA setup dialog was opened through the real customer `/account/security` as `new`; the fixture was reset afterwards.
- **Evidence.** Screenshots and JSON are in `screenshots/bt02/`. The probe scripts were run from my scratchpad; their outputs are `s1.json`, `s5b-r007.json` and `s6.json`.

**Result.**
- BT-01 round 2: R-003, R-004 and R-006 now **PASS**, with no regression in what passed before.
- BT-02: 8 PASS, 4 FAIL (R-007, R-012, R-017, R-030). R-007 needs a real skeleton for the order record. The other three are small, contained fixes.

| Item | Verdict |
|---|---|
| BT-01 R-003 Filter dialog radii | **PASS** |
| BT-01 R-004 Green icons | **PASS** |
| BT-01 R-006 Forecast range | **PASS** |
| BT-01 regression check | **PASS** |
| R-007 Workspace loading shell | **FAIL** |
| R-008 Wallet chip | **PASS** |
| R-009 Focus ring and authenticator step | **PASS** |
| R-010 Sign-in pages | **PASS** |
| R-011 Single error | **PASS** |
| R-012 Authenticator setup dialog | **FAIL** |
| R-013 Refresh | **PASS** |
| R-015 Duplicate titles | **PASS** |
| R-016 Activity rows | **PASS** |
| R-017 Empty and error states | **FAIL** |
| R-026 Hash links | **PASS** |
| R-030 Failed pictures | **FAIL** |

## 1. BT-01 round 2

**R-003 filter dialog: PASS.** On `/orders`, press Filters:
- At 1440 the dialog is 16 px and floats (448×261).
- At 900 it is a side sheet with radius `16px 0 0 16px`.
- At 600 it is a bottom sheet with radius `16px 16px 0 0`.
- At 375 it is full screen with radius 0, which is correct for a full-screen dialog.
- At every width the close button, chips, select and buttons are 8 px or 0 (`r003-filter-600.png`, `r003-filter-900.png`).

**R-004 green icons: PASS.**
- The paid check (`/orders/208636ff…?section=payment`) and the six "Verified buyer" icons compute to `rgb(169,189,177)` (`--text-muted`).
- Status marks now sit in a 14 px box, so every word starts at the same x.
- The jade "Unread messages" badge is now a dot plus words with no fill.

**R-006 forecast range: PASS.** On `/orders/208636ff…?section=progress`:
- "Estimated start window: Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13 GMT+7"
- "Estimated finish window: Thu 19 Nov, 08:29–15:09 GMT+7"

The zone appears once, and the same-day range doesn't repeat the day. `ForecastRange` now uses `useTimeZone()`.

**No regression in what passed before.**
- h1 is 32 px with a 64 px gutter at 1440 on `/orders`.
- Status word plus mark is unchanged.
- `/booster/wallet` has no link that is neither jade nor underlined (unslop and taste's R-005 finding is fixed).
- R-042 stars case: Mythic ★20 → Mythic ★10 names no climb and shows no price. Continue stays on "1 Goal" with "Choose a target above your current rank." and sends zero POST requests (`r042-stars-1440.png`).
- The motion tokens are unchanged.

## 2. BT-02 items

### R-007 Workspace loading shell: FAIL
- **How I measured.** I first sampled each page for 6 s, but under `slow&ms=3000` most pages were still loading at that point (`r007-768-_account.png`: "Loading balance…", "Loading your work…"). A 6 s window misses the late shifts, so I report the 16 s run (`s5b-r007.json`).
- **Run details.** Fresh context per route and width; liveness held in every run (~960 rAF frames, timeline advancing); a `layout-shift` observer from first paint; and h1 position, header text and footer visibility sampled every frame.

| Route | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/orders/208636ff…?section=progress` | **0.0698** | **0.0682** | **0.1406** | **0.2003** |
| `/account` | 0.0309 | 0.0457 | 0.0478 | **0.0822** |
| `/orders` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| `/account/wallet` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| `/support` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| `/booster`, `/booster/orders`, `/booster/wallet` | 0.0019 | 0.0045 | 0.0045 | 0.0054 |

- **What passes.**
  - The frame is there from first paint: side rail or tab bar, the 32 px h1, and a 32 px neutral account circle (`r007-record-768-2500ms.png`).
  - "Sign in" never appears while the session is pending.
  - There is no shimmer. The only running animation is the existing header edge, and under reduced motion nothing animates.
  - Every list route, both wallets and all booster pages stay under 0.008.
- **What fails (1): the order record.** `/orders/:id` is in the acceptance list, and at every width it shifts above the 0.05 target.
  - Repro, 768×1024: sign in as maya, open `/api/v1/__review/scenario?name=slow&ms=3000`, then `/orders/208636ff-0de7-4000-8000-000000000004?section=progress`.
  - At about 5 s the content is "Return to order list · **Refresh order** · Loading order…": plain text, not a skeleton (`r007-record-768-5000ms.png`).
  - At about 8–10 s the record header renders with a one-line "Checking this order…" box about 60 px tall (`r007-record-768-9800ms.png`).
  - At about 10.6 s that box is replaced by the "Booster's turn" banner with Latest update and the step track, about 440 px tall. `.record-content` moves down 199 px (shift 0.083 + 0.050), and the tabs and section jump with it (`r007-record-768-12500ms.png`).
  - The h1 also moves 5 px (118 → 113 at 1440 and 1024; 171 → 166 at 768) when "Order details" gives way to the record title.
- **What fails (2): `/account`.** It reaches 0.082 at 390 and stays close to the limit at 768 (0.048; B measured 0.0556) and 1024 (0.046).
  - The shift has one source every time: `.overview-help` ("Questions about an order or a sale? Message PLAYORA").
  - That line renders under the loading block and is pushed down when the work list arrives (`r007-768-_account.png`).
- **The known residual.** B's 0.0556 at 768 is the same `/account` fault. My run measured 0.048, under the target, so I don't fail that number alone. It goes away with the same fix and doesn't need separate acceptance.
- **Required fix.**
  1. **Order record.** Give the record a loading skeleton at its final structure from the first frame:
     - title row, status row, a banner placeholder at the banner's real height (a fixed `min-block-size` that matches the banner at each width), the tab row and a section skeleton;
     - no "Loading order…" text and no "Refresh order" button before the record exists (R-013 and R-017);
     - replace "Checking this order…" with that same-height banner skeleton, never a one-line box;
     - keep the h1 text and position from the first frame. Render "Order 208636ff" in the place the h1 already occupies, or keep the "Order details" h1 and put the reference below it.
  2. **`/account`.** Render `.overview-help` only after the main column has data, as the side panels already do, or place it above the loading block.
  3. **Measuring window.** Run the probe until the page has no "Loading" text left, or for at least 15 s under `slow&ms=3000`. A 6 s window misses these shifts.

### R-008 Wallet chip: PASS
- At 390, 768 and 1440 (Maya) the chip reads "USD 65.61" in champagne, with a 6 px champagne credit dot.
- Accessible name: "Wallet, cash USD 65.61, spending credit USD 10.00".
- The popover lists Cash 65.61, Credit "Can't be withdrawn" 10.00, Held 30.00, Top up and Open wallet. Escape returns focus to the chip.
- `/account/wallet` shows available cash 65.61 and "USD 10.00 spending credit" (`r008-chip-390.png`).

### R-009 Focus ring and authenticator step: PASS
- **Driven in the browser.** Real `/admin/login` → email code → authenticator step.
- **Focus** is in "Authenticator or recovery code", with `autocomplete="one-time-code"` and `inputmode="numeric"`. It switches to `text` after "Can't use your authenticator?" is opened.
- **"Verify"** is the only jade-filled control.
- **"Not you? Sign out"** is a text link.
- **The Google notice** is gone after the email step. Code 000000 then lands on `/admin` "Overview" (`admin-authenticator-step-1440.png`).
- **Script focus:** after client navigation from `/account` to `/orders`, focus is on the h1 (`tabindex="-1"`, not `:focus-visible`) with no outline or box-shadow.

### R-010 Sign-in pages: PASS
- On all three portals, at 1440, 1024, 768 and 390:
  - one card, 400 px wide (326 at 390), radius 16, top-aligned below the header;
  - no artwork, aperture or canvas.
- Order: wordmark, h1, staff label, email, terms checkbox, "Send verification code", "Lost access to your email?" (`signin-5302-1440-empty-submit.png`, `signin-5301-390-empty-submit.png`).
- **Note (not a FAIL):** the PLAYORA wordmark now appears twice about 150 px apart, once in the page header and once at the top of the card. The register order puts a wordmark in the card; with the header present it repeats the brand. Recommend dropping the card wordmark wherever the page header already shows it. Copy review can decide.
- **Note (not a FAIL):** "Lost access to your email?" renders larger than "Need access to this workspace?" right under it on the staff cards. Give the two text links the same size.

### R-011 Single error: PASS
- An empty submit on each portal shows exactly one message: "Enter your email address." or "Enter your work email." There is no summary line.
- Focus moves to the email field.
- The error line is reserved, so in document coordinates the terms row and the primary don't move. The page scrolls by 32–36 px at 1024 and 1440×768 to bring the field into view. That scroll is a viewport movement, not a layout shift (`r011-admin-1024-after-submit.png`).

### R-012 Authenticator setup dialog: FAIL
- **Repro:** at 1440×900 or 390×844, sign in as `new` (`/api/v1/__review/signin?as=new`), open `/account/security` and press **Set up authenticator**.
- **What passes:** the button is full width, 48 px tall, and drawn at 45% opacity until six digits are entered. Enter with three digits keeps the dialog open and shows "Enter the complete verification code using numbers only." Six digits plus Enter enables it and opens "Save your recovery codes". "Cancel setup" is a muted text button under the button. Radius is 16 at 1440 and 0 when full screen at 390. Focus and the input mode are correct.
- **What fails:** "Enable authenticator" is **not** the jade primary.
  - It renders as an outlined button: background `transparent`, border `--line-control`, text `--text`.
  - It stays outlined with six valid digits (opacity 1, still transparent).
  - The spec is "the primary jade button" (`r012-1440-3digits.png`, `r012-1440-opened.png`, `r012-390-opened.png`).
  - So the dialog still has no primary action, which is the hierarchy problem R-012 exists to fix.
- **Cause.** The form is rendered `compact`, so its `<form>` takes the class `identity-session-action`. Legacy sign-out styling for that class then overrides the primary variant:
  - `app/experience/experience.css:390`: `.experience .identity-session-action .button { background: transparent; border: 1px solid var(--line-control); color: var(--text) }` (storefront and booster workspace);
  - `app/admin/admin.css:213`: `.admin-app .identity-session-action button { background: transparent; color: var(--muted); border: 1px solid var(--line) }` (admin; same failure for staff enrolling an authenticator).
- **Required fix.**
  - Scope both legacy rules to non-primary buttons, for example `.identity-session-action .button:not([data-variant="primary"])`, or remove them now that sign-out is a text link.
  - Add a component or browser assertion that the "Enable authenticator" background computes to `--action`.
  - Re-check in the admin app as well.

### R-013 Refresh: PASS
- **Customer pages.** `/orders`, `/support`, `/account`, `/account/wallet`, `/notifications`, `/sell`, the order record Progress and Payment sections: no refresh control and no "Updated …" staleness line.
- **Refresh on return.** A visibility change plus focus on `/orders` refetched `wallet/balance`, `me/overview` and the session.
- **Staff queues.** `/admin/orders`, `/admin/support` and the visible `/admin/finance` queue each show:
  - a 36×36 icon button with a 16 px icon, named and titled "Refresh";
  - beside it, "Updated just now" in 13 px `rgb(134,160,148)`, with `title` and `aria-label` "Updated 16 Nov, 01:21" (PR-4).
- **Keyboard.** The button shows a 3 px jade focus-visible ring (`r013-admin-orders-1440.png`).
- **Carry-over.** The customer order record shows a **Refresh order** button while it loads (`r007-record-768-5000ms.png`). B places the customer record in BT-08 (R-077), so I don't fail R-013 here. But it is a refresh control on a customer page; R-007 fix 1 removes it, and BT-08 must not bring it back.

### R-015 Duplicate titles: PASS
- `/account/wallet`: h1 "Wallet", then h3 "USD 10.00 spending credit".
- `/booster/wallet`: h1 "Your earnings wallet" only.
- `/admin`: h1 "Overview", with no "Operations overview" h2.

### R-016 Activity rows: PASS
Checked on `/notifications`, `/booster/notifications` and `/admin/notifications`:
- one bordered list with radius 12 and 1 px separators;
- each row is a single `a.activity-row`, 56 px tall, with no underline;
- unread rows show an 8 px jade dot, and the accessible name ends ", unread";
- the time is right-aligned: relative in this feed ("9 h ago") with the absolute time in `title` and `aria-label`, absolute when older;
- hover is `--surface-2`;
- one "Mark all read" sits at the top, and rows have no per-row buttons (`r016-5301-_notifications.png`).
- **Note:** the link is 16 px narrower than its row (1054 against 1070 px at 1440). The last 16 px on the right are part of the hover surface but not clickable. Make the link `inline-size: 100%`.

### R-017 Empty and error states: FAIL
- **What passes.**
  - **`/orders` empty:** no search or filters; a centred 360 px block with a 40 px icon, "No orders yet", one line and "Browse Mobile Legends" (`r017-empty-orders-1440.png`).
  - **Errors:** `/orders`, `/account/wallet` and `/support` under `error` show the rose region error with a secondary "Try again".
  - **Wallet under error:** "Top up" and "Withdraw" are secondary.
  - Nothing reads "send support this code: unavailable", and no internal problem code is shown.
- **What fails:** the BT-02 item says "no controls before there is a record". `/support` under `empty` still shows the search field "Search subject or full reference", **Search** and **Filters** above "No conversations yet". Its empty block also lacks the shared pattern: no 40 px icon, and plain body text instead of the centred block (`r017-empty-support-1440.png`, `r017-empty-support-390.png`).
- **Repro:** `/api/v1/__review/scenario?name=empty`, then `/support`, at 1440 and 390.
- **Required fix.**
  - Apply the `/orders` rule to `/support`: render the search row and Filters only when there is at least one conversation or a filter is active.
  - Use the same `EmptyPanel`: 40 px icon, "No conversations yet", one line, and **New conversation** as the single action. The existing primary at the top can then be the block's action instead of a second control.
- **Not failed here:** `/account` under `error` reads "That didn't go through. Try again." That generic copy describes a failed action, not a failed load. The region error used on the lists ("We couldn't load …") would be clearer. Fold this into R-017's copy when you fix `/support`.

### R-026 Hash links: PASS
- Clicking in-page links on `/` (story chapters) lands each heading 7–23 px below the 65 px sticky header.
- On `/terms` (clauses) headings land 95 px below. That generous gap comes from `scroll-margin-top: 88px` stacked on the existing `scroll-padding-top`.
- No wallet or session request follows any hash change on `/`, `/terms` or `/account/wallet`. Only `/site/figures` on `/` refetches, which B noted and BT-05 removes.
- **Recommendation:** use either the padding or the margin, not both, so terms clauses land about 24 px under the header.

### R-030 Failed pictures: FAIL
- **What passes:**
  - `LoadingImage` uses `loading="lazy"` and `decoding="async"`, and hides a failed picture inside its reserved frame.
  - With every artwork request aborted, shop, accounts and news cards keep their boxes with no glyph.
  - The hub service cards show empty surface boxes.
  - No `<img>` lacks a `src`, and none has a zero-size box.
- **What fails:** the scene poster (`ScenePoster`, `app/scenes/poster.tsx`, rendered inside `.stage-poster`) does not go through that failure path.
  - When its file fails, the browser's broken-image glyph is drawn in the top-left corner of an empty framed box.
  - This happens on the home hero (`hero-mlbb-768.avif`) and the game hub hero (`hub-mlbb-1200.avif`).
  - It happens with and without reduced motion, so on the Static tier too, which the acceptance names explicitly (`r030-no-preference-home-failed.png`, `r030-reduce-hub-failed.png`).
- **Repro:** at 1440, open `/` or `/games/mobile-legends` with image requests failing (Playwright `route.abort()` on `.avif/.webp/.png/.jpg`, or a blocked CDN in practice).
- **Required fix:**
  - Give `ScenePoster`'s `<img>` the same `onError` handling as `LoadingImage`: `visibility: hidden` inside the reserved frame.
  - Per the spec ("on error hide the aperture"), hide the stage's frame as well, so no empty bordered box remains.
  - The story-chapter posters are already hidden and need nothing.
- **Note:** the stage is retired in BT-10, but until then it is the first thing on both pages, so the fix belongs here.

## 3. Points from B's report

| Point | Answer |
|---|---|
| R-007 residual, 0.0556 on `/account` at 768 | Same fault as the `/account` row in R-007: `.overview-help`. I measured 0.048, but it is 0.082 at 390, so fix it with R-007. The order record (0.07–0.20) is the bigger miss; see R-007. |
| Record-level Refresh buttons stay (BT-08, BT-09) | Agree. |
| Customers' notices aren't marked read on open | Agree for now; "Mark all read" covers it. |
| "Mark all read" marks only the current page | Acceptable without a bulk endpoint. Say "Mark these read" if more pages exist, or mark it needs-backend. |
| Google button after the primary, behind "or" | Agree. |
| Staff portal label kept as the existing sentence | Agree; copy review. |
| Authenticator input mode switches to text for recovery codes | Agree; correct. |
| `/site/figures` refetch on home | Agree; BT-05. |
