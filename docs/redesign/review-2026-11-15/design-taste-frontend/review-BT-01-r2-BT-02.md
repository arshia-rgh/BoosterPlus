# design-taste-frontend · Review of BT-01 round 2 and BT-02 (16 November 2026)

**What I checked:**
- the current build on `taste.localhost` 5301, 5302 and 5303, against the register's final specs, the owner answers, and the BT-01 and BT-02 acceptance criteria in `implementation-plan.md`;
- the four viewports (1440×900 DPR 2, 1024×768, 768×1024, 390×844 DPR 2), the keyboard path, and reduced motion;
- both staff authenticator steps, driven through the real `/admin/login` (`admin@playora.test`) and `/booster/login` (`kairo@playora.test`) with code `000000`;
- the MFA setup dialog, driven through the real `/account/security` page (as `new@playora.test`, who has no authenticator yet).

**How:** headless Chromium (Playwright 1.63). These are DOM, style and network measurements, so no GPU pass was needed.

**Evidence:**
- scripts: `measurements/bt02-*.mjs`, plus the reruns of the BT-01 scripts;
- raw output: `bt01r2/` (BT-01 regression) and `bt02/` (`bt02-r007.json`, `bt02-r007-repeat.json`, `bt02-signin.json`, `bt02-items.json`, `bt02-r012.json`, `bt02-r026.json`);
- screenshots: beside the raw output.

## Verdicts

| Batch | Item | Verdict | Summary |
|---|---|---|---|
| BT-01 r2 | R-005 links | **PASS** | "View earnings and agreements" on `/booster/wallet` is now jade (8.65:1 contrast). Across 25 routes at four widths, the only non-jade, non-underlined links left are whole-row links, tabs, buttons, context-back links, home story navigation and breadcrumbs. |
| BT-01 r2 | R-042 interim | **FAIL** (revised after the fixture restart) | No climb is named and Continue is blocked. But once the required preferences are filled, the client still sends an estimate request for Mythic ★20 → ★10 and shows **USD 5.20** in the live summary (and in the bottom bar at 390). See F-0. |
| BT-01 r2 | Regressions (R-002, R-003, R-004, R-006, R-014) | **PASS** | Full re-audit of 25 routes × 4 widths. Rims, radii, gutters, h1 (32 / 600 / 1.15 in a 64 px header row), status marks and dates are unchanged from round 1. Every status word now starts at the same x; each mark sits in a 14 px box. |
| BT-02 | R-007 loading shell | **FAIL** | `/booster/calendar` shifts by CLS 0.09–0.53 at 768, 1024 and 1440 on every run. `/account` sits at 0.046–0.048 (B measured 0.0556) from one avoidable jump. Every other route: ≤ 0.0075, h1 fixed, navigation present from the first frame, "Sign in" never shown. |
| BT-02 | R-008 wallet chip | **PASS** | |
| BT-02 | R-009 focus and authenticator | **PASS** | |
| BT-02 | R-010 sign-in pages | **FAIL** | The admin primary's label sits about 50 px left of centre: "Send verification code", and "Verify" on the authenticator step. Everything else passes. |
| BT-02 | R-011 single error | **PASS** | |
| BT-02 | R-012 authenticator setup | **FAIL** | "Enable authenticator" is never a jade primary. It renders as a grey-outlined secondary button even with six valid digits. |
| BT-02 | R-013 refresh | **FAIL** | A standing "Refresh sessions" button remains on booster Today and `/booster/calendar`. Customer pages and the staff queues pass. |
| BT-02 | R-015 duplicate titles | **PASS** | |
| BT-02 | R-016 activity rows | **PASS** | |
| BT-02 | R-017 empty and error | **PASS** | One note, below. |
| BT-02 | R-026 hash links | **PASS** | |
| BT-02 | R-030 failed pictures | **FAIL** | With image requests failing, the home hero, the hub hero and the boosting ladder's rank emblems show the browser's broken-image icon inside a hairline frame. Pictures that go through `LoadingImage` hide correctly. |

## FAIL details

### F-0 · BT-01 R-042 interim: a goal below the current rank by stars is still estimated and priced

This replaces my first round-2 verdict (PASS). That probe never filled the required preferences, so no estimate could run, and "no price" proved nothing. After the parent restarted the fixtures (environment §14, estimate expiry fixed), I re-checked with valid controls. Both upward controls estimate correctly:
- Mythic ★10 → ★20: USD 6.70;
- Epic V → Mythic: USD 16.00.

**Repro:**
1. Open `http://taste.localhost:5301/games/mobile-legends/boosting/custom` with no draft. Signed in or out makes no difference.
2. Fill the required preferences: Region "Southeast Asia", Server "Singapore", "Play on my account", completion 24 and 72 hours.
3. Choose current **Mythic** and target **Mythic**.
4. Set Current stars **20**, then Target stars **10**.

**Viewports:** 1440 and 390. Screenshots: `bt01r3/r042-stars_below_Mythic_20_Mythic_10.png`, `bt01r3/r042-prefs-first-stars-below-1440.png`, `…-390.png`.

**Observed** (`bt01r3/r042-order.json`, `bt01r3/r042-control.json`):
- One `POST /catalog/games/mobile-legends/estimate` is sent with `from_units: "20"`, `to_units: "10"`.
- The live summary shows "Estimate USD 5.20" in champagne; at 390 the bottom bar shows it too.
- The climb sentence is gone, Continue does not advance, and "Choose a target above your current rank." appears. Those two parts of the round-2 fix work.

**Why it fails:**
- B's §8 states that a lower goal "sends no validate or estimate request, clears any estimate".
- The pre-step's intent is that a goal below the current rank is never priced.
- A champagne price for a downward climb is money shown for a service that cannot be bought.

**Required fix:**
- Apply `climbsBelow()` as a guard on the live estimate path itself (the debounced estimate effect), not only on the Continue handler and `climbWords`.
- When it is true, send no estimate request and clear the displayed estimate in the summary and the bottom bar.
- Add a test with the required preferences filled, since that is the condition that triggers the request.

**Acceptance:** with the required preferences filled, Mythic ★20 → ★10 makes no `/estimate` or `/validate` request after the target stars change, and no "USD" figure appears in the summary or the bottom bar at 1440 and 390. Raising the target to ★21 brings an estimate back.

### F-1 · R-007: `/booster/calendar` jumps when its data arrives; `/account` sits on the threshold

**Repro, `/booster/calendar`:**
1. Sign in as the booster (`/api/v1/__review/signin?as=booster` on 5303).
2. Set `/api/v1/__review/scenario?name=slow&ms=3000`.
3. Open `/booster/calendar`.

**Measured (three runs per width, `bt02/bt02-r007-repeat.json`):**

| Width | CLS per run |
|---|---|
| 768 | 0.53, 0.11, 0.53 |
| 1024 | 0.35, 0.12, 0.35 |
| 1440 | 0.32, 0.09, 0.32 |

- The shift sources are a `SECTION` and its `.catalog-actions`, moving from y = 487 (768) or 437–442 (1024, 1440) to 0, about 3.5 s after the skeleton appears.
- Screenshots: `bt02/bt02-r007-repeat_booster_calendar-768-loading.png` (three short skeleton cards) and `…-768-loaded.png` (one tall "Upcoming sessions" panel holding taller cards).
- The skeleton doesn't match the loaded layout, and a second section is rendered and then moved.
- B's route list omitted the calendar, but the plan's acceptance covers `/booster/*`.

**Repro, `/account`:** sign in as Maya, set `slow&ms=3000`, open `/account` at 768 or 1024.
- Three runs each give 0.0478 at 768 and 0.0457 at 1024. B measured 0.0556.
- Almost all of it is one shift: `.overview-help` ("Questions about an order? Message PLAYORA") moves from y = 533 (768) or 487 (1024) when the main column fills.

**My judgement of the residual:** not acceptable as is.
- The value straddles the threshold between machines (0.046–0.056).
- It comes from a single avoidable jump of a visible block, not from accumulated noise.

**Required fix:**
1. **Calendar:** render the skeleton in the loaded structure: the "Upcoming sessions" panel, with skeleton cards at the real card height. Render nothing below it until the agenda answers, the same way B already holds back booster Today.
2. **`/account`:** render `.overview-help` together with the main column, as B did for the side panels, or reserve its final position.
3. Add `/booster/calendar`, `/booster/earnings` and `/booster/notifications` to the R-007 probe.

**Acceptance:** CLS < 0.05 on `/booster/calendar` and `/account` at 768, 1024 and 1440 under `slow&ms=3000`, in three consecutive runs each.

### F-2 · R-010: the admin portal's primary button label is off-centre

**Repro:**
1. Open `http://taste.localhost:5302/admin/login`.
2. Look at "Send verification code".
3. Complete the email step with `admin@playora.test` / `000000` and look at "Verify".

**Viewports:** all four. Screenshots: `bt02/bt02-signin-_admin_login-1440-empty-submit.png`, `bt02/bt02-signin-_admin_login-1440-step3.png`, `bt02/bt02-signin-primary-5302-1440.png`.

**Measured:**
- The visible label sits about 50 px left of the button's centre.
- The same component on `/booster/login` and `/login` is centred.

**Cause:**
- `.admin-app .button { display: inline-flex }` (`app/admin/shell.css:815`, `features` layer) beats `.ui-button.ui-button { display: inline-grid }` (`legacy` layer).
- As a result, the hidden "Please wait…" label sits *beside* the visible one instead of on the same grid cell.
- The rule predates BT-02 (it exists at `427ba50f`). It is now conspicuous because the rebuilt card makes the primary full width.
- It affects every admin `ui-button` that has a busy label.

**Required fix:** keep the grid stacking in the admin app. Either add `.admin-app .ui-button.ui-button { display: inline-grid; }` in the same layer, or exclude `.ui-button` from the `shell.css` rule.

**Acceptance:** on `/admin/login` (both steps) and one admin form button, the centre of the visible label is within 1 px of the button's centre.

### F-3 · R-012: "Enable authenticator" is not the jade primary

**Repro:**
1. Sign in as `new` (`/api/v1/__review/signin?as=new` on 5301).
2. Open `/account/security` and press "Set up authenticator".
3. Type `000000` into "Six-digit authenticator code".

**Viewports:** 1440 and 390. Screenshots: `bt02/bt02-r012-new-1440-6fresh.png`, `bt02/bt02-r012-dialog-390-6digits.png`, `bt02/bt02-r012-dialog-1440-3digits.png`.

**Measured** (`bt02/bt02-r012.json`): `data-variant="primary"`, but:
- background `rgba(0,0,0,0)`;
- border `rgb(107,139,121)`;
- text `--text`.

It renders as a grey outlined button, at 0.45 opacity before six digits and at full opacity after.

**What passes:**
- full width (510 / 358 px);
- 48 px tall;
- still pressable;
- Enter with three digits shows "Enter the complete verification code using numbers only." and sends no verify request;
- Enter with six digits submits and opens "Save your recovery codes";
- "Cancel setup" is a muted text button centred under the primary;
- the dialog radius is 16 px at 1440 and 0 at 390 (full screen).

**Cause:**
- The legacy rule `.experience .identity-session-action .button { background: 0 0; border: 1px solid var(--line-control) }` reaches the button, because the dialog is rendered inside the `.identity-session-action` setup container.
- `.mfa-enable .ui-button[type="submit"]` sets only size, not colour.

**Required fix:**
- give `.mfa-enable .ui-button[type="submit"]` the primary fill (`background: var(--action)`, `color: var(--on-action)`, transparent border), and its jade hover;
- or exclude `.mfa-dialog` from the legacy session-action rule.

Keep the 0.45 opacity while the input is `:invalid`.

**Acceptance:** with six digits, the button's computed background is jade and the label passes 4.5:1 on it. With fewer digits, the same jade at 0.45 opacity.

### F-4 · R-013: a standing "Refresh sessions" button on booster pages

**Repro:** sign in as the booster, then open `/booster` (the "Your next session" panel) and `/booster/calendar` (the "Upcoming sessions" panel).

**Viewports:** all four. Screenshots: `bt02/bt02-r013-booster-refresh-sessions_booster-1440.png`, `…_booster_calendar-1440.png`, and the 390 versions.

**Measured:** a visible 161 × 44 px `button compact secondary` labelled "Refresh sessions".
- The register lists "booster sessions/queue/earnings" under R-013.
- B's report says the booster calendar's standing Refresh was removed.
- These are booster-owned pages, not staff queues, so the 16 px icon exception doesn't apply.

**Required fix:**
- remove both buttons;
- wire `useRefreshOnReturn` to the sessions list;
- keep "Try again" for a failed read only.

**Acceptance:** no button or link naming "refresh" on any `/booster/*` page outside an error state.

### F-5 · R-030: the hero pictures and the rank emblems show the browser's broken-image icon on failure

**Repro:**
1. Block image requests (Playwright `context.route(/\.(avif|webp|png|jpe?g)/, abort)`, sparing `/brand/`), with Static tier (`localStorage playora.scenes = "off"`).
2. Open `/`, `/games/mobile-legends` and `/games/mobile-legends/boosting`.

**Viewport:** 1440. Screenshots: `bt02/bt02-r030-aborted_.png` (home hero), `bt02/bt02-r030-aborted_games_mobile_legends.png` (hub hero), `bt02/bt02-r030-aborted_games_mobile_legends_boosting.png` (ladder emblem "Warrior III").

**Measured:**
- Visible `<img>` elements with `complete && naturalWidth === 0`:
  - home: `hero-mlbb-768.avif` and five `story-*.avif`;
  - hub: `hub-mlbb-1200.avif`;
  - boosting: six `ranks-176-v1.webp`.
- Each draws the broken-image icon in its corner, inside a hairline aperture.
- By contrast, the four hub service cards (`LoadingImage`) hide correctly: `hiddenFailed: 4` with clean empty frames.

Under normal loading there are no broken images and every visible picture has a `src`. The home story images still use `data-srcset` with no `src`, but they sit at opacity 0 until their chapter is active. They go with BT-05, so I don't count them here.

**Required fix:** apply the same failure handling to every content picture outside `LoadingImage`:
- the home hero key art;
- the hub hero;
- `RankEmblem` and the ladder preview.

Either route them through `LoadingImage` or add the same `onError` → `data-failed` → `visibility: hidden` on the image, with the aperture keeping its size. For rank emblems, the textual rank name already stays, which is the right fallback.

**Acceptance:** repeat the repro. No visible `img` with `naturalWidth === 0` on `/`, `/games/mobile-legends`, `/games/mobile-legends/boosting` or `/games/mobile-legends/accounts`, and no broken-image icon in the screenshots.

## Passes, with evidence

**R-008:**
- At 390, 768 and 1440, Maya's chip reads "USD 65.61" with a 6 px champagne dot.
- Accessible name: "Wallet, cash USD 65.61, spending credit USD 10.00".
- The popover lists Cash 65.61, Credit "Can't be withdrawn" 10.00 and Held 30.00. The wallet page shows Available cash 65.61 and the USD 10.00 spending credit.
- The booster's chip behaves the same way (USD 125.00 plus the dot; credit 3.08 in the popover).

**R-009:**
- *Staff authenticator step, driven for real on admin and booster at 1440 and 390:*
  - focus lands in "Authenticator or recovery code" (`autocomplete="one-time-code"`, `inputmode="numeric"`);
  - "Verify" is the only jade control;
  - "Not you? Sign out" is a text link under the form;
  - the "Google sign-in is unavailable" note is gone after the email step;
  - Tab order is Verify → "Can't use your authenticator?" → Sign out → website link, each with a visible ring.
- *Script focus:* after mouse or keyboard navigation in the customer and booster workspaces, the h1 receives focus with no outline and no shadow, even when `:focus-visible` matches.

**R-010** (apart from F-2):
- No art on any of the three portals. The only images are the wordmark logos.
- One card, 400 px wide (358 px at 390), radius 16, top-aligned.
- DOM order: wordmark → h1 → staff label → email → terms → primary → "Lost access to your email?".
- An empty submit moves the primary by 0 px in document position. The −32 px and −5 px values in my first run came from the page scrolling to the focused field.

**R-011:** an empty submit shows one inline message ("Enter your email address." / "Enter your work email."), with no summary, and focus moves to the field. This holds on all three portals at four widths.

**R-015:**
- `/booster/wallet`: only the h1 "Your earnings wallet".
- `/account/wallet`: h1 "Wallet", then the credit h3.
- `/admin`: h1 "Overview", with no "Operations overview" h2.

**R-016:**
- `/notifications`, `/booster/notifications` and `/admin/notifications`: each row is a single link with no underline, 56 px tall (74 px at 390).
- Rows sit in one panel (1 px border, radius 12) with a `--surface-2` hover.
- Unread rows carry an 8 px jade dot and ", unread" in the accessible name.
- The time is right-aligned (16 px inset): relative under 24 h with the absolute time in `title`, absolute after that.
- There is one "Mark all read" and no per-row "Mark read".

**R-017:**
- *`/orders` under `empty`*, at 390, 768 and 1440:
  - no search and no filters;
  - a centred 360 px block (358 px at 390) with a 40 px icon;
  - the text "No orders yet / Your boosts, purchases and accounts will appear here." and a secondary "Browse Mobile Legends".
- *Under `error`* (`/orders`, `/account/wallet`, `/account`, `/support`):
  - a rose message with a secondary "Try again";
  - "Top up" and "Withdraw" are secondary;
  - no "unavailable" code text appears.

**R-026:**
- Changing the hash on `/` (`#story-boost`, `#story-shop`, `#home-buying`, `#faq`, then back) makes no wallet or session request, at 1440 or 390, over two runs.
- Hash changes on `/account` make no requests at all.
- Anchored targets land below the 65 px sticky header (`#story-boost` at 88 px with `scroll-margin-top: 16px`).

**R-013, the passing part:**
- *Customer pages:* `/orders`, `/account/wallet`, `/notifications`, `/support`, `/sell` and `/account` have no refresh control and no staleness line.
- *Refetch on return:* after 31 s on `/orders`, a focus event triggers exactly one `/orders` refetch.
- *Staff queues* (`/admin/orders`, `/admin/support` and the visible finance queue):
  - a 36 × 36 button named and tooltipped "Refresh", with a 16 px icon;
  - beside it, "Updated just now" at 13 px in `--text-3`, with `title` and `aria-label` "Updated 16 Nov, 01:13".

**Reduced motion:** under `reducedMotion: reduce` on `/orders` with the slow scenario, `document.getAnimations()` is empty while the skeleton shows. Without the preference, only the header edge animates.

## Notes (not failures)

1. **R-017, `/support` under `error`.** Search and Filters stay visible beside the error block. The spec's "no controls before there is a record" names `/orders`, but the same rule should apply here.
2. **R-010, wordmark twice.** The sign-in pages show the header logo and the card's "PLAYORA" wordmark, about 200 px apart. With the header present, the card's wordmark could go. That needs the owner's copy and brand review; not blocking.
3. **R-010, terms checkbox.** B's report says it is a 24 px box; I measure 20 px in a 44 px row. The spec doesn't fix the box size, and the row already gives a 44 px target.
4. **R-009, admin route focus.** After navigating inside admin, focus stays on `body`; the customer and booster workspaces move it to the h1. There is no ring problem either way, but admin route changes are silent to screen-reader users. This belongs with BT-09's staff shell.
5. **R-016, booster Today.** The first agenda item still renders a list bullet ("• Mobile Legends") (`bt02/bt02-r013-booster-refresh-sessions_booster-1440.png`). R-094 rebuilds that block.
6. **R-026, home figures.** `/site/figures` is re-read after some hash changes on `/`, as B notes; BT-05 owns it.

## One line per item

- BT-01 R-005: PASS
- BT-01 R-042 interim: FAIL (revised: with the required preferences filled, ★20 → ★10 still sends `/estimate` and shows USD 5.20; guard the live estimate path with `climbsBelow()`)
- BT-01 regressions (R-002 / 003 / 004 / 006 / 014): PASS
- R-007: FAIL (`/booster/calendar` CLS 0.09–0.53 at 768 / 1024 / 1440; `/account` residual 0.046–0.056 from one `.overview-help` jump, not accepted)
- R-008: PASS
- R-009: PASS (authenticator step checked live on admin and booster)
- R-010: FAIL (admin primary labels about 50 px off-centre: `.admin-app .button { display: inline-flex }` overrides the `ui-button` grid)
- R-011: PASS
- R-012: FAIL ("Enable authenticator" renders grey-outlined, never jade, via the legacy `.identity-session-action .button` rule)
- R-013: FAIL (standing "Refresh sessions" on `/booster` and `/booster/calendar`)
- R-015: PASS
- R-016: PASS
- R-017: PASS (note: `/support` error keeps Search and Filters)
- R-026: PASS
- R-030: FAIL (broken-image icon on the home hero, hub hero and ladder rank emblems when images fail)
