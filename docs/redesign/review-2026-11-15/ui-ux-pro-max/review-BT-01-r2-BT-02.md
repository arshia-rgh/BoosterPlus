# ui-ux-pro-max: review of BT-01 round 2 and BT-02

Checked on the review servers on `uxpro.localhost` (5301 / 5302 / 5303, current build, 16 November 2026). Plain headless Chromium, labelled **Static tier (headless)**. No 3D or motion playback is claimed by either batch; computed styles, DOM, keyboard focus, network and layout-shift observers only.

- **Viewports:** 1440×900 DPR 2, 1024×768, 768×1024 and 390×844 DPR 2; the filter dialog also at 900 and 600.
- **Sign-ins:** through the §4 shortcuts. The admin authenticator step went through the **real `/admin/login`** with `admin@playora.test` and code `000000`. The authenticator setup dialog was opened for real on `/account/security` as `new@playora.test`.
- **Evidence:** `ui-ux-pro-max/review-BT-01-r2-BT-02/` holds the scripts `bt02.mjs`, `bt02c.mjs` and `bt02d.mjs`, the reports `report.json`, `report-c.json` and `report-d.json`, and 24 screenshots.

Judged against each item's final spec in `register.md`, the owner answers and the acceptance in `implementation-plan.md` §3 BT-01 and BT-02.

---

## 1. BT-01 round 2 (regression check of the fixes in `BT-01-B.md` §8)

| Item | Result | Evidence |
|---|---|---|
| R-042 interim, stars | **PASS** | Mythic ★20 → Mythic ★10 at 1440: the summary names no climb ("Choose your goal …"). Zero `POST` to estimate, validate or discount, before and after Continue. Continue stays put (URL unchanged), shows "Choose a target above your current rank." and no price appears. `bt01r2-r042-stars-1440.png`. |
| R-005 links | **PASS** | `/booster/wallet`, `/booster/earnings` and `/account/wallet`: no link that is neither jade nor underlined. `/account`: only the `.overview-row` whole-row links (exempt, R-016). |
| R-004 mark slot | **PASS** | `/orders` and `/support`: every status word starts 22 px from the pill's edge; every mark box measures 14 px, whether it holds an icon or a centred dot. |
| R-003 dialog radii | **PASS** | Filter dialog: `16px` all corners at 1440; `16 0 0 16` at 900 (side sheet); `16 16 0 0` at 600 (bottom sheet); `0` at 375 (full screen, `bt01r2-filter-375.png`). Controls 8 px; the remaining 0 px are native checkboxes and radios. |
| R-006 forecast range | **PASS** | "Estimated start window: Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13 GMT+7"; "Estimated finish window: Thu 19 Nov, 08:29–15:09 GMT+7": the zone appears once, the same day is collapsed. |

**Note (not a fail; for BT-09, R-094).** The booster calendar's session block still uses a different range style: "Mon 2 Nov, 10:18–Wed 18 Nov, 22:50 · Asia/Jakarta". There are no spaces around the dash across days, and the zone is an IANA name where the forecast uses "GMT+7" (`bt02-r013-booster-calendar-refresh-1440.png`). When R-094 rebuilds that block, use `formatTimeRange()` so there is one range style product-wide.

---

## 2. BT-02

| Item | Result | Summary |
|---|---|---|
| R-007 | **FAIL (minor)** | Frame, h1 and nav are correct from first paint, and "Sign in" never shows. But `/account` shifts late because of `.overview-help`; see F-1. |
| R-008 | **PASS** | |
| R-009 | **PASS** | Checked in the real admin flow. |
| R-010 | **PASS** | |
| R-011 | **PASS** | |
| R-012 | **FAIL** | "Enable authenticator" is not a jade primary; see F-2. |
| R-013 | **FAIL (minor)** | Two standing text refresh buttons remain; see F-3. |
| R-015 | **PASS** | |
| R-016 | **PASS** | |
| R-017 | **PASS** | |
| R-026 | **PASS** | |
| R-030 | **FAIL (minor)** | Broken-image glyph on the hub hero; see F-4. |

### Passing items: what I checked

- **R-007.** Under `slow&ms=3000`, at 1440, 1024 and 768, on `/account`, `/orders`, `/account/wallet`, `/support`, `/booster` and `/booster/wallet` (18 runs):
  - the h1 never moves (one top value per run);
  - the navigation is present from the first sample;
  - "Sign in" never shows while the session is pending;
  - CLS ≤ 0.0075 on every route except `/account` (F-1).
- **R-008.** At 390, 768 and 1440 (Maya):
  - the chip reads "USD 65.61" with a 6 px champagne dot and is 44 px tall;
  - its accessible name is "Wallet, cash USD 65.61, spending credit USD 10.00";
  - the popover reads "Cash USD 65.61 · Credit, Can't be withdrawn, USD 10.00 · Held for withdrawals USD 30.00 · Top up · Open wallet", all from the wallet API (`bt02-r008-chip-popover-390.png`).
- **R-009, real `/admin/login`, 1440 and 390.** After the email code:
  - focus is in "Authenticator or recovery code", with `autocomplete="one-time-code"` and `inputmode="numeric"`;
  - the only jade control is "Verify";
  - "Not you? Sign out" is a text control under the form;
  - the Google notice is gone on this step;
  - a script-focused h1 shows no ring (`outline-style: none`) (`bt02-admin-authenticator-1440.png`, `-390.png`).
  - Keyboard focus on links and buttons still shows the 2 px ring (BT-01 check).
- **R-010.** `/login`, `/admin/login`, `/booster/login`:
  - one card, 400 px at ≥ 768 (326 px at 390), radius 16, top at header bottom + 108 px (173 and 186 px at 1440, matching `clamp(48px, 12vh, 120px)`);
  - the only image is the 32 px decorative P mark in the wordmark (`alt=""`);
  - no art;
  - order: wordmark → h1 → staff label → email → terms → "Send verification code" → Google note → "Lost access to your email?";
  - no horizontal scroll at 390.
  - Note: the visible checkbox box measures 20×20 px, not the 24 px B's report states. Its row is 44 px tall, so the target size is fine.
- **R-011.** Empty submit on all three portals at 1440, 768 and 390:
  - one inline message ("Enter your email address." / "Enter your work email."), no summary;
  - focus moves to the email field;
  - the primary does not move: 0 px at every width (at 390 the document position is unchanged; the page scrolls 5 px to show the focused field).
- **R-015.** `/account/wallet` h1 "Wallet" only; `/booster/wallet` h1 "Your earnings wallet" only; `/admin` h1 "Overview" with no "Operations overview" h2.
- **R-016.** Customer, booster and admin notifications:
  - each row is one link, 56 px, no underline, no inner controls;
  - the time is right-aligned, 16 px from the edge, with the absolute time in `title` on relative times;
  - ", unread" is in the accessible name;
  - one "Mark all read" and no per-row "Mark read";
  - the order-card "Unread messages" is now a dot plus words, not a jade badge.
  - Note: the names read "… on Mythic to Honor , unread 9 h ago", with a stray space before the comma. One-character fix, not a fail.
- **R-017.**
  - `empty` `/orders` at 1440 and 390: no search and no Filters; "No orders yet · … · Browse Mobile Legends".
  - `error` `/orders`: "We couldn't load your orders." with a secondary "Try again".
  - `error` `/account/wallet`: secondary "Try again", and "Top up" demoted to secondary.
  - No "send support this code: unavailable" anywhere.
  - Note: `error` `/account` reads "That didn't go through. Try again." immediately followed by a "Try again" button. Drop the sentence's second clause, so it reads "That didn't go through." + [Try again]. It also uses a straight apostrophe where the rest of the product uses ’. Copy polish, not a fail.
- **R-026.** Two hash changes on `/account` made **zero** wallet, session, balance or figures requests. Anchored targets carry `scroll-margin-top` (`#home-services` 80 px, terms clauses 88 px). On `/`, `#home-services` lands at y = 152, below the 65 px sticky header.
- **Reduced motion.** The list skeleton has `animation: none` under `reducedMotion: "reduce"`.

---

## 3. FAILs, with repro and fix

**F-1 · R-007 · `/account` late layout shift (minor).**
- **Repro.** Sign in as Maya and set `/api/v1/__review/scenario?name=slow&ms=3000`. Load `/account` at 768×1024 or 1024×768 and observe `layout-shift` entries for 8 s.
- **Result.** CLS **0.047** at 768 and **0.046** at 1024 in my runs (B measured **0.0556** at 768). In both, **0.040** of it is one shift whose source is `.overview-help` (the "Questions about an order or a sale? Message PLAYORA" block) at about 7.5 s, when the main column's data arrives and pushes it down. At 1440 the same shift is 0.028.
- **Why it fails.** The target is CLS < 0.05. The result straddles it between runs, and the cause is deterministic, not noise.
- **Fix.** Treat `.overview-help` like the side panels: render it only once the main column has data. Alternatively, place it after the `min-height: 100svh` content area so it is never in the first viewport during loading.
- **Acceptance.** CLS < 0.05 with margin; no `overview-help` entry in the shift sources at 768 and 1024.
- **Screenshot:** `bt02-r007-account-768-slow-final.png`.

**F-2 · R-012 · "Enable authenticator" is not the jade primary.**
- **Repro.** Sign in as `new@playora.test`, open `/account/security`, press "Set up authenticator".
- **Result.** The submit carries `data-variant="primary"`, but in the dialog it computes `background: transparent`, a grey border `rgb(107,139,121)` and `--text` label colour, at both states: 45 % opacity with an empty code, and opacity 1 with six digits. It renders as an outlined secondary (`bt02-r012-mfa-setup-1440.png`, `bt02-r012-mfa-six-digits-1440.png`). The page's own primary ("Set up authenticator") computes jade `rgb(127,235,182)` with dark text, so a dialog-scoped rule is overriding the variant.
- **Fix.**
  - Give the dialog's submit the primary fill (jade background, `--on-accent` label) in every state.
  - For the "fewer than six digits" state, do not dim the whole button with opacity. A jade button at 45 % opacity over the dialog surface has a label of about 3:1, below the 4.5:1 that D1 sets for a dimmed but pressable button. Instead, use the same treatment as D1's greyed Continue: keep the label at ≥ 4.5:1 against its background (for example a 40 % jade tint background with the `--text` label) and `aria-disabled="true"` with the reason linked via `aria-describedby` ("Enter the six-digit code").
  - Enter still submits and an early press still shows "Enter the complete verification code using numbers only." (that already works).
- **Acceptance.** With six digits the button is solid jade with a dark label. With fewer, it looks dimmed, its label is ≥ 4.5:1, it stays focusable, and the reason is announced.

**F-3 · R-013 · standing text refresh buttons remain (minor).**
- **Repro.**
  - Sign in as the booster, open `/booster/calendar` at 1440: a "Refresh sessions" text button (161×44) sits under the session list (`bt02-r013-booster-calendar-refresh-1440.png`). B's report lists the booster calendar among the pages it was removed from.
  - Sign in as the owner, open `/admin/finance`: the "Wallet top-ups requiring attention" panel has a standing "Refresh top-up exceptions" text button (234×44), beside the queue's correct 16 px icon (`bt02-r013-finance-topup-refresh-1440.png`).
- **Why.** R-013's final spec: data refreshes on focus, visibility and after actions; customer pages have none; staff queues (admin orders, support, finance) keep **one** quiet 16 px icon with "Updated …".
- **Fix.**
  - Booster calendar: remove the button and wire `useRefreshOnReturn`. It is not an admin queue.
  - Finance top-up exceptions: replace the text button with the `StaffRefresh` icon and its "Updated …" line, or let it share the finance page's existing icon.
  - Keep the conflict-recovery and "Try again" refreshes.

**F-4 · R-030 · broken-image glyph on the game hub hero (minor).**
- **Repro.** At 1440, block image requests (`route.abort()` for image resources) and open `/games/mobile-legends`. The service-card pictures fail correctly: hidden in their reserved boxes, plain surface. The hub hero picture (755 px wide, `naturalWidth` 0) stays visible and draws the browser's **broken-image glyph** in its top-left corner, inside a 1 px light frame (`bt02-r030-failed_games_mobile-legends-1440.png`).
- **Why.** The plan's acceptance: "no `<img>` without `src` and no broken-image glyph".
- **Fix.** Render the hub hero image through `LoadingImage` (or give it the same `onError` → `visibility: hidden` treatment), so a failed picture leaves the plain reserved surface.
- **Note.** R-039 removes the hub painting in BT-06. If the parent prefers to close this there, it is acceptable to me, provided the BT-06 acceptance names it.

---

## 4. Not checked, and why

- Natural trackpad scrolling, physical devices and screen readers (environment limits); accessible names were read from the DOM only.
- The R-007 runs are headless timings, not built-in-pane evidence; they are layout-shift observers, so no GPU was needed.
- Google sign-in, which is disabled in the fixture, so the button order after "or" was not seen live.
