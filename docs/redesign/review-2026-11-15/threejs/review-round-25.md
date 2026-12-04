# threejs · review round 25 · AE1–AE13, F-12 and the closing pass (build 28)

26 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 28 on 5301–5304, with fresh fixtures 8100/8101, restarted at 13:19 Tehran.
- **Manifests:** each app served the brief's manifest: storefront and moments `manifest-c3375c88`, admin `manifest-48ca3fbf`, booster `manifest-d84aac8b`.
- **Per-page check:** every layout script also checks the served manifest on each page (`R17_MANIFESTS=c3375c88,48ca3fbf,d84aac8b`).

All runs are mine, from 13:22 on, on `threejs.localhost`. I paused, with my one remaining run SIGSTOPped, for the GPU block from 13:38. My GPU window ran 14:42:00–14:54:18. I resumed the paused lane, and ran the shift re-check, after the coordinator closed the block.

**Evidence** is in `threejs/screenshots/r25/`. It uses the round-24 harness plus:
- `p25.mjs`: AE2, AE3, AE4, AE5/AE8 tiles, AE10, AE13 and F-12;
- `p25c.mjs`: AE9 card grids and AE12 bands;
- `p3fold.mjs`: the AE11 layout acceptance;
- `gpu25.mjs`: GPU timing for P-3/AE11 and P-1. The played flag is cleared once per context, so the reload is a true second view (my round-24 reload check was invalid).
- `class.mjs` now also scans for jade paint on non-interactive elements (AE6/AE7).

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

## Part 1 · Round-24 fixes on build 28

| Item | Verdict | What I measured | Evidence |
| --- | --- | --- | --- |
| **AE1** (P2) | **PASS** | No `/artwork/portal/` request at 390 or 768, cold or with Save-Data. 1024 loads `mlbb-plate-480.avif` (56,604 B) and 1440 loads `mlbb-plate-960.avif` (122,151 B) at once. LCP is `h1.home-title` at all four widths; CLS ≤ 0.0016. | `p25-*/AE1`, `p24-LrJwNb` P-4 |
| **AE2** (P2) | **FAIL**, P2 (amended after the coordinator's check) | Wrapping is fixed: at 768, "2" is 18×16 and "12" is 26×16, each on one line with `white-space: nowrap`. My first pass checked only wrapping; it didn't check ancestor clipping. `ae2clip.mjs` measures each pill against every ancestor that clips. At 768, `nav.admin-rail-nav` (`overflow: auto`, x 8–56, inside `aside.admin-sidebar` 0–64) cuts the pills: "12" (x 36–62) loses 6 px of its right end, and an injected "99+" (x 36–69) loses 13 px and reads "99". At 1024 and 1440 nothing is cut (the nav is 8–232). **Repro:** admin `/admin` at 768×1024, the "12" rail badge, or set any `.admin-rail-count` to "99+". **Fix:** keep the pill inside the 48 px rail column. Anchor it with `inset-inline-end` so it grows leftwards from the rail's right edge (a 33 px "99+" fits in 23–56), or let the collapsed rail nav overflow visibly on the inline axis. **Acceptance:** at 768, "2", "12" and "99+" each lose 0 px to any clipping ancestor. | `screenshots/r25/ae2clip-5fdTvd` (`real.jsonl`, `inject99.jsonl`, `ae2-768-99.jpeg`) |
| **AE3** (P2) | **PASS** | `/games/mobile-legends/news` and an article's "More news", at 390/768/1024/1440: each headline shows once, the copy inset is 0, the same as the shop and account tiles, the largest empty band is 11 px, and no plated card spans as a lead. | `p25-*/AE3` |
| **AE10** (P2) | **PASS** | Shop at 390: one column; 0 px² marker–numeral overlap on every plate (275, 514, 1412, 2195 included); no clipped names ("Weekly Diamond Pass" wraps). | `p25-*/AE10` |
| **AE11** (P2) | **PASS** (GPU) | At 1024×768 and 1366×768, on load and without scrolling, the card is `seen` at 236 and 219 ms. One flag is written. The coin turns 342–343 ms, and all 22 of its 22 frames draw with the coin fully on screen (max frame gap 19 ms). Nothing runs at +650 or +950 ms. A true reload (flag kept) has no canvas, no copies and no animation. On scroll the rows show their final state with no new animation (`p3fold`). 1280×800 and 1440×900 are unchanged (seen 219/220 ms, turn 341–342 ms, all frames in view). With motion reduced (device setting), there's no canvas and the rows show still; at 1024 with "Animated scenes: Off" the card still waits for the rail as before. 768 and 390 have no coin and behave as before. A's Vitest is in `R25-A.md`. | `gpu25-BHgY0z/P3.jsonl`, `p3fold-l3Qh7D` |
| **AE13** (P2) | **PASS** | No 1920 banner request below 1024: 390 gets `mlbb-banner-640`, and 768 and 1024 get the 960 file. `sizes` is `(min-width: 1024px) 58vw, 100vw`. My runs are unthrottled (LCP about 150–190 ms), so they aren't comparable for the LCP part. I cite B's cold-cache measurement: 5,820 ms against a ±10% bound of 6,015 ms over build 26's 5,468; warm 748 ms against a bound of 805 (`R24-B-build28.md` §4). | `p25-*/AE13` |
| AE4 (P3) | **PASS** | On `legend_to_mythic` and `package_1` at 390 and 768, at every scroll step, at most one jade primary is visible. | `p25-*/AE4` |
| AE5 (P3) | **PASS** | No tile title starts a line with "·" at any width; the class sweep has no storefront line-start hits. | `p25-*/AE5`, class sweep |
| AE6 (P3) | **PASS** | No jade rule on `.order-timeline li[data-status]` in source (`orders/order-workspace.css`), and no timeline hit in the jade scan. | class sweep, jade scan |
| AE7 (P3) | **PASS** | `.wanted-chip[data-state="shown"]` is now `--line-hover` / `--line` / `--text` (`resale/wanted-admin.css:101–105`). The jade scan has no chip hit. The remaining jade on non-interactive elements is listed in Part 2. | class sweep, jade scan |
| AE8 (P3) | **PASS** | Featured tiles on home and the hub show each headline once. | `p25-*/AE8` |
| AE9 (P3) | **PASS** | At 1440: packages, boosting and news are one row of 4; shop is 4/4/4; home is one row of 3. No 3 + 1. At 1024, boosting and news are [3, 1] and accounts [3, 2], from the auto-fit track count; under DP7 that's a note (below), not a FAIL. | `p25c-6njNmm` |
| AE12 (P3) | **PASS** | Every service page (boosting, shop, accounts, news) has a full-bleed `game-local-content` sunken band, padded 32/48 px at 390, 32/64 px at 768 and 32/96 px at 1024+. | `p25c-6njNmm` |
| F-12 | **PASS** | Across 30 pages there's no soft hyphen and no `hyphens: auto`, and "Grandmaster" is never split. | `p25-*/F12` |

**Build-27 passes recheck on build 28.** These still pass (`p24-LrJwNb`, the round-24 scripts rerun unchanged):
- P-4 portal geometry;
- P-1 geometry and CTA;
- P-5 and P-5b;
- the P3N gating;
- AD1, DP1, F-03 and F-05;
- the F-02 underline in all three apps;
- the P-2 plates: 4:3, `--surface-2`, no jade or champagne, 1/2/3/4 columns;
- HUE: the only champagne non-digit is the "USD" currency span.

AC1–AC5, DP2, F-04, F-06 to F-08, P-2, P-3 and P-6 hold on the full sweep and the class sweep below. Nothing from build 27 regressed.

## Part 2 · Closing pass

**Full sweep.** 3,012 of 3,012 visits across all seven groups, the four viewports, and three motion modes (default, device reduced motion, the Preferences setting). There are 0 flags: no console errors, no failed requests, no horizontal overflow and no focus loss.
- The largest layout shift is 0.0297, on customer `/orders/f188c5f3…0007` at 768 with the Preferences setting reduced. I re-checked it with shift sources: 8 visits to the same overview, 4 at 768 with the Preferences setting plus 768 device, 768 default, 1024 setting and 390 setting, recorded 0 layout shifts (`shift25-Iprbwo`). It's a one-off, like round 24's on the same record, not a defect.
- The next largest is 0.0075, on the support thread.

**Keyboard.** On 408 representative pages, in all apps, viewports and motion modes, the sweep presses Tab six times: 2,448 focus stops.
- Every stop is on screen with a visible ring.
- The only stops with no outline or shadow of their own are 36 on the admin "Find a module" search at 1024 (stop 3 on `/admin`, orders, alerts and finance). There the ring is drawn on the `.admin-finder-field` wrapper through `:focus-within`, as a 2 px `--focus` outline (`admin/shell.css:104`). That's a detector artefact, not a defect.
- The rank-up coin and the P-1 coins aren't focusable, and they carry no information that isn't also in the text.

**Reduced motion, both settings.**
- Under device reduced motion and under "Animated scenes: Off", no page creates a canvas or loads scene code (`gpu25` P1 at 768/390/device/setting; `lifecycle`).
- The moments show their final state at once.
- The payment moment under device reduced motion ran without errors (`motion-payment-t6Pxbb`).

**Money.** `check-scene-money` passes on 5304 (completed moment playing) and on 5301: no motion near an amount. In `modal-money`, the account purchase-review total "USD 105.00" is at the same position, at opacity 1 with no transform, across all 34 frames in each of the three modes. The class sweep finds champagne only on money values, apart from the accepted fixture classes:
- the "12500" fixture integers;
- the "Made up of USD … cash." sentences;
- the consent line, "Pay USD 20.00" and the struck originals;
- the booster mono digit spans;
- "agreed", "proposed", "draft", "to" and "skins" (plate unit);
- the authored line start on admin `3cd72184` at 1024, and the `cdebd876` UUID probe artefact.
The last lane, booster at 1440 (resumed after the GPU block), finished with the same result: 26 pages, money 0, and only the accepted classes (the mono digit spans, "agreed" and "proposed").

**Jade on non-interactive elements** (the AE7 class sweep, all three apps):

| Element | Where | Ruling |
| --- | --- | --- |
| `span.order-step-fill`, step-check `svg.icon` / `use` | admin order records; booster progress sections | accepted progress fill |
| `span.rank-ladder-fill` | customer order records | accepted progress fill |
| `span.rank-up-coin` border | the rank-up record (5301 and 5304) | the moment itself, accepted |
| the P-1 stroke `line` | storefront `/` at 1024/1440 | accepted P-1 path |
| `span.purchase-steps-number` (current and done) | `/games/mobile-legends/boosting/custom` at 768+ | new in my scan; see the notes |
| `span.sell-step-mark` (current and done) | `/sell/new` | new in my scan; see the notes |

Every booster hit is on order progress sections: `order-step-fill` and the step check.

**The two moments on 5304.**
- **Payment moment:** plays once with the "Paid USD 48.00 from your wallet" banner and no motion on the amount. The second visit has no replay.
- **Completed moment:** plays once (the rank-up, measured above), and the second visit has no replay.
- **Ineligible records** (`54cdc1db`, `2beb26da`, `cdebd876` delivery): no canvas, no animation, and only the small slot modules load. The scene chunk loads only on `f188c5f3`.

## GPU timing

Every row below ran with the renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**, headless GPU (checks passed). Liveness at start and end: rAF 122/121 per 2 s, timeline advanced 1,000 ms, IntersectionObserver fired in 8 ms, visibility visible, no lost contexts.

| Check | Result |
| --- | --- |
| Shaders (`check-medallion-shaders`) | PASS; room has 5 programs, medallion and ready endpoints 2/2 |
| Lifecycle (`check-scene-lifecycle`) | PASS; admin has no canvas and no scene code on 4 pages, booster on 2 |
| Money 5304 / 5301 (`check-scene-money`) | PASS / PASS |
| P-3/AE11 rank-up (`gpu25` P3) | 1024×768: seen 236 ms, turn 342 ms, 22/22 frames in view. 1366×768: 219 ms, 343 ms, 22/22. 1280×800 and 1440×900: 341–342 ms, 22/22. 0 running at +650. Reload: 0 canvas, 0 replay. |
| P-1 ladder coins (`gpu25` P1) | 1440: turn 326 ms, 0 rest draws. 1024: turn 325 ms, 0 rest draws. 768, 390, device and setting: 0 canvases, no scene chunk. |
| Configurator turn (`turn-live` 1440/1024) | 0 rest draws, no action errors |
| Modal money | still in all three modes (see Part 2) |
| Moments (payment, completed, payment + reduce) | exit 0, no errors, second visit not replayed |

## Notes, not FAILs

1. **AE9 at 1024.** Boosting and news are [3, 1] and accounts [3, 2]. That's the auto-fit track count at this width, and DP7 makes the P-2 auto-fit grid the rule. If the art director wants no orphan row at 1024 too, a `minmax` floor that gives 2 or 4 tracks fixes it. That's their call.
2. **AE12's canvas strip.** On one-band service pages there's about 64 px of canvas between the sunken band and the footer (`scratchpad/shop-foot.jpg`). I judge it acceptable as "end on canvas" per B's note.
3. **Stepper marks in jade.** `purchase-steps-number` (custom boost) and `sell-step-mark` (`/sell/new`) paint their current and done marks in `--action`. They're the same class as the accepted `order-step-fill` / `rank-ladder-fill` progress marks, and they date from the d9a067d9 redesign, not this round. I list them for the AE7 ruling rather than fail them; if the ruling is neutral for steppers too, they move to `--line-hover` with a `--text` numeral.
4. **AE2 "99+"** isn't in the fixture, so I injected it for the clipping check (see AE2).
5. **AE13 LCP** is B's measurement. My local, unthrottled numbers can't be compared with it.
6. The fixture artefacts in `environment.md` §5, the five identical "Processing · customer withdrawals" tiles, G-06 "Mythic ★0", G-07's single "Review order" primary and the known gaps (F-04 From/To rows, the instant P-1 stroke, P-4 with no no-climb variant) are as the brief says and not counted.

## Verdict

**OBJECT: AE2 (P2).** At 768 the collapsed admin rail's `overflow: auto` nav clips the count pills: "12" loses 6 px, and "99+" reads "99". I first filed AGREE because I checked only wrapping; the coordinator's ancestor-clipping measurement prompted my recheck, which confirms it. Everything else holds: AE1, AE3, AE10, AE11 (GPU) and AE13 pass, all the P3 items and F-12 pass, and every build-27 pass holds. The coordinator ruled on notes 1–3: AE9 at 1024 is accepted auto-fit wrap; the 64 px strip is being fixed as AF4; the stepper current/done jade marks are accepted, the same class as the stepper ✓ and progress fills.
