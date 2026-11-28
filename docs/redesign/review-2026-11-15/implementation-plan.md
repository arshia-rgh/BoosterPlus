# PLAYORA design rebuild: implementation plan

Draft, 15 November 2026. Based on the final review register at `main` `427ba50f`. Updated the same day with the owner's answers. Nothing in this plan has been implemented, built, tested or committed.

**Sources** (all in this folder): `register.md` (96 merged items, R-001 to R-096: 87 agreed, 9 with owner decisions), `owner-decisions.md` (D1–D13), `owner-answers.md` (the owner's answers to D1–D13, assets 1–8 and OA-1 to OA-4; it overrides any default in this plan), `assets.md` (asset requests 1–8; this plan uses that file's numbering, not the numbering in `register.md` §8.12), `environment.md` §1 (rules that still hold). A spec pointer such as "R-041" means the **final agreed spec** line of that item in `register.md` §5. Where an item was agreed at round 0, the pointer means its "Spec summary" line. Implementers read the item in the register and do not work from the one-line summaries here.

**Conventions.** "A" is the 3D and motion implementer. "B" is the frontend implementer. Paths are relative to `frontend/` unless they start with `docs/`. "BT-nn" is a batch. "OA-n" is an owner approval this plan needs that is not one of D1–D13 (see §7.3). "P-n" is a plan question (§9.1) and "PR-n" a reconciliation point (§9.2) for the reviewers' final AGREE round.

---

## 1. Goal and scope

**Goal.** Rebuild the PLAYORA storefront, admin and booster interfaces to the agreed redesign in `register.md`. The identity evolves (`register.md` §4.7). It keeps the green-black ground `#06110D`, uses jade only for actions and selection and champagne only for money, and keeps Playora Sans and Geist Mono. Imagery is product material only, with no generated scenery. Motion uses one curve, with nothing scroll-linked and no loops. Status is shown as a word plus a dot. The centre of the rebuild is one 2D-first **Rank Ladder**. It replaces the painted Climb stage in the configurator and is reused on the home hero, the package page and the boosting list. It also leads a home page that no longer has the WebGL scroll story. 3D survives only as optional endpoint medallions on the Full tier, and only if the owner approves them after a side-by-side with the flat ladder (OA-2). The rebuild is done when all five reviewers and both implementers AGREE on every batch (§5).

**Scope.** In scope is frontend code only: `frontend/app/**`, `frontend/admin-app/**`, `frontend/booster-app/**`, their CSS, frontend tests and the three scene check scripts, retargeted as approved under OA-1 (numeric limits unchanged). The rebuild covers every one of the 96 R items (§8). Out of scope:
- backend, schema and API changes (needs-backend parts are listed in §6.1 and not scheduled);
- changes to purchase, payment, wallet, refund, authentication or privacy behaviour;
- producing assets: the owner's own agent produces approved files, the parent checks them, and implementers only swap them in (§7.2);
- copy decisions reserved for the owner's copy review;
- commits, pushes, deployments and live tests;
- raising any budget threshold.

Money and order-status values always come from real application data. Accessibility (keyboard use, visible focus, contrast, screen-reader names, reduced motion) is an acceptance criterion in every batch, not a later pass. Untracked files and earlier experiments are preserved (§2.3).

---

## 2. File ownership map

### 2.1 Implementer A: 3D and motion (threejs skills plus impeccable)

| Path or glob | Notes |
|---|---|
| `app/scenes/**` | Scene engine, gate, stage, posters, preference control, all scene modules and their tests. |
| `app/catalog/ascent-slot.tsx`, `app/catalog/ascent-stage.tsx` | Existing Climb scene loader and stage (retired in BT-10). |
| `app/catalog/medallion-slot.tsx` (new) | The optional endpoint-medallion slot (interface I-1). |
| `app/orders/moment-slot.tsx`, `app/orders/moment-wiring.tsx`, `app/orders/moment-signals.ts` | The order moment loader, the played flag and the moment state (interface I-5). |
| `app/ui/motion.ts`, `app/home/motion.ts`, `app/ui/foundation.tsx` | Motion preference, first-view hook, `MotionRoot` (`html[data-motion]`). `FoundationHead` (font preload) is in the same file; B requests any change to it through the handoff log. |
| Motion-only CSS: `app/ui/motion.css` (new) and every `*.motion.css` (new, beside the component it animates) | Authored moments only: ladder fill, step-track fill, check mark, medallion swap, and their reduced-motion rules. |
| `scripts/check-scene-budget.mjs`, `scripts/check-scene-lifecycle.mjs`, `scripts/check-scene-money.mjs`, `scripts/measure-scenes.mjs`, `scripts/render-scene-posters.mjs`, `scripts/build-token-atlas.mjs` | Numeric thresholds are frozen. The structural retargeting approved under OA-1 is A's work, scheduled in BT-05 and BT-10a (§4, note 3). |
| `public/artwork/scenes/**`, `preview-public/**` | Scene assets. Files stay on disk (§2.3). |

### 2.2 Implementer B: frontend (impeccable plus ui-ux-pro-max)

Everything not listed in §2.1 or §2.3, including:
- `app/**`, `admin-app/**` and `booster-app/**` outside §2.1;
- `app/ui/tokens.css` and every other non-motion stylesheet;
- `app/root.tsx`, `vite.config.ts` and `package.json`;
- `scripts/check-home-budget.mjs` and `scripts/check-experience-budget.mjs` (thresholds frozen);
- `tests/**` and every `*.test.ts(x)` beside B's files.

B may write ordinary hover and focus transitions in its own CSS, but only with the motion tokens (I-3). B writes no authored-moment animation.

### 2.3 Frozen: nobody edits

- `app/preview3d/**`, `app/home/world-depth/**`, `app/home/cameo/**` and `app/home/README.motion.md` (earlier experiments).
- `docs/redesign/prompts/` (untracked).
- The reviewer folders under `docs/redesign/review-2026-11-15/` (implementers write only their handoff log, §2.6).
- Every retired file. Retired modules, paintings, posters and depth maps are **unimported, not deleted**. A deletion list goes to the owner after the final AGREE.

### 2.4 Shared files with a single owner

| File | Owner | What the other implementer needs |
|---|---|---|
| `app/root.tsx` | B | A: loader thunks for the medallion slot and order moments (I-1, I-5), and removal of the footer `ScenePreferenceControl` slot (BT-10). |
| `app/ui/tokens.css` | B | A: the motion tokens (I-3). The stylelint design rule requires durations to come from tokens. |
| `app/ui/site-chrome.tsx` | B | A: removal of the "Animated scenes" footer control (BT-10). |
| `app/identity/display-preferences.tsx` | B | A: the motion setting hook (I-4). B renders the control. |
| `app/catalog/rank-goal-fields.tsx`, `app/catalog/dynamic-form.tsx`, `app/catalog/ascent-ends.ts` | B | A: none after BT-03 (they stop rendering `AscentSlot`). |
| `app/orders/customer-workspace.tsx`, `app/orders/detail.tsx`, `app/experience/order-progress.tsx` | B | A: the moment attributes (I-5). |
| `app/home/page.tsx`, `app/home/story.tsx`, `app/catalog/game-shell.tsx`, `app/shop/detail-intro.tsx` | B | A: none. B removes the `Stage`, poster and `ItemStage` imports. A retires the modules in BT-10. |
| `app/scenes/types.ts` (imported by `app/home/climb-families.ts`) | A | B: any type change goes through the handoff log. |

### 2.5 Interfaces between A and B

These are fixed when the batch that introduces them starts. They change only through a handoff-log entry that both implementers accept.

- **I-1 Ladder ↔ medallions.**
  - B's `RankLadder` (`app/catalog/rank-ladder.tsx`, new) renders each endpoint as `<span class="rank-ladder-endpoint" data-endpoint="current|goal" data-family data-division data-stars>`, with the 2D emblem inside and a fixed box size from CSS custom properties.
  - Inside that box it renders `<MedallionSlot endpoint family box />` (A).
  - The slot renders nothing in the admin and booster builds (null context, like `AscentStageContext`), below the Full tier, under the device reduced-motion setting, and when the Preferences motion setting is "Reduce motion" (`html[data-motion="reduce"]`) (threejs C-7). In normal builds it also renders nothing until the owner approves the medallions at the side-by-side (OA-2, BT-10b); the review build is described in BT-10b.
  - The medallion never changes layout. A sets `data-medallion="ready"` on the endpoint box to hide the 2D emblem only after the canvas has drawn its first frame, and removes the attribute on context loss.
- **I-2 Ladder fill.**
  - B exposes `data-fill="initial|change|none"`, `data-ladder-state="empty|incomplete|valid|invalid"` and `--ladder-from` / `--ladder-to` (stop indices) on the ladder root.
  - A provides `useFirstView(ref)` in `app/ui/motion.ts`, which B calls, and `app/catalog/rank-ladder.motion.css` (600 ms first fill, 320 ms changes, instant under reduced motion).
- **I-3 Motion tokens.** A specifies the tokens and B writes them into `tokens.css`:
  - `--ease-out: cubic-bezier(0.16,1,0.3,1)`;
  - `--dur-hover: 140ms`, within the agreed 120–160 ms;
  - `--dur-value: 320ms`;
  - `--dur-fill: 600ms`.

  All of them zero under `prefers-reduced-motion` and `html[data-motion="reduce"]`. Existing duration tokens stay until their consumers migrate.
- **I-4 Motion setting.** A exports `useMotionSetting()` and `setMotionSetting()` from `app/ui/motion.ts`, and `MotionRoot` applies `html[data-motion]`. B renders the control on `/account/preferences` and `/booster/account/preferences`. The label goes to the copy review.
- **I-5 Order moments.**
  - B renders the status-card step track with `data-step`, `data-state="done|current|todo"` and, for a boost, the order's read-only `RankLadder`.
  - A's `useOrderMoment(detail, receipts)` returns `{ kind: "payment"|"completed"|null, play, ref }`. The existing `receiptPaid` server-confirmation gate is kept.
  - B sets `data-moment-play` when `play` is true. A's `*.motion.css` animates it, and A writes the played flag only after the R-078 visibility rule is met.
  - The payment fill (320 ms, amount static) applies to every order kind. `kind: "completed"` is returned only for boosts (D9): on **completion**, shop and account orders get a plain status change with a still check mark and no fill (unslop 1). The check mark appears with no motion of its own (D8).
- **I-6 Footer and root.** A retires `app/scenes/preference.tsx`. In the same batch, B removes the slot from `site-chrome.tsx` and `root.tsx`.

### 2.6 Handoff rule

1. Every file has exactly one owner (§2.1–§2.4). A non-owner never edits it.
2. A request for a change in the other implementer's file goes into `docs/redesign/review-2026-11-15/implementation/handoffs.md`. Each entry gives the batch, the file, the exact change, the reason and the interface (I-n) it touches. The owner applies the change in the same batch, or answers why not.
3. A batch is ready for review only when every handoff entry for it is applied or refused with a reason, and both implementers have signed its interface checklist.
4. Neither implementer works around a rule in `environment.md` §1. A blocked design goes to the parent, who takes it to the owner.

### 2.7 Implementer coordination (one checkout, one build)

1. Both implementers work in one shared checkout and share one `frontend/build` output.
2. Only B runs `npm run build` and the full §4 check list at the end of a batch.
3. A runs typecheck, lint and Vitest on its own files (§4, "A's own checks"). A asks B through the handoff log before running a build, and runs none while B is mid-batch.
4. Neither implementer restarts the review servers on ports 5301–5304 or the fixture APIs on 8100 and 8101. Each may run its own preview server on a port in 5401–5499, against fixture 8100.
5. After a batch passes its §4 checks, B tells the parent. The parent restarts the review servers on the new build for the reviewers' re-check, and starts any separate review build (BT-10b).
6. The backend session (backend-fields) owns `backend/**`, the OpenAPI contract (`frontend/contracts/openapi.json`) and the generated contract types (`frontend/app/api/schema.d.ts`). Implementers do not touch them (§6.1).

---

## 3. Batches

Order: foundations → shared patterns → Climb (P0/P1) → configurator structure → home → games and hub → product pages → workspace, orders and wallet → staff apps → scene retirement and optional 3D. Each batch ends with the checks in §4 and the review loop in §5.

Standard acceptance for every batch, assumed in each batch below: check at the four viewports from `environment.md` §7 (1440×900 DPR 2, 1024×768, 768×1024, 390×844); check the `rich`, `empty`, `error` and `slow` scenarios where the page loads data; meet WCAG 2.2 AA:
- every interactive element reachable and operable by keyboard, with visible focus;
- text contrast ≥ 4.5:1 and UI contrast ≥ 3:1;
- unique accessible names;
- targets ≥ 24×24 px; at 390, primary actions and the bottom-bar Continue also measure ≥ 44 px tall (uxpro §1);
- reflow at 320 CSS px and 200% text without loss;
- instant motion under reduced motion;
- no horizontal page scroll;
- CLS < 0.05 on changed routes.

Money appears only in champagne, only from API data, and never animates.

**Pre-step, before BT-01 (B):** take the measurement baseline at `427ba50f` (§4, step 12), then apply the R-042 interim client fix (remove the `!checked` exemption in `below = !checked && isBelow(item)`, `app/catalog/rank-goal-fields.tsx`). This is the interim part of R-042, whose item is BT-03. Acceptance (threejs C-5, uxpro 5):
- Reproduce in this order: choose current Epic, target Mythic, then change current to Mythical Glory. The Mythic target card is now disabled (no longer exempt because it is checked), the summary does not read "From Mythical Glory to Mythic", and pressing Continue does not advance.
- Keyboard: Tab still reaches the target group, the arrow keys reach an enabled rank, and Continue does not advance (the server validation message shows).
- If the checked, disabled radio blocks keyboard entry into the group, the interim fix unchecks it instead and shows "Your goal must be above Mythical Glory" inline, so the change is never silent.

---

### BT-01 · Foundations: tokens, type, spacing, status, links, dates

**Owner:** B. A supplies the motion tokens (I-3) and reviews them.

**Items:**
- R-002: no jade rim on pictures; radius 12 and a hairline only on `--surface-1`.
- R-003: radius 8 / 12 / 16, nested radius = outer − padding, no card in a card, 4 px grid, gutters 64 / 32 / 24 / 16.
- R-004: status as a word plus an 8 px dot (amber, rose, green `#4CC38A` dot only, neutral, muted); one tinted pill only in the order-record header; jade never a status colour.
- R-005: every link is jade, or underlined in body copy.
- R-006: one date formatter, "15 Nov, 09:12"; relative time only in feeds and "Latest update".
- R-014: workspace and admin h1 at 32/600/1.15 in a 64 px header row.

**Touches:**
- `app/ui/tokens.css`, `type-scale.css`, `base.css`, `primitives.css`, `primitives/aperture.css`, `immersive-card.css`, `champagne.css`, `design-system.css`, `controls.css`, `workspace.css`;
- `app/ui/list-rows.tsx/.css` (status word and dot), `app/ui/page-header.tsx`, `app/ui/format.ts`, `app/ui/local-time.tsx`;
- `app/orders/presentation.ts` and `order-clarity-*.ts` (status word mapping only, from existing states);
- tests: `app/ui/design-rules.test.ts`, `format.test.ts`, `list-rows.test.tsx`.

**Depends on:** the pre-step.

**Blocked by:** none.

**Acceptance:**
- `--success` no longer resolves to jade. A done row shows a green dot and the word, never a green fill or text.
- `/orders`, `/support`, `/admin/orders` and `/booster/orders` show word plus dot (P-2, confirmed by all five, applies this to every list row and card). Admin tables omit the default state. There is a 14 px icon on amber and rose only.
- No picture anywhere has the jade rim (inspect `--rim-outer`: unused).
- Gutters measure 64 / 32 / 24 / 16 at the four widths.
- Every link in admin overview and booster Today is jade or underlined.
- Dates read "15 Nov, 09:12", with the year only outside the current year, never seconds, and a weekday only on session and schedule times ("Sat 15 Nov, 19:00"; impeccable C1). Relative times carry the absolute time in `title` and `aria-label`. The one named exception is the staff-queue "Updated …" line (§9.2 PR-4, closed; acceptance in BT-02). There is no hydration warning in the console.
- `/admin/*` and `/orders` h1 measures 32 px.

**Risks:**
- The root CSS budget is 9 KiB gz. New tokens must fit. Any increase needs a new owner decision; record it, never raise the limit.
- `design-rules.test.ts` encodes earlier `DESIGN.md` rules (for example "eight type tokens only"). Change such a test only where a register item replaces the rule, and record the reason. Do R-014 with a register-scoped `--fs-h1` override, not a ninth size token.
- Status words map existing states only. No state is invented or reworded beyond the register.

---

### BT-02 · Shared patterns, sign-in and security dialogs

**Owner:** B.

**Items:**
- R-007: render the workspace frame from first paint; skeletons at final heights; never "Sign in" while the session request is pending.
- R-008: wallet chip shows cash only with a credit indicator; the split appears in the popover and the wallet page.
- R-009: no ring on script focus; the authenticator step focuses the code input; "Verify" is the only primary; sign-out becomes a text link.
- R-010: one 400 px top-aligned card, no art, terms above the primary.
- R-011: an inline error only on single-field forms.
- R-012: "Enable authenticator" is the primary, full width, disabled until six digits.
- R-013: no refresh control on customer pages; staff queues get one 16 px icon plus "Updated …".
- R-015: no h2 that repeats the page title.
- R-016: one list-row pattern; the whole row is the link; unread is a dot; one "Mark all read".
- R-017: empty and error blocks; no controls before there is a record; a real request ID only.
- R-026: `scroll-margin-top` under sticky chrome; no wallet refetch on hash changes.
- R-030: native `loading="lazy"` with a reserved ratio; never a broken image.

**Touches:**
- workspace shell and header: `app/experience/customer-shell.tsx`, `app/routes/workspace.tsx`, `app/ui/loading.tsx/.css`, `app/account/header-account.tsx`, `app/wallet/balance.tsx` (`NavBalance`), `app/ui/route-focus.tsx`;
- sign-in and security: `app/identity/identity.tsx`, `sign-in-layout.tsx`, `sign-in.css`, `sign-in-gate.css`, `mfa-setup.tsx/.css`, `app/ui/consent-checkbox.tsx`, `app/ui/form-validation.tsx`;
- refresh, lists and states: `app/ui/retry-button.tsx`, `app/ui/list-rows.tsx`, `app/support/notifications.tsx`, `app/account/activity.tsx`, `app/ui/feedback.tsx`, `app/identity/api.ts` (support-code text), `app/ui/loading-image.tsx/.css`;
- titles: `app/wallet/page.tsx`, `app/wallet/booster.tsx`, `app/admin/administration.tsx`.

**Depends on:** BT-01.

**Blocked by:** none.

**Acceptance:**
- **Workspace load.** `/account`, `/orders`, `/orders/:id`, `/account/wallet`, `/support` and `/booster/*` at 1440, 1024 and 768 under `slow&ms=3000`: CLS < 0.05, the h1 does not move, the tab bar is present, and the header never shows "Sign in" while a session is pending.
- **Wallet chip.** At 390 and 768 signed in as Maya, the chip reads "USD 65.61" with a credit indicator. The popover and the wallet page show cash 65.61 and credit 10.00, from the wallet API. The accessible name still states both amounts.
- **Sign-in.** On `/login`, `/admin/login` and `/booster/login` there is no art. An empty submit shows one inline error, and the button does not move. The order is: wordmark, h1, (portal label), email, terms, primary, "Lost access to your email?". On the staff authenticator step, focus is in the code field (`autocomplete="one-time-code"`, `inputmode="numeric"`) and "Verify" is the only jade control.
- **Authenticator setup.** Disabled styling until six digits; Enter submits; "Cancel setup" is a text button under the primary.
- **Refresh.** Customer pages have no Refresh button. Data refreshes after focus and visibility change.
- **Staff refresh (unslop 3).** `/admin/orders`, `/admin/support` and the finance queues show the 16 px refresh icon with the "Updated …" line beside it, reading "Updated 2 min ago" while the data is under 1 h old and R-006's absolute format after that ("Updated 09:12", or "Updated 14 Nov, 18:40" on another day), with the absolute time in `title` and `aria-label` (§9.2 PR-4, closed). No customer page shows either.
- **Titles and lists.** There are no duplicate h1/h2 titles on `/booster/wallet`, `/account/wallet` or `/admin`. Notification rows are whole-row links with a dot for unread.
- **Empty and error.** `/orders` under `empty` shows the centred empty block with no search or filters. Under `error` there is a rose block with a secondary "Try again". "Top up" is not primary while the wallet errors. Nothing reads "send support this code: unavailable".
- **Anchors and images.** An anchored heading lands below the sticky header. Same-page hash changes make no wallet request (network panel). No `<img>` without `src` and no broken-image glyph (Static tier and headless).

**Risks:**
- **Auth.** Presentation only. The sign-in, consent and MFA calls, their order and their payloads are unchanged. "Not you? Sign out" calls the existing sign-out. Consent is still required before sending.
- **R-013, payment status.** Payment status must still update. Customer payment views (`app/payments/deposit-instructions.tsx`, `checkout.tsx`) keep their existing polling and reconciliation. A refresh control that is the only way to re-check a payment is not removed until automatic refresh covers it.
- **R-008, real fields.** Cash and credit come from the existing balance fields. Nothing is computed beyond the existing split.

---

### BT-03 · The Rank Ladder and the configurator Goal step (P0 and P1)

**Owner:**
- B: the 2D component, the picker, validation and the estimate.
- A: `rank-ladder.motion.css`, `useFirstView`, and the `MedallionSlot` stub (rendering nothing) for I-1 and I-2.

**Items:**
- R-041: one 2D ladder that is the picker; both 10-card grids removed; the "Editing" radiogroup; no drag or camera; the amber invalid stretch; fills of 600 and 320 ms; only the estimate card sticky; phone From/To sheets.
- R-042 (**P0**): keep the invalid goal; amber hatched stretch and ring; message plus one-tap fix; excluded from the estimate; Continue never advances and focuses the message.
- R-043: same or lower goal gives one inline message; below-current stops dimmed.
- R-044: Continue validates current, target and stars; focuses the first invalid group; no estimate without a valid pair; `?step=` matches the visible step.
- R-045: live estimate on Goal, 400 ms debounce, same-height "Updating…".
- R-046: only the estimate summary sticky at ≥ 1024, `top: 88px`.
- R-047 (**P0**): both ends always visible on long climbs.
- R-048: fixed emblem sizes per breakpoint.
- R-049: names, divisions and stars at both ends in HTML.
- R-050: same-family and one-step climbs never overlap.
- R-051: real keyboard controls; no pointer-only input.
- R-052: the current endpoint is never a target control.
- R-053: no repeated help text on disabled stops.
- R-054: unique names ("Current division", "Goal division", "Current stars", "Goal stars", "Raise goal division").
- R-055: star range visible from the catalog rule; an invalid value is not echoed into the summary.
- R-056: one composition, with no loading/live/poster swap.
- R-057: no camera moves.
- R-058: no painted stair.
- R-059: empty state is ten idle stops plus a prompt.

**Touches:**
- B, new: `app/catalog/rank-ladder.tsx`, `rank-ladder.css`, `rank-emblem.tsx` (2D sprite from `public/artwork/mlbb-ranks/ranks-176-v1.webp`, no scene import), `rank-sheet.tsx` (phone sheets).
- B, changed: `app/catalog/rank-goal-fields.tsx/.css` (grids out, ladder in), `rank-stage.css` (retired), `rank-units.ts`, `dynamic-form.tsx` (stop rendering `AscentSlot` and `stageEnds` use), `ascent-ends.ts`, `live-estimate.ts`, `price-estimate.tsx`, `app/experience/selection-summary.tsx/.css`, `app/catalog/configurator.css`, `app/routes/service.tsx`.
- A: `app/catalog/rank-ladder.motion.css`, `app/ui/motion.ts` (`useFirstView`), `app/catalog/medallion-slot.tsx` (stub).
- Tests: `rank-goal-fields.test.tsx`, `live-estimate.test.tsx`, `price-estimate.test.tsx`, `boost-journey.test.tsx`, new `rank-ladder.test.tsx`.

**Depends on:** BT-01, BT-02 (sheet and dialog focus patterns), the pre-step.

**Decided by the owner (`owner-answers.md`):**
- **D1:** Continue is greyed out but works. It carries `aria-disabled="true"` (never the `disabled` attribute), stays focusable and pressable, and has the reason linked by `aria-describedby`. Pressing it never advances and moves focus to the fix message. The dimmed label keeps ≥ 4.5:1 contrast.
- **D2:** stop / current / goal emblems are 56 / 72 / 80 px at ≥ 1024 and 40 / 56 / 64 px at 768, at a minimum stop pitch of 84 px on a track ≥ 760 px. The sizes are CSS custom properties `--ladder-stop`, `--ladder-current`, `--ladder-goal` and `--ladder-pitch`. Every stop has a hit area of at least 44×44 px.
- **D3:** the switch reads "Now / Goal".

**Remaining blockers:**
- **Owner decisions D14, D15 and D16** (`owner-decisions.md`): the same-family rings and label, the stars-only drawing, and the phone rank-sheet grid. Each is one switchable element until answered; everything else in BT-03, including the closed parts of §9.2 PR-1 to PR-3 and PR-6, proceeds now.
- **Asset 1** is approved pending the file: the owner's agent re-exports the current licensed set. Until it arrives, the current sprite is the placeholder (§7.2).

**Acceptance (`/games/mobile-legends/boosting/custom`, Goal step):**
- **Layout.** At 1440, 1024 and 768 there is one horizontal ladder of ten stops, Warrior to Mythical Immortal. Both endpoints show family, division and stars as text. There are no 10-card grids, no `<canvas>` and no painting (DOM check).
- **Sizes.** At 1440, stops measure 56 px, the current rank 72 px and the goal 80 px, with stops ≥ 84 px apart. At 768 they measure 40 / 56 / 64 px. Every stop has a hit area ≥ 44×44 px. At 1024–1199 the ladder spans the full content width at these sizes, in one column (§9.2 PR-1, closed).
- **Editing switch.** A visible two-option radiogroup labelled "Now / Goal" sits above the track and starts on Now. After the current rank is set it switches to Goal and announces the switch (a polite live region, checked with VoiceOver or the accessibility tree). The track names the active mode.
- **Keyboard.** Tab enters the stops. The arrow keys move, and Space or Enter selects. Each stop has a unique accessible name. Clicking or activating the current endpoint never changes the goal.
- **Invalid goal.** Current Mythical Glory, goal Mythic: the goal stays selected, with an amber 45° hatched stretch and an amber goal ring. The message reads "Your goal must be above Mythical Glory", with a "Set goal to Mythical Immortal" button that fixes it in one press. The summary and the estimate exclude the invalid goal. Continue looks greyed out (`aria-disabled="true"`) but is still in the tab order. Pressing it does not advance and focus lands on the message. A screen reader announces it as dimmed, with the reason.
- **Equal goal.** Epic V → Epic V shows "Your goal must be above Epic V" once. The stops below the current rank are dimmed with no repeated text.
- **Nothing chosen.** Continue stays on Goal and focuses "Choose your current rank". The network panel shows zero `POST …/estimate`, and the URL step is unchanged.
- **Estimate.** For a valid pair, one `POST /api/v1/catalog/games/mobile-legends/estimate` fires after about 400 ms of rest. The "Updating…" skeleton keeps the card height (CLS 0). The figure matches the API response exactly, in champagne.
- **Long climb.** Warrior III → Mythical Immortal shows both ends and all intermediate stops. Emblem sizes are identical to a one-step climb.
- **Same family (§9.2 PR-2, closed part).** Epic V → Epic I shows one 80 px emblem at the Epic stop (64 px at 768), with nothing offset along the track. Under it, a division sub-track has five 6 px ticks, 12 px apart, centred under the stop, with the ticks from V to I filled jade. The ticks are not controls. The endpoints keep the accessible names "Current: Epic V, 0 stars" and "Goal: Epic I, 3 stars". The bounding boxes of the emblem, rings, labels and sub-track are disjoint at 1440, 1024, 768 and in the phone sheet (DOM rects; taste C-2, impeccable C2, threejs C-4).
- **Same family, open parts.** The rings and label form (D14) and the stars-only drawing (D15) are owner decisions. Each is one switchable setting until answered.
- **Stars (§9.2 PR-3, closed).** The visible range comes from the catalog, in the label (for example "Stars (0–5)" for Legend), never as a placeholder alone. Current stars start empty and required: no `POST …/estimate` fires until they hold a valid value (network panel), and the waiting state reads "Add your current stars" on the Goal step and on the phone From row. Goal stars show a visible 0 by default. Typing 9 shows the error and hides the hint, and the summary and estimate never use "9 stars".
- **Empty state.** Ten idle stops with "Pick your current rank".
- **Motion.** When the Goal step opens with a restored climb (a draft or a hand-off), it fills once over 600 ms (not again after scrolling away and back); an empty Goal step has nothing to fill (taste, minor). Later changes take 320 ms. Under reduced motion both are instant. There is no motion on any price.
- **Sticky (§9.2 PR-1, closed).** From 1200, the 8/4 split returns and only the estimate summary card is sticky (`top: 88px`). At 1024–1199 the configurator is one column: the ladder spans the full content width at D2's desktop sizes, and the estimate is the R-061 64 px bottom bar (champagne tabular estimate left, the D1 Continue right, safe-area padding, `scroll-margin-bottom` on the goal card). The full summary card sits in the flow after the Goal fields, not sticky, and nothing is sticky at the top. The ladder never scrolls out of view while it is in use, because it is the picker.
- **Phone (390; §9.2 PR-6, closed part).** The From and To rows are 56 px tall and open bottom sheets of the ten ranks: focus is trapped, Escape closes the sheet and focus returns. Each sheet shows 48 px emblems, every cell is a hit area of at least 44×44 px, and the selected cell has the jade ring. A 12 px mini track shows the climb. The sheet's grid and where the rank names sit (D16) are one switchable setting until the owner answers; the names are visible in every option built.
- **Admin.** In admin catalog preview (`/admin/catalog/...` preview), the same ladder renders without scene code (the boundary check passes).

**Risks:**
- **Purchase path.** The estimate, validation and draft behaviour feed checkout. The submitted payload and keys (rank family, division, stars) must stay byte-compatible with the current form. Check with `configuration-draft.test.tsx` and `boost-journey.test.tsx`.
- **Estimate load.** The live estimate adds requests. Debounce, abort stale requests, and never call without a valid pair.
- **Admin build.** `RankLadder` is shared with the admin build and must import no scene code.

---

### BT-04 · Configurator structure, phone bar, Details recap, review dialog

**Owner:** B.

**Items:**
- R-060: the Details step shows a one-line recap, not the stage.
- R-061: a 64 px bottom bar on phones from the start, and at 1024–1199 px per §9.2 PR-1; the estimate in champagne tabular figures; Continue names what is missing.
- R-062: Goal holds every field the estimate requires and everything else goes to Details; play mode on Goal; one Continue; "Price & selections" removed; "How pricing works" link under the estimate.
- R-064: timezone as a pre-filled searchable select; one package visual at the top; stored fields unchanged.
- R-065: recap format "Epic II ★1 → Mythic ★1"; `Intl.PluralRules` for star words.

**Touches:**
- `app/catalog/dynamic-form.tsx`, `public.tsx`, `configurator.css`, `form-rhythm.css`, `package-fields.ts`, `linked-choices.ts`;
- `app/fulfillment/time-input.tsx` (timezone select, if shared);
- `app/ui/mobile-action-bar.tsx/.css`;
- `app/experience/selection-summary.tsx` ("Price & selections" removal);
- `app/orders/purchase-review-dialog.tsx/.css` and `purchase-steps.tsx`;
- `app/routes/package.tsx`.

**Depends on:** BT-03.

**Decided by the owner:**
- **D1:** the bottom-bar Continue follows BT-03 (greyed out, `aria-disabled`, focusable, jumps to the first missing group).
- **D13:** one combined "Where you play" question, with servers grouped by region plus "Other / not listed". Choosing a server also sets its region. The stored region and server fields are unchanged. Placement follows R-062: the fixture catalog marks both fields `stage: "estimate"`, `required: true`, so the question goes on Goal.

**D13 confirmation against the live catalog.** The owner requires it. The implementers have no access to production, so the confirmation is done in two places:
- **In the code.** The combined question renders only when the loaded catalog links every server option to exactly one region (`single_parent`). Otherwise that game falls back to the two separate questions, "Region" and "Usual server". The fallback is decided per game from the catalog data served, never hard-coded.
- **In the batch report.** B lists, per game, which form the fixture catalog produces. Before release, the parent checks the live catalog read-only and records the result. Any game that falls back is named in the batch report and in the handoff log, as the owner asked.

**Remaining blockers:** none.

**Acceptance:**
- **Details step.** At 1440 the Details step shows the one-line recap "Epic V ★0 → Mythic ★2 · Edit goal", and "Your timezone" is in the first screen. "Edit goal" returns to Goal with the values kept.
- **Phone bar.** At 390 the 64 px bar is present from first paint, with safe-area padding, and covers no input (`scroll-margin-bottom`). The estimate is in champagne tabular figures. Pressing Continue early moves focus to the first missing group and names it.
- **Field placement (unslop 2; §9.2 PR-5, closed).** Goal holds the ranks, divisions and stars, play mode, and every field that is both `stage: "estimate"` and `required: true` (in MLBB: region and server, as D13's "Where you play"). Optional estimate-stage preferences (lane and heroes, win rate, completion hours) go on Details. B lists in the batch report, per game, which fields land on Goal and why (required flag or price rule).
- **Estimate on Details (§9.2 PR-5).** On Details the estimate stays visible: the summary card from 1200 px, the 64 px bottom bar below it. Changing an optional estimate-stage preference fires one estimate request and shows the same-height "Updating…" state; a changed figure is never shown without that state. An optional preference moves to Details only where the live estimate runs there. For any game where it cannot, that preference stays on Goal inside a closed "Preferences (optional)" disclosure, and the batch report names the game.
- **Bottom bar at 1024–1199 (§9.2 PR-1).** At 1024–1199 px the 64 px bottom bar from BT-03 is present on Goal and Details, and the full summary card sits in the flow after the step's fields. Play mode is on Goal. There is one Continue. The "Price & selections" sheet button is gone, and "How pricing works" is a link under the estimate.
- **Timezone.** A searchable select, pre-filled with the device zone, operable by keyboard and named.
- **Where you play.** On the fixture catalog, one combined question lists servers grouped by region, plus "Other / not listed". Choosing a server submits the same region and server values the two fields submitted before. Choosing "Other / not listed" keeps the existing manual-review path. With a catalog fixture where one server lacks a single region, the two separate questions render instead.
- **Review dialog.** In the package and configurator review dialogs the recap reads "Epic II ★1 → Mythic ★1". Star words are correctly plural ("1 star", "2 stars").
- **Payload.** The stored submission payload is unchanged (compare the request body before and after for the same choices).

**Risks:**
- Purchase review and consent are on this path. Consent text, its checkbox requirement and the totals (all from the quote and estimate API) are unchanged.
- Moving fields between steps must not drop draft values (`draft-survival.test.tsx`).

---

### BT-05 · Home page

**Owner:**
- B: the page.
- A: the OA-1 retargeting of the money and lifecycle checks, approved work in this batch because both checks would otherwise start failing here (§4, note 3).

**Items:**
- R-001: no generated painting anywhere. The home part closes here; the remaining surfaces close in BT-06 to BT-08 (their own R items), and the final sweep is in BT-10.
- R-020: page order hero → service rows → How buying works (four steps) → featured → sell → reviews → FAQ → "More games coming" from catalog data; nothing pinned or scroll-linked.
- R-022, R-023, R-024, R-025, R-027, R-028: story defects, closed by removing the story.
- R-032: ladder-led hero, no backdrop; "Build this climb" primary, "Browse packages" link; the h1 at first paint; the 768 and 390 forms.
- R-033: no entrance animation on hero text.
- R-034: no hover picture swap; whole-card service rows, text-led with one real figure; Boosting shows the 2D emblem pair, Shop an item render where one exists, News a typographic card.
- R-035: no "Featured" badge; the disclaimer once; an auto-fill grid; "N remaining" and "Ends in" in mono.
- R-036: "Support answers 24/7" as one line, or removed.

**Touches:**
- `app/home/page.tsx` (story, `Stage`, poster and painting imports removed), `home.css`, `featured.tsx`, `reviews.tsx`, `service-artwork.tsx`, `service-symbol.tsx`, `introductions.ts`, `climb-families.ts`, `climb-path.ts`;
- `app/catalog/game-discovery.tsx`, `service-tiles.css`, `service-scene.tsx` (retired);
- `app/orders/purchase-steps.tsx` (reused as the four-step track), `app/ui/immersive-card.css`;
- `app/home/story.tsx` and `story.css` become unimported (kept on disk).
- A: `scripts/check-scene-money.mjs` and `scripts/check-scene-lifecycle.mjs` (retargeted as described in §4, note 3).

**Depends on:** BT-03 (`RankLadder`), BT-01.

**Decided by the owner:**
- **D4:** yes. The hero carries a quiet text row of the four service links (Boosting, Shop, Accounts, News), in addition to the service rows below.
- **D5:** no starting-price line. The only price in the hero is the visitor's own estimate; when none can be shown, there is no price there. The estimate endpoint is declared public in the contract (`security: []`), so the signed-out estimate should work.
- **D6:** the h1 reads "Rank boosts, diamonds and accounts for Mobile Legends.". The game name comes from the catalog, as the current headline does.
- **D7:** commissioned product pictures are allowed, each approved by the owner. Cards stay text-led until an approved file has been swapped in.

**Remaining blockers:** none. Assets 1, 2 and 7 are approved pending files; their placeholders are in §7.2.

**Acceptance:**
- **Plain page.** On `/` at every viewport and tier there is no `<canvas>`, no `.home-story`, and no request for `home/scenes/*`, `home/artwork/*` or `catalog/scenes/*` (network panel). Scrolling top to bottom changes nothing except the native scroll position: no sticky or pinned section besides the site header.
- **Order.** The sections appear in the R-020 order. "More games coming: …" appears only when the catalog lists coming games (check with the `rich` and `empty` scenarios).
- **Hero.** The h1 reads "Rank boosts, diamonds and accounts for Mobile Legends." and is at full opacity in the first paint (performance panel, filmstrip). A quiet text row of the four service links sits in the hero: each link is reachable by keyboard, none competes with the primary, and none is jade-filled. The interactive `RankLadder` passes the BT-03 keyboard checks. "Build this climb" opens the configurator on Goal with the chosen climb already set. "Browse packages" is a text link. Below 1200 the ladder stacks under the h1 (common to all five P-1 answers); at 768 the h1 takes ≤ 3 lines. At 390 the h1 comes first, then the compact From/To ladder.
- **Hero start state (taste C-1).** The hero ladder starts with an illustrative climb, Epic V → Legend V, labelled as an example, and fills once on first view. No estimate request is sent and no price is shown for the illustrative climb: on first load the network panel shows zero `POST …/estimate` and the hero shows no price. The first estimate is requested only after the visitor sets or changes an endpoint; from then on the price follows R-045 (400 ms debounce, the API value, hidden if the API does not answer). "Build this climb" carries the visitor's chosen pair, or the illustrative pair if untouched, labelled as such in the configurator's restored-choices notice.
- **Hero price.** A price appears only when the estimate API answered for the visitor's own pair, signed out and signed in. The hero follows the configurator's validity rules (R-044; §9.2 PR-3): no request until every input the estimate requires holds a valid value. With `name=error&endpoint=/catalog/games/mobile-legends/estimate`, no price shows, and no "from" line appears either.
- **Runtime checks (A).** The retargeted money check passes on home and the configurator. The retargeted lifecycle check passes: `/` loads no scene chunk and leaves no canvas, and the routes that still have stages (hub and boosting list, until BT-06) keep their memory and context checks.
- **Ladder fill.** 600 ms once on first view, then 320 ms. Instant under reduced motion.
- **Service rows.** Whole-card links with no hover image swap. Each figure (count or "from" price) matches catalog data and is hidden when absent (`empty`). Boosting shows the 2D emblem pair. The Shop and Accounts cards show an owner-approved picture only once its file has been swapped in (§7.2); until then they are text-led. News is a typographic card. Hover timing follows P-4.
- **Featured.** No badge. The disclaimer appears once. "N remaining" and "Ends in" come from the API.
- **FAQ.** "Support answers 24/7" appears only when the published site content says 24/7.
- **LCP and CLS.** LCP is the h1, not an image. The ladder's emblem images carry `fetchpriority="low"` (or reuse the cached sprite), so they never become the LCP element (unslop, smaller note). CLS < 0.05.

**Risks:**
- **Budget.** The home JS budget is 12 KiB gz and the home CSS budget 8 KiB gz. The ladder must sit in a shared chunk or fit. Never raise either limit.
- **Runtime checks.** The retargeted scripts must keep every numeric limit and frame-comparison tolerance of the originals. A's diff of the two scripts is attached to the batch review.
- **Claims.** Figures and 24/7 claims come only from real data.

---

### BT-06 · Games directory, game hub, boosting list

**Owner:**
- B: the pages.
- A: switches the retargeted lifecycle check to its "no 3D anywhere" mode once the hub and the boosting list lose their stages (§4, note 3).

**Items:**
- R-037: live games as full-width 120 px rows; coming games as a plain list with "Get notified" when alerts exist.
- R-038: the site header keeps logo, "Games ▾", Help and account; the game bar carries the sections; one underline.
- R-039: no hub painting; whole-card service links; no "Explore" or "Plan a climb"; a key-art thumbnail of at most 160×90, only if licensed.
- R-040: no floating aside; package cards keep 2D rank pairs and are whole-card links with three facts; a full-width "Custom boost" band with a static read-only ladder; three, two and one columns.

**Touches:**
- `app/routes/games.tsx`, `app/catalog/game-cards.tsx`;
- `app/catalog/game-shell.tsx/.css` (`Stage`, poster and portal-model imports removed), `app/ui/site-chrome.tsx/.css`;
- `app/routes/game.tsx`, `app/routes/game-boosting.tsx`;
- `app/catalog/public.tsx`, `boosting-list.css`, `package-tile-price.tsx`, `package-scope.tsx`, `catalog-snapshot.tsx`.

**Depends on:** BT-03 (read-only `RankLadder`), BT-05 (service-row card pattern).

**Remaining blockers:** none.

**Assets:**
- **Asset 3** (key art) is supplied by the owner. Until the file arrives and passes the parent's check, there is no thumbnail and the name stands alone (§7.2).
- **Asset 1** (emblems) is approved pending the file; the current sprite is the placeholder.

**Acceptance:**
- **Games directory.** At 1440 and 1024 the live rows fill the width, with name 24/30 and services with counts from catalog data.
- **Navigation.** On every `/games/:slug/*` route at ≥ 1024 there is one header plus one game bar, and only one underline marks the current section.
- **Hub.** No painting and no `<canvas>`. Service cards are whole-card links: Tab lands once per card and Enter opens it.
- **Boosting list.** No aside. The "Custom boost" band shows a read-only ladder with no endpoints selected, plus "Build a custom boost". The grid is 3 columns at 1440 and 1024, 2 at 768 and 1 at 390. Package cards show their rank pair and three scope facts, and prices come from catalog data.

- **Lifecycle (A).** The lifecycle check passes in its "no 3D anywhere" mode: no scene chunk is requested and no canvas appears on any route, cold or after three rounds of in-app navigation.

**Risks:** package prices come only from catalog data. No default climb implies a price.

---

### BT-07 · Product pages: package, shop, accounts, news, How it works

**Owner:**
- B: the pages.
- A: retiring the item scene follows in BT-10.

**Items:**
- R-063: package page uses the read-only ladder at fixed endpoints, full left-column width, no panel frame or caption.
- R-066: never the "P" logo; diamond packs stay typographic; renders lead for passes and bundles; no "For quantity" on cards; a "Packs" stepper only when quantity is choosable.
- R-067: the filter-options error is quiet, inside or above the filters, not a jade primary.
- R-068: no 3D gem scene or inspect controls; a still render or the typographic amount.
- R-069: the region notice in amber with an info icon, not champagne.
- R-070: listings without a screenshot get a typographic card (64 px emblem, hero and skin counts); never "Reviewed screenshot" on stand-in art.
- R-071: the availability alert uses the existing `/api/v1/catalog/games`.
- R-072: keep the account purchase summary; the two secondary actions become text buttons in one row.
- R-073: never "Artwork unavailable"; the article's own image, or a text-led card; no image caption.
- R-074: How it works opens with the four-step track, then two-column rows.

**Touches:**
- package: `app/routes/package.tsx`, `app/catalog/package-overview.tsx`, `package-detail.css`;
- shop: `app/shop/public.tsx`, `list.tsx`, `artwork.tsx`, `detail-intro.tsx` (`ItemStage` import removed), `published-price.tsx`, `product-notices.tsx/.css`, `region-badge.tsx`, `shop.css`, `shop-direction.css`;
- accounts: `app/resale/market.tsx`, `account-presentation.tsx/.css`, `gallery.tsx`, `listing-media.tsx`, `app/availability/accounts.tsx` (`useResource("/games")` replaced);
- news: `app/news/news-card.tsx/.css`, `public.tsx`, `news-public.css`, `app/ui/loading-image.tsx`;
- How it works: `app/site/how-it-works.tsx`, `public-info.css`.

**Depends on:** BT-03, BT-05 (four-step track).

**Remaining blockers:** none of the D questions.

**Assets and plan questions:**
- **Asset 2** (item pictures) is approved pending the files. Until each file arrives and passes the parent's check, the typographic tile is used, never the "P" logo (§7.2).
- **Asset 1** (emblems) is approved pending the file; the current sprite is the placeholder.
- **P-3** (§9.1): R-072's refresh action, confirmed by all five.

**Acceptance:**
- **Package page.** The read-only ladder shows the package's two endpoints, followed directly by "What's included".
- **Shop list.** No "P" logo anywhere. "275 / Diamonds" is a typographic card, and there is no "For quantity" on cards.
- **Shop item.** `/games/mobile-legends/shop/…0101` has no `<canvas>` and no "Turn left / Turn right / Reset view". A "Packs" stepper appears only when quantity is choosable, and its total equals the server quote.
- **Shop error.** Under `error`, the filter failure is a quiet notice with a text button, and the product grid stays primary.
- **Region notice.** "Check your account region" is amber with an icon.
- **Accounts.** A listing without a screenshot shows the typographic card. The alert form loads games from `/api/v1/catalog/games` with no console 404.
- **Account detail.** The primary purchase action is unchanged. "Refresh availability & terms" and "Save to favorites" are text buttons in one row.
- **News.** Cards and articles never print "Artwork unavailable", and no-image cards are text-led. An article with its own image shows it on its card at the card aspect, with a reserved ratio and no layout shift, and the article page shows no image caption. The fixture serves no article images, so B adds a fixture or test case with one supplied image (unslop 4).
- **How it works.** The four-step track comes first, with no bullets for single sentences.

**Risks:**
- **R-066.** The "Packs" total must come from the existing quote or published-price logic, never a new client calculation.
- **R-071.** Alert subscription semantics, the email and the unsubscribe flow are unchanged.
- **R-072 and the account reservation flow.** Unchanged. R-072 keeps a refresh action on a customer page (P-3).

---

### BT-08 · Customer workspace, orders, order moments, conversation, sell

**Owner:**
- B: pages, header, step track, conversation and sell.
- A: R-078 played flag and the moment motion (I-5).

**Items:**
- R-075: two columns from 1200; one 1120 px maximum width; rails only when they have content; product names in "Pay for order" rows.
- R-076: the list title is the product, then kind · game · ref in mono; keep the jade next-action line.
- R-077: the h1 is the product title at the R-014 size; one status pill; "Latest update" is the newest customer-visible event, with From → To chips, the reason and "By PLAYORA support · 2 h ago"; the forecast copy; no Refresh control on the customer order record, because R-013 governs (uxpro 2, 3).
- R-078: mark played only after the region has been ≥ 50% visible for its full duration.
- R-079: no painting or moment region; the moment lives in the status card; payment fills the "Paid" segment over 320 ms with a static amount; a completed boost fills its own ladder once over 600 ms.
- R-080: "Show earlier messages" is a quiet text button.
- R-081: sell is a full page at `/sell/new` with a three-step stepper; the labels; validation focus; a count summary only with four or more failures.

**Touches:**
- B, workspace and orders: `app/experience/customer-shell.tsx`, `app/ui/workspace.css`, `app/account/overview.tsx/.css`, `overview-model.ts`, `app/wallet/overview-wallet.tsx`, `app/orders/list.tsx`, `customer-workspace.tsx`, `detail.tsx`, `latest-update.tsx`, `order-status-banner.tsx`, `order-timeline.tsx`, `app/experience/order-progress.tsx`, `app/ui/record-shell.tsx`;
- B, conversation and sell: `app/support/thread.tsx`, `chat.css`, `app/submissions/sell-dialog.tsx`, `pages.tsx`, `sell.css`, `app/routes/submission-new.tsx`;
- A: `app/orders/moment-slot.tsx`, `moment-signals.ts`, `moment-wiring.tsx` (the moment region is no longer rendered), `app/orders/order-moment.motion.css` (new).

**Depends on:** BT-01, BT-02, BT-03 (read-only order ladder).

**Decided by the owner:**
- **D8:** the check mark just appears when the step fill finishes, with no motion of its own.
- **D9:** shop and account orders get a plain status change with a still check mark when they complete. Only boosts get a completion fill (the order ladder).

**Remaining blockers:** none. Asset 1 (recap emblems) is approved pending the file; the current sprite is the placeholder.

**Acceptance:**
- **Workspace width.** `/account` at 1440 has the main column plus a rail. Each rail block appears only when it has data (wallet, next session, recent messages). The maximum width is 1120 px.
- **Orders list.** `/orders` titles name the product where the data allows (§6.1: shop and account titles may need backend). The ref is in mono and the next-action line is kept.
- **Order record.** `/orders/:id` (…04, …07): the h1 is the product title at the R-014 size (32 px; uxpro 3), there is one status pill, there is no Refresh button and no "Updated …" line (uxpro 2; payment status still updates through the existing polling), and the ref is in mono with a copy button that has a name and announces the copy. "Latest update" shows the newest customer-visible event with its absolute time in a tooltip.
- **Payment moment (5304, `…0005/payment`).** The "Paid" segment fills over 320 ms on first view only, and the amount never moves. If the page loads with the track below the fold, the played flag is absent from `localStorage` until the track has been visible long enough.
- **Payment fill for every kind (unslop 1).** A paid shop order on its payment view fills its "Paid" segment over 320 ms once, its amount never moves, and its completion later shows a still check with no fill.
- **Completed moment (`…0007/progress`).** The order ladder fills once over 600 ms. Under reduced motion it is instant, and there is no painting.
- **Check mark and other kinds.** When a step fill ends, its check mark appears with no motion of its own (D8). A completed shop or account order shows a plain status change with a still check mark and no fill (D9).
- **Conversation.** "Show earlier messages" is a centred text button, and "Send message" is the only primary.
- **Sell.** `/sell/new?slug=mobile-legends` is a page. The stepper steps are deep-linkable. On submit, focus moves to the first wrong field. With four or more failures, "4 fields need an answer" appears.

**Risks:**
- **Moments.** A moment plays only on server-confirmed state (keep `receiptPaid` and the refund and case gates in `moment-slot.tsx`).
- **Status and copy.** Status and amounts come only from order data. The forecast copy appears only when a real event exists and never implies an assignment that has not happened.
- **Sell.** The required profile screenshot and video rules, draft saving and the upload sequence are unchanged (`sell-save-sequence.test.tsx`, `sell-media.test.tsx`).

---

### BT-09 · Staff apps: admin and booster

**Owner:** B.

**Items:**
- R-019: keep: no 3D or decorative motion in staff apps; a read-only 2D ladder may be reused.
- R-082: six collapsible sidebar groups with 32 px headers; only the current group open; 36 px items; the collapse icon; overflow fades; keep ⌘K.
- R-083: compact overview figures; plain rows; jade footer links; no h2 repeat; session times in R-006's session format, absolute with a weekday ("Sat 15 Nov, 19:00"; uxpro 1).
- R-084: h1 "Site content" first; a segmented editor select; the policy note as help.
- R-085: filter chips and rows instead of nested cards; staff copy.
- R-086: one 12-column filter bar plus "Apply"; the preview table under it.
- R-087: games as a table; at most one primary per page.
- R-088: read-only below 768, with a full notice card; "View" links.
- R-089: phone order rows in three lines; catalog cards with 16 px padding.
- R-090: keep the table template; identity columns with the name and a keyboard-reachable tooltip; the table grows with the page and has a sticky header.
- R-091: below 1024 wide tables become a card list; status never truncates.
- R-092: staff record header: one status, no repeated line; sticky section tabs; at least 400 px of the selected section in the first screen; staff copy; "Revision" moved to Activity.
- R-093: booster cards: public service name; route; meta line; progress; one whole-card link; pay as plain champagne text.
- R-094: Today in two columns from 1200 (8/12 "Needs you" and assigned work, 4/12 next session and pay), per R-075, max width 1120 px (uxpro 4); one session block; amber "Response needed"; one link style.
- R-095: "Remove window" is a 40 px secondary with rose text plus a confirm popover.
- R-096: one-line explanations under numbers; long rules in a "How pay works" disclosure.

**Touches:**
- admin shell and overview: `app/admin/shell.tsx/.css`, `modules.ts`, `administration.tsx`, `app/operations/overview.tsx`;
- admin editors and lists: `app/site/editor.tsx`, `app/payments/finance.tsx`, `finance-views.ts`, `reconciliation.tsx`, `app/reports/pages.tsx`, `app/catalog/admin.tsx`, `app/admin/editor-lock.tsx`, `app/ui/page-header.tsx`, `app/orders/admin-list.tsx`, `app/ui/data-table.tsx/.css`;
- staff records: `app/orders/admin-workspace.tsx/.css`, `app/fulfillment/booster-workspace.tsx`;
- booster: `app/fulfillment/work-summary.tsx`, `work-presentation.ts`, `panel.tsx`, `booster-home.tsx`, `booster.css`, `calendar.tsx`, `availability-editor.tsx`, `app/wallet/booster.tsx`, `app/earnings/page.tsx`, `history.tsx`;
- app roots: `admin-app/root.tsx`, `booster-app/root.tsx`.

**Depends on:** BT-01, BT-02, BT-03 (optional read-only ladder).

**Remaining blockers:** none of the D questions. The R-090 names and the R-093 list-card names and routes wait for the backend session (§6.1); fallbacks ship until then. List-row status follows P-2.

**Acceptance:**
- **Sidebar.** At 1440×900 and 1024×768 every module is reachable. Only the current group is expanded and the overflow fade shows. ⌘K works.
- **Overview.** `/admin` has no "Operations overview" h2. Labels fit on one line, with the full text in `title`. Counts come from the overview data, and missing counts are omitted. The "Next confirmed sessions" list shows absolute session times with a weekday, and no relative time (uxpro 1).
- **Editors.** `/admin/content`, `/admin/reports` and `/admin/catalog` follow their specs. There is at most one jade primary per screen.
- **Phones.** At 390 every admin editor is read-only, with the notice card and no inputs rendered. Order rows take three lines.
- **Tables.** At 768 wide tables render as cards. `/admin/orders` has no inner scroll box, and its header row is sticky.
- **Identity columns.** They show what the data provides (§6.1). The tooltip is reachable by keyboard.
- **Order records.** On `/admin/orders/:id` and `/booster/orders/:id` the status shows once. The section tabs stay sticky, with ≥ 400 px of the section visible at 1440.
- **Booster Today.** At 1440 and 1200, `/booster` is two columns (8/12 "Needs you" and assigned work, 4/12 next session and pay) within 1120 px; below 1200 it is one column (uxpro 4).
- **Booster cards.** No raw `rank_boost`; the service name comes from the catalog. Pay is plain champagne text, not a link. There is one link per card.
- **Calendar.** "Remove window" opens a confirm popover ("Remove this window? Sessions already confirmed stay."). Escape cancels it and focus returns.
- **Wallet and earnings.** `/booster/wallet` and `/booster/earnings` show one line under each figure and "How pay works" as a disclosure.
- **No scene code.** Admin and booster bundles contain no scene code: `budget:scenes -- --boundary` passes.

**Risks:**
- **R-088.** Read-only rendering on phones must not remove server-side permission checks or hide errors. Nothing is mutated.
- **R-095.** Same API call; the confirmation is added.
- **R-096.** Each explanation must match the real hold and release rules. Wording goes through the copy review.
- **Names.** The staff `customer_id` and `assigned_id` stay staff-only. No customer data is newly exposed.

---

### BT-10 · Scene retirement, motion setting, OA-1 budget retarget, optional medallions (last)

**Owner:**
- A: the scenes, the motion setting hook, the scene-budget retargeting (OA-1 (c)), the side-by-side prototype and, if approved, the medallions.
- B: the footer and root slot removal and the Preferences control (I-4, I-6).

**Items:**
- R-018: remove the story, portal, item and moment scenes and every poster; three.js only if the medallions are approved, and then only where they render, on the Full tier, lazily; the footer control removed; a Preferences motion setting regardless of 3D.
- R-021: no scroll-driven story in any medium. The owner declined both the intro clip (asset 4) and the scroll video (asset 8), so nothing is built for this item beyond confirming their absence.
- R-029: the 2D ladder is the reduced state; no poster state on home, the configurator or the package page.
- R-031: no baked frames; any surviving image is frameless.

**Depends on:** BT-03, BT-05, BT-06, BT-07 and BT-08 (all `Stage` users gone; threejs C-6). BT-10b also depends on BT-10a.

#### BT-10a · Retirement, motion setting and the scene-budget retarget (unblocked)

**Work:**
- A removes the story, portal, item and moment entries from `app/scenes/stage.tsx` and retires `app/scenes/poster.tsx`, `preference.tsx`, `item-stage.tsx`, `moment-region.tsx`, `ascent-stage.tsx` and `ascent-slot.tsx` (unimported, kept on disk).
- A adds `useMotionSetting` and extends `MotionRoot` (I-4).
- B removes `ScenePreferenceControl` from `root.tsx` and `site-chrome.tsx`, and renders the motion setting in `app/identity/display-preferences.tsx` on `/account/preferences` and `/booster/account/preferences`. The motion setting's options follow P-7. Its label goes to the copy review.
- **OA-1 (c), approved work for A:** retarget `scripts/check-scene-budget.mjs` in this batch, because it would otherwise start failing here. It stops expecting the removed scene chunks and posters. It reads the build flag `VITE_REVIEW_MEDALLIONS` (BT-10b; threejs C-2):
  - **without the flag** (every normal build): it asserts that no storefront chunk contains three.js;
  - **with the flag** (the separate review build only): it asserts that three.js appears only in the medallion chunk, that the prototype adds no other route chunk, and that the existing shared-runtime limit holds; R-018's three.js cap (≤ 130 KB gz) and the D10 caps are checked as additional assertions;
  - **if the medallions are approved** and ship in normal builds, the with-flag assertions apply to the medallion chunks there.

  The `--boundary` check of the admin and booster builds is unchanged in every mode, and no existing numeric limit changes.
- Lifecycle check (OA-1 (b), retargeted in BT-05): it stays in its "no 3D anywhere" mode, set in BT-06, until the medallions are approved.
- The R-001 final sweep: no route imports a retired painting.

**Remaining blockers:** none.

**Acceptance:**
- `npm --prefix frontend run build` passes with the retargeted scene budget. A's diff of the script shows no changed number.
- No route requests a three.js chunk (network panel across every storefront route). `/terms`, `/` and `/games/mobile-legends` load no scene code.
- The footer has no "Animated scenes" control.
- `/account/preferences` has a motion setting that defaults to the device setting. Choosing "reduce" makes the ladder fill, the order fills and every CSS transition instant, as reduced motion does. It never overrides a device reduce request (P-7).
- Under reduced motion or Save-Data, home, the configurator and the package page show the same 2D ladder, with no poster.
- No image anywhere carries a baked frame.
- No intro clip and no scroll video exist on `/` (DOM and network panel: no `<video>` in the hero, no video request).

#### BT-10b · Optional endpoint medallions, behind the owner's side-by-side (OA-2)

The owner decides after a side-by-side with the flat ladder (asset 5, OA-2). No medallion files are commissioned before that approval, and nothing ships to production builds before it.

**Step 1: the side-by-side deliverable (A).**
- **The prototype.** A builds a prototype of the two endpoint medallions in code, through I-1: a procedural coin (diameter 1.0, thickness 0.16) faced with the licensed 2D emblem sprite (asset 1), lit by `RoomEnvironment`. Nothing is generated or downloaded.
- **Review build (threejs C-1).** `import.meta.env.DEV` is false in every production build, and the review servers run production builds, so the prototype is shown from a **separately built copy of the app with the review flag on, served on its own port, which the parent starts**:
  - a build-time flag `VITE_REVIEW_MEDALLIONS=1`, read once as `const reviewMedallions = import.meta.env.VITE_REVIEW_MEDALLIONS === "1"` in `app/catalog/medallion-slot.tsx`, guards the only dynamic `import()` of the prototype module, so Vite removes the prototype and three.js from every build without the flag;
  - the parent makes that build in a separate copy of `frontend/`, never in the shared checkout, because React Router writes to the fixed `build/storefront` directory that the reviewers' servers use. The copy is a copied folder, not a git worktree, because `AGENTS.md` allows no worktrees without the owner;
  - the parent serves it with `NODE_ENV=production` on its own port (for example 5305) against fixture 8100; implementers do not start it;
  - inside the review build, a runtime toggle (`localStorage["playora.review.medallions"] = "off"|"on"`) switches the medallions off and on, so the flat and 3D halves of each pair come from the same build, fixture state and layout;
  - handoff entry: `vite.config.ts` (B) passes the flag through unchanged, with no other configuration change.
- **Prototype details (threejs §4).** A transparent canvas (`alpha: true`) inside the endpoint box; tone mapping and `outputColorSpace` matched to the sprite's sRGB look, so the face colour equals the flat emblem at rest; an orthographic or narrow-FOV (≤ 20°) camera; render on demand only (no idle loop); DPR capped at 2; one shared renderer for both endpoints, not two contexts.
- **Screenshots.** A captures pairs at **1440×900, DPR 2**, Full tier, with the four `environment.md` §6 checks and the WebGL renderer string recorded. Each pair is flat and 3D of the same state, cropped identically:
  - the home hero with Epic V → Legend V;
  - the configurator Goal step with a valid climb (Epic V ★0 → Legend V ★0), a long climb (Warrior III → Mythical Immortal) and the invalid state (Mythical Glory → Mythic);
  - the package page (`epic_to_legend`).
- **Recording (threejs C-7).** The built-in browser has no recorder, so A uses Playwright `recordVideo` in headless Chromium on the real GPU (with the `environment.md` §10 checks recorded), at 1440×900 DPR 2: one clip per surface for flat and for 3D, plus a frame-time trace of the ≤ 360 ms turn (`requestAnimationFrame` deltas and canvas draw count), with the no-WebGL flat version as the control.
- **Figures.** Bytes and frame timings for both versions on the measured routes (§4, step 12).
- **Where it goes.**
  - Files go into `docs/redesign/review-2026-11-15/implementation/side-by-side/`, with an `index.md` that lists each pair, the state, the tier checks and the measured figures.
  - A local comparison page shows each pair next to each other at full size. It is served from that folder or by the dev server. It is review-only and never part of a production build.
- **Handover.** The parent shows the deliverable to the owner. The owner's answer is recorded in `owner-answers.md`.

**Step 2, only if the owner approves (OA-2):**
- **Assets 5 and 6.** The owner's agent produces the medallion glTF files (asset 5) to the `assets.md` spec, and the parent checks them (§7.2). Lighting stays `RoomEnvironment`; the HDR file (asset 6) is requested only if the review finds flat rims.
- **Implementation.** A implements the medallions in `app/catalog/medallion-slot.tsx` plus a new scene module, through I-1, on the home hero, the configurator and the package page.
- **Budget (D10, decided).** At most 60 KB per medallion and 600 KB in total. The first view, meaning the two endpoints, is at most 130 KB. three.js is at most 130 KB gz.
- **Lifecycle check.** It switches to the medallion routes.

**If the owner drops the medallions:**
- The prototype is unimported and kept on disk.
- No three.js ships.
- The lifecycle and scene-budget checks stay in their "no 3D anywhere" mode.

**Remaining blockers:** OA-2 (the owner's decision at the side-by-side) and, if it is approved, the asset 5 files.

**Acceptance, step 1:**
- The deliverable folder holds every listed pair at 1440×900 DPR 2 with the tier checks recorded.
- Each pair matches the 2D layout outside the two endpoint boxes (overlay): ≤ 0.1% of pixels differ, none by more than ΔE 2, because text antialiasing differs between captures (threejs C-7).
- `npm run build` without the flag passes the no-three.js assertion, and a comparison of the file names in `build/storefront/client/assets` shows no prototype or three.js chunk (threejs C-2).
- A normal build contains no prototype code (boundary and scene-budget checks).

**Acceptance, step 2, if approved:**
- At 1440 on the Full tier (§6 checks in `environment.md` passed), only the two endpoint boxes hold canvases.
- On home they load after `load` plus idle, never before LCP.
- The layout is pixel-identical with the 2D state (overlay the screenshots).
- No idle motion. A value change turns the medallion in ≤ 360 ms, with no camera move.
- The D10 caps hold: each medallion ≤ 60 KB, the set ≤ 600 KB, the first view ≤ 130 KB, three.js ≤ 130 KB gz.
- On context loss the 2D emblem returns.
- 768, 390, reduced motion, Save-Data, the Light tier and the Static tier show no canvas.
- Lifecycle: at most one renderer, with contexts released after navigation.

**Risks:**
- No motion near money: medallions never sit in or animate the price.
- The admin and booster builds stay free of three.js (the boundary check).
- Retired files and the prototype stay on disk. Deletion needs the owner (§2.3).

---

## 4. Checks after every batch

Run from the repository root, in this order, after every batch, by **B** (§2.7): only B runs the build and the full list, even for a batch A owns. Record the exit code and output summary of each step in the handoff log. A failing step is reported as FAIL with its output and is never relabelled.

| # | Owner's check | Exact command | Exists? |
|---|---|---|---|
| 1 | Rebuild | `npm --prefix frontend run build` (storefront, admin and booster builds; runs `budget:home`, `budget:experience` and `budget:scenes` after the storefront build, then `budget:scenes -- --boundary` after all three) | yes |
| 2 | Typecheck | `npm --prefix frontend run typecheck` (React Router typegen for all three apps, then `tsc --noEmit`) | yes |
| 3 | Lint | `npm --prefix frontend run lint` (ESLint with `--max-warnings 0`, then `lint:css`, stylelint including the design rules) | yes |
| 4 | Format | `npm --prefix frontend run format:check` | yes |
| 5 | Vitest | `npm --prefix frontend run test` (`vitest run --coverage`; 100% coverage threshold on `app/routes/*.tsx`) | yes |
| 6 | Server tests | `npm --prefix frontend run test:server` | yes |
| 7 | Budget: home | `npm --prefix frontend run budget:home` (home JS ≤ 12 KiB gz, home CSS ≤ 8 KiB, root CSS ≤ 9 KiB, layer order, no depth map) | yes; also inside step 1 |
| 8 | Budget: experience | `npm --prefix frontend run budget:experience` | yes; also inside step 1 |
| 9 | Budget: scenes | `npm --prefix frontend run budget:scenes -- --boundary` | yes; also inside step 1; retargeted in BT-10a (note 3) |
| 10 | Lifecycle check | `node frontend/scripts/check-scene-lifecycle.mjs <origin>` | the script exists; **no npm script**; retargeted in BT-05 (note 3) |
| 11 | Money check | `node frontend/scripts/check-scene-money.mjs <origin>` | the script exists; **no npm script**; retargeted in BT-05 (note 3) |
| 12 | Performance measurement | `node frontend/scripts/measure-scenes.mjs <origin> --profiles=desktop,retina,phone` (routes: home, hub, boosting, configurator, terms) | the script exists; **no npm script**; reports only, no pass/fail |

**A's own checks**, run during a batch on A's files only, never a build without asking B (§2.7):
- `npm --prefix frontend run typecheck` (the whole program, since types are global);
- `npx --prefix frontend eslint <A's files>` and `npx --prefix frontend stylelint <A's *.css files>`, run from `frontend/`;
- `npx --prefix frontend vitest run <A's test files>`, run from `frontend/`.

**Notes.**
1. **Origin.** `<origin>` is a storefront production server (`frontend/server.mjs`, `NODE_ENV=production`) serving the **fresh** build: B's own preview server on a port in 5401–5499 against fixture 8100 (§2.7), for example `http://implb.localhost:5401`. Steps 10–12 run in headless Chromium on the real GPU. Implementers never restart the review servers on 5301–5304 or the fixtures on 8100 and 8101. After the batch passes, B tells the parent, who restarts the review servers on the new build. Evidence from steps 10 and 12 counts only when `environment.md` §10's four checks and the renderer string are recorded.
2. **Performance baseline.** Step 12 has no threshold, and the plan does not add one, because that would be a gate change. The pre-step records a baseline at `427ba50f`, including 1024×768, the range P-1 changes most (taste, minor). Each batch reports the change in transfer, LCP, CLS, INP and main-thread time on the changed routes. Reviewers judge any regression. A regression that needs a budget change goes to the owner.
3. **OA-1, approved by the owner, numeric limits unchanged.** Three scripts encode the surfaces this rebuild removes. A retargets each one in the batch where it would otherwise start failing:
   - **Money check (`check-scene-money.mjs`), retargeted in BT-05.** It currently needs `.home-story .home-payment` and `window.__playoraScenes.live === "story"`. The new rule is "no motion on any price or amount". On the home hero estimate and the configurator estimate summary (both from BT-05), and on order amounts once BT-08 lands, the script checks (threejs C-3):
     - during the first-view fill, a change fill and a step-track fill, the money element is pixel-identical across frames (the original zero-changed-frame tolerance);
     - after a goal change, the money element shows only the old value, the "Updating…" skeleton at the same height, or the new API value, with no intermediate rendered value (no count-up) and no transition or transform on it: `getAnimations()` is empty on the money element and its ancestors up to the card;
     - it keeps the original viewports (1024 and 1440) and capture cadence.
   - **Lifecycle check (`check-scene-lifecycle.mjs`), retargeted in BT-05.** It currently needs live stages on `/`, `/games/mobile-legends` and `/games/mobile-legends/boosting`. The new version reads the routes that keep a 3D slot from one list:
     - the hub and the boosting list until BT-06;
     - no route after BT-06, which is the "no 3D anywhere" mode: no scene chunk requested and no canvas on any route, cold or after repeated in-app navigation;
     - the medallion routes, if BT-10b is approved.

     It keeps the original hops, rounds, keep-alive wait and memory-growth rule.
   - **Scene budget (`check-scene-budget.mjs`), retargeted in BT-10a.** It stops expecting the removed scene chunks and posters, as described there. The `--boundary` check and every numeric limit are unchanged.

   A attaches each script's diff to the batch review. Reviewers check that no number, viewport or tolerance changed.
4. **Available, not in the owner's list:** `contract:check`, `security`, `test:portals` and `test:e2e` (`test:e2e` needs the TiDB and SMTP stack). Run `contract:check` whenever a data shape is touched. Playwright with `@axe-core/playwright` is installed. Reviewers may use axe scans as accessibility evidence. No new gate is added.
5. **Missing checks:**
   - no npm scripts for steps 10–12;
   - no pass/fail criterion for performance;
   - no automated accessibility gate in the owner's list;
   - until BT-05, the money and lifecycle checks still target the old surfaces. They pass, because those surfaces still exist.

---

## 5. Review loop

1. **Ready.** A batch goes to review when §4 has been run (results attached), the handoff log for the batch is closed, and both implementers have signed the interface checklist.
2. **Re-check.** All five reviewers (unslop, design-taste-frontend, ui-ux-pro-max, impeccable, threejs) check the batch:
   - against the final agreed spec of each R item in it (`register.md` §5);
   - against the batch's acceptance criteria;
   - against `environment.md` §1.

   Each writes `PASS` or `FAIL` per R item, with evidence paths, into its own folder (`<reviewer>/batch-BT-nn.md`). An axe scan (Playwright with `@axe-core/playwright`) is attached to each batch's evidence as a reviewer aid, not a new gate (uxpro §1). Motion evidence follows `environment.md` §9–§10: one pane in front at a time, or headless GPU with the four checks recorded. Static-tier headless captures are labelled as such and never used as 3D evidence.
3. **Fix.** The owning implementer fixes every FAIL and records the fix in the handoff log. The batch then goes back to all five reviewers. Reviewers re-check FAILed items plus anything the fix touched.
4. **Escalation.** A finding that still FAILs after three rounds on the same batch goes to the owner. The parent writes it side by side, in the format of `owner-decisions.md`. The batch can close on its other items, but the escalated item stays open.
5. **Plan questions.** The reviewers confirm or amend each plan question P-1 to P-8 (§9.1) and each reconciliation point PR-1 to PR-6 (§9.2) in their AGREE round, at the latest before the batch that uses it closes. A point is closed only when all five confirm the same wording. After the reconciliation (§9.2), P-1 to P-8 and PR-1, PR-3, PR-4 and PR-5 are closed. The split parts of PR-2 and PR-6 are owner decisions D14–D16, and the item passes on the owner's answer.
6. **Final.** The rebuild is final only when every R item has PASS from all five reviewers, every plan question is closed, and both implementers state AGREE. Asset files still pending (§7.2) and OA-2 stay listed and are not counted as PASS; the item passes on its placeholder and is re-checked when the file is swapped in. A later batch that changes a passed item reopens it.

---

## 6. Items not scheduled

Every R item is scheduled in exactly one batch (§8). What follows is not scheduled: parts of items, findings and areas.

### 6.1 Needs-backend parts (a separate backend session; not built by A or B)

Checked against `frontend/contracts/openapi.json` at `427ba50f`. The owner has assigned the needs-backend items to a separate session ("let another session do and fix it, because we need it for sure"; `owner-answers.md`, "Backend changes"). That lifts the no-backend rule for these items only, and only in that session.

**How A and B work with it:**
- B builds each affected view against the field the backend session adds, with the fallback below until it exists.
- The backend session (backend-fields) owns `backend/**`, `frontend/contracts/openapi.json` and the generated contract types (`frontend/app/api/schema.d.ts`). When it lands its contract change and regenerated types, B runs `contract:check` with the §4 checks and removes the fallback. Reviewers then re-check the item.
- Neither A nor B edits backend code, schema, migrations, the OpenAPI contract or the generated contract types.

| R item | Change (backend session) | Contract finding | Frontend until the field exists |
|---|---|---|---|
| R-076, R-075 | A product or order `title` in the customer order summary | `OrderSummary` has `kind`, `service`, `package`, `variant`, `game_name`, no `title` | Boosts and packages: a label from the public catalog (service and package names). Shop and account orders: the kind and game, never an invented product name. |
| R-090 | `customer_name` and `assigned_name` in the admin order summary | `OrderSummary.staff` holds only `customer_id`, `assigned_id`, `payment_state`, `delivery_state` | Keep the current reference, with the full ID in a keyboard-reachable tooltip. The table changes ship. |
| R-093 | `service_name` and the rank route on booster assignment and earning list items | `FulfillmentView` has `service` (key) and `game`, no name or route; `EarningsView` has `service` | The service label comes from the public catalog (key → label). The route appears on the record only until the field exists. |
| R-020 | Confirm that signed-out estimates work | `POST /api/v1/catalog/games/{slug}/estimate` declares `security: []` (public) | The estimate endpoint is public, so the signed-out estimate should work. The backend session confirms it. If it ever refuses, the hero shows no price, as D5 decided. |

These need no backend:

| R item | Note |
|---|---|
| R-071 | `GET /api/v1/games` is not in the contract, but `GET /api/v1/catalog/games` is public. Fixed in BT-07. |
| R-044 | Report to the API owner whether the estimate endpoint prices an empty goal. The frontend never calls it without a valid pair. |
| R-062 | Completion-window chips are catalog data (admin content), not API, and change only if the chips do not map onto existing fields. |
| R-081 | Sell labels that are authored catalog intake text go to staff. Labels in code are changed in BT-08. |
| D13 | The live catalog's server-to-region linking is confirmed by the parent, read-only. Per game, the code falls back to two questions where the link is missing (BT-04). |

### 6.2 Withdrawn by their reviewer (`register.md` Appendix W)

| Finding | Reason |
|---|---|
| TASTE-004 | Not reproduced with live rendering. The original capture came from a frozen pane. |
| TASTE-037 | Not reproduced. The summary goes straight from "Updating…" to the estimate. |

Withdrawn assets (`register.md` §8.13; `assets.md` appendix) are not produced.

### 6.3 Out of scope

- **Declined by the owner:** the intro clip (asset 4; D11 is on record but has nothing to apply to) and the scroll-controlled story video (asset 8; D12 no longer applies). Neither is built.
- **Asset production.** The owner's own agent produces approved files and the parent checks them. Implementers only swap checked files in (§7.2). Nothing is generated or downloaded by the sessions.
- **Copy review.** The motion-setting label and the R-096 explanations are placeholders until the owner's copy review.
- **Coverage gaps no reviewer checked** (`register.md` §6.1). These include the legacy redirects, sitemaps and robots; the wallet top-up and withdrawal dialogs; account reservation; review submission; the action-verification modal; admin publish and grant dialogs; booster scenarios; Safari, Firefox and WebKit; physical devices; screen readers; and natural trackpad scrolling. They are not redesigned by this plan. Each batch must leave them working: any of them that uses changed shared components is smoke-checked in that batch. The owner may commission a later review.
- **Backend work** for §6.1 (the separate session), deleting retired files (§2.3), commits, deployment and live tests.

---

## 7. Owner decisions, assets and approvals

### 7.1 Owner decisions D1–D16 (D1–D13 answered in `owner-answers.md`; D14–D16 open)

| D | Question | Owner's answer | Applied in |
|---|---|---|---|
| D1 | Continue while the climb is invalid | Greyed out but works: `aria-disabled="true"`, still focusable and pressable; pressing jumps to the fix message | BT-03 (R-041, R-042), BT-04 (R-061) |
| D2 | Ladder emblem sizes | 56 / 72 / 80 px at ≥ 1024; 40 / 56 / 64 px at 768; stops ≥ 84 px apart, track ≥ 760 px | BT-03 (R-041); used in BT-05, BT-06, BT-07. The 1024–1199 px layout is P-1 / §9.2 PR-1 |
| D3 | Switch label | "Now / Goal" | BT-03 (R-041) |
| D4 | Service links in the hero | Yes, a quiet text row | BT-05 (R-032) |
| D5 | "From USD …" line when there is no estimate | No price line. The estimate endpoint is public, so the signed-out estimate should work | BT-05 (R-032) |
| D6 | Headline | "Rank boosts, diamonds and accounts for Mobile Legends." | BT-05 (R-032) |
| D7 | Commissioned pictures for the service cards | Allowed, each approved by the owner; text until then | BT-05 (R-034), assets 2 and 7 |
| D8 | Check mark after a step fill | Just appears, no motion of its own | BT-08 (R-079) |
| D9 | Shop and account orders on completion | Plain status change with a still check mark; only boosts get a fill | BT-08 (R-079) |
| D10 | Medallion download caps | 60 KB per medallion, 600 KB in total, first view ≤ 130 KB | BT-10b (R-018), only if OA-2 approves |
| D11 | Skip button on the intro clip | No Skip button. Nothing applies it, because the clip is declined | none |
| D12 | Scroll-video bitrates | No longer applies: the scroll video is declined | none |
| D13 | "Where you play" | One combined question, servers grouped by region plus "Other / not listed", confirmed against the live catalog. Where it can't be confirmed, two questions, and the batch report says so | BT-04 (R-064) |
| D14 | Same-family climbs: how the two ends are told apart (rings and label) | **Open** (new, from §9.2 PR-2) | BT-03 (R-050). Built as one switchable setting until answered |
| D15 | Stars-only climbs: a proportional bar or the difference in text | **Open** (new, from §9.2 PR-2) | BT-03 (R-050). Built as one switchable setting until answered |
| D16 | Phone rank sheet: grid and rank-name placement | **Open** (new, from §9.2 PR-6) | BT-03 (R-041, R-061). Built as one switchable setting until answered |

### 7.2 Asset requests 1–8 (`assets.md` numbering)

The producer is the owner's own agent, working from `asset-prompts.md`, which the owner approved, including its size targets. The owner has also confirmed that the emblem rights are covered (`owner-answers.md`, "Asset prompts and emblem rights"). Until a file arrives, implementers use the placeholder in the table below. Nothing is generated or downloaded by the sessions.

| # | Asset | Status | Placeholder until the file arrives | Where a checked file goes, and what changes | Used in |
|---|---|---|---|---|---|
| 1 | Rank emblem set (ten ranks) | **Approved, pending file.** Rights confirmed by the owner; path A, a re-export of the current set to the `asset-prompts.md` size targets | The current sprite: `public/artwork/mlbb-ranks/ranks-176-v1.webp` and `public/artwork/scenes/ranks-128-tokens.webp` | New versioned files next to the current sprite (for example `ranks-…-v2.webp` plus the sizes in `assets.md` §1). B changes the one path map used by `rank-emblem.tsx`. The masters stay where the parent keeps them, outside the build. | BT-03, BT-05 to BT-09; the face texture for BT-10b |
| 2 | Item pictures for passes, bundles and diamond tiers | **Approved, pending file** | The typographic tile ("275 / Diamonds", or the pass name in type); never the "P" logo | `public/artwork/shop-items/` (new). B maps kind and tier to a file in `app/shop/artwork.tsx`, used only when an item has no artwork of its own (staff-uploaded product artwork still wins). Diamond-pack cards stay typographic (R-066). | BT-07 (R-066, R-068), BT-05 (R-034 Shop card) |
| 3 | Game key-art thumbnail (≤ 160×90) | **Supplied by owner** | No thumbnail; the game name stands alone | `public/catalog-assets/game-<slug>-thumb-320.{avif,webp}`. B adds it to an optional thumbnail map, and the slot stays hidden for any game not in the map. | BT-06 (R-037, R-039), R-001 |
| 4 | Intro clip (≤ 4 s) | **Declined** | n/a | n/a | none |
| 5 | 3D endpoint medallions | **Decide after a side-by-side** (OA-2) | The 2D ladder everywhere. For the side-by-side only, a procedural code prototype faced with asset 1 (BT-10b, step 1) | If approved: glTF files into `public/artwork/medallions/` (new). A loads them only through `medallion-slot.tsx`, within the D10 caps. | BT-10b |
| 6 | Medallion lighting file | **Follows asset 5** | `RoomEnvironment` (0 bytes) | Requested only if asset 5 is approved and the review finds flat rims. A swaps it into the medallion scene module. | BT-10b |
| 7 | Accounts service-card picture | **Approved, pending file**; the owner approves the picture before use | A text-led card with a real figure (`register.md` R-034) | `public/artwork/service-cards/accounts-*.{avif,webp}` (new). B changes the service-card picture map in `app/home/service-artwork.tsx`. | BT-05 (R-034) |
| 8 | Scroll-controlled story video | **Declined** | n/a | n/a | none |

**Swapping in a supplied file:**
1. The owner's agent delivers the file to the parent.
2. The parent checks it against its spec in `assets.md` ("How I will check your files") and records the result. For asset 7, and for each asset 2 picture used on a service card, that record includes the owner's per-picture approval (D7).
3. The parent hands the path and the check record to the owning implementer: B for assets 1, 2, 3 and 7; A for assets 5 and 6.
4. The owning implementer copies the checked file unchanged into the path in the table (impeccable C3). The only code change is one entry in the path map named there; no layout changes. The implementer runs §4. Budgets are unchanged: a file that breaks a budget goes back to the parent, never through a raised limit.
5. The reviewers re-check the R items listed for that asset.
6. Placeholders are built so this is a one-file change. Every asset slot already renders its fallback when its map has no entry.

### 7.3 Other owner approvals

| ID | Approval | Owner's answer | Effect |
|---|---|---|---|
| OA-1 | Retarget the money, lifecycle and scene-budget checks, every numeric limit unchanged | **Approved** | Approved work for A: money and lifecycle checks in BT-05 (the lifecycle mode switch in BT-06), scene budget in BT-10a (§4, note 3) |
| OA-2 | 3D medallions against the flat ladder | **To be decided at the side-by-side** | BT-10b, step 1 produces the side-by-side. Step 2 only if approved. |
| OA-3 | Budget increases | Not asked | The limits stay. A batch that cannot fit is reworked or held, and any increase needs a separate owner decision. |
| OA-4 | Deleting retired files | Not asked | Retired files stay on disk, unimported. |

---

## 8. Traceability

Every R item maps to exactly one batch. Needs-backend parts are listed in §6.1 and are not separate rows.

| R | Title (short) | Batch |
|---|---|---|
| R-001 | Generated fantasy imagery across the product | BT-05 |
| R-002 | Jade rim on every picture | BT-01 |
| R-003 | Spacing and radius rhythm | BT-01 |
| R-004 | Status colour system | BT-01 |
| R-005 | Links styled as body text | BT-01 |
| R-006 | Date and time formats | BT-01 |
| R-007 | Workspace loading shell | BT-02 |
| R-008 | Header wallet chip | BT-02 |
| R-009 | Heading focus ring; staff authenticator step | BT-02 |
| R-010 | Sign-in pages | BT-02 |
| R-011 | Single-field sign-in error shown twice | BT-02 |
| R-012 | Authenticator setup dialog hierarchy | BT-02 |
| R-013 | Manual Refresh buttons | BT-02 |
| R-014 | Workspace and admin h1 size | BT-01 |
| R-015 | Duplicate page and section titles | BT-02 |
| R-016 | Activity rows and list-row pattern | BT-02 |
| R-017 | Empty and error states of workspace lists | BT-02 |
| R-018 | Scene engine and the Animated scenes control | BT-10 |
| R-019 | No 3D in the staff apps | BT-09 |
| R-020 | Home: remove the scroll story, replacement page | BT-05 |
| R-021 | Scroll-driven video for the story | BT-10 |
| R-022 | Story text and picture out of step | BT-05 |
| R-023 | Story double exposure | BT-05 |
| R-024 | Story frame drops and long tasks | BT-05 |
| R-025 | WebGL stages magnify paintings | BT-05 |
| R-026 | Story nav jump; scroll-margin; wallet refetch | BT-02 |
| R-027 | Story Climb chapter emblems | BT-05 |
| R-028 | Light-tier story is a list of posters | BT-05 |
| R-029 | Static poster state keeps dead space | BT-10 |
| R-030 | Lazy images draw empty or broken frames | BT-02 |
| R-031 | Poster bitmaps carry a baked frame | BT-10 |
| R-032 | Home hero composition | BT-05 |
| R-033 | Hero h1 fades in | BT-05 |
| R-034 | Hero and hub hover picture swap | BT-05 |
| R-035 | Featured offers badge and disclaimer | BT-05 |
| R-036 | Orphan "24/7" under FAQ | BT-05 |
| R-037 | Games directory half-empty row | BT-06 |
| R-038 | Two navigation bars on game pages | BT-06 |
| R-039 | Hub hero art; hub card links | BT-06 |
| R-040 | Boosting list aside and package cards | BT-06 |
| R-041 | Rank ladder | BT-03 |
| R-042 | Target below current stays selected (P0) | BT-03 |
| R-043 | Equal or zero-length goal accepted | BT-03 |
| R-044 | Continue with no goal shows a price | BT-03 |
| R-045 | Live estimate never runs on Goal | BT-03 |
| R-046 | Stage off screen while choosing | BT-03 |
| R-047 | Long climbs drop the current rank (P0) | BT-03 |
| R-048 | Emblem size swings | BT-03 |
| R-049 | No names, divisions or stars | BT-03 |
| R-050 | Same-family and one-step overlap | BT-03 |
| R-051 | Stage pointer input | BT-03 |
| R-052 | Current emblem sets the target | BT-03 |
| R-053 | Disabled tiles repeat help text | BT-03 |
| R-054 | Two controls named "Division" | BT-03 |
| R-055 | Stars field range and echo | BT-03 |
| R-056 | Loading and live stages differ | BT-03 |
| R-057 | Long camera moves | BT-03 |
| R-058 | Route leaves the painted stair | BT-03 |
| R-059 | Empty state is scenery | BT-03 |
| R-060 | Details step repeats the stage | BT-04 |
| R-061 | Phone and tablet stage; bottom bar | BT-04 |
| R-062 | Configurator page structure | BT-04 |
| R-063 | Package page rank visual | BT-07 |
| R-064 | Package form timezone, region, server | BT-04 |
| R-065 | Purchase review star plurals | BT-04 |
| R-066 | Shop cards placeholder art and tiles | BT-07 |
| R-067 | Shop filter-options error | BT-07 |
| R-068 | Shop item 3D gem scene | BT-07 |
| R-069 | Shop region notice uses champagne | BT-07 |
| R-070 | Account listings share the key art | BT-07 |
| R-071 | Availability alert missing endpoint | BT-07 |
| R-072 | Account detail purchase summary: keep | BT-07 |
| R-073 | News "Artwork unavailable" | BT-07 |
| R-074 | How it works page | BT-07 |
| R-075 | Workspace column narrow at 1440 | BT-08 |
| R-076 | Orders list leads with the game | BT-08 |
| R-077 | Customer order record header | BT-08 |
| R-078 | Order moment marked played early | BT-08 |
| R-079 | Order moments content and placement | BT-08 |
| R-080 | "Earlier messages" is primary | BT-08 |
| R-081 | Sell-account dialog | BT-08 |
| R-082 | Admin sidebar at 900 px | BT-09 |
| R-083 | Admin overview | BT-09 |
| R-084 | Admin site content editor header | BT-09 |
| R-085 | Admin finance order payments | BT-09 |
| R-086 | Admin reports filter form | BT-09 |
| R-087 | Admin catalog primary buttons | BT-09 |
| R-088 | Admin editor lock on phones | BT-09 |
| R-089 | Admin lists at 390 | BT-09 |
| R-090 | Admin orders table; UUID prefixes | BT-09 |
| R-091 | Admin wide tables at 768 | BT-09 |
| R-092 | Staff order records | BT-09 |
| R-093 | Booster order cards | BT-09 |
| R-094 | Booster Today layout | BT-09 |
| R-095 | Booster calendar "Remove window" | BT-09 |
| R-096 | Booster wallet and earnings copy | BT-09 |

**Per batch:**

| Batch | Items |
|---|---|
| BT-01 | 6 |
| BT-02 | 12 |
| BT-03 | 19 |
| BT-04 | 5 |
| BT-05 | 13 |
| BT-06 | 4 |
| BT-07 | 10 |
| BT-08 | 7 |
| BT-09 | 16 |
| BT-10 | 4 |
| **Total** | **96** |

**Verification by script.** The command below checks every R item from R-001 to R-096 against the register:
- it appears exactly once in the table above;
- it maps to one batch;
- its count matches the register.

Run from the repository root:

```sh
python3 - <<'PY'
import re, collections
plan = open("docs/redesign/review-2026-11-15/implementation-plan.md").read()
reg = open("docs/redesign/review-2026-11-15/register.md").read()
section = plan.split("## 8. Traceability", 1)[1].split("**Per batch:**", 1)[0]
rows = re.findall(r"^\| (R-\d{3}) \|[^|]*\| (BT-\d{2}|not scheduled) \|$", section, re.M)
ids = [r for r, _ in rows]
want = sorted(set(re.findall(r"^#### (R-\d{3}) ", reg, re.M)))
dup = [r for r, n in collections.Counter(ids).items() if n > 1]
missing = sorted(set(want) - set(ids)); extra = sorted(set(ids) - set(want))
print(len(want), "register items;", len(rows), "rows;", "dup", dup, "missing", missing, "extra", extra)
print(dict(sorted(collections.Counter(b for _, b in rows).items())))
assert len(want) == 96 and not dup and not missing and not extra and len(rows) == 96
print("OK: all 96 R items appear exactly once")
PY
```

Result when this plan was written, after the owner's answers, and after the reviewers' plan reviews were applied (15 November 2026):
- `96 register items; 96 rows; dup [] missing [] extra []`
- `{'BT-01': 6, 'BT-02': 12, 'BT-03': 19, 'BT-04': 5, 'BT-05': 13, 'BT-06': 4, 'BT-07': 10, 'BT-08': 7, 'BT-09': 16, 'BT-10': 4}`
- `OK: all 96 R items appear exactly once`

---

## 9. Plan questions and reconciliation

### 9.1 Plan questions P-1 to P-8

These are places where agreed specs pull against each other, or are not specific enough to build. All five reviewers answered P-1 to P-7 in their `plan-review.md` files, and P-8 together with the reconciliation points in their `plan-reconcile.md` files.

| P | Topic | Status |
|---|---|---|
| P-1 | Estimate element at 1024–1199 px | **Closed** in §9.2 PR-1: the 64 px bottom bar. |
| P-2 | Status in list rows and cards | **Confirmed by all five**, as proposed below. |
| P-3 | "Refresh availability & terms" (R-072) | **Confirmed by all five**, as proposed below. |
| P-4 | Hover timing 140 ms | **Confirmed by all five**, as proposed below. |
| P-5 | Same-family climbs (R-050) | **Partly closed** in §9.2 PR-2. The 42 px offset is withdrawn because it overlaps. The common drawing is closed; the rings and label (D14) and the stars-only drawing (D15) go to the owner. |
| P-6 | Stars field defaults (R-055) | **Closed** in §9.2 PR-3: current stars empty and required, goal stars a visible 0. |
| P-7 | Motion setting reduces only | **Confirmed by all five**, as proposed below. |
| P-8 | Staff "Updated …" line against R-006 | **Closed** in §9.2 PR-4: relative under 1 h, R-006 absolute after. |

The parts still split after the reconciliation are owner decisions D14–D16 (§7.1). Until the owner answers, the implementers build the work around them and leave each contested element switchable.

**P-2 · Status in list rows and cards** (BT-01; affects BT-08 and BT-09)
- **The tension.** R-004, closed in round 3, allows a tinted pill only in the order-record header, with list rows using a word plus an 8 px dot. R-089 and R-091 (closed in round 1), R-090 ("keep", with status pills and icons) and the R-076 and R-093 summaries put a "status pill" in list rows and cards.
- **Proposed resolution.** R-004 governs every list row and card, as the later, cross-cutting closure: the word plus the dot, with 14 px icons only on amber and rose. The pill appears only in the order-record header (customer, admin and booster records). In R-089, R-090, R-091 and R-093, "status pill" is read as R-004's word plus dot. Status words never truncate (R-091).
- **Status: confirmed by all five** (each reviewer's `plan-review.md` §2). It was put to them as: R-004 overrides the earlier "pill" wording in those items.

**P-3 · "Refresh availability & terms" on the account detail page** (BT-07)
- **The tension.** R-013 says customer pages carry no refresh control. R-072 keeps "Refresh availability & terms" as a text button.
- **Proposed resolution.** Keep it, as R-072 specifies. It is a purchase-precondition action that re-reads the reservation terms before the buyer commits, not a data refresh. R-013's rule applies to data-staleness controls. The account data still refreshes on focus and visibility as R-013 requires.
- **Status: confirmed by all five** (each reviewer's `plan-review.md` §2). It was put to them as: That reading of R-013.

**P-4 · Hover timing** (BT-01 token; BT-05 and BT-06 cards)
- **The tension.** R-034 specifies card hover as "border jade 40%, art scale 1.03, 200 ms". The identity rule (`register.md` §4.7) says hover takes 120–160 ms.
- **Proposed resolution.** Every hover uses `--dur-hover: 140ms` with `--ease-out`, including the R-034 border and art scale (1.03). 200 ms is read as superseded by the later identity closure.
- **Status: confirmed by all five** (each reviewer's `plan-review.md` §2). It was put to them as: 140 ms for the card hover too.

**P-7 · Motion setting: only less motion** (BT-10a, R-018)
- **The gap.** R-018 says the Preferences motion setting "defaults to the device setting". It does not say whether a viewer may choose more motion than the device's reduced-motion request asks for. The retired "Animated scenes: On" did allow that.
- **Proposed resolution.** Two options: "Follow device" (the default) and "Reduce motion". The setting can only reduce motion. It never overrides a device `prefers-reduced-motion: reduce`, in line with the accessibility requirement in `environment.md` §1.
- **Status: confirmed by all five** (each reviewer's `plan-review.md` §2). It was put to them as: That no "more motion" option ships.

**P-8 · The staff-queue "Updated …" line against R-006** (BT-01 formatter, BT-02 staff queues)
- **The tension (unslop 3).** R-013's final spec puts a muted 13 px "Updated 2 min ago", a relative time, beside the staff-queue refresh icon. R-006's final spec allows relative time only in activity and notification feeds and the "Latest update" line, and requires absolute time everywhere else, "including list 'Updated …' meta".
- **unslop's proposed resolution.** R-013's staff-queue staleness line is the single named exception to R-006. It is relative under 1 h ("Updated 2 min ago") and absolute after that ("Updated 09:12"), with the absolute time in `title` and `aria-label`.
- **Status: closed** in §9.2 PR-4 (all five).

### 9.2 Plan reconciliation

> **Owner answers, 15 November 2026:** D14 two rings plus one line; D15 small filled bar; D16 5 × 2 grid with names (see `owner-answers.md`). The switches built for D14–D16 are not needed; build only the chosen option.


The reviewers answered §9.2 in their `plan-reconcile.md` files (round 2 of the reconciliation). Each point below gives its status and final wording first, then every reviewer's round-2 answer, then the round-1 positions as a record. A point is closed only where all five positions are materially the same. Where a point stays split, the split part is written to the end of `owner-decisions.md` as a new D-item.

#### PR-1 · P-1: the estimate element at 1024–1199 px (BT-03; also BT-05, BT-07). Status: closed.

**Status: closed.** All five chose the 64 px bottom bar (`plan-reconcile.md`). unslop and threejs withdrew their top strips.

**Final wording (written into BT-03 and BT-05):** between 1024 and 1199 px the configurator is one column. The ladder spans the full content width at D2's desktop sizes (56 / 72 / 80 px, stops ≥ 84 px apart). The estimate is the R-061 **64 px bottom bar**: champagne tabular estimate on the left, the D1 Continue on the right, safe-area padding, and `scroll-margin-bottom` on the goal card. The full summary card sits in the flow after the Goal fields, not sticky, and nothing is sticky at the top. From 1200 px the 8/4 split with the sticky summary card at `top: 88px` returns. The home hero stacks the ladder under the h1 below 1200 px. D2's sizes are unchanged at every width.

| Reviewer | Answer | Position (round 2) |
|---|---|---|
| unslop | AGREE | The 64 px bottom bar, with the full summary card in the flow after the Goal fields; withdraws its top strip. Matters: no. |
| taste | AGREE | The 64 px bottom bar, with the full card inline after the Goal fields, not sticky. Would accept threejs's ≤ 72 px top strip, not a 96 px one. Matters: a little. |
| uxpro | AGREE | The 64 px R-061 bottom bar. Matters: yes, moderately (vertical space on 768 px-tall laptops). |
| impeccable | AGREE | The 64 px bottom bar (estimate left, D1 Continue right, safe-area padding, `scroll-margin-bottom`); full card inline, not sticky; 8/4 split from 1200. Matters: a little. |
| threejs | AGREE | taste's wording; nothing sticky at the top; withdraws its ≤ 72 px top row. Matters: no. |

**Round-1 record (`plan-review.md`):**

**Common to all five, and already applied in BT-03 and BT-05:**
- at 1024–1199 px the configurator is one column, with the ladder at the full content width and D2's desktop sizes;
- the 8/4 split with the sticky summary card at `top: 88px` returns from 1200 px;
- the home hero stacks the ladder under the h1 below 1200 px;
- D2's sizes are unchanged.

**Where they differ: what keeps the estimate in view at 1024–1199.**

> **taste:** "Between 1024 and 1199 px the configurator is **one column**, and the ladder takes the full content width at D2's desktop sizes. **The summary does not become a full-width sticky card at the top.** In that range the estimate uses the **R-061 bottom bar** pattern: 64 px, sticky at the bottom, champagne tabular estimate on the left, the D1 Continue on the right, `scroll-margin-bottom` on the goal card. The full summary card sits in the flow after the Goal fields. The 8/4 split with the sticky summary at `top: 88px` returns from 1200 px. The home hero stacks the ladder under the h1 below 1200 px, as proposed. D2's sizes are unchanged."

> **uxpro:** "Between 1024 and 1199 px, the configurator is one column at D2's desktop sizes (the ladder gets the full ≈ 960 px width, as proposed). The estimate summary is not a full card stuck at the top. It becomes R-061's **64 px bottom bar** (estimate in champagne tabular figures, Continue, safe-area padding), and the full summary card sits inline below the Goal fields, not sticky. From 1200 the 8/4 split and the sticky summary card at `top: 88px` return. The home hero stacks the ladder under the h1 below 1200, as proposed."

> **impeccable:** "Between 1024 and 1199 px, the estimate summary renders as the **64 px bottom estimate bar** (the R-061 component: estimate in champagne tabular figures, Continue, safe-area padding), and the ladder takes the full content width (≈ 960 px) at D2's desktop sizes. From 1200 px the 8/4 split with the sticky summary card at `top: 88px` returns. The home hero stacks the ladder under the h1 below 1200 px, as proposed. D2's sizes are unchanged at every width." Acceptance (C4): "the ladder spans the full content width at 56 / 72 / 80 px with stops ≥ 84 px apart; the estimate is the 64 px bottom bar; no other sticky element". From 1200: "only the summary card is sticky at `top: 88px`".

> **unslop:** "Between 1024 and 1199 px, keep the proposal's one-column layout (summary above a full-width ladder at D2's desktop sizes; the 8/4 split returns at 1200), with one change: at these widths the sticky summary becomes a **compact strip of at most 96 px**: the recap "Epic V ★0 → Mythic ★2" left, the champagne estimate and Continue right, "How pricing works" behind its link. It stays sticky at `top: 88px`. The full summary card returns at ≥ 1200. Home hero: stack the ladder under the h1 below 1200, as proposed."

> **threejs:** "Keep the proposed one-column layout at 1024–1199 with D2's desktop sizes on the full-width track, but make the sticky estimate there a **compact summary row**, not the full card: one line, ≤ 72 px tall, estimate (champagne, tabular) + "Continue" (D1 behaviour), full content width, `position: sticky; top: 88px`. The full summary card and the 8/4 split return from 1200. The home hero stacks the ladder under the h1 below 1200, as proposed."

**Combined wording:** none. taste, uxpro and impeccable require a 64 px bar sticky at the **bottom**. unslop (≤ 96 px) and threejs (≤ 72 px, one line) require a compact strip sticky at the **top** (`top: 88px`). No single element is both.

*(The round-1 interim note is superseded by the outcome above.)*

#### PR-2 · P-5: drawing same-family and stars-only climbs (BT-03, R-050). Status: partly closed; two contested parts go to the owner as D14 and D15.

**Status: partly closed.** The common drawing is closed. Two contested parts go to the owner as **D14** (how the two ends are told apart: rings and label) and **D15** (stars-only climbs) in `owner-decisions.md`.

**Closed part (written into BT-03).** On a same-family climb (and on a stars-only Mythic climb):
- the shared family stop shows **one** emblem at the goal size (80 px at ≥ 1024, 64 px at 768);
- nothing is offset along the track;
- for families with divisions, a division sub-track sits under it: one 6 px tick per division (V IV III II I), 12 px apart, centred under the stop inside the 84 px pitch, with the ticks from the current to the goal division filled jade;
- the ticks are not controls: divisions and stars are set with the main stops and the uniquely named division and stars fields (R-054);
- the endpoints keep distinct accessible names ("Current: Epic V, 0 stars", "Goal: Epic I, 3 stars");
- the bounding boxes of the emblem, ring(s), label(s) and sub-track never intersect at 1440, 1024, 768 or in the phone sheet.

Each of these is stated or accepted by every reviewer. taste, impeccable and threejs give the tick geometry; unslop and uxpro adopt impeccable's original "small ticks", which taste's geometry satisfies. All five keep the ticks non-interactive (unslop withdrew its markers).

**Open part (to the owner):**
- **D14, rings and label.** Three combinations are held:
  - two rings (inner neutral for the current rank, outer 2 px jade for the goal) plus one label line "Epic V ★0 → Epic I ★3": unslop, uxpro and threejs;
  - one jade goal ring plus one label line: impeccable, which proposed its original two-ring drawing in round 1 and now joins what it read as the majority, calling everything except no overlap and readable text a preference;
  - two rings plus two labels, left and right, "Now: Epic V ★0" and "Goal: Epic I ★3": taste.
- **D15, stars-only climbs.** Two drawings are held:
  - a short bar filled in proportion to the star range (4 px: unslop and uxpro, through impeccable's original wording; 60 × 4 px: taste);
  - no sub-track, with the difference stated in the label ("Mythic ★10 → Mythic ★25 · +15★"): impeccable and threejs.

**Until the owner answers:** B builds the closed part. The rings, label form and stars-only drawing are one switchable setting each.

| Reviewer | Answer | Position (round 2) | Matters to them |
|---|---|---|---|
| unslop | AGREE | impeccable's round-1 wording and acceptance: two rings (inner neutral, outer 2 px jade), one label "Epic V ★0 → Epic I ★3" (Mythic "Mythic ★5 → Mythic ★20"), division ticks V–I filled jade, Mythic a 4 px proportional bar; withdraws interactive markers. | No |
| taste | AMEND | Two rings (inner 2 px `--text-2`, outer 2 px jade); 6 px ticks 12 px apart; stars-only a 60 × 4 px proportional bar; two labels left and right, "Now: Epic V ★0" and "Goal: Epic I ★3" (stars-only "Goal: Mythic ★25 · +15★"); not controls; disjoint boxes. | No; accepts the second ring, two labels and impeccable's bar |
| uxpro | AGREE | impeccable's round-1 wording: two rings, one label, ticks V–I, stars-only a 4 px proportional bar, markers not controls; drops its two labels and dots. | No |
| impeccable | AMEND | One jade goal ring; one label line "Epic V ★0 → Epic I ★3" (stars-only "Mythic ★10 → ★25 · +15★"); taste's 6 px / 12 px ticks; stars-only climbs have no sub-track; ticks not controls; distinct accessible names; disjoint boxes. Drops its inner ring and its proportional bar. | Only no overlap and readable text |
| threejs | AMEND | Two rings (inner neutral, outer 2 px jade); one label line; taste's 6 px / 12 px ticks; stars-only climbs have no sub-track, label "Mythic ★10 → Mythic ★25 · +15★"; ticks not controls; distinct names; disjoint boxes. | Only the stars-only point, mildly: a proportional bar is unreadable on wide ranges (Mythical Immortal 100–10,000 stars) |

**Round-1 record (`plan-review.md`):**

**Common to all five, and already applied in BT-03's acceptance:**
- **one** emblem at the goal size (80 px at ≥ 1024; 64 px at 768), on the shared family stop;
- nothing offset along the track;
- a row of the family's divisions under it, filled jade between the current and the goal division;
- both values readable as text;
- the bounding boxes of every emblem and label disjoint at 1440, 1024 and 768.

**Where they differ:** the rings, the label form, the tick geometry, the stars-only case, and whether the markers are controls.

> **taste:** "(1) On a same-family climb the stop shows **one** emblem at the goal size (80 px, jade goal ring) with a two-line label: "Epic V ★0 → Epic I ★3" and "Same rank, higher division". (2) Under that stop sits a division sub-track: one 6 px tick per division of the family, 12 px apart, centred under the stop and fitting inside the 84 px pitch. Ticks from the current division to the goal division are jade; the current tick has a `--text-2` ring. (3) A stars-only climb (Mythic tiers) has no sub-track; the label reads "Mythic ★10 → ★25" and the stars delta "+15★" sits in the goal label. (4) The accessible names of both endpoints stay distinct ("Current: Epic V, 0 stars", "Goal: Epic I, 3 stars"). (5) Nothing overlaps at 1440, 1024, 768 or in the phone sheet." Acceptance (C-2): "the bounding boxes of the two endpoint labels and the emblem do not intersect at 1440, 1024 and 768 (DOM rects), and the sub-track's jade ticks run from the current division to the goal division."

> **uxpro:** "When both ends share a family, **one emblem** sits at that family's stop at goal size (80 px), with a jade goal ring outside a neutral current ring. Directly under the stop, a **division scale** shows the family's divisions as ticks (V IV III II I; for star-only families, one dot per star, or "N★" text when there are more than 10 stars). The jade stretch is filled from the current tick to the goal tick. The two labels sit under the scale, left and right: "Now Epic V ★0" and "Goal Epic I ★2". Nothing is offset along the track, so no neighbouring family stop is covered. Under reduced motion the fill is instant."

> **impeccable:** "**Same-family climbs (including stars-only Mythic climbs) draw one emblem at that family's stop**, sized as the goal (80 px desktop, 64 px at 768), with **two rings**: an inner neutral ring for current and an outer 2 px jade ring for goal. One label under it reads "Epic V ★0 → Epic I ★3" (Mythic: "Mythic ★5 → Mythic ★20"). Under the label, a row of the family's divisions (V IV III II I) is drawn as small ticks, with the climbed divisions filled jade (Mythic tiers: a 4 px bar filled in proportion to the star range). Nothing is offset along the track." Acceptance (C2): "Epic V → Epic I shows one 80 px emblem at the Epic stop with an inner neutral and outer jade ring, the label 'Epic V ★0 → Epic I ★3', and the division ticks V–I with IV–I filled; no element overlaps another at 1440, 1024 or 768 (bounding-box check)."

> **unslop:** "For a same-family climb (including Mythic stars-only climbs), the shared family stop shows **one** emblem at goal size (80 px; 64 px at 768). Directly beneath it, a short **sub-track** shows that family's divisions (or the star range for Mythic tiers, in up to 10 equal steps) with two markers, "Now" and "Goal", joined by the jade stretch. Labels under the emblem: "Now: Epic V ★0" and "Goal: Epic I ★4". Each marker has a ≥ 44 px hit area and the same keyboard behaviour as the main stops. No split or diagonal emblem."

> **threejs:** "For a same-family or stars-only climb, draw **one endpoint emblem at goal size (80 px) on the family stop**, ringed jade, with the two-part label "Epic V ★0 → Epic I ★2" (or "Mythic ★3 → Mythic ★10, +7★") and a **division mini-track** under the label: one 4 px tick per division of that family (none for star-only families), filled jade from the current to the goal division. Both values remain readable as text; nothing overlaps at any D2 size. At 768 the same rule with 64 px." Acceptance (C-4): "Epic V → Epic I shows one 80 px emblem on the Epic stop, the label 'Epic V ★0 → Epic I ★0', and a five-tick division track filled from V to I; nothing overlaps (bounding boxes of all emblems and labels disjoint)."

**Combined wording:** none. The positions are mutually exclusive on four points:
- **Stars-only climbs:** taste and threejs want no track; uxpro wants dots, or "N★" text above 10 stars; unslop wants up to 10 equal steps with markers; impeccable wants a 4 px proportional bar.
- **Label:** one combined "A → B" line (taste, which adds a second line; impeccable; threejs) or two separate "Now" and "Goal" labels (uxpro, unslop).
- **Ticks:** 6 px at a 12 px spacing (taste) or 4 px (threejs); the others give no size.
- **Interaction:** unslop's markers are interactive, with ≥ 44 px hit areas; nobody else makes them controls.

**Rings** also differ: one jade ring (taste, threejs) or a neutral inner plus a jade outer ring (uxpro, impeccable). Those two could be reconciled only if taste and threejs accept a second ring.

*(The round-1 interim note is superseded by the outcome above.)*

#### PR-3 · P-6: star field defaults (BT-03, R-055). Status: closed.

**Status: closed.** All five now hold the same position.

**Final wording (written into BT-03 and BT-04):**
- **Current stars** start **empty and required**. No estimate request fires until they hold a valid value. While the estimate waits, the waiting state names the missing field ("Add your current stars"), on the Goal step and on the phone From row, so the wait is never silent.
- **Goal stars** default to a **visible 0**.
- The range is visible in the label from the catalog rule ("Stars (0–5)"), never as a placeholder alone. The hint is hidden while an error shows. The summary and the estimate exclude invalid values.

| Reviewer | Answer | Position (round 2) | Matters to them |
|---|---|---|---|
| unslop | AGREE | Current empty and required, goal a visible 0; estimate waits and names the missing group; withdraws its visible 0 for current. | No |
| taste | AGREE | Current empty and required, goal a visible 0; the estimate line names the missing field. | Yes for current stars |
| uxpro | AGREE | Current empty and required, no estimate until valid; goal a visible 0 (drops "empty" for goal). | Yes for current stars |
| impeccable | AGREE | Current empty and required; goal a visible 0; the waiting state names the missing field. | Yes |
| threejs | AGREE | Current empty and required, with the missing field named; goal a visible 0 (moves from 0 on both). | No, but now prefers it |

**Round-1 record (`plan-review.md`):**

**Common to all five, and already applied in BT-03:**
- the range is visible in the label, from the catalog rule ("Stars (0–5)"), never a placeholder alone;
- the hint is hidden while an error shows;
- the summary and the estimate exclude invalid values.

**Where they differ:** the starting value of the current and the goal stars.

> **taste:** "**goal stars default to a visible 0** (reaching the division is the natural goal); **current stars start empty and required**, and the live estimate waits for them. The phone From row and the "Now" step name the missing field ("Add your current stars") as the first missing group, so the wait is never silent."

> **uxpro:** "**But no default value: the stars field starts empty and required**, sitting directly under each endpoint (it's part of the ladder module). Until both stars are entered, the estimate line reads "Add your stars to see the price" (no skeleton, no number)."

> **impeccable:** "**Current stars start empty and required**; the estimate runs as soon as it is filled. **Goal stars default to a visible 0.**" Acceptance (C5): "Current stars starts empty and required; no estimate request fires until it holds a valid value (network panel); goal stars shows 0 by default."

> **unslop:** AGREE as proposed: "Range in the visible label from the catalog rule ("Stars (0–5)"); the field starts at a visible 0; hint hidden while an error shows; invalid values excluded from the summary and estimate."

> **threejs:** AGREE as proposed: "Range visible in the label from the catalog rule ("Stars (0–5)"), visible default 0, hint hidden while an error shows, invalid values excluded from summary and estimate."

**Combined wording:** none.
- **Current stars:** empty and required (taste, uxpro, impeccable) or a visible 0 (unslop, threejs).
- **Goal stars:** a visible 0 (taste, impeccable, unslop, threejs) or empty and required (uxpro).

*(The round-1 interim note is superseded by the outcome above.)*

#### PR-4 · P-8: the staff "Updated …" line (BT-01, BT-02). Status: closed.

**Status: closed.** Four AGREE with unslop's P-8. unslop AMENDs only by adding that the absolute form is R-006's (with the date when not today), which is what R-006 already requires, so the positions are materially the same. unslop also accepts an absolute-only line.

**Final wording (written into BT-01 and BT-02):** R-013's staff-queue staleness line is the single named exception to R-006. It reads relative while the data is under 1 h old ("Updated 2 min ago"), and after that uses R-006's absolute format ("Updated 09:12" today, "Updated 14 Nov, 18:40" on another day). The absolute time is always in `title` and `aria-label`. Everywhere else, R-006 applies unchanged.

| Reviewer | Answer | Position (round 2) | Matters to them |
|---|---|---|---|
| unslop | AMEND | The exception as proposed, with the absolute form being R-006's, "with the date added when not today"; accepts absolute-only too. | Somewhat: that it is resolved, not the cut-off |
| taste | AGREE | unslop's P-8: relative under 1 h, absolute after, absolute time in `title` and `aria-label`. | No |
| uxpro | AGREE | unslop's P-8. | No |
| impeccable | AGREE | unslop's exception. | No |
| threejs | AGREE | unslop's P-8. | No |

**Round-1 record (`plan-review.md`):**

Round 1: only unslop had stated a position (§9.1, P-8).

#### PR-5 · R-062 field placement (BT-04). Status: closed.

**Status: closed.** impeccable confirms the corrected wording. taste and impeccable add conditions, and uxpro adds the same point as a note: the price must update on Details, where an optional preference changes it. The combined wording below satisfies every stated requirement. unslop and threejs agree with the base wording, which the combined wording keeps unchanged for the normal case.

**Final wording (written into BT-04):**
- Goal holds the ranks, divisions and stars, play mode, and every field that is both `stage: "estimate"` and `required: true` (in MLBB: region and server, as D13's "Where you play").
- Optional estimate-stage preferences (lane and heroes, win rate, completion hours) go on Details.
- **On Details the estimate stays visible** (the summary card from 1200 px, the 64 px bottom bar below it) and recalculates when an optional estimate-stage preference changes. The recalculation shows the same-height "Updating…" state, and a changed figure is never shown without that state (impeccable, uxpro).
- An optional preference moves to Details only if the live estimate keeps running there. For any game where it cannot, that preference stays on Goal, inside a closed "Preferences (optional)" disclosure (taste). B builds the live estimate on Details, so the fallback is expected to be unused; the batch report says per game which case applies.

| Reviewer | Answer | Position (round 2) | Matters to them |
|---|---|---|---|
| unslop | AGREE | The applied wording. | Yes: it is the register's wording |
| taste | AMEND | Applied wording, plus: a preference moves to Details only if the live estimate keeps running there; otherwise it stays on Goal in a closed "Preferences (optional)" disclosure. | Yes (money clarity) |
| uxpro | AGREE | The applied wording; note that the summary's estimate must update on Details when an optional preference changes the price. | No, beyond that note |
| impeccable | AMEND | Confirmed, plus: on Details the estimate stays visible and recalculates with the same-height "Updating…" state; a changed figure is never shown without it. | Yes, the addition |
| threejs | AGREE | The applied wording. | Yes, mildly |

**Round-1 record (`plan-review.md`):**

- **Applied:** unslop's correction 2. Goal holds the ranks, divisions and stars, play mode, and the fields that are both `stage: "estimate"` and `required: true`. Optional estimate-stage preferences go on Details. This restores the register's wording ("every field the estimate … requires").
- **Confirmation needed.** impeccable's review had listed the earlier plan wording ("every field marked `stage: \"estimate\"`") as "checked and correct". This entry asks impeccable to confirm the corrected wording. The other reviewers did not comment.

#### PR-6 · Phone ladder sizes (BT-03). Status: partly closed; the layout goes to the owner as D16.

**Status: partly closed.** The common parts are closed. The sheet's grid and the placement of the rank names go to the owner as **D16** in `owner-decisions.md`.

**Closed part (written into BT-03):** at 390 the From and To rows are 56 px tall; the 12 px mini track stays; the bottom sheet shows the ten ranks with 48 px emblems; every cell is a hit area of at least 44×44 px; the selected cell gets the jade ring. These are stated by unslop, uxpro, impeccable and threejs, and taste's version (48 px emblems, cells ≥ 44 px, jade ring on the selected cell) agrees. taste does not state the row height.

**Open part (to the owner), D16:**
- five columns by two rows with the rank name under each emblem in 12–13 px, two lines allowed (uxpro, impeccable). unslop and threejs specify five columns by two rows but do not mention names;
- two columns by five rows, each cell a full-width 64 px button with the full rank name beside the emblem on one line (taste).

Three reviewers (taste, uxpro, impeccable) ask for visible names. unslop and threejs neither ask for nor reject them.

**Until the owner answers:** B builds the sheet with visible names and the grid as a switchable setting.

| Reviewer | Answer | Position (round 2) | Matters to them |
|---|---|---|---|
| unslop | AGREE | 56 px rows; the sheet shows the ten emblems at 48 px in a 5×2 grid, each with a ≥ 44 px hit area; the mini track stays. | No; any values with ≥ 44 px hit areas that keep ten emblems on one sheet |
| taste | AMEND | 2 columns × 5 rows; full-width 64 px cells with a 48 px emblem and the full rank name beside it on one line; whole cell the hit area; jade ring on the selected cell. | No; any grid that fits the full names |
| uxpro | AMEND | unslop's sizes plus the rank name visible under each emblem (13 px, two lines allowed); current selection ringed. | Yes, only for the visible names |
| impeccable | AGREE | unslop's 5×2 grid of 48 px emblems with the rank name under each (12 px), 56 px rows, ≥ 44×44 px hit areas. | No |
| threejs | AGREE | unslop's suggestion: a 5×2 grid, 56 px rows, 48 px emblems, 44 px hit areas. | No |

**Round-1 record (`plan-review.md`):**

- **The suggestion.** unslop, as a smaller note marked "no change required": "56 px rows and 48 px emblems in a 5×2 sheet grid, with 44 px hit areas" at 390. D2 covers only ≥ 768.
- **Status.** Recorded as a suggestion for the other four to accept or amend. It is not applied.

### 9.3 Parts that wait for the backend session (frontend parts still ship; details in §6.1)

- R-076 and R-075: product titles for shop and account orders.
- R-090: display names in the admin identity columns.
- R-093: the service name and rank route on booster list cards.
- R-020: the backend session's confirmation of the signed-out estimate.

Everything else in the agreed specs is frontend-only on the current contract.
