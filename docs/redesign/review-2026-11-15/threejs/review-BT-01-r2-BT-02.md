# threejs: re-check of BT-01 round 2 and BT-02 (16 November 2026)

Reviewer: threejs. Build: the current build on `threejs.localhost:5301–5303`. Checked against `register.md` §5 final specs, `owner-answers.md` (D1), `implementation-plan.md` BT-01/BT-02 acceptance and `environment.md` §1. Evidence: live checks in the built-in browser (1440, 1024, 390; my pane was throttled, so no live timing claims), my own headless Chromium CLS probe (`screenshots/bt02/cls-probe.mjs`; CLS needs no GPU), the implementer reports and logs.

**Verdict: BT-01 round 2 PASS on all five fixes. BT-02: 10 PASS, 2 FAIL (R-007, R-012).** One evidence note on the step-12 comparison.

## 1. BT-01 round 2

| Fix | Result | Evidence |
|---|---|---|
| R-042 interim with stars | **PASS** | Live, 1440: current Mythic ★20, target Mythic ★10, then Continue. Summary names no climb; URL step unchanged; zero `estimate` / `validate` / `discount` requests (fetch wrapped); message "Choose a target above your current rank." |
| R-005 links | **PASS** | B's link script on `/booster/wallet`, `/booster/earnings`, `/account/wallet`, `/account`; the legacy `.identity-page a` rule is narrowed to classed links. Not re-run by me. |
| R-004 mark slot | **PASS** | B's measurement: every status word starts 22 px from the pill edge; mark box 14 px with the 8 px dot centred. Matches my round-1 reading (icon instead of dot). |
| Dialog radii (R-003) | **PASS** | Live: the authenticator setup dialog is 16 px. Filter dialog per B (16 / side sheet / bottom sheet / 0 below 480). |
| R-006 forecast range | **PASS** | Live `/orders/…0004/progress`: "Estimated start window: Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13 GMT+7"; "Estimated finish window: Thu 19 Nov, 08:29–15:09 GMT+7". The zone appears once, at the end, because my viewer zone differs. |

## 2. BT-02

| R | Result | Evidence and notes |
|---|---|---|
| **R-007** loading shell | **FAIL** | See §3. Two shifts recur on every workspace page; on `/account` a visible line is removed after load. CLS sits at the threshold (0.0478 on my host, 0.0556 on B's). |
| R-008 wallet chip | **PASS** | Live 390 (Maya): chip text "USD 65.61", credit dot; accessible name "Wallet, cash USD 65.61, spending credit USD 10.00". Popover per B. |
| R-009 focus and authenticator step | **PASS** (checked in the browser, real `/admin/login`) | `admin@playora.test`, email code 000000, then the authenticator step at 1024: focus lands in the "Authenticator or recovery code" field (`autocomplete="one-time-code"`, `inputmode="numeric"`) with a visible jade focus ring; "Verify" is the only filled button; "Can't use your authenticator?" is a disclosure; "Not you? Sign out" is a text link. Code 000000 + Enter signs in to `/admin`. The Google notice shows only on the first step. Script-focused headings draw no ring (the dialog h2 `tabindex="-1"` had none). |
| R-010 sign-in pages | **PASS** | `/admin/login` at 1024: one 400 px card, no art, order wordmark → h1 → staff label → email → terms (label-wrapped, accessible name "I accept the account terms.") → "Send verification code" → Google note → "Lost access to your email?". The submit's busy text is hidden and `aria-hidden`. Note: the reserved error line plus spacing leaves about 60 px of empty space between the email field and the terms row at 1024 (`screenshots/bt02/r010-admin-login-1024.jpg`); taste and impeccable may want it tighter, but it is the reserved space that keeps the button still (R-011), so not a fail. |
| R-011 single error | **PASS** | B's captures on all three portals: one inline message, button moves 0 px. Not re-run. |
| **R-012** authenticator setup dialog | **FAIL** | See §4. "Enable authenticator" renders as an outlined secondary button, not the primary. |
| R-013 refresh | **PASS** | Live `/orders` at 390: no refresh control in `main`. Staff icon and "Updated …" per B on admin orders, support and finance queues (PR-4 format). |
| R-015 duplicate titles | **PASS** | B's heading lists. Not re-run. |
| R-016 activity rows | **PASS** | B's evidence (whole-row links, dot, one "Mark all read"). Not re-run. |
| R-017 empty and error | **PASS** | B's captures under `empty` and `error`. Not re-run. |
| R-026 hash links | **PASS** | B: zero wallet or session requests on a same-page hash change (eight before). Home's own `/site/figures` re-read is left to BT-05, which is right. |
| R-030 failed pictures | **PASS** | B: failed pictures hidden in their reserved box; no broken glyph in 52 captures. |
| Scene and money checks | **PASS** | `10-lifecycle.log`: PASS; `/terms` requested no scene chunk; hub and home hold the same 3 textures, 2 geometries and 2 programs in every round; after keep-alive 0 canvases, 5 contexts created and 5 released. `11-money.log`: 0 changed frames after the payment text at 1024 and 1440, 0 after a target change. Liveness recorded before and after. See the evidence note in §5. |

## 3. R-007 FAIL: what moves, and the fix

**Repro.** Headless Chromium (no GPU needed for CLS), `threejs.localhost:5301`, signed in as Maya (`/api/v1/__review/signin?as=maya`), scenario `slow&ms=3000`, a `PerformanceObserver` for `layout-shift` from navigation start, 9 s after `load`, three runs per case. Results, identical across runs:

| Route | 768×1024 | 1024×768 | 1440×900 |
|---|---|---|---|
| `/account` | **0.0478** | **0.0457** | 0.0251 |
| `/orders` | 0.0075 | 0.0054 | 0.0026 |
| `/account/wallet` | 0.0075 | 0.0054 | 0.0026 |

(B measured 0.0556 at 768 on its own host; the difference is environment, the causes are the same.)

The shifts and their sources (`layout-shift` entry sources):
1. **`/account`: `P.overview-help` ("Questions about an order or a sale? Message PLAYORA") is shown during loading at y ≈ 490–533 and removed when the data arrives** (rect 720×44 → 0×0): 0.040 at 768 and 1024, 0.022 at 1440. A line that is visible in the loading state and then disappears is exactly what R-007 forbids ("skeletons at final heights; nothing shown early is pushed down or removed").
2. **Header actions widen by 250 px when the wallet chips arrive** (`DIV.header-actions` 92–135 px → 342–385 px, x moves left by 250 px), on every workspace page at every width: 0.002–0.005. "Help" visibly jumps left. The pending state reserves only the 32 px avatar circle, not the chip area.
3. **At 768 the workspace nav links shift 28 px** when the "Messages 3" count appears (`A.workspace-nav-link` x 257 → 285 and 494 → 550): 0.0014.

**Required fix.**
- Render `.overview-help` only in the final layout, in its final position, never in the loading state; or keep it in the loading state at its final position so it does not move or vanish.
- In `data-session="pending"`, give the header actions their final width: a chip skeleton with the chip's `min-inline-size` (the measured 250 px, or the chip's own min width) beside the avatar circle, so the arriving chips replace the skeleton in place.
- Reserve the nav count slot: a fixed-width badge box (`min-inline-size` for two digits, `visibility: hidden` when empty) on links that can carry a count.

**Acceptance for the fix:** under `slow&ms=3000`, `/account` CLS ≤ 0.01 at 768, 1024 and 1440 (the other workspace routes already measure ≤ 0.0079), with no `layout-shift` source in the header or nav.

## 4. R-012 FAIL: the primary is drawn as a secondary

**Repro.** Live, 1024×768, `threejs.localhost:5301`, signed in as Maya, `/account/security` → "Set up authenticator". The dialog's submit "Enable authenticator" has `data-variant="primary"`, is full width (510 px) and 48 px tall, and is at 45% opacity while the code is incomplete, as specified. But its computed style is `background: transparent`, `border-color: rgb(107,139,121)`, `color: rgb(238,243,236)`: an outlined secondary button, with six digits entered or not. Screenshot: `screenshots/bt02/r012-enable-authenticator-outlined-1024.jpg` (the outlined "Enable authenticator" above the muted "Cancel setup").

**Cause.** The enable form is `<form class="identity-session-action">` (ancestors: `FORM.identity-session-action` → `DIV.mfa-enable` → `DIALOG.mfa-dialog`), and `app/ui/controls.css` (about line 346) turns every primary inside `.identity-session-action` into an outlined button:
`body.storefront-app :is(.identity-session-action, …) .button:is(:not([data-variant]), [data-variant="primary"]) { --button-bg: transparent; --button-fg: var(--text); --button-border: var(--line-control); … }`.

**Required fix.** Remove `identity-session-action` from the MFA enable form (it is not a session action), or exclude it in that rule with `:not(.mfa-enable *)`. Then check that "Enable authenticator" computes to the jade primary (`--action` background, `--on-action` text), at 45% while incomplete and 100% at six digits, and that "Cancel setup" stays the muted text button. Check the same dialog on `/admin/account/security` and `/booster/account/security` for an account without an authenticator. The admin account in the fixture is already enrolled, so I could not open it there.

## 5. Evidence note on step 12 (not an item failure)

`BT-02-B.md` §4 says transfer is unchanged against BT-01 (±0 KB). That holds for every row except **tablet1024, `/`, warm: full-scroll +122 KB** (604 → 726 KB). The difference is a **tier change in the middle of that run**: in BT-01 the interaction phase loaded the Full-tier story (`scene-story.js`, climb and handoff layers, `ranks-128-tokens.webp`). In BT-02 it loaded the **Static or Light story posters** (`story-*-768.avif`) and the Light hero layers (`main-1280-*.avif`) instead, while `scenes` still records `tier: "full"`, `live: "hero"` and no downgrade. So the page fell back during that run without being recorded. Nothing in BT-02 targets home, the story goes in BT-05, and there is no visual regression to judge. But the comparison claim is wrong for that row, and an unrecorded tier fall-back in a measurement is the kind of thing that hides real problems. **Required before BT-02 closes on performance:**
- re-run that one row (tablet1024 `/` warm) to see whether the fall-back repeats;
- if it does, record the cause (a runtime downgrade from a long task or a carried session cap);
- correct the "±0 KB" statement either way.

## One line per item

- BT-01 r2 R-042 stars: PASS
- BT-01 r2 R-005: PASS
- BT-01 r2 R-004 mark slot: PASS
- BT-01 r2 dialog radii: PASS
- BT-01 r2 R-006 forecast: PASS
- R-007: FAIL (help line removed after load; header actions widen 250 px; nav count shifts 28 px)
- R-008: PASS
- R-009: PASS (browser-checked on the real admin sign-in)
- R-010: PASS
- R-011: PASS
- R-012: FAIL (Enable authenticator drawn outlined by the `.identity-session-action` rule)
- R-013: PASS
- R-015: PASS
- R-016: PASS
- R-017: PASS
- R-026: PASS
- R-030: PASS
- Scene and money checks: PASS (re-run tablet1024 home warm; see §5)
