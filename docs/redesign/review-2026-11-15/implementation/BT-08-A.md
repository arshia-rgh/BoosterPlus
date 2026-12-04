# BT-08 · A part: order moments in the status card

Implementer A, 20 November 2026. Source only. No runs on the shared machine until B's BT-08 build.

## What changes

The order record had the last scene in the storefront: the confirmation moment region (`scenes/moment-region.tsx`, loaded through `orders/moment-wiring.tsx`). BT-08 retires it (R-079). The moments move into the status card, as two plain CSS fills:
- **Payment**, for every order kind (unslop 1): the "Paid" step's segment fills over `--dur-value` (320 ms). The amount never moves.
- **Completed**, for boosts only (D9): the order's read-only Rank Ladder fills once over `--dur-fill` (600 ms), using the existing ladder first fill. A completed shop or account order gets the plain status change with a still check mark.
- **Check mark (D8):** in both moments, the step's check appears when the fill ends, with no motion of its own: an opacity step at the end, with no fade.
- **R-078:** the played flag is written only after the moment has been in view for its full duration.

The interface is handoff H-BT08-1. B's markup is pending.

| File (A) | Change |
|---|---|
| `app/orders/moment-slot.tsx` | New `OrderMomentContext`, `OrderMomentRuntime` and `useOrderMoment(detail, events, receipts)` → `{ kind, play, pending, ref }`, plus `momentDurationMs`. `MomentRegionsContext`, `useMomentRegions` and `LazyMoment` are removed now that B's root and workspace have switched; the retired `moment-wiring.tsx` keeps its own prop types. |
| `app/orders/moment-runtime.ts` (new) | Storefront-only runtime: `decide`, which uses the existing `momentFor` gates with D9 applied and the request moment retired; and the synchronous `played` and `markPlayed`, with a built-in SHA-256 that gives the old keys. Only `root.tsx` imports it. |
| `app/orders/order-moment.motion.css` (new) | The two fills and the check steps. All durations come from tokens; there are no rules of A's own for reduced motion. |
| `app/orders/moment-signals.ts` | Keeps `momentInput` and `useBoostClear`, and adds `useBoostClearState` (`{ clear, checking }`). The scene projection (`momentScene`, `targetFamily`) and its `scenes/assets` and `moment-region` imports moved into the retired `moment-wiring.tsx`, so the order record no longer pulls scene asset code. |
| `app/orders/moment-wiring.tsx` | Retired: unimported once the root switches, and kept on disk. It now holds the scene projection it alone uses. |
| `app/scenes/moment-state.ts` | `flagKey` is exported as `momentFlagKey`, so the new moments use the same `playora.moment.*` keys. A moment already played under the old region is not played again. |
| `app/orders/order-moment.test.tsx` (new) | 26 cases, listed below. |
| `app/catalog/rank-ladder.motion.css` | `data-fill="still"`: a read-only ladder that isn't filling has no transition (H-BT08-2). |
| `scripts/check-scene-lifecycle.mjs` | Order record hops, signed in (`BT-08-A/lifecycle-bt08.diff`). |
| `scripts/check-scene-money.mjs` | Section 4, order amounts through both fills (`BT-08-A/money-bt08.diff`). |

## Why the hook is injected

`customer-workspace.tsx` is also in the admin build. `check-scene-budget.mjs --boundary` fails any admin or booster bundle that contains `playora.moment.` or a chunk named `moment-(wiring|region|state)`. The lifecycle check also matches a chunk named `moment-wiring`.

So the flag code lives in `moment-runtime.ts`, and only the storefront root imports it, through `OrderMomentContext`. With no provider, as in the admin and booster builds, the hook returns `{ kind: null, play: false }`, reads nothing and observes nothing. `moment-slot.tsx` and `moment-signals.ts` contain neither marker.

## How a moment plays

1. **Decide.** The moment is decided on server-confirmed state only, with the gates unchanged from `momentFor`:
   - for payment: a settled contract, `payment_verified`, no assignment, receipts loaded with none still being checked, and the 24-hour window;
   - for completed: the boost's refunds and cases read for this revision and both empty (D-3D-4).

   It returns `payment`, or for custom and package orders `completed`.
2. **Read the flag.** Only then is the played flag read. `play` is true if this browser has not seen this order's moment. A failed read counts as played (fail closed). The result is kept for the page view, so a later re-read of activity or receipts never takes a fill away halfway.
3. **Hold until seen.** The CSS keeps the "Paid" segment empty and the ending check hidden. The hook adds `data-moment-seen` to the card when the moment is in view on a visible page. For payment, "in view" means at least half the "Paid" step. For completed, it means the whole ladder rail, the ladder's own first-fill rule. Without either part, half the card counts.
4. **Write the flag (R-078).** The flag is written only after the moment has stayed in view for the token's duration. The duration is read from the computed `--dur-value` or `--dur-fill`: 320 or 600 ms, and 0.01 ms under reduced motion. Leaving the view or hiding the tab restarts the wait. Without `IntersectionObserver`, the end state shows and no flag is written.

**Pending (H-BT08-2).** For a completed boost, the hook returns `pending: true` while its refunds and cases are being read. B holds the ladder in its own `pending` state then, so an unplayed completed boost never draws full and then empties. The flag read is synchronous, through a built-in SHA-256 giving the same keys as before. So `kind`, `play` and `pending` are all known in the render that decides, and an already played moment is never pending.

**Known limit (payment only).** The decision needs the receipts and the activity, which load after the first paint. If the "Paid" step is already on screen when they arrive, it shows filled for those first frames, then empties for one frame and fills. A held-empty "Paid" step before the decision would misstate a confirmed payment, so the status renders first (spec §10.1).

## Diffs to the two checks (OA-1, every number unchanged)

**Lifecycle (`BT-08-A/lifecycle-bt08.diff`).** New `orderHops` go between `/terms` and `/`: `/account` → `/orders` → paid boost `…0005` → `…0005/payment` → `/orders` → completed boost `…0007` → `…0007/progress`. Changes:
- The navigation context signs in as Maya first, with the fixture's review shortcut.
- Each cold context for an order hop signs in before it starts watching.
- Section 1 deduplicates paths, because `/orders` is visited twice per round.

Nothing else changed: 5000 ms cold wait, 15 000 ms timeouts, 800 ms dwell, three rounds, 12 000 ms keep-alive, and both viewports. The only new digits are the fixture order ids and "BT-08".

**Money (`BT-08-A/money-bt08.diff`, against the BT-07 version that ran on build 9).**

Featured step:
- `featuredRow()` now waits up to the script's existing 10 000 ms for a `.home-offer-price` before deciding a page has none. Without the wait, the client-loaded rows on the boosting list, shop and accounts list were missed on build 9 (see the correction in `BT-07-A.md`).
- Section 3 adds `/games/mobile-legends/accounts`.

New section 4 runs on `…0005/payment` (payment fill) and `…0007/progress` (ladder fill) at 1024 × 900, 1440 × 900 and 1440 × 1200, in a fresh signed-in context so the flag is unset. It waits up to the script's existing 10 000 ms for `[data-moment][data-moment-play]`, scrolls the card into view and waits for `data-moment-seen`. It then runs the existing first-fill capture (14 × 70 ms) with the value rule. On a fixture where the moment doesn't qualify, the amounts are still checked and the log says so.

New literals:
- the three existing viewports;
- the existing 10 000 ms timeout;
- the fixture order ids;
- the section number "4.";
- "BT-08" and `MOCK_MOMENTS=1` in comments.

## Checks run (A's own)

| Check | Result |
|---|---|
| `npm run typecheck` (three apps) | pass |
| `npx eslint` on the 5 changed `.ts`/`.tsx` files, the new test and both scripts | exit 0 |
| `npx stylelint app/orders/order-moment.motion.css` | exit 0. The first attempt failed `selector-max-specificity` (0,3,0); the card state is now in `:where()` |
| `npx vitest run` on `order-moment.test.tsx`, `moment-signals.test.ts`, `boost-clear.test.tsx`, `scenes/moment-state.test.ts`, `moment-region*.test.tsx` and `ui/first-view.test.tsx` | 7 files, 86 tests pass, with B's switched root and workspace in source. Earlier failures, all corrected: jsdom doesn't resolve custom properties (the duration test stubs `getComputedStyle`); after the `pending` change, the ladder test now answers the refund and case read first; and a missed import |
| `npx stylelint` on both motion CSS files | exit 0 |

The 16 new cases cover:
- no runtime (admin): nothing plays;
- the decision waits for the flag;
- the fill is held until seen;
- the flag is not written at 319 ms and is written at 320 ms;
- leaving the view restarts the wait;
- a hidden tab doesn't count as watching;
- completed waits for the whole rail and 600 ms;
- half the card counts as a fallback;
- an already played moment doesn't play;
- a failed flag read doesn't play;
- the moment is kept for the page view;
- with no `IntersectionObserver`, no flag is written;
- duration parsing;
- D9 kind mapping;
- the same flag keys, with no order id in clear;
- fail-closed storage;
- a shop completion gets no fill, and a boost needs a clear refund and case read;
- `pending`:
  - held while a completed boost's refund and case read runs, then playing;
  - ending with no moment on a refund;
  - never pending once played;
  - payment never pending;
- SHA-256: three FIPS 180-4 vectors, `crypto.subtle` at ten lengths, and the old keys for both fixture order ids.

**Region test made deterministic (`scenes/moment-region.test.tsx`).** In B's full Vitest run, 2 cases failed: "is removed at once…", and then `localStorage.length` 1 instead of 0 in the next case. Both pass alone. The cause is the test, not BT-08. The retired region claims its flag through asynchronous `crypto.subtle`, and `settle()` waited a single `setTimeout(0)`, which a loaded run can outlast. The late claim then writes into the next test's cleared storage. `claimMoment` is unchanged; my only change in `moment-state.ts` is the exported key name.

`settle()` now waits for every digest started, tracked by a spy that calls the real digest. To show this closes the race, a temporary copy with the digest slowed by 30 ms failed 5 of 9 cases with the old `settle()` and passed 9 of 9 with the new one. The copy was then deleted. The fixed file passed 3 of 3 runs alone.

**Lint note for B.** `react-hooks/refs` treats the whole result as a ref once `.ref` reaches a `ref` prop. Destructure it: `const { kind, play, ref } = useOrderMoment(...)`.

## Still to do

1. B (H-BT08-2): pass `firstFill` with `pending`, add `data-fill="still"` for a read-only ladder that isn't filling, and destructure the hook.
2. Done: H-BT08-1 applied by B, and the old exports removed by A.
3. On B's build:
   - liveness;
   - the lifecycle check (8 public and 7 signed-in hops);
   - the money check (on a moments fixture, so the fills actually play);
   - a negative test: a count-up injected on an order amount (`BT-08-A/make-negative.py`, `INJECT=order`; generated and syntax-checked in source, `node --check`);
   - the boundary check, from B's §4 run: no `playora.moment.` in the admin or booster bundles;
   - liveness again.

## Build 10 results (20 November 2026)

Run on `http://implb.localhost:5407`: B's build 10 storefront on B's moments fixture 8176 (`MOCK_MOMENTS=1`), while B measured on 5401. The headless Chromium used the real GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`. The asset fingerprint was `ae4ac9bf3b4fa9646f00f03bcea976e213069360` at the start and end of all three runs (06:40–07:13). Logs, run scripts, generated negatives and probes are in `BT-08-A/build10/`.

| Step | Result |
|---|---|
| Liveness, before and after | 4/4 viewports each |
| Lifecycle, cold (section 1) | All 15 routes requested no scene chunk and showed no canvas: the 8 public hops plus `/account`, `/orders`, `…0005`, `…0005/payment`, `…0007` and `…0007/progress` |
| Lifecycle, navigation (section 2) | **FAIL: a real defect.** Clicking the `…0005` card on `/orders` ended on `/orders/…0005.data/progress`, and the API then answered 404. `orderDestination()` (B's `orders/presentation.ts`, unchanged from HEAD) linked cards to `?section=progress`. The `routes/order.tsx` loader redirect built its target from the single-fetch `…/:id.data` path. Reproduced in a separate probe. A cold load works. B fixed both ends for build 10.1 (path-form links, `.data` stripped before redirecting). The check is unchanged; only its hops follow the new links: card → `…/progress`, then the Payment or Overview tab |
| Money, first run | Featured rows on the boosting list, shop and accounts list: 1 slot each, 0 changed frames at all three viewports. Payment and completed moments played at every viewport. Section 4 then failed: the amounts sit below the status card at 900 px tall, and Progress has no amounts. That was my script's fault (see below) |
| Money, final (`b10-money3`) | **PASS.** At all three viewports, the payment fill on `…0005/payment` plays with the amount "Paid USD 48.00 from your wallet" in view and 0 changed frames over 14 captures. `…0007/progress`: completed moment playing, no amounts in this section. All featured rows: 0 changed frames |
| Count-up `first`, `change` | FAIL as intended: 12 and 15 intermediate values |
| Count-up `featured` | FAIL as intended: 59 intermediate values (38 before the reveal change) |
| Count-up `featured0` (new, stricter) | New check: FAIL as intended, 46. **The BT-07 check: PASS, 0**, so it was blind to this case |
| Count-up `order` | FAIL as intended: 2 intermediate values, one each at 1440 × 900 and 1440 × 1200, none at 1024 × 900. The 700 ms injected count runs only during the first one or two captures. Whether it is caught depends on the original capture cadence (14 × 70 ms, unchanged) |

**Section 4 timing.** A per-step timing of section 4 (`probes/sec4-timing.mjs`) shows the first capture lands 17–50 ms into the 320 ms payment fill, with `order-moment-fill` still running. So the fill is actually watched; the pass doesn't come from capturing too late.

**Check corrections made during this run (structural, no number changed):**
1. **Section 4 brings the amount into view.** It now waits for the moment, reveals the card, waits for `data-moment-seen`, then reveals the first amount. In a 900 px viewport this keeps the "Paid" step and the amount both on screen: 200 px and 470 px from the top. A section with no amounts logs "no amounts in this section" instead of failing on a missing slot.
2. **No stability-waiting scrolls.** Playwright's `scrollIntoViewIfNeeded()` and `hover()` wait until the element is stable, and a price that is counting up never is. So the check waited a count out before its first capture: 900 ms in section 4, measured. All scrolls now use `reveal()`, the DOM's own `scrollIntoView({ block: "nearest" })`, and the featured hover uses `{ force: true }`.
3. **Settled before the reveal.** The featured step now reads its settled values before revealing the row, not after. The BT-07 order (reveal, a `settled()` of at least 600 ms, then capture) let a price that moves on coming into view finish before the first capture. The `featured0` result above shows this: the BT-07 check passed, the new one failed as it should.
4. **The order harness.** It matches an amount that is one text node with words around the number, and finds the node again each frame.

## Build 10.1 results (20 November 2026)

B's 10.1 adds only the order-link fix: path-form `orderDestination`, and `.data` stripped in the order loader. Run on `http://implb.localhost:5407` (fixture 8176), headless GPU `ANGLE Metal Renderer: Apple M4 Pro`. The asset fingerprint was `8f9b5024d3ddc8d2cde7f05ead6852864ee1051f` at the start and end of both runs. Logs are in `BT-08-A/build10.1/`.

| Step | Result |
|---|---|
| Liveness, before and after | 4/4 each |
| Lifecycle, first run (`b101-lifecycle.log`) | All 15 cold routes and every click hop now pass, so B's link fix works. It failed on one name match: `/account requested scene chunks: portal-Bn_96dsg.js`. That chunk is the account route (`routes/portal.tsx`, 781 bytes), importing only the JSX runtime, `portal-router` and `identity`, with none of the scene markers. A bare `portal` I had put in the name list in BT-05 never matched a scene chunk: the portal scene builds as `scene-portal`, which `scene-[a-z]+` matches, and no scene module is named `portal`. The order hops reach `/account` for the first time, so the collision showed up now. The bare `portal` is removed; every script, including `portal-*.js`, is still read for the `WebGLRenderer` and scene-host content markers. Tested against the real chunk names: `scene-portal`, `moment-wiring` and `three.core` still match; `portal`, `portal-router` and `climb-path` don't. |
| Lifecycle, after the fix (`b101-lifecycle2.log`) | **PASS.** 15 cold routes with no scene chunk and no canvas. 3 rounds over 8 public and 7 signed-in hops, all by visible-link clicks. After the keep-alive: 0 canvases, 0 WebGL contexts created ("no 3D anywhere"). |
| Money (`b101-money.log`) | **PASS** (the same as build 10's final run): order amounts and featured rows have 0 changed frames; Progress has no amounts. |

**Done on build 10.1:** liveness, the lifecycle check, the money check and liveness again. The count-up tests ran on build 10, and 10.1 changes only order links. **Boundary (B's §4 on 10.1):** `check-scene-budget.mjs --boundary` exited 0, reporting "admin bundle: no scene code" and "booster bundle: no scene code". B's `grep -rl "playora.moment." build/admin build/booster` found 0 files. A re-ran that grep on the same build output and also found 0. In the storefront the key appears only in the root chunk that carries `moment-runtime.ts`, as designed.

## Build 10.3 results (20 November 2026)

B's 10.3 changes only the shop list: the loader waits for the first products, and products already read render outside the Suspense boundary (shop CLS 0). The full lifecycle and money checks ran on `http://implb.localhost:5407` (fixture 8176), covering the shop list and the shop item, from 08:15 to 08:20. The asset fingerprint was `f7c9ab79c6d17dc43618d726269522fcae028a64` at the start and the end. Headless GPU: `ANGLE Metal Renderer: Apple M4 Pro`. Logs are in `BT-08-A/build10.3/`.

| Step | Result |
|---|---|
| Liveness, before and after | 4/4 each |
| Lifecycle | **PASS.** The shop list and item requested no scene chunk, cold and across 3 rounds; 0 canvases and 0 WebGL contexts after the keep-alive |
| Money | **PASS.** The shop featured row has 0 changed frames at all three viewports, as do every other money slot and the order amounts |

## Round 8 fix: uxpro N-1 (20 November 2026, source)

**Finding.** At 1024×768, 1280×800 and 1440×360, and under reduced motion, the first frame of `…0007/progress` showed the done step's check at full opacity, before the moment set `play` and hid it, for about one frame.

**Cause.** The completed moment can be decided only after the order's activity loads. Until then `kind` and `pending` were both unset, so nothing held the check. The ladder was already held from the refund read on, but not before the activity arrived.

**Fix (A):**
- `useOrderMoment`'s `pending` also covers an **undecided** completed boost: a settled custom or package order, last updated inside the 24-hour moment window, not yet played in this browser, whose activity is still loading (`events === undefined`). Once the activity is in, the existing rule covers the refund and case read. A failed activity read (`null`), an order last updated outside the window, or an already played moment is never held.
- `order-moment.motion.css` adds `:where([data-moment-pending]) [data-step="done"] .order-step-check { opacity: 0 }`. The check appears once the moment is decided.
- 5 new tests: pending while loading; not after a failed read; not outside the window; not when already played; pending through the refund read, then playing. `order-moment.test.tsx` then had 28 tests, all passing. An earlier version of this line said 33, which was a miscount.

**B (H-BT08-3):** render `data-moment-pending` on the card, and pass `undefined` while the activity loads.

**Verification on B's next build:** the first-frame capture at the three sizes and under reduced motion.


## Round 8 fix: threejs F-2, a partly watched moment marked played (20 November 2026, source)

**Finding (P2, R-078).** Both fills, once started, ran to the end even off-screen: the completed ladder through its own `useFirstView`, the payment segment through `data-moment-seen`. The flag timer restarted on return and wrote the flag after 320 or 600 ms of looking at a finished fill. Threejs's repro: 1440 × 500 and 390 × 600, 150–300 ms in view, away for 1.2 s, then back.

**Fix (A):**
- `useOrderMoment` removes `data-moment-seen` whenever `watched()` turns false before the flag is written, and re-adds it on return. The payment segment and its check are then held again, and the CSS animation replays from the start.
- The completed ladder's fill now follows the card's state. In `order-moment.motion.css`, `.rank-ladder[data-fill="still"] .rank-ladder-fill` is held collapsed at the current rank under `[data-moment-pending]`, or a playing completed moment that isn't seen yet. It runs `rank-ladder-first-fill` over `--dur-fill` under `data-moment-seen`. Its specificity is 0,3,0, and it beats the base clip-path at 0,1,0 in the same layer.
- B passes `firstFill={false}` to the order ladder (H-BT08-4), so its own `useFirstView` no longer starts the fill.
- **Rule:** the flag is written only after one uninterrupted, in-view, complete fill, using the same visibility rule as the fill (the "Paid" step at ≥ 50%, or the whole ladder rail).

**Tests.** `order-moment.test.tsx` now has 29 tests.
- The restart test checks that `data-moment-seen` is removed on leaving mid-fill, re-added on return, and kept after the flag.
- A new completed case: hiding the tab mid-fill holds it, and returning replays the full 600 ms before the flag is written.

**Harness.** The order count-up in `make-negative.py` now runs over 2 s, not 700 ms, so several of the check's frozen 70 ms captures fall inside it at every viewport (threejs's note). The check itself is unchanged.

**Verification on B's next build:**
- threejs's F-2 repro (below the fold, partial view, away, back), using frame logs and the flag time;
- F-1 / N-1 with the screencast method;
- the money check, and the order count-up test with the slower count.

## Build 11 results (20 November 2026)

Build 11 carries B's H-BT08-3 (`data-moment-pending`, `undefined` while activity loads), H-BT08-4 (`firstFill={false}` on the order ladder) and H-BT10a-1, and H-BT10b-1 wired to the flag only.
- **Where:** run on `http://implb.localhost:5407` (moments fixture 8176), from 12:52 to 13:09, while B's §4 ran on 5401.
- **Renderer:** headless GPU, `ANGLE Metal Renderer: Apple M4 Pro`.
- **Fingerprint:** `39a4199c4c8b9c850e533a6c4666d25c1e80aaf6`, the same at start and end.
- **Logs and probes:** `BT-08-A/build11/`.

| Step | Result |
|---|---|
| Liveness, before and after | 4/4 each |
| Budget, normal mode (`--boundary`, on `frontend/build`) | **PASS**. "Storefront: no Three.js chunk"; admin and booster bundles have no scene code; the retired posters still ship, per the parent's ruling |
| Lifecycle | **PASS**. 15 cold routes and 3 rounds with the order hops; 0 canvases and 0 WebGL contexts |
| Money | **PASS**, both the first run and again with the new capture (`b11-money-clip`): every featured row and order amount has 0 changed frames |
| **A1 (threejs F-1 / uxpro N-1)** (`moments.mjs`) | **PASS**. Done check opacity logged every frame from first render, at 1024×768, 1280×800, 1440×360, 1440×900 and 1440×900 under reduced motion. It is never shown and then hidden. First frames are `pending` (opacity 0), then `completed, play` (0). It turns to 1 only at the fill's end: 759 ms at 1440, 776 ms at 1280, 177 ms under reduced motion. At 1024×768 and 1440×360 the rail isn't wholly in view without scrolling, so it is held at 0 throughout. |
| **A2 (threejs F-2)** (`moments.mjs`) | **PASS** on completed 1440×500, payment 1440×500 and payment 390×600, each below the fold at load. Before view: not seen, no flag. During a partial view (300 or 150 ms): seen. Away for 1.2 s: **not seen, no flag**. On return the fill **restarts** (`currentTime` 0 when seen returns), and the flag is written **612, 332 and 339 ms after the return**, a full fill each time. |
| BT-10a acceptance | **PASS**: no `<video>` and no video request on `/`; no "Animated scenes" text; "Reduce motion" sets `data-motion="reduce"` and persists across a reload; "Follow device" clears it; with a device reduce request, "Follow device" stays reduced |
| Count-up tests | All fail as intended. Order: 3 values with the old capture, **42** with the new one (14 per viewport, plus "changed during 14 captures"). Featured0: 46. First fill: 13 |
| Nudge test (new, `INJECT=nudge`: a script-driven opacity change on the first money slot, with no text change and no CSS animation) | Fails as intended with both captures: 15 "money moved" across the surfaces |

**Capture fix in `check-scene-money.mjs`.** `watch()` used `locator.screenshot()`, which first waits for the element's box to be stable. An amount whose text width changes, or that moves by transform, keeps its box moving, so the screenshot waited the motion out.
- **Effect before the fix:** text count-ups were still caught, because the text is read before each picture, but only once per viewport. Box-moving motion with no text change could have been missed.
- **Not affected:** pixel changes inside a still box (the opacity nudge) were caught either way.
- **After the fix:** the picture is `page.screenshot({ clip })` of the slot's box from the same sample, with no wait. Structural only; the diff is regenerated, and every number is unchanged.
