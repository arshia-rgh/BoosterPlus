# PLAYORA redesign · final local review

**27 November 2026 · Round 27 · Build 30.** All seven independent reviewers and both implementers gave **AGREE**, so the review loop in `implementation-plan.md` §5.6 is complete. The rebuild includes the six proposals from the art director that you adopted (P-1 to P-6) and your rulings on D16, F-12 and the assets. Nothing is committed, pushed or deployed. [Round history](review-log.md) · [Last fix list](round-26-fixes.md) · [Round 27 brief](round-brief-27.md)

## Build 30

The build is in `frontend/build`, built 27 November and served on the review servers since 03:18:

| App | Manifest | Root CSS |
| --- | --- | --- |
| Storefront (also served on 5304 for the moments fixture) | `manifest-57d3fc6f` | `root-C75z7t-n` |
| Admin | `manifest-277d0ace` | `root-DK6gNX8w` |
| Booster | `manifest-38784806` | `root-DuDLCrvI` |

## What passed

| Check | Build 30 result |
| --- | --- |
| §4 engineering | Every step exited 0: build with budgets, typecheck, lint and format; Vitest, 3,141 tests in 417 files on the first run; server, SEO, home, experience and scene budgets (`--boundary`: no Three.js in admin or booster); lifecycle and scene money; measurement. [R27-B.md](R27-B.md) |
| Acceptance | **b30 (AG1–AG3):** 60/60 in both motion modes. **Earlier builds:** b29 48/48, b28 69/69, AC 68/68. **Regressions:** AA, Z, Y and W pass. **Y1 sampler:** 210 cells, 0 moved. |
| Layout shift | 0 shifts on 160 cold order loads (AG4), covering eligible and ineligible completed boosts at 1440 and 390. Reviewers measured 0 on a further 80–259 cold loads each. |
| Money | Champagne, still and taken from data. Money on 1,636 pages is identical to builds 26 and 29, and the jade-on-state sweep found 0 hits. |
| Motion | A's rank-up coin passed 5 of 5 on the build-30 assets: a 336–340 ms turn, played once with no replay; reduced motion shows the 2D emblem. A checked that all 264 storefront assets are byte-identical to that probe build. |
| Phone speed | Every phone route is within build 26 + 10%. **Cold / warm LCP:** home 3,564 / 684 ms, hub 5,836 / 744, boosting 5,600 / 720, custom 5,992 / 724. **CLS:** 0 cold, ≤ 0.004 warm. |

## Verdicts

| Session | Verdict | Notes |
| --- | --- | --- |
| [Impeccable](../impeccable/review-round-27.md) | AGREE | 80 phone rank-sheet states: every name ≥ 4.4 px inside its cell. The closing pass matches round 26. |
| [Three.js](../threejs/review-round-27.md) | AGREE | 3,012/3,012 sweep visits. Build 29's order-page shift is gone. |
| [Design Taste](../design-taste-frontend/review-round-27.md) | AGREE | 88 sheet states. Its 390 public-regression run stopped at a known harness fault (X14), and a direct probe covered the focus check. |
| [Unslop](../unslop/review-round-27.md) | AGREE | 60 sheet states. The closing pass is clean. |
| [UI UX Pro Max](../ui-ux-pro-max/review-round-27.md) | AGREE | Raised the real-network shift on refunded or disputed boosts (F-1, below). |
| [Art director](../art-director/review-round-27.md) | AGREE | P-1 to P-6 are built as specified. Suggests `text-wrap: balance` on sheet names (N-1). |
| [Design-pro](../design-pro/review-round-27.md) | AGREE | 304 captures: 0 overflow, 0 jade state, 0 unstyled money. |
| [Implementer A](R27-A/review-round-27.md) (3D and motion) | AGREE | See the motion row above. |
| [Implementer B](R27-B.md) (frontend) | AGREE | §7 "Final statement" lists the open items below. |

## Decisions and actions for you

1. **Commit and deploy.** Your call; nothing is authorized yet. Production is still `ca30a47` at schema 60.
2. **Rewrite `DESIGN.md`.** You decided on 26 November to rewrite it to the shipped system plus P-1 to P-6 once the build was agreed. That point has come; it still describes the retired story. The rewrite would also settle the old `--fs-title` question in §2.2 and record the D16/F-12 rulings.
3. **Refunded or disputed boosts can jump on slow networks** (UI UX Pro Max F-1, B item 1). The rank-up space is held while the refund and case reads run, then removed if they find one. On real phones this is likely the usual case for those orders: a one-time shift of about 0.087 at 390. Closing it needs a design ruling: a layout whose reserved space never empties, or an overlay.
4. **"9+" on the collapsed admin rail** (AF1). Counts of 10 or more read "9+" on tablets; the exact count is in the accessible name and on the expanded rail. Confirm this suits staff.
5. **Krea commercial use.** Confirm on krea.ai/pricing that your plan covers commercial use before anything goes live. This applies to assets 3 and 3b (portal and battleground art), 7 (Accounts card) and 8 (share image). Asset 2 is now unused (text plates), but its files stay on disk.
6. **Device check.** Check on your own Mac and phone, plus Safari and a screen reader. No session had those; phone figures are emulation over HTTP/1.1.
7. **"Custom rank boost" on fixed packages.** Done on 23 November (backend `service_name` and the admin Service row; `backend-fields.md` item 1). An earlier version of this list showed it as open by mistake.
8. **Featured offers read their ranks from the title** (AF2). The owner asked the backend session to add real plate fields on 27 November; in progress.
9. **Clean-up.** Approve deleting the retired files listed in the earlier report below, and `frontend/build-review-medallions/` with its ignore entry.

## Non-blocking follow-ups (P3)

| # | Item | Raised by |
| --- | --- | --- |
| 1 | **Rank-name wrapping:** at 320, "Mythical Glory" fits on one line while "Mythical Honor" and "Mythical Immortal" wrap to two. `text-wrap: balance` or a matching break would even it out. | impeccable, art director N-1, design-pro |
| 2 | "Mythical Glory" sits 0.5 px inside its border at 5 across on a 522–575 px sheet. | design-pro |
| 3 | **Gaps from round 23:** package pages show the climb as From/To rows rather than the 80 px ladder (F-04); the ladder doesn't redraw when a value changes (P-1); the portal has no no-climb variant (P-4, not reachable with today's catalog). | B |
| 4 | Phone custom-boost LCP is near its limit (5,984–6,196 ms against 6,204). Any added weight there would cross it. | B |
| 5 | The 640 w phone hub banner is soft on 3× screens. Accepted for AE13's LCP. | B, art director |
| 6 | The test suite is sensitive to machine load. Three tests were fixed by waiting for their element, with their assertions unchanged. | B |
| 7 | Known harness issues: the stale "6 conversations" marker, the booster finance `waitForURL` timeout at 390, and design-taste's X14 stop. | reviewers |

## Scope

The sign-off covers the local production-mode fixture build on `main`, on top of `427ba50f`. No commit, push, deployment or live transaction was performed, and none is authorized by this report. Motion was timed in headless GPU Chromium, not on a physical device.

## Where everything is

- **Plan and rules:** `implementation-plan.md`, `owner-answers.md`, `owner-decisions.md`, `register.md`, `environment.md`.
- **Art director's adopted proposals:** `art-director/proposals-spec.md`.
- **Round history:** `implementation/review-log.md`, with fix lists `round-22-fixes.md` to `round-26-fixes.md` and briefs `round-brief-22.md` to `round-brief-27.md`.
- **Final reviews:** each reviewer folder's `review-round-27.md`, plus `implementation/R27-A/` and `implementation/R27-B.md`.
- **Assets:** `docs/brand/playora/redesign-assets-2026-11-15/`.

<details>
<summary>Earlier report (builds 14–20, 21–23 November 2026)</summary>

**Build 20 received five OBJECT verdicts. Repairs and verification are in progress.** The owner reopened the three findings below and asked for a full independent review. All five reviewers completed it. The 503 return and the original admin money examples passed. WebKit still obstructed Image limits in standalone support at 1024 px. The full review recorded 15 distinct findings, including the remaining WebKit issue. [Findings and evidence](round-17-fixes.md) · [Round history and five independent reports](review-log.md) · [Next review brief](round-brief-18.md)

**23 November 2026 · Round 16 · Build 19.** All five independent reviewers and both implementers gave **AGREE**. The two round-15 objections about admin phone editors are closed. Below 768 px, staff can read case decisions, refund proposals, booster pay and seller terms. Conversation status and assignment remain available. At editing widths, eligible staff still have the corresponding controls. [Round history](review-log.md) · [Implementer sign-offs](handoffs.md)

## What passed

| Check | Build 19 result |
| --- | --- |
| Phone editors, primary actions and alerts | The expanded-disclosure check passed on 267 admin routes. The editable listing and request views each had one primary action. The five phone alert timestamps stayed together. |
| Layout stability | B recorded zero layout shift in 378 admin order loads, ten further loads of the previously shifting Overview, 40 customer/admin review loads and 31 seller loads. Independent reviewers repeated these measurements. |
| Application checks | All 12 ordered engineering checks exited successfully. The three apps built, 3,070 component tests, 26 server tests and four SEO tests passed, and all existing budgets held. |
| Motion and money | Measured payment amounts stayed still. The Paid step waited for visibility, played once and stayed still on reload. The hardware-browser check released all 11 created contexts. Staff pages loaded no scene code in the boundary and lifecycle checks. |

[Build verification and measurements](R16-B.md) · [Motion evidence and case-fixture limits](handoffs.md)

## Independent verdicts

| Reviewer | Overall verdict | Detail |
| --- | --- | --- |
| [Design Taste](../design-taste-frontend/review-round-16.md) | AGREE | V5’s layout measurement passed. The reviewer marked its 503 header check FAIL at P3 because two links return to the review list. |
| [Impeccable](../impeccable/review-round-16.md) | AGREE | V1–V6 passed. The reviewer recorded the same 503 issue separately. |
| [UI UX Pro Max](../ui-ux-pro-max/review-round-16.md) | AGREE | V1–V6 passed. Simultaneously expanded conversation controls can cover attachment help on phones. |
| [Unslop](../unslop/review-round-16.md) | AGREE | V1–V6 passed. Agreed booster pay uses the body-text colour. |
| [Three.js](../threejs/review-round-16.md) | AGREE | V1–V6 passed. Its sweep covered 876 page checks, and all 456 cold loads measured zero layout shift. |

## Open P3 findings

- **Review error navigation.** When the initial admin review read returns 503, “Reviews” and “Back to review list” lead to the same list. Keyboard retry recovers the record. [Impeccable](../impeccable/review-round-16.md)
- **Money styling.** The standalone agreed-pay amount and two refund-heading amounts use body white. The design specifies champagne for these amounts. [Design Taste](../design-taste-frontend/review-round-16.md)
- **Phone attachment help.** Opening both “Details & actions” and “Attach image” can cover the “Image limits” touch target at 390 px. Closing “Details & actions” restores access. [UI UX Pro Max](../ui-ux-pro-max/review-round-16.md)

## Scope and owner follow-up

The sign-off covers the local production-mode fixture build on `main`. No commit, push, deployment or live transaction was performed. Physical-device, screen-reader and natural-trackpad verification remain open. The slow phone configurator measurement attempted hidden desktop controls and provides no touch-selection timing. Existing customer-case fixtures supplied stale detail versions; A separately verified a new-case form against the unchanged fixture and isolated the reply editor with a browser-local matched version. [Engineering limitations](R16-B.md) · [A’s evidence](R16-A/attempt4/result.json)

The earlier package-title and customer-name display work landed in build 17. The previous report also records owner decisions about the title-size token, commercial asset rights and cleanup of retired files and the medallion comparison build. The redesign and its test evidence remain in the local working tree. [Backend handoff](../backend-fields.md) · [Owner decisions](../owner-answers.md)

<details>
<summary>Original build 14 owner report, 21 November 2026</summary>

The sections below preserve the earlier result and the follow-ups the owner subsequently reopened. The [round 12 fix list](round-12-fixes.md) and [review log](review-log.md) track that work through build 19.

## Outcome

The rebuild is final under `implementation-plan.md` §5.6.
- **Reviewers:** all five ended round 12 on build 14 with **AGREE**: impeccable, threejs, design-taste-frontend, unslop and ui-ux-pro-max (`<folder>/review-round-12.md`).
- **Implementers:** both stated **AGREE**: A (3D and motion) in `BT-10b-A.md` and B (frontend) in `R11-B-notes.md`, each under "Final statement".

**Build 14** (`frontend/build/storefront|admin|booster`, built 21 November at 02:22) passed every §4 check:
- build, typecheck, lint and format;
- Vitest with coverage and the server tests;
- budgets with `--boundary` (no Three.js in the admin or booster apps);
- lifecycle, the money check and measurement.

A's coin acceptance also passed. The turn ran 346 ms on its own clock, and threejs measured 336–350 ms against the 360 ms limit; the unchanged coin drew 0 times. Evidence is in `R11-B/checks/build14/` and `BT-10b-A.md`.

**What was not done:**
- **Nothing is committed, pushed or deployed.** The working tree has 329 modified and 122 untracked paths on top of `427ba50f`.
- **No live tests.** Motion was measured in headless GPU Chromium, labelled as such. There has been no physical-device or assistive-technology pass.

## Decisions and actions for you

1. **Commit and deploy.** Your decision; nothing is authorized yet. Live production is still `ca30a47` at schema 60.
2. **"Custom rank boost" on fixed packages.** Booster Today, the booster record and the admin record's Service row call every order "Custom rank boost", even a fixed package. Fixing this needs a backend change (a service name for packages), which was outside this rebuild's scope.
3. **`DESIGN.md` §2.2.** It lists eight type sizes. The rebuild added a ninth token, `--fs-title` (1.5 rem), for the fixed 24/30 game name (R-037). Approve adding it to `DESIGN.md`.
4. **Krea commercial use.** Confirm on krea.ai/pricing that your plan covers commercial use of the generated shop item pictures (asset 2) and the Accounts card picture (asset 7), plus the share image (asset 8), before anything goes live.
5. **Device check.** Natural trackpad scrolling has no valid evidence (threejs N-5). Check it on your own Mac and phone, along with a screen-reader pass.
6. **Deleting retired files.** They are unimported but kept on disk, as the plan requires. Approve deleting them:
   - Home: `home/story.tsx`, `home/story.css`, `home/scenes/*`, `home/service-artwork.tsx`, `home/service-symbol.tsx`, `home/introductions.ts`.
   - Scenes: `scenes/poster.tsx`, `scenes/preference.tsx`, `scenes/item-stage.tsx`, `scenes/moment-region.tsx`, `catalog/ascent-stage.tsx`, `catalog/ascent-slot.tsx`, `orders/moment-wiring.tsx`, with their tests.
   - Posters: the retired scene posters and preview pictures that `scripts/copy-preview-assets.mjs` still copies into the storefront build.
   - Keep `scenes/ascent-model.ts`, `scenes/moment-state.ts` and `scenes/types.ts`. They are still live 2D code unless they are moved first (`handoffs.md`, H-BT10a-1).
7. **Review build cleanup.** `frontend/build-review-medallions/` was the OA-2 side-by-side build and is no longer served. After you approve, delete it and remove its ignore entry from `frontend/eslint.config.js` (line 47).

## Non-blocking follow-ups (all P3)

All five reviewers recorded these, and both implementers recommend them as follow-ups. None affects money, order state, privacy or a customer task being blocked.

| # | Item | Raised by | Fix |
|---|---|---|---|
| 1 | **K8 has no effect.** The phone order title stays 32 px and wraps to three lines, because B's rule loses on specificity. | all five | Set `--fs-h1: var(--fs-h2)` on the h1 in place of `font-size`, and add a test of the computed size at 390. |
| 2 | **Customer stepper shows "In progress" unchecked on a finished boost.** | impeccable N6 | Correct the stepper's done state. It's a small status-truth error, but customers see it. |
| 3 | **Admin submission review shifts on load at ≥ 768;** smaller shifts on audit, customers, support and settings pages. | impeccable N2, unslop N1, uxpro F-1, threejs F3 | Same pattern as J4/K4: one skeleton at the final height until the first read answers. |
| 4 | **Admin order record:** the visible title is an h2 and the page's h1 is a hidden "Order …". | threejs F4, uxpro N-1 | Make the visible product title the h1 in `RecordShell`. |
| 5 | **Phone payment moment** can play, using its once-only flag, while the Paid step is under the tab bar. | threejs F2 | A: an IntersectionObserver bottom `rootMargin` equal to the tab bar height, plus a hook test at 390. |
| 6 | **Focus ring on the last phone tab is clipped.** | impeccable N3 | Scroll padding on the tab row. |
| 7 | **Totals on the customer order list are white,** not champagne (D1). | impeccable N4 | Same fix as J6. |
| 8 | **The needs-information record has three jade primaries.** | unslop N3 | Keep one primary, as K7 did. |
| 9 | **The finance tab row opens scrolled.** | impeccable N5 | Scroll the active tab into view only when it is off-screen. |
| 10 | **Review stack order:** "Withdraw" sits above "Edit and resubmit". | taste note 7 | Your call; it's a matter of taste. |

## Where everything is

- Plan and rules: `implementation-plan.md`, `owner-answers.md`, `register.md`, `environment.md`.
- Round history: `implementation/review-log.md` (round 12 verdicts at the end); fix lists in `round-8-fixes.md` to `round-11-fixes.md`.
- Each reviewer's final review: `impeccable/`, `threejs/`, `design-taste-frontend/`, `unslop/` and `ui-ux-pro-max/`, in `review-round-12.md`.
- Asset files and checks: `docs/brand/playora/redesign-assets-2026-11-15/`.

</details>

</details>
