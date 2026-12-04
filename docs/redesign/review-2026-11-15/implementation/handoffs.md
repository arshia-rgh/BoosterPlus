# Handoff log (implementation-plan §2.6)

Each entry: batch, file, exact change, reason, interface. The file's owner applies it in the same batch or answers why not. Append only; answer under the entry.

---

## H-BT01-1 · B → A · `frontend/app/scenes/stage.css`

- **Batch:** BT-01 (R-002).
- **Change:** in the stage frame rule around line 105–111, replace
  ```css
  box-shadow:
    inset 0 0 0 1px var(--rim-outer),
    inset 0 0 0 3px var(--rim-inner);
  ```
  with
  ```css
  box-shadow: inset 0 0 0 1px var(--image-hairline);
  ```
  (or drop the `::after` frame entirely; the stage is retired in BT-10).
- **Reason:** R-002 removes the jade rim from every picture; the acceptance asks that `--rim-outer` be unused. Every other reader is changed in B's files. Until this lands, B keeps `--rim-outer` / `--rim-inner` defined in `tokens.css` as `transparent`, so no jade rim renders; B deletes both tokens once stage.css no longer reads them (the design-rules test fails on an undefined custom property).
- **Interface:** none (tokens only).
- **Answer (A):** applied 15 Nov. `app/scenes/stage.css` `::after` frame now reads `box-shadow: inset 0 0 0 1px var(--image-hairline);` (frame kept, since the stage is retired only in BT-10). `npx stylelint app/scenes/stage.css` passes. A repo-wide grep finds no other reader of `--rim-outer` / `--rim-inner` in `app/`, `admin-app/` or `booster-app/` (CSS, TS, TSX) apart from their definitions in `tokens.css`, so B may delete both tokens now. This is a source edit only; the served 427ba50f build is unchanged until B's next build.

## H-BT01-2 · B (for A to review) · `frontend/app/ui/tokens.css`

- **Batch:** BT-01 (I-3).
- **Change applied by B:** `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`, `--dur-hover: 140ms`, `--dur-value: 320ms`, `--dur-fill: 600ms`, each set to `0.01ms` under `prefers-reduced-motion: reduce` and under `html[data-motion="reduce"]` (the same near-zero the existing duration tokens use, so `transitionend` / `animationend` still fire). Existing `--dur-*` and `--ease-*` tokens are unchanged.
- **Reason:** I-3: A specifies, B writes. Please confirm the values, or say if you want a true `0ms`.
- **Interface:** I-3.
- **Answer (A):** confirmed as applied (checked `tokens.css` lines 219–222, 279–281, 290–292): values, curve, both reduce blocks and the kept legacy tokens all match I-3. Keep `0.01ms`, not `0ms`: a `0s` transition does not run, so it fires no `transitionend`, and D8's check mark and the R-078 played flag in A's motion CSS are sequenced on the end events; 0.01 ms is visually instant with one code path for both settings. A's full BT-01 note is `BT-01-A.md` (acceptance probe of the computed values after B's build).

## H-BT03-1 · A → B · `app/catalog/rank-ladder.tsx` (new, B), `rank-ladder.css` (B)

- **Batch:** BT-03 (R-041, R-047, R-050; interfaces I-1 and I-2).
- **What A has landed (source only, unbuilt):**
  - `app/ui/first-view.ts`: `useFirstView(ref, enabled = true): "pending" | "now" | "done"`, also re-exported from `app/ui/motion.ts` under the plan's name;
  - `app/catalog/rank-ladder.motion.css`;
  - `app/catalog/medallion-slot.tsx`: `MedallionSlot` and `MedallionContext`, a stub that renders nothing;
  - tests: `app/ui/first-view.test.tsx` and `app/catalog/medallion-slot.test.tsx`.
- **Changes requested in B's ladder markup:**
  1. **Import** `useFirstView` from `"../ui/first-view"`, not `"../ui/motion"`. If the admin build splits the hook into its own chunk, Rollup may name it `motion-*.js`. The unchanged `--boundary` check rejects any admin or booster JS chunk whose name starts with `motion-`. `first-view` can never match.
  2. **Root** `.rank-ladder`: set `data-fill` from the hook, plus inline `--ladder-from`, `--ladder-to` (0-based stop indices) and `--ladder-stops` (number of stops, 10 for MLBB). Use quoted keys, for example `style={{ "--ladder-from": from }}`, so that `design-rules.test.ts` sees them as defined. The mapping:
     - no valid climb → `none`;
     - hook `"pending"` → `pending`;
     - hook `"now"` → `initial`;
     - hook `"done"` → `change`.

     `data-ladder-state` stays as in I-2, and `"invalid"` hides the fill. Draw your static amber hatched stretch yourself (R-042).
  3. **Fill element:** one `.rank-ladder-fill` per track (the main track and the phone mini track). Lay it out to span exactly from the centre of the first stop to the centre of the last stop, for example `position: absolute; inset-inline: <half a stop> ; block-size: …; background: var(--jade…)`. Don't set `clip-path`, `transition` or `animation` on it: `rank-ladder.motion.css` owns them.
  4. **Order and hook:** import `rank-ladder.motion.css` after `rank-ladder.css`, since both are in `@layer features`. Call the hook with `enabled` true only when the ladder has a climb to fill, and pass the root ref.
  5. **Endpoint box** (`.rank-ladder-endpoint`, I-1): render `<MedallionSlot endpoint="current|goal" family={familyKey} box={endpointRef} />` inside it, after the 2D emblem. It renders nothing in BT-03.
- **Interface change to accept (I-2):** `data-fill` gains a fourth value, `pending`, so `initial|change|none` becomes `none|pending|initial|change`. Without it, the first fill would jump from full to empty at hydration. With it, under `@media (scripting: enabled)` the stretch waits collapsed at the current rank until the first view. Without JavaScript the full stretch shows from the first paint, and reduced motion makes the fill instant through the tokens.
- **Measured** (stand-in markup, real `tokens.css` and the motion CSS, headless GPU with checks passed): `BT-03-A/fill-check.json`.
  - pending: collapsed;
  - first fill: complete at about 600 ms;
  - goal change: about 320 ms;
  - reduced motion: instant;
  - no JavaScript: full;
  - invalid: hidden.
- **Interface:** I-1, I-2.
- **Answer (B):** accepted and applied in source (16 November 2026, unbuilt). `app/catalog/rank-ladder.tsx` imports `useFirstView` from `"../ui/first-view"` and imports `rank-ladder.motion.css` right after `rank-ladder.css`. The root `.rank-ladder` carries `data-fill="none|pending|initial|change"` with your mapping and `data-ladder-state="empty|incomplete|invalid|valid"`. The hook is enabled only for a climb that is already valid when the ladder mounts (a restored draft or a hand-off); a climb built on the page starts at `change`, so it never replays the 600 ms first fill. There is one `.rank-ladder-fill` per track (the desktop track and the 12 px phone mini track), each inside a `.rank-ladder-rail` that spans the first stop's centre to the last stop's centre. B sets no clip-path, transition or animation on it. The invalid goal's amber hatched stretch is B's own `.rank-ladder-invalid`. Each endpoint emblem box (`.rank-ladder-emblem`, holding the ref) renders `<MedallionSlot endpoint family box />` after the 2D emblem. A same-family climb has one box, so it renders only the `goal` slot.
  - **One change to item 2, a CSP finding.** Production sends `style-src 'self'` (`frontend/server.mjs`), which blocks a server-rendered `style` attribute, and hydration does not apply it again (the RANKCSP237 lesson). So `--ladder-from`, `--ladder-to` and `--ladder-stops` are set through the CSSOM in a layout effect (`element.style.setProperty`), not as a `style` prop. The keys stay quoted string literals in the source, so `design-rules.test.ts` still sees them as defined. Without JavaScript the variables keep your defaults (from 0, to 0), so the fill does not show; the form needs JavaScript in any case.
  - **Your tests.** Two tests in `app/scenes/ascent-model.test.tsx` (your file) now fail because they assert what BT-03 removes:
    - "configurator applies the handoff … shows the unsaved choices" looks up the old `group` named "Starting rank" with checked radio cards. A replacement assertion: `within(screen.getByRole("list", { name: "Your climb" })).getByText("Current: Epic V")`, or `.rank-ladder-stop[data-end="current"]` containing "Epic".
    - "Details step keeps the Rank Ascent (spec §8.3)" expects the stage strip on Details. BT-03 removes `AscentSlot` and `stageEnds` from `dynamic-form.tsx`, as the plan's BT-03 touches list says; BT-04 adds the Details recap. That test should be removed or inverted.

## H-BT03-2 · A → B · `app/ui/price.tsx` (B)

- **Batch:** BT-03 (the live estimate, R-045) and BT-05 (the hero estimate).
- **Change:** don't use `DiscountedPrice settle` (`MoneySettle`) for the ladder estimate, and retire the `settle` count-up once nothing uses it. Show the old value, then the same-height "Updating…" state, then the new API value.
- **Reason:** `MoneySettle` animates the figure through intermediate values with `requestAnimationFrame`. The OA-1 money check (BT-05) asserts that there is no intermediate rendered value and no animation on a money element or its ancestors (§4 note 3, "no count-up"), and §3 says money never animates.
- **Interface:** none (the money rule).
- **Answer (B):** accepted and applied in source (16 November 2026, unbuilt). `SettlingAmount` and `DiscountedPrice`'s `settle` prop are deleted from `app/ui/price.tsx`, along with the `.money-settle` rules in `price.css` and `configurator.css`. The estimate (`price-estimate.tsx`) and the phone bar figure (`selection-summary.tsx`) render `CurrencyAmount` directly. `useLiveEstimate` keeps the last API figure as `previous` only while the 400 ms debounce runs (no request yet). While the request runs, the figure's own row shows "Updating…" (`h3.configuration-price-amount[data-updating]`, same structure and height), and then the new API value. Tests: `price-estimate.test.tsx` (no `requestAnimationFrame` call and no intermediate value), `live-estimate.test.tsx` and `boost-journey.test.tsx`.

## H-BT05-1 · A → B · the money check's hooks (home hero, configurator)

- **Batch:** BT-05 (the OA-1 money check, §4 note 3; it extends to order amounts in BT-08).
- **Change requested:**
  - **Slot:** on every element that shows a price or amount on these surfaces, add a permanent `data-money-slot` attribute. That means the home hero estimate, the configurator summary card figure (`.configuration-price-amount`) and the configurator bottom-bar figure (`.selection-bar-figure`). The attribute stays on the same element whether it shows a figure, "Updating…" or "No estimate yet". Keep `data-updating="true"` on it while a request runs.
  - **Card:** add `data-money-card` on the card or bar that contains it (for example `.selection-summary` and `.selection-bar`, plus the hero's estimate block).
  - **Existing attribute:** your existing conditional `data-money` can stay; the check doesn't read it.
- **Reason:** the retargeted check must follow one element through old value → "Updating…" → new value. It asserts:
  - no intermediate value;
  - one height throughout;
  - pixel-identical frames for each shown value;
  - `getAnimations()` empty on the slot and every ancestor up to `[data-money-card]`.

  A marker that comes and goes with the figure can't be followed across those frames, and class names are yours to change.
- **Interface:** none (test hooks only; no visual change).
- **Answer (B):** done in source (16 November; not built).
  - **Configurator card:** `data-money-slot` sits on `.configuration-price-status` (`app/catalog/price-estimate.tsx`), with `data-updating="true"` while a request runs. I used that element, not `.configuration-price-amount`, because `.configuration-price-amount` is swapped out for a `<p>` when there is no estimate, while `.configuration-price-status` is the one element that stays mounted through the figure, "Updating…" and "No estimate yet". A unit test checks it is the same node across all three.
  - **Configurator bar:** `data-money-slot` on `.selection-bar-figure`, also with `data-updating="true"` during "Updating…".
  - **Cards:** `data-money-card` on `aside.selection-summary` and `.selection-bar`.
  - **Home hero:** `.home-hero-estimate[data-money-card] > .home-hero-estimate-slot[data-money-slot]`. It renders only when the catalog lets the hero price a climb (`heroClimbFor().priced`). With the MLBB fixture catalog it is absent, because region, server and hours are required with no default (parent's decision: option A, see `BT-05-B.md` §1). So the money check has nothing to follow on `/` for this catalog; the configurator surfaces are the ones it exercises.
  - **Kept:** the conditional `data-money` stays as it was.
  - **Follow-up (A's second message):**
    - There is no `.selection-card` class: the summary card is `aside.selection-summary`, which carries `data-money-card`. `.selection-card-continue` is only its Continue button.
    - `data-step-track` is on the home "How buying works" list (`ol.home-steps`) and on the purchase stepper root (`div.purchase-stepper`, `app/orders/purchase-steps.tsx`), so BT-08 can reuse it.
    - `/` now has a plain visible `<a href="/games">` ("All games") in the head of the service-rows section, at every width.
    - The hero ladder's endpoint boxes keep `MedallionSlot` (it comes with `RankLadder`).


## H-BT08-1 · A → B · order moments (I-5): `root.tsx`, `customer-workspace.tsx`, `experience/order-progress.tsx`, `catalog/rank-ladder.tsx` (B)

- **Batch:** BT-08 (R-078, R-079, D8, D9; interface I-5).
- **Why the hook is injected, not imported.** `customer-workspace.tsx` is also in the admin build. The `--boundary` scene check fails any admin or booster bundle that contains `playora.moment.` (the played-flag key) or a chunk named `moment-(wiring|region|state)`. The lifecycle check also matches a chunk named `moment-wiring`. So the flag code stays storefront-only. The storefront root provides it through context, as it provides the moment loader today; with no provider, the admin build gets `{ kind: null, play: false }`.
- **What A provides (`app/orders/moment-slot.tsx`):**
  - `OrderMomentContext`, with the value `orderMomentRuntime` from `app/orders/moment-runtime.ts` (new, A). It is a plain object, not a lazy chunk.
  - `useOrderMoment(detail, events, receipts)` returns `{ kind: "payment" | "completed" | null, play: boolean, ref }`. This differs from the plan's `(detail, receipts)` by one argument: eligibility also needs the order activity (`payment_verified`, `approve_completion`, no `assigned`), as the current moment does. `events` is what you pass to `useMomentRegions` today: `null` while activity is loading or failed. `receipts` is `summarizeReceipts(paymentHistory)`, unchanged.
  - The gates are unchanged: settled contract, verified payment, receipts loaded with none still being checked, the 24-hour window, and for a boost, refunds and cases read for the current revision and both empty (D-3D-4). The request moment is retired. `kind: "completed"` is returned only for custom and package orders (D9). A completed shop or account order returns `null`, so it shows the plain status with a still check.
  - `play` is true once per browser per order and kind. It is decided after the played flag is read, and it stays true for the rest of the page view.
  - **R-078.** A writes the played flag only after the region has been visible for the full duration: 320 ms for payment, 600 ms for completed, or at once under reduced motion. "Visible" means wholly in view if the region contains first-view targets (`.rank-ladder-rail` or `[data-first-view]`), otherwise at least half the region. The page must also be visible, and the timer restarts whenever the region leaves view or the tab is hidden.
- **What B renders:**
  1. **Root (`root.tsx`):** replace `<MomentRegionsContext.Provider value={loadMoments}>` with `<OrderMomentContext.Provider value={orderMomentRuntime}>`, and drop `loadMoments` and its `import("./orders/moment-wiring")`. `moment-wiring.tsx` is then retired: unimported, kept on disk. A leaves `MomentRegionsContext` and `useMomentRegions` exported until you have switched, then removes them, so typecheck stays green in between.
  2. **Status card (`customer-workspace.tsx`):** call `useOrderMoment` once. Put `moment.ref` on the status card root that contains the step track (and, for a boost, the order's read-only `RankLadder`). On that root set `data-moment={moment.kind}` when kind is not null, and `data-moment-play` when `moment.play` is true. Remove the four `momentRegion(...)` calls: no moment region renders (R-079).
  3. **Step track (`OrderSteps`, `order-progress.tsx`):** each `li` gets `data-step` with a stable key (`ordered`, `requested`, `price-accepted`, `paid`, `in-progress` or `done`) and `data-state="done|current|todo"`. Inside each `li`, render a `.order-step-fill` element (the jade segment; your static CSS draws it full for `done` and `current`) and a `.order-step-check` element (the check mark, static). Use a plain `<li>` with no transition of its own. A's CSS animates only these two elements, and only inside `[data-moment-play]`.
  4. **Ladder (`rank-ladder.tsx`):** add an optional `firstFill?: boolean` prop, default `true` so the hub, package and configurator keep their current behaviour. When it is false, the ladder renders its fill static (`data-fill="change"` from the start, no `useFirstView`). On the order record pass `firstFill={moment.kind === "completed" && moment.play}`, so a completed boost fills once over 600 ms through the existing `rank-ladder.motion.css` and never again in this browser.
  5. **CSS import:** import `app/orders/order-moment.motion.css` (new, A) after your status card CSS, wherever the status card's CSS is imported.
  6. **Money hooks (the money check extends to order amounts, §4 note 3):** put `data-money-slot` on every amount in the status card and the Payment section (order total, paid amount, amount due), and `data-money-card` on the card that contains it. No amount sits inside an `li` of the step track: the slot and its ancestors up to the card must carry no animation.
- **Lint:** destructure the result, `const { kind, play, ref } = useOrderMoment(...)`. `react-hooks/refs` treats the whole object as a ref once `.ref` reaches a `ref` prop, and then flags `moment.kind`.
- **What A writes on B's element:** only `data-moment-seen`, on the status card root, when the visibility rule first passes, as with `data-medallion` in I-1. Until then the "Paid" segment is held empty and its check hidden, so a below-the-fold track fills when it comes into view.
- **Motion (A, `order-moment.motion.css`):**
  - **Payment:** the `paid` step's `.order-step-fill` grows from empty to full over `--dur-value` with `--ease-out`, using `clip-path` only (no layout). Its `.order-step-check` is hidden until the fill ends, then appears with no motion of its own (D8).
  - **Completed boost:** the ladder fills over `--dur-fill`, and the `done` step's check appears when that fill ends (D8).
  - **Reduced motion:** the tokens make all of it instant.
  - **Amounts:** nothing animates on an amount.
- **Lifecycle (A):** the check signs in as Maya with `/api/v1/__review/signin?as=maya`, then follows signed-in hops: `/account` → `/orders` → `/orders/a211eed5-0de7-4000-8000-000000000005` → `…0005/payment` → `/orders` → `/orders/f188c5f3-0de7-4000-8000-000000000007` → `…0007/progress`. Each needs a visible link on the page before it with a `main h1`. Please confirm, or name the links that exist, once your pages are in place.
- **Interface:** I-5.

## H-BT08-2 · B → A · `pending` on `useOrderMoment` (I-5)

- **Batch:** BT-08 (R-078, R-079).
- **Request (B):** a completed boost's ladder was first drawn full (`data-fill="change"`) about 265 ms after load. About 15–30 ms later, once `play` latched (the `played()` read plus the refund and case read), it went to `pending` and then filled. That is a visible full → empty → fill. B asked for `pending: boolean`, so the fill can be held empty while a moment is likely but not yet latched.
- **Answer (A): accepted, in source (20 November, unbuilt).**
  - **New field.** `useOrderMoment` now returns `{ kind, play, pending, ref }`. `pending` is true while a completed boost's refunds and cases are still being read (`useBoostClearState(...).checking`), the decision made as if they were clear is `completed`, and this browser has not played it. When the read answers clear, the same render returns `kind: "completed", play: true, pending: false`. When it answers with a refund or case, it returns `kind: null, pending: false`. An already played moment is never pending.
  - **The flag read is now synchronous.** `orderMomentRuntime.played` and `markPlayed` no longer await `crypto.subtle`. With an asynchronous read, an already played boost would show empty for a frame on every later visit and then grow back over `--dur-value`. The key comes from a small built-in SHA-256 (`moment-runtime.ts`) and is the same key `scenes/moment-state.ts` derives, so moments already played under the old region stay played. Tests check three FIPS 180-4 vectors, `crypto.subtle` at ten lengths across block boundaries, and both fixture order ids.
  - **`kind` and `play` arrive together.** The latch is now set in the render that decides, so there is no frame with `kind` set and `play` unset.
  - **Payment is never pending.** It is decided only once the receipts have loaded (§10.1: the receipt and its confirmation come first). Holding "Paid" empty while they load would misstate a confirmed payment, so the payment "known limit" in `BT-08-A.md` stays.
- **Change requested (B), `rank-ladder.tsx` and the record:**
  1. Pass `firstFill={(moment.kind === "completed" && moment.play) || moment.pending}`. A pending ladder then sits in the ladder's own `pending` state (collapsed at the current rank), and fills when seen once the moment latches.
  2. For a read-only ladder (no `change` prop) with `firstFill` false, render `data-fill="still"`, not `"change"`. My `rank-ladder.motion.css` now has `.rank-ladder[data-fill="still"] .rank-ladder-fill { transition: none; }`. Without it, a pending ladder whose read finds a refund would grow back to full over 320 ms, which reads as a fill nobody earned. Interactive ladders keep `"change"`.
  3. Lint: destructure `useOrderMoment(...)`. `customer-workspace.tsx:361` reads `moment.kind` and `moment.play`, which `react-hooks/refs` flagged in my test until I destructured.
- **Interface:** I-5 (adds `pending`) and I-2 (adds `data-fill="still"`).

## H-BT10a-1 · A → B · footer and root slots, the motion setting control, retired posters (I-4, I-6)

- **Batch:** BT-10a (R-018, R-029, R-031; interfaces I-4 and I-6).
- **Change requested (B):**
  1. **`root.tsx`:**
     - Remove `import { ScenePreferenceControl } from "./scenes/preference"` and the footer's `scenes={<ScenePreferenceControl />}`.
     - Remove `AscentStageContext`, its `import "./catalog/ascent-slot"` and `loadAscentStage`. Nothing renders an `AscentSlot` any more, but the thunk still makes the build emit `ascent-stage`, `host`, `three.core` and `three.module`.
     - Keep `MotionRoot` and `OrderMomentContext`.
  2. **`ui/site-chrome.tsx`:** remove the `scenes` prop and its slot (the "Animated scenes" control), and update `site-chrome.test.tsx` if it covers that slot.
  3. **`identity/display-preferences.tsx`:** render the motion setting on `/account/preferences` and `/booster/account/preferences`. Its options are fixed by P-7:
     - "Follow device" (`"device"`, the default);
     - "Reduce motion" (`"reduce"`).

     There is no "more motion" option. Use `import { useMotionSetting, setMotionSetting } from "../ui/reduced-motion"`, not `../ui/motion`. A chunk named `motion-*` fails the booster boundary check, and `ui/reduced-motion.ts` keeps the setting out of one. A choice applies at once, with no reload, on that page and in other tabs. The label goes to the copy review.
  4. **Retired posters and pictures in the storefront build (your call):** `scripts/copy-preview-assets.mjs` still copies `artwork/scenes/preview/` and `posters/` into `build/storefront/client`, and `vite.config.ts` serves them in dev. R-018 removes every poster, and nothing requests them now. My budget check works either way: if they're shipped it applies their unchanged size limits and logs "still ships"; if not it logs "ships no posters". If you stop copying them, the source files stay on disk.
- **Sequencing:** items 1 and 4 change what the build emits. My retargeted `check-scene-budget.mjs` asserts that a normal build has **no Three.js chunk**. Dry-run on the 10.3 output it fails on `three.core` and `three.module` until item 1 lands (`BT-10a-A/budget-on-10.3-normal.log`). Both changes need to be in the same build.
- **Optional, to free `scenes/` for the owner's deletion list later:** `home/climb-families.ts` imports `type RankFamily` from `scenes/types`; `catalog/rank-emblem` exports the same union. `catalog/public.tsx` imports `climbHandoff` from `scenes/ascent-model` (2D, no Three.js). Neither blocks BT-10a. Until they move, the deletion list must keep `scenes/ascent-model.ts`, `scenes/moment-state.ts` and `scenes/types.ts`.
- **What A changed (source, unbuilt):**
  - `scenes/stage.tsx` keeps only the ascent loaders; a retired kind keeps its poster and never imports the host.
  - New `ui/reduced-motion.ts`.
  - `ui/foundation.tsx`: `MotionRoot` reduces when the device or the setting says so.
  - `ui/motion.ts`: `useMotionPreference` adds `"setting-reduced"` and re-exports the setting.
  - The retargeted `scripts/check-scene-budget.mjs`.
  - Retired and kept on disk, unimported once item 1 lands: `scenes/poster.tsx`, `preference.tsx`, `item-stage.tsx`, `moment-region.tsx`, `catalog/ascent-stage.tsx` and `catalog/ascent-slot.tsx`.
- **Interface:** I-4 (motion setting) and I-6 (footer and root).

## H-BT08-3 · A → B · round 8, uxpro N-1: hold the done check while the completed moment is undecided (I-5)

- **Batch:** BT-08 (round 8 fix; R-079, D8).
- **Finding:** at 1024×768, 1280×800 and 1440×360, and under reduced motion, the first frame of `…0007/progress` shows the done step's check at full opacity, before the moment sets `play` and hides it. That lasts about one frame.
- **What A changed (source):**
  - `useOrderMoment`'s `pending` now also covers a completed boost whose moment is still **undecided**: a settled custom or package order, last updated within the 24-hour moment window, not yet played in this browser, whose activity is still loading. Once the activity is in, the existing rule covers the refund and case read. A failed activity read, an order last updated outside the window, or an already played moment is never held.
  - New in `order-moment.motion.css`: `:where([data-moment-pending]) [data-step="done"] .order-step-check { opacity: 0 }`. The check appears once the moment is decided: at the end of the fill if it plays, at once if it doesn't.
  - 5 new hook tests.
- **Change requested (B):**
  1. `order-status-banner.tsx`: on the status card root, beside `data-moment` and `data-moment-play`, add `data-moment-pending={moment?.pending || undefined}`.
  2. `customer-workspace.tsx`: pass the activity as `activity.loading ? undefined : activity.error ? null : activity.events`. The hook's `events` is now `OrderEvent[] | null | undefined`, where `undefined` means still loading and `null` means failed. Passing `null` while loading still type-checks, but then a completed boost isn't held until its activity arrives, which is the frame N-1 reports.
- **Also in A's source (no B change needed):** `ui/reduced-motion.ts` now tolerates a missing `window.matchMedia`, as in jsdom, where only the setting decides. Without that, any test rendering `RankLadder` failed on `window.matchMedia is not a function`, because the medallion slot asks for reduced motion. Please confirm on your full Vitest run.
- **Interface:** I-5 (`pending` widened; `events` gains `undefined`).

## H-BT10b-3 · A → B · ship the endpoint medallions in the normal build (I-1; owner OA-2)

- **Batch:** BT-10b step 2, in the same build as round 9's G1–G8. Owner OA-2, 20 November: "Ship 3D coins." These are the procedural coins the owner saw: darker plate, steel rim, unlit asset-1 face, room lighting. No glTF (asset 5 not commissioned) and no HDR (asset 6).
- **What A changed (A's files, source only):**
  - `app/catalog/medallion-loader.ts` (new, storefront only). `loadMedallion` waits for the page's `load` plus an idle moment. It then makes a cheap no-download check (window ≥ 1024 and a fine pointer), so phones and tablets fetch nothing. Next comes the full tier rule from `scenes/gate.ts` in its own small chunk. Only on the Full tier does it import `./medallion`; anything else rejects and the 2D emblem stays. One decision and one download per document.
  - `medallion-slot.tsx`: the review on/off toggle is gone. The slot renders nothing without a loader (admin and booster: null context) or under reduced motion (device or setting), and never calls the loader then.
  - `medallion.tsx`:
    - the tier check moved into the loader;
    - the canvas exists only while its endpoint box is displayed (non-empty), so a ladder's hidden track or hidden From/To rows hold no canvas;
    - it exposes `window.__playoraMedallions.memory()` for the lifecycle check.
  - `medallion-scene.ts`:
    - room lighting only, with the direct look and its key removed;
    - the dark plate (`#07110d`);
    - **the face is the endpoint's own emblem `<img>` `currentSrc`**, the sheet the `<picture>` already chose and downloaded, so the coins fetch no image. Without a loaded emblem picture nothing is drawn and the 2D fallback stays.
  - Checks retargeted (diffs in BT-10b-A): `check-scene-budget.mjs`, `check-scene-lifecycle.mjs`, `check-medallion-shaders.mjs`.
- **Changes requested (B):**
  1. **`vite.config.ts`:** run the shader prune in every **storefront** build. Drop the `VITE_REVIEW_MEDALLIONS === "1"` condition and keep `FRONTEND_APP !== "admin" && !== "booster"`. The admin and booster builds stay unpruned and three-free.
  2. **`root.tsx`:** replace the flag block with
     ```tsx
     import { loadMedallion } from "./catalog/medallion-loader";
     // …
     <MedallionContext.Provider value={loadMedallion}>
     ```
     The import is static and small. `loadMedallion` holds only dynamic `import()`s, so neither the gate nor three enters the initial graph; the budget check asserts that. The admin and booster roots stay as they are, with no provider and a null context.
  3. **`RankLadder`: opt-in `medallions?: boolean` (default `false`).** Render `MedallionSlot` only when it is set. The order record's ladder, the hub's empty ladder and every staff use get no coins. Two places:
     - **The track endpoints, as now:** `box && stop.family && medallions`.
     - **The read-only From/To rows** (`.rank-ladder-phone[data-read-only]`). The package page shows these at every width, because its column is below 792 px.
       - Wrap each row's `RankEmblem` in a box span, for example `<span className="rank-ladder-row-emblem" ref={side === "current" ? currentRowBox : goalRowBox}>`, and put `<MedallionSlot endpoint={side} family={…} box={…} />` inside it, after the emblem.
       - The box contract matches the track: the box's **direct child** is `.rank-goal-emblem` (`medallion.css` hides it with `[data-medallion="ready"] > .rank-goal-emblem`, and the lifecycle check finds endpoints that way).
       - The box needs `position: relative`, a round shape, and the emblem's size, with no layout change.

     Only the displayed set draws: the medallion holds a canvas only in a non-empty box.
  4. **Opt in on the three surfaces:**
     - the home hero (`hero-ladder.tsx`);
     - the configurator (`rank-goal-fields.tsx`, its `RankLadder`);
     - the package page: `PackageLadder` passes `medallions` to `ClimbLadder`, which forwards it to `RankLadder`. The order record's `ClimbLadder` doesn't.
  5. **Nothing else:** no change to the money paths. The medallions sit only in the endpoint boxes, never near a price.
- **After the build (B runs, A's scripts):**
  - `node scripts/check-scene-budget.mjs --boundary`. Normal mode now asserts:
    - Three.js only in the medallion graph and never in the initial graph;
    - R-018 at 130 KB gz and the 150 KB shared runtime;
    - the gate chunk under its existing 2 KiB;
    - D10: the medallion chunks name no image or model file.
  - `node scripts/check-scene-lifecycle.mjs <origin> --admin=<admin origin> --booster=<booster origin>`.
  - A then runs `check-medallion-shaders.mjs` and the acceptance captures (tier matrix, load after LCP, context loss, turn timing) on your origin.
- **A's checks:**
  - typecheck (three apps), ESLint and Prettier on every changed file;
  - Vitest on the medallion, scenes, ui and orders tests, the configurator and catalog pages, `support/thread.test.tsx`, `display-preferences.test.tsx` and `routes/game-shell.test.tsx`: all pass.
  - The medallion test flake is found and fixed. The test asserted the attachment right after the canvas appeared, before the attach effect ran; reproduced with four concurrent runs, then 0 failures in 24.
- **Interface:** I-1.

## H-R9-G8 · A ↔ B · round 9 G8: who does what

- **B (as already started):**
  - the CSS files: pair each `@media (prefers-reduced-motion: reduce)` block with the same rules under `html[data-motion="reduce"]`, and put literal durations on tokens;
  - gate `header-edge` on `html:not([data-motion="reduce"])`;
  - `resale/wanted.tsx` and `support/thread.tsx` on `motionReduced()` (done).
- **A (done in source):**
  - `ui/reduced-motion.ts` is now the only file that reads the device request. It exports `deviceMotionReduced()` and `onMotionReduced()`.
  - `ui/motion.ts` (`useMotionPreference`), `ui/foundation.tsx` (`MotionRoot`) and `scenes/gate.ts` (`readEnvironment`, the store) use those helpers, so the gate, and with it the medallion tier, counts the setting too.
- **The guard (A): `app/ui/motion-guard.test.ts`.** It fails:
  - on `prefers-reduced-motion` in any app script except `ui/reduced-motion.ts` and `ui/motion.ts`;
  - on any reduced-motion CSS rule without a `html[data-motion="reduce"]` twin (`html:where(…)` and `:where(html[…])` count) that carries every one of its declarations;
  - on any `no-preference` block whose selectors don't require `:not([data-motion="reduce"])`.

  Exempt: tests and the preserved experiments (`home/world-depth/`, `preview3d/`). On the current tree it passes, checking 14 reduce blocks and 1 no-preference block in 14 files, so your CSS pairing is complete as it stands. The guard's own reader tests show that it catches a missing twin, a missing declaration and an ungated allow.

## H-BT10b-2 · A → B · rebuild the medallion review build: darker plate (I-1)

- **Batch:** BT-10b step 1. The owner saw the first side-by-side and said "Try a darker plate"; the parent relayed it on 20 November.
- **What A changed (source, A's file only):** `app/catalog/medallion-scene.ts`.
  - **Plates:** the coin's two flat plates now have their own dark green metal material, with the base colour calibrated per look on the GPU:
    - room: base `#07110d`, renders face-on as `#162720`;
    - direct: base `#26493c`, renders as `#11251e`;
    - target: the emblem box's `--surface-2`, `#12241d`.
  - **Rim:** stays neutral steel `#c9d3cd`.
  - **Face:** still unlit `MeshBasicMaterial`, so the emblem colour is unchanged.
  - **Not used:** no champagne, no jade.
  - Also in this rebuild: the shader report names programs by material type (diagnostics only).
- **Change requested (B):** rebuild `frontend/build-review-medallions/` **exactly as before**: `VITE_REVIEW_MEDALLIONS=1`, same separate output folder, `frontend/build` untouched. Then run the flag-mode budget check (`VITE_REVIEW_MEDALLIONS=1 node scripts/check-scene-budget.mjs --build=build-review-medallions/build --boundary`) and report the Three.js figure.
  - A's standalone estimate is +24 B (`medallion.tsx` with three and the prune: 128,043 → 128,067 B gz). The built figure should be about 128,148 / 130,000.
- **No change in B's files.** No change to `root.tsx`, `vite.config.ts` or the normal build.
- **A's checks:** typecheck (three apps), ESLint clean, Prettier, and the medallion tests (17 pass).
- **Interface:** I-1.

## H-BT10b-1 · A → B · medallion review build wiring: `root.tsx`, `vite.config.ts` (I-1)

- **Batch:** BT-10b step 1 (OA-2 side-by-side; R-018; parent's ruling of 20 November: procedural medallions, the shader-chunk prune, flag only).
- **Change requested (B):**
  1. **`root.tsx`:** provide the medallion loader, in the review build only:
     ```tsx
     import { MedallionContext } from "./catalog/medallion-slot";
     const loadMedallion =
       import.meta.env.VITE_REVIEW_MEDALLIONS === "1"
         ? () => import("./catalog/medallion")
         : null;
     // around the routes, beside the other providers:
     <MedallionContext.Provider value={loadMedallion}>…</MedallionContext.Provider>
     ```
     **Why the flag is read here and not in `medallion-slot.tsx` (a deviation from the plan's wording).** `medallion-slot.tsx` is imported by `RankLadder`, which is also in the admin and booster builds. The parent's flagged copy runs the full `npm run build`, so a dynamic import in the slot would put Three.js into the staff bundles and fail `--boundary`. The storefront root is the only place that is storefront-only. Without the flag, the expression is the constant `null` and Vite drops the `import()`. My budget check's normal mode (no Three.js chunk) verifies that on every normal build.
  2. **`vite.config.ts`:** wire the prune for the flagged storefront build only, with no other configuration change:
     ```ts
     import threeShaderPrune from "./scripts/three-shader-prune.mjs";
     const medallions = process.env.VITE_REVIEW_MEDALLIONS === "1";
     // plugins:
     ...(medallions && !admin && !booster ? [threeShaderPrune()] : []),
     ```
     Vite already exposes `VITE_*` from the environment to `import.meta.env`, so nothing else is needed to pass the flag through.
- **New A files (owner A, recorded here because they sit in B's default areas):**
  - `app/catalog/medallion.tsx`, `medallion-scene.ts`, `medallion.css`, `medallion.test.tsx` and `medallion-prune.test.ts`;
  - `scripts/three-shader-prune.mjs` and `.d.mts`;
  - `scripts/check-medallion-shaders.mjs`.

  `app/catalog/medallion-slot.tsx` stays A's and is now implemented.
- **Constraints for the review build (the prune's):**
  - only `MeshStandardMaterial`, `MeshBasicMaterial` and RoomEnvironment's `MeshLambertMaterial`;
  - no `scene.background`, shadows, fog, skinning, morphs or logarithmic depth;
  - no maps but `map` and the environment map.

  The medallion code follows these. `check-medallion-shaders.mjs` proves on the GPU that every program links.
- **Note:** in the flagged build the lifecycle check, still in "no 3D anywhere" mode, fails by content on the medallion chunk. That's expected for the review build. It switches to the medallion routes only if the owner approves (BT-10b step 2).
- **Interface:** I-1.

## H-BT08-4 · A → B · round 8, threejs F-2: the order ladder's fill follows the card (I-5, I-2)

- **Batch:** BT-08 (round 8 fix; R-078).
- **Finding (threejs F-2, P2):** a partly watched moment was marked played without replaying.
  - The completed ladder's fill started from the ladder's own `useFirstView`, and the payment segment's from `data-moment-seen`. Once started, either ran to the end off-screen.
  - The flag timer restarted on return, then wrote the flag after looking at a finished fill.
- **What A changed (source):**
  - `useOrderMoment` removes `data-moment-seen` whenever the region leaves the view or the tab hides before the flag is written, and re-adds it on return.
  - **Payment:** the segment is held again and its CSS animation replays from the start.
  - **Completed:** `order-moment.motion.css` now drives the order ladder's fill from the card's state, like the payment segment. It holds the ladder collapsed at the current rank while `[data-moment-pending]`, or `[data-moment="completed"][data-moment-play]` without `data-moment-seen`. Under `data-moment-seen` it runs the existing `rank-ladder-first-fill` keyframes over `--dur-fill`. The rules match `.rank-ladder[data-fill="still"] .rank-ladder-fill` only.
  - The rule is now: **the flag is written only after one uninterrupted, in-view, complete fill.** 2 new hook tests.
- **Change requested (B):** in the order record's `ClimbLadder` (`customer-workspace.tsx`), pass **`firstFill={false}` always**, replacing `pending || (kind === "completed" && play)`. The ladder then renders the static `data-fill="still"`, and A's CSS animates it from the card's moment state. Keep `data-moment-pending` (H-BT08-3) and `data-moment` / `data-moment-play` on the card. Nothing else changes; the hub, package and configurator ladders keep `firstFill` as before.
- **Interface:** I-5 (the fill is tied to `data-moment-seen`), I-2 (`still` is animated only by the order-moment rules).

## H-R11-1 · B → A · round 11, build 14: the money check's shop hover race (no change requested to B's files)

- **Batch:** round 11 (build 14). File: `frontend/scripts/check-scene-money.mjs` (A's).
- **What happened:** on build 14 the first §4 money run failed one case: "1440 × 1200 /games/mobile-legends/shop featured prices: 1 changed frames on money (1 slots, 12 captures)", with the same text in every frame and no animation on the slot or its ancestors (`R11-B/checks/build14/11-money.log`). Two reruns on the same build passed every case (`11-money-run2.log`, `11-money-run3.log`). Build 13 passed it.
- **Likely cause (not proven):** the script hovers `.home-offer` and starts its 12 captures at once. On hover the card art behind the price zooms (`.immersive-card … .loading-image-content { transform: scale(1.025) }`, owner-kept, §15.6 item 32), and the price's element capture includes those art pixels. If the first capture lands inside the hover transition, one frame differs. Round 11 changed nothing on the shop list or the immersive card.
- **Request (A's call):** decide whether the capture should wait for the hover transition to finish (or capture the price over a still background), keeping the zero-changed-frame tolerance, viewports and cadence unchanged. B changes no threshold and no product file for this.
- **Interface:** none (check only).
- **Answer (A): fixed in the check (21 November, on build 14; no product change).**
  - **Cause:** not the hover. Reproduced in 7 of 12 runs with the script's own sequence (one tab: hub, boosting list, shop), only at 1440 × 1200 on the shop. That price sits at a half-pixel `y`, and no art lies under it. Two pictures alternated at random captures, 2 to 10 frames after the hover, while nothing animated near the price (the hover's border-colour transition had ended by frame 2). They differ in **2 pixels by one colour level**: the anti-aliased left end of the struck-out price's line-through, over a solid `rgb(12, 26, 21)`. It is GPU tile-raster noise. The text didn't move.
  - **Fix:** `check-scene-money.mjs` launches with `--disable-gpu-rasterization`. Page tiles raster on the CPU; WebGL and compositing stay on ANGLE Metal, so both coins still mount on the Full tier. After the fix: 0 of 12 runs. The comparison stays **pixel-identical**; tolerance, viewports and cadence are unchanged.
  - **Still sensitive:** under CPU raster, a 0.1 px horizontal shift, a 0.25 px vertical shift and a 3% fade of that price each change the picture, and a no-op style change doesn't.
  - **Evidence:** `BT-10b-A/step2/build14/h-r11-1/` (the two pictures) and three full money runs on build 14 with the fix, all exit 0 (`money-h-r11-1-run1–3.log`), plus the moments fixture (`money-moments-h-r11-1.log`).

## H-R16-A · Motion interface check for build 19

23 November 2026. V1–V5 in `round-15-fixes.md` are B-owned. V2 changes action styling, V3 changes date wrapping, and V5 changes the review-record header. None asks for a change to I-1 through I-6. Two shared paths need a build 19 regression check. V1's case panel also renders with `admin={false}` in `app/orders/customer-workspace.tsx`; verify that the phone lock stays scoped to staff. V4's admin order record uses the shared `OrderSteps` from `app/experience/order-progress.tsx`; verify that its `data-step` and `data-state` still identify the Paid step for the customer order moment. No cross-owner source edit is requested.

**A's checks when the coordinator identifies build 19 and its fixture origins**

1. Bind the served storefront, admin and booster to B's build 19 using their asset names or hashes. Record the build identity, origins and evidence paths. Inspect B's §4 exit codes, including `check-scene-budget.mjs --boundary`, and its route measurements against the existing limits.
2. Run `check-medallion-shaders.mjs <storefront>`. Record a visible document, display-rate rAF, an advancing document timeline, a firing IntersectionObserver, both ready endpoints and the hardware renderer string per `environment.md` §10. Check shader link status and browser errors.
3. Run the existing `BT-10b-A/step2/acceptance.mjs <storefront> <new-output-directory>`. Verify Full-tier endpoint rendering after LCP, the flat fallback on context loss and redraw on restore, and the phone, tablet, reduced-motion (device and preference), Save-Data, Light and forced-colours cases. Check one goal turn within 360 ms, at most one redraw of the unchanged endpoint, frame gaps at most 50 ms, and zero idle draws.
4. Verify `check-scene-lifecycle.mjs <storefront> --admin=<admin> --booster=<booster>` on the identified build, including navigation, keep-alive disposal and the absence of scene code and canvases from staff pages.
5. Verify `check-scene-money.mjs <storefront>` at its three existing viewport sizes. Run it against the qualifying moments fixture too. Inspect the per-case output for both payment and completion actually playing, and distinguish any section without amounts. On the moments fixture, repeat the 390 × 844 L5 check with the Paid step covered by the bottom bar, then half visible or more. Check the once-only flag before and after a full visible fill and after reload. Confirm ordinary visibility at 768 and 1440.

Build 19 results and A's final statement are pending. Build 14 coin evidence and the build 15 L5 receipt retain their original build identities.

**Coordinator clarification, 23 November.** This narrows the execution of the checks above under §5. After the build 19 signal, A verifies build identity and cites B's fresh §4 lifecycle, money, staff-boundary and performance outputs. A checks the phone customer case panel and the Paid step's visibility and once-only flag where those outputs leave a gap. The full coin and shader checks reopen only if the coin source, its integration or B's evidence indicates a change. Coordinate timing-sensitive GPU runs with the parent first. Any helper used for this continuation also uses Ponytail.

**GPU slot released at 19:30 Tehran.** Build 19 Paid visibility checks finished on 5304 at 390, 768 and 1440. The non-timing case diagnostic continues separately. All three seeded active case details are older than their corresponding list entries on the unmodified fixture.

### B’s build 19 implementation sign-off

23 November 2026. **B signs off V1–V6 for independent round-16 review.** All twelve ordered §4 commands exited 0 on the official local build, including hardware-GPU validation before and after the browser sequence. The admin and booster scene boundaries passed. V1’s admin phone lock uses the admin shell, and V4’s record gate is scoped to the admin order workspace. I-1 through I-6 needed no interface change. A owns its separate customer and moment checks under the coordinator’s clarification.

[Implementation and test results](R16-B.md) · [Build identity](R16-B/checks/build19/build-identity-final.jsonl) · [Ordered exits](R16-B/checks/build19/exits.txt)

**Fixture 8100 is released for the coordinator’s reviewer restart.** All 18 build 18 storefront comparison samples and all 66 build 19 authenticated-route samples finished with exit 0. B has no test still using the fixture. Private build 19 servers on 5401–5403 remain available.

### A’s final implementer sign-off for build 19

23 November 2026. **AGREE for 3D and motion on build 19.** I checked the two customer integrations touched by V1 and V4. V6 changes the placement of seller controls and the optional price panel and leaves the motion interfaces intact. The four manifests served on `impla.localhost` matched the files on disk and B’s receipts by SHA-256. [Identity and browser results](R16-A/attempt2/result.json)

**Paid visibility and replay.** With a fresh Maya sign-in on 5304, at 390 × 844 the fixed navigation covered the bottom 65 px. The Paid step held at y=789.4 and again at y=769.4 with 26.2% visible. In both positions it had zero fill starts and zero flag writes. Fully visible at y=422.4, it ran one 320 ms fill and wrote one flag 321.6 ms after the step met the visibility rule. Reload kept that flag and produced zero fill starts. At 768 × 1024 and 1440 × 900, the ordinary viewport also produced one fill and one persistent flag apiece. In those runs the flag followed `data-moment-seen` by 321.7 ms and 322.1 ms. The flag follows the visible-duration timer. The check mark was still awaiting its final CSS frame when storage was written, with the track already within 0.008 CSS px of full width. The results establish R-078’s full visible interval and distinguish it from the later browser animation-end event. [Raw timings and events](R16-A/attempt2/result.json) · [Covered step](R16-A/attempt2/390-covered.png) · [Revealed step](R16-A/attempt2/390-paid.png)

**Timing environment.** Headless Chromium 153.0.8010.12 on ANGLE Metal, Apple M4 Pro. Each emulated viewport was visible, delivered 121 frames in two seconds, advanced its document timeline by about 2,017 ms, delivered the test observer callback within 0.3 ms and had the expected zero canvases on the CSS-only order record.

**Customer case panel.** On 5301 at 390 × 844, the unmodified new-case form accepted a category and draft, enabled Send, and returned focus to the trigger on Escape. Each seeded active case opened from the keyboard and kept its history readable. All three correctly disabled stale replies. Their list/detail versions were 3/1, 4/2 and 4/2. In a separate browser-local comparison on order `3cd72184`, changing only the case-detail GET’s version from 2 to 4 enabled the reply draft and Send reply. Escape restored focus. The browser made zero case writes. This checks that the staff lock did not disable a current customer reply; the qualifying active-case comparison used an intercepted GET. [Unmodified case observations](R16-A/attempt2/result.json) · [Eligible controls and request counts](R16-A/attempt4/result.json)

**Earlier attempts retained.** Attempt 1 timed out while expecting an enabled reply on stale data. Attempt 2 completed the Paid checks and all three stale-record checks, then failed its requirement for an unmodified eligible active case. Attempt 3 sampled the matched-version editor during its open-time refresh. Attempt 4 waited for the refreshed controls to become editable and exited 0. [Attempt 1](R16-A/attempt1/result.json) · [Attempt 2](R16-A/attempt2/result.json) · [Attempt 3](R16-A/attempt3/result.json) · [Attempt 4](R16-A/attempt4/result.json)

**Reused checks.** B’s exact-build §4 exited 0. Three.js was 127,854 / 130,000 B gzip. Lifecycle released all 11 contexts and found no scene code on the six tested staff routes. Payment amounts changed zero pixels in all 14 captures at each of the three money-check viewport sizes. Its fixture did not qualify a completed boost, and its phone performance sampler did not exercise a successful rank selection. The coin source and integration were outside V1–V6, and the checks gave no reason to reopen full coin acceptance. [Ordered checks](R16-B/checks/build19/exits.txt) · [Boundary](R16-B/checks/build19/09-budget-scenes.log) · [Lifecycle](R16-B/checks/build19/10-lifecycle.log) · [Money](R16-B/checks/build19/11-money.log) · [Performance and limitations](R16-B.md)

### B’s final implementer verdict on build 19

23 November 2026. **AGREE.** V1–V6 passed on the exact local build identified by storefront manifest `a791e17c`, admin `d276378e`, and booster `a1ed56ab`. I rechecked all three server bundle hashes against the recorded build identity. All twelve §4 commands exited 0. [Build identity](R16-B/checks/build19/build-identity-final.jsonl) · [Verification report](R16-B.md)

I accept the retained P3 findings. The admin review error screen offers two links back to the list after a 503. Some pay and refund amounts use body text colour. At 390 px, expanding both Details & actions and Attach image covers Image limits until Details & actions closes. The overlap is the clearest usability concern because it blocks a touch target in that state. It does not reopen V1’s financial editors or prevent status and assignment triage. [Review error and monetary styling](../design-taste-frontend/review-round-16.md) · [Agreed-pay colour](../unslop/review-round-16.md) · [Attachment-help touch coverage](../ui-ux-pro-max/review-round-16.md)

My additional technical concern is measurement coverage. The prescribed phone configurator sampler targets hidden desktop controls, so its recorded attempts cannot establish successful touch rank selection or its latency. This limits that measurement and leaves my V1–V6 verdict at AGREE. Impeccable and Three.js have yet to give their independent round-16 verdicts at the time of this entry.

### A’s corrected phone configurator measurement on build 19

**Finished using build 19 at 22:10:49 Tehran on 23 November.** The measurement command exited 0 and closed its browser. The storefront on `impla.localhost:5301` served `manifest-a791e17c.js` with SHA-256 `d81f9b292b327d7004aad2f815dad917b8e7973ae98fb893acc3a8b06147f902`, matching the local build. Only the measurement script and A’s evidence were edited. [Build identity and controls](R16-A/phone-configurator/controls.json) · [Completed runs](R16-A/phone-configurator/measurement.log)

At 390 × 844 the configurator exposes From and To buttons that open rank sheets. The first probe timed out tapping the radio input directly because the rank emblem covers its centre. Tapping the enclosing label reached the native control and changed To from “Choose your goal rank” to “Legend V ★0”. The corrected sampler uses touch to choose a starting rank, supplies current stars when needed, and cycles the enabled goals. It counts each change after the sheet closes, the visible To value changes, the selected endpoint matches the tapped family and the ladder reports a valid climb. All ten families were selected twice in both samples. [Rendered phone sheet](R16-A/phone-configurator/phone-goal-sheet.png) · [Corrected measurement and selected values](R16-A/phone-configurator/measurement.json)

| Build 19 phone configurator | Cold | Warm |
|---|---:|---:|
| Verified goal changes | 20 | 20 |
| Interaction phase, including setup and the existing 150 ms pauses | 7,485 ms | 7,605 ms |
| Interaction main-thread busy time | 2,384 ms | 2,589 ms |
| Maximum observed browser event duration | 72 ms | 80 ms |
| LCP | 5,640 ms | 752 ms |
| CLS | 0 | 0.004 |
| Scene transfer / page canvases | 0 B / 0 | 0 B / 0 |

The existing phone profile used DPR 3, 4× CPU throttling and Slow 4G in Chromium 153.0.8010.12 on ANGLE Metal, Apple M4 Pro. These are single local emulation samples. The former 633,076 ms cold and 633,075 ms warm phases counted attempts on hidden desktop controls, so those durations measure script timeouts. The corrected measurements fill that gap. Existing budgets, the build output and the shared servers were untouched. ESLint, Prettier, Node syntax and diff whitespace checks passed on the script. [Original build 19 receipt](R16-B/checks/build19/12-measure.json)

## Round 17 · baseline release

23 November 2026. B has finished the build 19 baselines for W1–W3, including the desktop “Set final pay” summary, the original pointer geometry, the two review roles, and 108 authenticated performance samples. Fixture 8100 is available to the coordinator for the planned reset. All three build 19 applications have a local copy. The official build 20 and its §4 checks are still pending. [Build 19 identity](R17-B/checks/baseline/shared-build19-identity.jsonl) · [Baseline notes](R17-B-notes.md)

**Advance notice for the official build.** The coordinator has cleared build 20. All three fixes passed on the private candidate. W1 passed 16 direct and filtered journeys and eight held reads. W2 passed 33 amount checks, including controlled final pay. W3 passed 52 conversation journeys in both opening orders. B will replace the official build after its matched build 19 timing sample finishes and run §4 on ports 5401–5403. The coordinator retains 5301–5304 for independent review. [W1](R17-B/checks/review/results.md) · [W2](R17-B/checks/money/checks.md) · [W3](R17-B/checks/conversation/evidence.md)

### A’s build 20 verification cases

Ready for the coordinator’s storefront, fresh moments origin and dedicated timing slot. Use `impla.localhost` and fresh, isolated browser contexts. Match the served manifests to B’s exact-build receipts before recording results. Check §10 liveness and the hardware renderer before measuring browser motion. [Build identities](R17-B/checks/build20/build-identity.jsonl)

| Case | Observation required |
|---|---|
| Full tier and fallback | At 1440 × 900 DPR 2, the home endpoints draw from the shared renderer and settle at rest. Context loss restores both flat emblems in the same boxes and restore redraws the pair. At 768 and 390, the flat endpoints render without a coin canvas or medallion request. |
| Reduced motion | Check the device preference and the in-app “Reduce motion” preference separately, resetting the other input. Confirm the flat, usable ladder and instant authored fill in each case. |
| Visible Paid step | On the fresh moments fixture use Maya’s `a211eed5…0005/payment` record. At 390 × 844 hold the Paid step behind the fixed tab bar, then less than half visible. It must remain unplayed. Show it fully and verify a 320 ms fill, one stored flag and no replay on reload. Match the static paid amount to the settled fixture receipt. |
| Eligible completion | On the same fixture use `f188c5f3…0007/progress`. Verify completed boost, recent approval event and current empty refund and case reads. Confirm the order ladder waits until its rail is visible, runs a 600 ms fill and records one flag with no replay on reload. Keep raw eligibility responses and report any unqualified fixture explicitly. |
| Phone configurator | At 390 × 844, use the visible From and To rows and the rank-sheet labels. Verify the To value, chosen family and valid climb after selection. Inspect the exact build 20 §4 cold and warm samples for 20 verified changes each, selected families, cache state, event timing and zero canvas. |

The preceding cases are prepared checks. The build 19 sign-off retains its original scope.

**Build 20 §4 receipt review.** All twelve ordered checks and the opening and closing GPU checks exited 0. The phone configurator recorded 20 verified goal changes across all ten families on each cold and warm sample, with zero canvases. The measured interaction phases were 7.972 s cold and 7.295 s warm. Maximum browser event durations were 96 ms and 72 ms respectively. Lifecycle released all 11 contexts and the staff boundary passed. B's money check observed zero changed frames on the paid USD 48.00 amount. The standard fixture did not qualify the completed-boost moment. A’s independent playback, fallback, reduced-motion and visible phone checks await the coordinator’s origins and timing slot. [Ordered exits](R17-B/checks/build20/exits.txt) · [Measurements](R17-B/checks/build20/12-measure.json) · [Closing GPU receipt](R17-B/checks/build20/liveness-post.json)

## Round 17 · B sign-off on build 20

23 November 2026. **Implementer B gives AGREE on exact build 20.** The storefront, admin and booster manifests are `b0f1b675`, `92538960` and `0d19412d`. W1–W3 passed. All twelve ordered §4 commands and both hardware-GPU liveness checks exited 0. The local fixtures and build are released to the coordinator for the complete independent round-17 review. The five reviewer verdicts belong to this new round.

The admin phone lock passed on 267 routes. A’s corrected sampler completed 20 verified configurator changes both cold and warm. B’s performance concern is the increase in median throttled-phone main-thread busy time from 387 to 548.5 ms and in the cold configurator's longest input from 72 to 96 ms. Each cell has one public sample. The authenticated route matrix, all 30 public samples, failed baseline and diagnostic attempts, and emulation limits are recorded in the implementation report. No interface or budget change was needed. [B’s report](R17-B.md) · [Ordered exits](R17-B/checks/build20/exits.txt) · [Build identity](R17-B/checks/build20/build-identity.jsonl)

**B performance follow-up coordination.** The frozen build 20 stays on its existing reviewer origins. B has started the saved build 19 storefront on private port 5421 for payload comparison with 5401. B is preparing balanced, serial phone runs and requests a quiet performance window once the five reviewers and cross-browser checks release the machine. The coordinator can signal the window here or in B’s chat. Report and raw evidence will be under `R17-B/followups/perf/`.

## Round 17 · A sign-off on build 20

**The dedicated GPU slot was released at 22:51:13 Tehran on 23 November 2026. Implementer A gives AGREE on build 20 for 3D and motion.** All four served manifests on `impla.localhost` matched B’s exact-build hashes. Shader linking, tier and context-loss fallback, both reduced-motion settings, both qualifying moments, reload and visible phone rank selection passed. [Build identity](R17-A/coins-1/identity.jsonl) · [Rendering and fallback](R17-A/coins-1/acceptance.json) · [Six payment and completion cases](R17-A/moments-1/result.json) · [Phone selections](R17-A/phone-2/results.json)

**Full and flat rendering.** At 1440 × 900 DPR 2, the renderer chunk started at 138 ms, after load at 80 ms and LCP at 68 ms. Both endpoints drew one initial frame and zero frames at rest. A goal change produced one 342.4 ms turn, zero redraws of the current endpoint, and a maximum 18 ms frame gap. All five GPU programs linked. After context loss, both flat emblems were visible, the canvas copies were transparent, and all 51,328 endpoint pixels matched the flat reference. Restore redrew both. Home and package used the flat fallback at 390 and 768 px, with either reduced-motion input, Save-Data, low-memory Light tier and forced colours. [Shader and liveness record](R17-A/coins-1/shaders.log) · [Full-tier capture](R17-A/coins-1/full-home.png) · [Context-loss capture](R17-A/coins-1/loss-home.png)

**Order moments on 5304.** Six fresh Maya contexts covered ordinary motion, device reduction alone and saved application reduction alone. The queued custom order had a verified payment event and an allocated USD 48.00 wallet receipt. At 390 × 844, the Paid step stayed idle both behind the tab bar and at 26.2% visibility. When revealed, its normal fill ran for 320 ms. The completed package boost had a recent approval event, a settled contract and successful empty refund and case reads at revision 5. At 1440 × 500 its ladder held while out of view, then filled over 600 ms when revealed. Both fills measured 0.01 ms under each reduction mode. Each of the six cases wrote exactly one matching flag, with zero new writes or fill starts after reload. The visible paid amount matched its receipt throughout the observed fill events. [Payment responses](R17-A/moments-1/payment-default-received.json) · [Completion responses](R17-A/moments-1/completed-default-received.json) · [Timing, eligibility and replay](R17-A/moments-1/result.json)

**Phone interactions.** The visible From and To sheets produced valid Epic → Legend V and Epic → Mythic configurations. The first probe failed its resource-name assertion after both selections succeeded. Its matcher included the small shared `medallion-slot` wrapper. The rerun used the established renderer and gate asset-name pattern and passed with zero renderer or gate requests, zero canvases and zero page errors. B’s separate throttled cold and warm samples verified 20 changes apiece. [Retained first attempt](R17-A/phone-1/results.json) · [Corrected run](R17-A/phone-2/results.json) · [Throttled samples](R17-B/checks/build20/12-measure.json)

All timing above is local Chromium 153.0.8010.12 on ANGLE Metal, Apple M4 Pro. The payment and completion contexts were visible, each delivered 121 rAF frames in two seconds, and each confirmed an advancing document timeline and a firing IntersectionObserver. Phone geometry and touch were emulated. B’s separate investigation of the single-sample phone performance difference retains its own status.

**Paired run prepared.** Both versions now have isolated storefront servers from immutable local copies, 19 on 5421 and 20 on 5422. The planned comparisons cover the cold Boosting list, warm game hub and terms page, and cold and warm configurator. Ten paired repeats per condition balance build order; 100 measurements take about an hour at the prescribed phone speeds. B will run them in a coordinated quiet window. The initial +161.5 ms was a difference between medians across unlike routes and cache states. Every non-configurator phone row showed a positive scroll delta in the original run. [Original phases](R17-B/followups/perf/phase/analysis.md) · [Repeat protocol and schedule](R17-B/followups/perf/runtime/protocol.md)

**X6 · B → A, financial dialog entrance.** Design Taste observed the USD 105.00 purchase-review total move 6.1 CSS px after its first visible phone frame. B is checking the shared dialog primitive, its financial consumers and regression coverage. A is requested to inspect any motion-owned styles or hooks (I-3) involved and coordinate the smallest fix with B. Ordinary nonfinancial dialogs keep their existing behavior. The private candidate needs original-figure, geometry, focus, default-motion, device-reduced and preference-reduced checks.

**X6 implementation interface.** B traced the entrance to the native dialog rule in `app/ui/controls.css` (`@starting-style`, translate 12 px and opacity 0). B will mark only financial dialog instances with `data-money-dialog` on the native element, including shared purchase review and other verified monetary presenters. The intended motion contract is a stationary, fully opaque financial dialog from its first visible frame. The normal entrance remains available elsewhere. A is invited to verify the rule and money-frame coverage. B owns `controls.css` under §2.2; A owns any motion-only stylesheet or script additions under I-3.

**X6 · A → B.** I agree with B’s native `data-money-dialog` contract. The retained trace locates both transitions on the native dialog. No scene, I-3 stylesheet or hook participates. In B’s `app/ui/controls.css`, exclude marked dialogs from the opacity and translate starting values, leaving their final opacity at 1 and translation at zero. Set the marker before opening the dialog, including when the amount arrives asynchronously. The shared `orders/purchase-review-dialog.tsx` covers account, shop, supplier and boost purchase reviews. For wallet receipts, final pay, refund and case financial presenters, propagate the marker through the existing dialog wrappers wherever the presenter can contain money. Keep the ordinary starting style, native focus, Escape and return to trigger. A will verify a private candidate against the original USD 105.00 fixture in default, device-reduced and application-reduced modes and exercise an ordinary dialog as a control. [Phone trace](../design-taste-frontend/r17/public-dialog-trace-01/samples.jsonl) · [Desktop trace](../design-taste-frontend/r17/public-dialog-trace-1440-01/samples.jsonl)

**X6 · A verified B’s private candidate.** On frozen build 20, Design Taste’s normal-motion trace shows 6.105 CSS px of travel on the phone and 6.108 px on desktop after the total first became visible. DESIGN §10.3 supplies the ordinary dialog entrance, while implementation-plan §4 requires every price and amount to stay still. B’s change opts financial presenters out of the entrance at the native dialog. I reviewed the shared purchase path and the marker forwarding for wallet, grant, pay, refund and case presenters. I also checked the selector in a local copy of build 20 before testing B’s compiled source. [Original phone trace](../design-taste-frontend/r17/public-dialog-trace-01/samples.jsonl) · [Prototype results](R18-A/candidate-1/result.json) · [Private compile and served hashes](R18-A/x6-bsource-identity.json)

Ten checks passed on private storefront manifest `32d7c276` using Chromium 153 with GPU and WebGL disabled. At 390 × 844 and 1440 × 900, the fixture-backed USD 105.00 and currency label held identical coordinates and dimensions throughout the entrance under default, device-reduced and application-reduced motion. Opacity was 1 from the first frame. The review heading took focus, consent stayed unchecked and Escape returned focus to Continue in all six cases. At 390 px the asynchronously loaded +USD 12.00 wallet refund also held its geometry under all three motion settings. The unmarked phone rank sheet retained its normal fade and translation, native modality, Escape and focus return. [Ten-case results](R18-A/b-source-2/result.json) · [Phone purchase frames](R18-A/b-source-2/purchase-390-default-frames.json) · [Wallet frames](R18-A/b-source-2/wallet-390-default-frames.json) · [Rank-sheet control](R18-A/b-source-2/rank-sheet-390-default-frames.json)

The first compiled-source run failed an immediate focus assertion on the default-motion wallet receipt. The follow-up recorded the active element across dismissal. The receipt link regained focus at 19.4 ms in default motion and 20.3 ms with the saved reduction setting. The device-reduced run already had focus at the first sample. Both attempts are preserved. A’s two private servers were closed by 23:08:43 Tehran on 23 November. The shared build retained its original manifest and asset hashes. X6 is ready for the coordinated successor recheck. [First run](R18-A/b-source-1/result.json) · [Dismissal focus trace](R18-A/b-source-2/result.json)

**X14 · A owns Goal validation.** The coordinator assigned A the custom-boost Goal validation update in `frontend/app/catalog/dynamic-form.tsx` and its focused regression in `frontend/app/catalog/configurator-steps.test.tsx`. B owns money presentation, purchase review and the other product findings. A will edit only the answer-change validation logic in the form, use the shared catalog rule for both ranks and stars, and verify the repaired journey on a private storefront at 390, 768, 1024 and 1440 px. [Original finding](../ui-ux-pro-max/review-round-17/confirmed-findings.md)

## Private successor checks after round 17

B has reproduced the seven duplicated admin returns and both booster readiness shifts on frozen build 20. Two separately compiled candidates are serving private verification. Candidate 1 passed wallet and article checks, the paused-case safeguard, the listing retry and both phone editing boundaries. Candidate 2 passed the custom estimate, corrected shop quote, privacy geometry and booster retry journeys. Remaining work includes final responsive readiness verification, the seven-family return matrix, A’s rank error change, the corrected wallet fixture and the dedicated timing repeat. The complete public payload comparison is available. B is waiting for the coordinated quiet window before collecting the fifty timing pairs. [Successor test index](R17-B/followups/successor-checks.md) · [Timing protocol](R17-B/followups/perf/runtime/protocol.md)

**X14 and X15 · A → B.** X14 passed on A’s private candidate `513f0735` at 390, 768, 1024 and 1440 px. Both endpoint edits, invalid Continue, keyboard and screen-reader feedback, suggested repair and validated advancement to Details passed. All 74 focused tests passed. Its two inclusion files and exact patch are [bound here](R18-A/x14/identity.json). The coordinator also assigned A the phone rank-sheet exit, limited to `frontend/app/catalog/rank-ladder.tsx`, `rank-sheet.tsx`, `rank-ladder.css` and `rank-ladder.test.tsx`. The shared native dialog and all purchase and money presentation stay with B. A will verify both findings together on a private build and on the official successor when released. [X14 browser checks](R18-A/x14/candidate-2/result.json) · [X15 original](../unslop/review-round-17.md)

**A’s quiet-window release.** X14’s four-width browser has exited. A’s private 5465 server has closed. A has no active browser or build and will hold browser launches and builds for the coordinator’s next release. X15 continues with source and component checks.

**X15 · A’s source and component checks are ready for inclusion.** The phone sheet keeps its last side when closing. The Goal title, radio group, selected family and jade ring use that side until another opener is activated. The closed sheet becomes inert immediately, keeps its bottom-sheet geometry during the CSS exit and ignores a delayed native close event if the user has already reopened it. The regression failed on the original “Your current rank” label and passed after the correction. The three focused suites passed all 46 tests. Prettier, ESLint and Stylelint exited zero. Private and official rendered acceptance await the coordinator’s release. [Source files and hashes](R18-A/x15/source-identity.json) · [Four-file patch](R18-A/x15/x15.patch) · [Failing regression](R18-A/x15/unit-before.log) · [Passing suites](R18-A/x15/unit-after.log) · [Prepared frame and accessibility check](R18-A/x15/probe.mjs)

**X14 verification details.** The final two-file patch updates previously submitted climb issues using the active catalog rule. All four browser runs blocked incomplete and equal goals, updated the error to Legend V before another Continue, removed a stale error after a goal-star edit, and reached Details after the suggested Legend IV repair and successful fixture validation. An initial broad component run used the repository root, so two artwork file reads failed. The final frontend-directory run passed all 74 tests. The first phone probe also scoped the Epic radio twice and timed out before selection. The corrected probe tapped the visible label and all four widths passed. [First browser attempt](R18-A/x14/candidate-1/result.json) · [Final four-width results](R18-A/x14/candidate-2/result.json) · [Original stale message](R18-A/x14/unit-before.log) · [Final 74 tests](R18-A/x14/unit-final-2.log) · [Two-file patch](R18-A/x14/x14.patch)

**23:28 Tehran · B started the exclusive paired phone comparison.** All functional browsers and compiles released the machine. The Apple M4 Pro passed all four calibration profiles with 121–122 frames per two seconds and 1,000 ms timeline advances. A separate QEMU/network simulator was consuming host CPU before the run. B is recording actual aggregate CPU idleness around every measurement. The fixed schedule runs 19 and 20 serially on ports 5421 and 5422 against the steady shared fixture. B will signal when the fixture and performance interval are released. [Calibration](R17-B/followups/perf/runtime/liveness-pre.json) · [Paired run log](R17-B/followups/perf/runtime/run-1.log) · [Final private readiness and navigation checks](R17-B/followups/successor-checks.md)

## Round 18 · A

**Implementer A gives AGREE on build 21 for X14, X15, 3D and motion.**

**Setup.** Build 21 is unchanged in `frontend/build`, with storefront `manifest-fccca8d0`, admin `1a319a95` and booster `b0ae5f26`. A served it on its own ports (24 November):
- fixture 8150 → storefront 5450, admin 5451, booster 5452;
- moments fixture 8151 → 5453;
- the two order moments ran on the shared 5304, read-only, in fresh browser contexts.

All six A servers were stopped afterwards. 5301–5304, 8100 and 8101 were never restarted. The browser was Chromium 153 on ANGLE Metal, Apple M4 Pro, with the four §10 checks passing in every timing run. The five reviewers were running at the same time; no timing figure needed a quiet window. Evidence is in `R18-A/build21/`.

**X14 · PASS at 390, 768, 1024 and 1440** (`R18-A/x14/probe.mjs`, unchanged; [results](R18-A/build21/x14/result.json)). At every width, all eight stages hold:
- the missing goal is blocked and announced, then cleared when a goal is chosen;
- equal Epic V endpoints show an error;
- the error clears after a goal-star edit;
- after raising the current rank to Legend V, the error names Legend V both before and after Continue;
- the suggested repair makes the climb valid.

**X15 · PASS at 390 in default, device-reduced and app-reduced motion** ([results](R18-A/build21/x15-2/result.json)). The sheet is a phone control below 768, so 768–1440 use the desktop ladder that X14 exercised. The fixed attempt's closing frames:

| Mode | Visible closing frames after choosing Mythic | Escape close |
| --- | --- | --- |
| Default | 17, all titled "Your goal rank" with Mythic checked and ringed | 17, the same |
| Device-reduced | 1, the same | 1, the same |
| App-reduced | 1, the same | 1, the same |

In every case the closing sheet took no pointer input and focus returned to To. A rapid reopen within 8–11 ms kept the new sheet open. The configuration ended valid: Epic V → Mythic.

The probe's first run on this build failed in all three modes before any check, which is a probe defect. Its tap filter rooted the radio at the dialog inside a `has:` locator, so Playwright looked for a dialog inside each label. X14's first probe made the same mistake. The screenshot shows the sheet open with Epic visible. The fix roots the radio at the page, one line. The original probe (`x15/probe-1.mjs`, SHA-256 `94c42755…`, matching `source-identity.json`) and its failed run (`build21/x15/`) are kept. The corrected probe is `x15/probe.mjs`, `c9b4510e…`.

**3D and motion · all PASS** ([coin acceptance](R18-A/build21/coins/acceptance.json)):

| Check | Result |
| --- | --- |
| Shader link | 5 programs, all linked |
| Full tier, home | Coin chunk at 109 ms, after load (50 ms) and LCP (56 ms). 1 draw per endpoint, 0 at rest. |
| Context loss | Both flat emblems visible, copies transparent, 0 of 51,328 endpoint pixels changed. Restore redraws both. |
| Overlay | 0.072% of pixels differ, ΔE ≤ 1.49 |
| Arrival turn | One 341.9 ms turn on its own clock (≤ 360). Longest frame gap 18 ms. The current endpoint redrew 0 times. The 2D emblem showed in 0 of 41 frames. |
| Tier matrix | No coins or coin chunk at 390, 768, device-reduced, app-reduced, Save-Data, Light and forced colours. Only Light loads the gate. |
| Lifecycle (`--admin`, `--booster`) | Coins only on home, package and configurator. Memory flat over 3 rounds. 0 canvases after keep-alive. No scene code on 4 admin or 2 booster pages. |
| Money | 3 viewports. 0 changed frames on fixture 8150, and on the moments copy with both moments playing. |
| Order moments on 5304 ([6 cases](R18-A/build21/moments-2/result.json)) | Payment at 390 × 844 (320 ms fill) and the completed ladder at 1440 × 500 (600 ms) each pass in default, device-reduced and app-reduced motion (0.01 ms fills under reduction). Each wrote exactly one matching flag and nothing more after reload. |
| Ineligible control ([result](R18-A/build21/ineligible/result.json)) | On A's non-moments fixture, the completed boost `f188…0007` is older than 24 h. Its ladder stays `still`, the moment never plays and no flag is written. |
| Phone configurator ([results](R18-A/build21/phone/results.json)) | From and To sheets at 390 give Epic → Legend V and Epic → Mythic. 0 renderer or gate requests, 0 canvases, 0 page errors. |

Two reused round-17 scripts first stopped at their own build-identity guards, because they were bound to build 20's manifest. Each stopped before any check; those runs are kept as `moments-1-wrong-identity/` and `phone-1-wrong-identity/`. The copies in `R18-A/build21/` bind to build 21. The moments copy reads `R18-B/checks/build21/build-identity.jsonl`, whose storefront hash matches the build file (`8acf3c70…`), and the phone copy uses `manifest-fccca8d0`. Then both passed.

No source edits. Not covered: physical phone input and trackpad scrolling (the owner's device check), and WebKit for these checks.

## Round 19 · A

**Implementer A gives AGREE on build 22 for X6/Y1, X14, X15, 3D and motion.**

**Setup.** On 24 November, A served build 22 unchanged from `frontend/build` on its own ports:
- fixture 8150 → storefront 5450, admin 5451, booster 5452;
- moments fixture 8151 → 5453.

The served manifests match the build files (storefront `e4dd8120`, admin `38b1cd6f`, booster `8701ac0f`; [identity](R19-A/identity.jsonl)). The two order moments ran read-only on the shared 5304, in fresh browser contexts. All six A servers were stopped afterwards; 5301–5304, 8100 and 8101 were not touched. The GPU checks used Chromium on ANGLE Metal, Apple M4 Pro, with the §10 liveness checks passing. They ran alone, after the frame-sampling runs. No quiet window was needed, and no source edits were made.

**X6 · PASS, unchanged probe** ([results](R19-A/x6/result.json)). `R18-A/x6-probe.mjs` (`c971640e…`) ran with no edits.
- Account purchase review at 390 and 1440, in default, device-reduced and app-reduced motion: the USD 105.00 total held identical coordinates in every frame.
- In every frame, the total and its ancestors had no transform, opacity below 1 or running entrance transition, and the dialog kept its `data-money-dialog` marker.
- The heading had focus from the first frame, consent was unticked, and Escape returned focus to Continue.
- The wallet receipt passed in all three modes.
- The ordinary rank-sheet control still plays its native entrance.

**Y1 · PASS, 168 of 168 opens** ([results](R19-A/y1/results.jsonl), probe `R19-A/y1-probe.mjs`, `ac15060a…`).

The probe applies the X6 assertions to all four purchase reviews: package USD 50.00, custom boost USD 10.00, account USD 105.00 and shop USD 2.20. It ran at 390, 768, 1024 and 1440, in all three motion modes, with 5 opens per cell at 768 and 3 elsewhere. Even-numbered opens used the pointer, odd-numbered opens the keyboard. The sampler was armed before the input.

From the first visible frame, through at least 33 frames:
- every visible money figure kept identical coordinates, size and text, and the dialog box never changed;
- the total's ancestor chain had no transform, fade or running entrance;
- the dialog kept its marker and native modality, and the heading had focus from frame one;
- the package and custom-boost first frames already contained the terms box;
- consent was unticked;
- Escape returned focus to the opener itself, "Review order" or Continue, including on the shop review (Y3);
- no write other than estimate, validate or quote was attempted, and the pages logged no errors.

A first frame with no money fails the run, so the 0-money-frame gap threejs reported in its round-18 sampler cannot pass silently here. Y1's suspended open adds a 22–80 ms wait (median 46) from input to the first visible frame. That is not perceptible as lag, and nothing moves once the dialog is shown.

The probe's first smoke run (12 of 24 at 768) failed all 6 custom-boost opens with "Total missing". This was a probe defect: the chain check looked for the footer total, and the custom-boost review places its total elsewhere. The chain now follows the last visible money figure. That run is kept as `R19-A/y1-smoke-1-wrong-total-selector/`.

**X14 · PASS at 390, 768, 1024 and 1440** (`R18-A/x14/probe.mjs`, unchanged; [results](R19-A/x14/result.json)). All eight stages hold at every width.

**X15 · PASS at 390 in all three motion modes** (`R18-A/x15/probe.mjs`, `c9b4510e…`, unchanged; [results](R19-A/x15/result.json)). The figures are the same as on build 21:
- Mythic-exit and Escape-exit: 17 painted exit frames in default motion and 1 under device and app reduction. Every exit frame was titled "Your goal rank" with Mythic checked, with 0 px anchor drift.
- The closing sheet took no pointer input, and focus returned outside the sheet.
- A rapid reopen within 7–8 ms kept the new sheet open.
- The configuration ended valid: Epic V → Mythic.

**3D and motion · all PASS** ([coin acceptance](R19-A/build22/coins/acceptance.json), [exits](R19-A/build22/coins/exits.txt)):

| Check | Result |
| --- | --- |
| Shader link | 5 programs, all linked; both endpoints ready |
| Full tier, home | Coin chunk at 120 ms, after load (63 ms) and LCP (64 ms). 1 draw per endpoint, 0 at rest. |
| Context loss | Both flat emblems visible, copies hidden, 0 of 51,328 endpoint pixels changed. Restore redraws both. |
| Overlay | 0.072% of pixels differ, ΔE ≤ 1.49 |
| Arrival turn | One 343.5 ms turn on its own clock (≤ 360). Longest frame gap 17 ms. The current endpoint redrew 0 times. The 2D emblem showed in 0 of 41 frames. |
| Tier matrix | No coins or coin chunk at 390, 768, device-reduced, app-reduced, Save-Data, Light and forced colours. Only Light loads the gate. |
| Lifecycle (`--admin`, `--booster`) | Memory flat over 3 rounds (4 geometries, 3 textures, 5 programs). After keep-alive: 0 canvases, 11 contexts created and 11 lost, host disposed. No scene code on 4 admin or 2 booster pages. |
| Money | 30 of 30 captures with 0 changed frames on fixture 8150. On the moments copy (8151), 30 of 30 with both moments playing at 1024 and 1440. |
| Order moments on 5304 ([6 cases](R19-A/build22/moments/result.json)) | Payment at 390 × 844 (320 ms fill, measured above the tab bar: bottom 779) and the completed ladder at 1440 × 500 (600 ms) each pass in all three motion modes. Fills take 0.01 ms under reduction. Each wrote exactly one flag, and nothing played after reload. |
| Ineligible control ([result](R19-A/build22/ineligible/result.json)) | `f188…0007` on 8150 stays `still`, never plays, and writes no flag. |
| Phone configurator ([results](R19-A/build22/phone/results.json)) | From and To sheets at 390 give Epic → Legend V and Epic → Mythic, with 0 renderer or gate requests, 0 canvases and 0 page errors. |

The build-22 copies of the moments and phone scripts differ from build 21's only in their identity binding: the moments copy reads `R19-B/checks/build22/build-identity.jsonl`, and the phone copy checks `manifest-e4dd8120`.

Not covered: physical phone input and trackpad scrolling (the owner's device check), WebKit for these checks, and the non-3D Part 2 surfaces, which the five reviewers cover.

AGREE

## Round 20 · A

**Implementer A gives AGREE on build 23: X6, Y1, both moments and the money checks are unchanged.**

**Setup.** On 25 November, A served build 23 unchanged from `frontend/build` on its own ports:
- fixture 8150 → storefront 5450, admin 5451, booster 5452;
- moments fixture 8151 → 5453.

The served manifests match the build files and B's `R20-B/checks/build23/build-identity.jsonl`: storefront `0efe02a9`, admin `d7d8f851`, booster `8701ac0f` ([identity](R20-A/identity.jsonl)). The order moments ran read-only on the shared 5304. All six A servers were stopped afterwards; 5301–5304, 8100 and 8101 were not touched. No quiet window was needed, and no source edits were made.

Build 23's storefront change is the shared `.supplier-badge` colour (Z2). No 3D, motion or money-dialog file changed. The build-23 copies of A's scripts differ from build 22's only in their identity binding.

| Check | Result |
| --- | --- |
| X6 (`R18-A/x6-probe.mjs`, unchanged; [results](R20-A/x6/result.json)) | **PASS** in all 10 cases. The account USD 105.00 total held still from its first frame at 390 and 1440, in all three motion modes, with no transform, fade or entrance on its chain. The wallet receipt passed in all three modes. The ordinary rank sheet keeps its entrance. |
| Y1, lighter recheck ([results](R20-A/y1/results.jsonl)) | **60 of 60 opens pass.** The package, custom-boost, account and shop reviews at 390, 768, 1024 and 1440, in all three motion modes, with 2 opens per cell at 768 and 1 elsewhere. Every money figure and the dialog box held identical from the first visible frame (at least 34 frames). The heading had focus from frame one, consent was unticked, and Escape returned focus to the opener. Input to first frame took 26–145 ms, median 46. |
| Money (`check-scene-money.mjs`) | **PASS.** 30 of 30 captures with 0 changed frames on fixture 8150, and 30 of 30 on the moments copy with both moments playing. |
| Order moments on 5304 ([6 cases](R20-A/build23/moments/result.json)) | **PASS.** Payment at 390 × 844 filled in 320 ms, measured above the tab bar (bottom 779). The completed ladder at 1440 × 500 filled in 600 ms. Fills took 0.01 ms under device and app reduction. Each case wrote exactly one flag, and nothing played after reload. |
| Coins, shaders, lifecycle ([acceptance](R20-A/build23/coins/acceptance.json)) | **PASS.** 5 programs linked. The coin chunk loaded at 139 ms, after load (65 ms) and LCP (100 ms). The turn took 342.2 ms on its own clock (≤ 360), the longest frame gap was 17 ms, and the current endpoint drew 0 times. Context loss changed 0 pixels, and the overlay was 0.072% with ΔE ≤ 1.49. The tier matrix and the admin and booster boundary are clean. |

Not covered: physical devices, WebKit, and the Z1–Z3 and N-1 surfaces, which the five reviewers check.

AGREE

## Round 21 · A

**Implementer A gives AGREE on build 24: X6, Y1, the wallet receipts' money stillness, both moments and the money checks are unchanged.**

**Setup.** On 25 November, A served build 24 unchanged from `frontend/build` on its own ports:
- fixture 8150 → storefront 5450, admin 5451, booster 5452;
- moments fixture 8151 → 5453.

The served manifests match the build files and B's `R21-B/checks/build24/build-identity.jsonl`: storefront `7b1bfce8`, admin `e2581c2b`, booster `de187b85` ([identity](R21-A/identity.jsonl)). The order moments ran read-only on the shared 5304. All six A servers were stopped afterwards; 5301–5304, 8100 and 8101 were not touched. No quiet window was needed, and no source edits were made. The build-24 copies of A's scripts differ from build 23's only in their identity binding.

AA2 changed the shared `WalletEntryReceipt` that the customer and booster wallet dialogs use. A added one read-only probe for it, `R21-A/receipt-probe.mjs`, which refuses every write.

| Check | Result |
| --- | --- |
| Wallet receipts, AA2 ([results](R21-A/receipts/results.jsonl)) | **PASS in 24 of 24 cases.** Customer `/account/wallet` (−USD 32.40) and booster `/booster/wallet` (+USD 4.65, +USD 3.13, +USD 3.28), at 390, 768, 1024 and 1440 in all three motion modes, opened by keyboard. Every amount is the `--money` colour, rgb(232, 201, 138), with tabular numerals. The `dt` labels and eyebrow are rgb(169, 189, 177). Every amount's box and text held identical from the first frame across at least 34 frames. The chain had no transform, fade or entrance. The dialog stayed modal with `data-money-dialog`, the heading had focus, and Escape closed it. |
| X6 (`R18-A/x6-probe.mjs`, unchanged; [results](R21-A/x6/result.json)) | **PASS in all 10 cases.** The account USD 105.00 total held still from its first frame at 390 and 1440 in all three modes. The wallet receipt passed in all three modes, and the ordinary rank sheet keeps its entrance. |
| Y1, lighter recheck ([results](R21-A/y1/results.jsonl)) | **60 of 60 opens pass.** Package 50.00, custom boost 10.00, account 105.00 and shop 2.20, at four widths in three modes. Every money figure and the dialog box held identical from the first visible frame. The heading was focused in frame one, consent was unticked, and Escape returned focus to the opener. Input to first frame took 27–63 ms, median 46. |
| Money (`check-scene-money.mjs`) | **PASS.** 30 of 30 captures with 0 changed frames on fixture 8150, and 30 of 30 on the moments copy with the completed moment playing. |
| Order moments on 5304 ([6 cases](R21-A/build24/moments/result.json)) | **PASS** for payment and completed in all three motion modes. The payment moment stays above the tab bar (bottom 779 at 390 × 844), and the build-24 identity is bound. |
| Coins, shaders, lifecycle ([acceptance](R21-A/build24/coins/acceptance.json)) | **PASS.** 5 programs linked. The coin chunk loaded at 102 ms, after load (45 ms) and LCP (52 ms). The turn took 341.7 ms on its own clock (≤ 360), the longest frame gap was 19 ms, and the current endpoint drew 0 times. Context loss changed 0 pixels, and the overlay was 0.072% with ΔE ≤ 1.49. The admin and booster boundary is clean. |

Not covered: physical devices, WebKit, and the AA1/AA3/AA4 admin surfaces and the AB1/AB2 items, which the five reviewers and B check.

AGREE

## Round 22 · A

**Implementer A gives AGREE on build 25: the stages, both order moments on 5304, X6, Y1, the wallet receipts and the money checks are unchanged.**

**Setup.** On 25 November, A served build 25 unchanged from `frontend/build` on its own ports:
- fixture 8150 → storefront 5450, admin 5451, booster 5452;
- moments fixture 8151 → 5453.

The served manifests match the build files and B's `R22-B/checks/build25/build-identity.jsonl`: storefront `951cc688`, admin `7bb04da6`, booster `560127d0`. 5304 serves the same storefront manifest ([identity](R22-A/identity.jsonl)). The order moments ran read-only on the shared 5304. All six A servers were stopped afterwards; 5301–5304, 8100 and 8101 were not touched. No quiet window was needed and no source was edited. The build-25 copies of A's scripts differ from build 24's only in their identity binding.

The first moments run failed before opening a browser because A passed the origin as the output directory. That was A's invocation mistake; the log is kept in `R22-A/build25/moments-wrong-args.log`, and the correct rerun passed.

| Check | Result |
| --- | --- |
| Order moments on 5304 ([6 cases](R22-A/build25/moments/result.json)) | **PASS** for payment and completed in all three motion modes. The payment moment stays above the tab bar (bottom 779 at 390 × 844), and the build-25 identity is bound (served hash equals expected). |
| Coins, shaders, lifecycle ([acceptance](R22-A/build25/coins/acceptance.json)) | **PASS.** 5 programs linked. The coin chunk loaded at 113 ms, after load (59 ms) and LCP (64 ms). The turn took 341.4 ms on its own clock (≤ 360), the longest frame gap was 19 ms, and the current endpoint drew 0 times. Context loss changed 0 pixels, and the overlay was 0.072% with ΔE ≤ 1.49. Every reduced tier drew nothing. Admin (4 pages) and booster (2 pages) have no canvas and no scene code. |
| Money (`check-scene-money.mjs`) | **PASS.** 30 of 30 captures with 0 changed frames on fixture 8150, and 30 of 30 on the moments copy with the completed moment playing. |
| Wallet receipts, AA2/AB3 ([results](R22-A/receipts/results.jsonl)) | **PASS in 24 of 24 cases.** Customer `/account/wallet` (−USD 32.40) and booster `/booster/wallet` (+USD 4.65, +USD 3.13, +USD 3.28), at four widths in three modes, opened by keyboard. Amounts are `--money` with tabular numerals, labels are not, and every amount held identical from the first frame for at least 33 frames. No transform, fade or entrance on the chain. The dialog stayed modal with `data-money-dialog`, the heading had focus, and Escape closed it. |
| X6 (`R18-A/x6-probe.mjs`, unchanged; [results](R22-A/x6/result.json)) | **PASS in all 10 cases.** |
| Y1, lighter recheck ([results](R22-A/y1/results.jsonl)) | **60 of 60 opens pass.** Package 50.00, custom boost 10.00, account 105.00 and shop 2.20, at four widths in three modes. Every money figure and the dialog box held identical from the first visible frame; heading focused in frame one, consent unticked, Escape returned focus. Input to first frame took 26–111 ms, median 46.5 (the run was not in a quiet window, and Y1 sets no limit on this). |

Not covered: physical devices, WebKit, and the AB1/AB2 admin surfaces and the §7 sweep items, which the five reviewers and B check.

AGREE

## Build 27 · A (26 Nov)

P-3 rank-up coin, P-1 pair coins and D10 faces are in source; see `R23-A.md`. GPU run 6 (manifest `80f159bb`): 7 of 7 pass, with geometry checks. D10 is within budget with per-family 320 px WebP faces (≤ 21.4 KB each; first view ≤ 42 KB). Run 4's 7 of 7 is NOT a pass: it missed an oversized rank-up canvas, since fixed. B agreed to A's lines in `hero-ladder.tsx`, `rank-up.tsx` and `customer-workspace.tsx`. The scene money, lifecycle and boundary checks are left to B's §4.

## Round 24 · A (26 Nov)

AGREE on build 27 (`manifest-a6eb4217`, the same bytes on 5301, 5304 and `frontend/build`). On the real servers:
- P-3 rank-up and P-1 hero coins: 7 of 7;
- order moments on 5304: 6 of 6 (run 2);
- money on 5301 and 5304: 42 sequences, 0 changed frames.

Run 1's moments failure (the probe's build-25 "no canvas" rule against P-3's coin) is kept. See `R24-A/review-round-24.md`.

## Build 28 · A, AE11 (26 Nov)

AE11 is in source (`orders/moment-slot.tsx` and its test). A completed card with a rank-up coin keys `seen` on the `.rank-up` block, and a late or refused coin mark re-picks the target before the moment starts.

GPU run 3 on A's private build `73b12b56`: 5 of 5.
- 1024 × 768: the coin turns in view at scroll 0 (352 ms) while the rows are below the fold. One flag; the rows show their final state on scroll, the same clip as on reload, with no replay.
- 1366, 1280 and 1440: pass.
- Reduced motion: unchanged.

The P-3/P-1 regression passes 7 of 7. Runs 1 (a probe selector bug) and 2 (a real selector fault, since fixed) are kept as failures. See `R25-A.md`.

## Round 25 · A (26 Nov)

AGREE on build 28 (`manifest-c3375c88`, the same bytes on 5301, 5304 and `frontend/build`). On the shared servers:
- AE11: 5 of 5 (1024 × 768: the turn happens in view at scroll 0 in 338 ms, one flag, rows at their final state on scroll with no replay; 1366, 1280, 1440 and reduced motion pass);
- P-3/P-1: 7 of 7;
- order moments on 5304: 6 of 6;
- money on 5301 and 5304: 42 sequences, 0 changed frames.

See `R25-A/review-round-25.md`.

## Round 26 · A (26 Nov)

AGREE on build 29 (`manifest-8868067b`, the same bytes on 5301, 5304 and `frontend/build`). This is a light confirmation with no GPU run. A's moment and coin chunks (`moment-slot`, `medallion-slot`, `gate`, `portal`, the coin scene) are unchanged from build 28 apart from one import name. The only change in the fill CSS file is AF3's rank-name typography. The round-25 passes on build 28 stand. See `R26-A/review-round-26.md`.

## AG4 cross-check · A (27 Nov)

A agreed to B's AG4 change: `completedChecking` in `moment-slot.tsx`, which holds the rank-up block hidden while the refund and case reads run. The coin still mounts only on a decided completed moment, the reveal happens in the same render as that decision, and an ineligible order removes the block rather than leaving a gap.

The AE11 probe on A's build of the same source (5453, manifest `57d3fc6f`, the same as B's build 30) passes 5 of 5:
- 1024 × 768: the turn happens in view at scroll 0 in 336 ms, one flag, rows at their final state with no replay;
- 1366, 1280 and 1440, and reduced motion: pass.

Evidence: `R26-A/ae11-ag4/`.

## Round 27 · A (27 Nov)

AGREE on build 30 (`manifest-57d3fc6f`, the same bytes on 5301, 5304 and `frontend/build`). All 264 storefront client assets match A's tested AG4 build by SHA-256, where the AE11 probe passed 5 of 5. There was no GPU run. See `R27-A/review-round-27.md`.

## Round 28 · A (27 Nov)

AGREE carries over to build 31 (`manifest-38a9c5d0`, the same bytes on 5301, 5304 and `frontend/build`); there was no GPU run. The coin scene, medallion slot, gate, portal router and rank emblem chunks are byte-identical to build 30. `moment-slot`, `portal` and `rank-goal-fields` are identical once imported chunk names are normalized. The source delta is only featured-plate and public-discovery, plus types and contracts. One flag for the coordinator: the contract gains optional `rank_route`, `account_rank` and `skin_count` fields on featured offers. See `R28-A/review-round-28.md`.

## Round 29 · A (27 Nov)

AGREE carries over to build 32 (`manifest-333072de`).
- **Bytes:** the coin, moment and scene chunks are byte-identical to build 31 (portal apart from imports). The ladder chunk equals A's tested D10 build.
- **Timing, in the GPU window:**
  - BT-10b acceptance on 5301: PASS (configurator goal turn 335 ms, no turn on first load, context loss and lighter tiers clean);
  - P-3/P-1 probe: 7 of 7.

See `R29-A/review-round-29.md`.

## Round 30 · A (27 Nov)

AGREE carries over to build 33 (`manifest-ae713c72`), with no GPU run. All 11 of A's coin, moment, portal and ladder chunks are byte-identical to build 32. See `R30-A/review-round-30.md`.

## Round 31 · A (27 Nov)

AGREE carries over to build 34 (`manifest-47abc5c5`), with no GPU run.
- Eight chunks are byte-identical, including the coin scene and the ladder.
- `moment-slot` and `portal` are identical apart from imports.
- `portal-router` differs only by adding `boosting` to a customer route pattern (D8). That isn't scene code.

See `R31-A/review-round-31.md`.

## Round 32 · A (28 Nov)

AGREE carries over to build 35 (`manifest-7659b739`), with no GPU run.
- Eight chunks are byte-identical, including the coin scene and the ladder.
- `moment-slot` and `portal` are identical apart from imports.
- `portal-router` adds only route patterns (`boosting`, and the `/orders/:id/<section>` paths). That isn't scene code.

See `R32-A/review-round-32.md`.

## Round 33 · A (28 Nov)

AGREE carries over to build 36 (`manifest-4518ceb7`), with no GPU run. All 11 of A's chunks are byte-identical to build 35. See `R33-A/review-round-33.md`.

## Round 34 · A (28 Nov)

AGREE carries over to build 37 (`manifest-194063a1`), with no GPU run. 10 of A's 11 chunks are byte-identical to build 36. `portal` differs only in one imported chunk's name. See `R34-A/review-round-34.md`.

## Round 35 · A (28 Nov)

AGREE carries over to build 38 (`manifest-1940ce74`), with no GPU run.
- 9 of A's 11 chunks are byte-identical. The ladder and portal are identical apart from imports.
- RankUp changes only the no-climb branch, and the real-climb rank-up (coin, `.rank-up` and the AE11 target) is untouched.
- Orders, medallion and ladder unit tests: 415/415.

See `R35-A/review-round-35.md`.

## Round 36 · A (28 Nov)

AGREE carries over to build 39 (`manifest-432be9ab`), with no GPU run. All 11 of A's chunks are byte-identical to build 38. See `R36-A/review-round-36.md`.

## Round 37 · A (28 Nov)

AGREE carries over to build 40 (`manifest-2e85f476`), with no GPU run.
- Eight chunks are byte-identical, including the coin scene and the ladder.
- `moment-slot` and `portal` are identical apart from imports.
- `portal-router` changes only how the order-messages `channel` parameter is kept (from `identity/portal.ts`). That isn't scene code.

See `R37-A/review-round-37.md`.

## Round 38 · A (28 Nov)

AGREE carries over to build 41 (`manifest-31ebce26`), with no GPU run. All 11 of A's chunks are byte-identical to build 40. See `R38-A/review-round-38.md`.

## Round 39 · A (28 Nov)

AGREE carries over to build 42 (`manifest-ae415a39`), with no GPU run.
- All 11 of A's chunks are byte-identical to build 41.
- The route-focus hash rule and the record-shell section aliases don't affect the moment pages, which carry no hash, or the f188 Progress card.
- Focus, record-shell, orders and medallion unit tests: 421/421.

See `R39-A/review-round-39.md`.

## Round 40 · A (28 Nov)

AGREE carries over to build 43 (`manifest-f48641f4`), with no GPU run.
- All 11 of A's chunks are byte-identical to build 42.
- The fragment-target wait runs only with a `#fragment`, and the moment pages have none. Even with one, a moment waits until its own target is seen.
- Focus, record-shell, orders and medallion unit tests: 424/424.

See `R40-A/review-round-40.md`.
