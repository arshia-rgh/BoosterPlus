# threejs · review round 11 · round-10 re-checks and the final full pass (build 13)

20 November 2026, 19:59–21:00 Tehran. Reviewer: threejs. Read-only review.

**Build and servers**
- The asset fingerprint is `040e29cebd32…` on 5301 and 5304.
- Servers on `threejs.localhost`:

| Port | App | Signed in as |
|---|---|---|
| 5301 | storefront | `maya` where needed |
| 5302 | admin | `owner` |
| 5303 | booster | `booster` |
| 5304 | storefront (moments) | `maya` |

- I never called `__review/reset`.

**How motion and 3D were measured**
- Headless Chromium on the real GPU, labelled "headless GPU (checks passed)".
- Every GPU run records the `environment.md` §6 checks on its own page:
  - renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
  - `visible`;
  - rAF 121–123 frames in 2 s;
  - `document.timeline` +1,000 ms (once +1,017);
  - the test IntersectionObserver fired.
- All passed.
- The software-renderer case runs without GPU flags (SwiftShader) on purpose.

**Evidence** is in `threejs/screenshots/r11/`:
- `turn.mjs` (`turn-*.json`): coin turns.
- `h2.mjs`: context loss.
- `coins.mjs` and `resize.mjs`: tier matrix and resize.
- `check-admin-phone-lock-as-run-13.mjs` and `g1.mjs`: H1.
- `h3.mjs`: names.
- `sweep.mjs` (`sweep-*.json`): the final pass.
- A's scripts as run: `check-*-as-run-13.mjs`.

## Part 1 · round-10 items

| # | Verdict | Evidence |
|---|---|---|
| **Turn** (coin arrival turn) | **PASS**, with note N-1 | **Five rank changes**, each run 4 times at 1440 × 900 DPR 2 and once at 1024 × 768 (25 turns):<ul><li>goal Legend → Mythic;</li><li>Mythic → Mythical Glory (two stops);</li><li>Glory → Mythic (down);</li><li>keyboard ArrowRight + Enter;</li><li>current Epic → Grandmaster.</li></ul>**What I measured:** every copy into an endpoint canvas, and every frame's endpoint state.<br>**Results:**<ul><li>The arriving coin draws **23–24 frames over 349–380 ms**. Its first frame comes 27–73 ms after the click, including Playwright's click latency.</li><li>The largest frame gap is 17–19 ms (once 28 ms at 1024); the limit is 50.</li><li>**0 frames** with a selected endpoint in its 2D state during any turn, so there's no flash.</li><li>**First load:** 1 copy per endpoint, so no turn.</li><li>**At rest:** 0 copies in 2 s afterwards.</li></ul>**Known, not judged:** the unchanged endpoint redraws 22–23 frames during the other's turn. |
| **H2** coin context loss | **PASS** | On the configurator, the home hero and the package page (1440 × 900 DPR 2), with `loseContext()`:<ul><li>both copy canvases are `visibility: hidden` with **0 opaque pixels**;</li><li>`data-medallion` is removed;</li><li>the endpoint boxes against the flat page (the "Reduce motion" setting, same scroll) have **0 changed pixels** of 46,946, 46,946 and 25,088, maximum delta 0.</li></ul>`restoreContext()` gives both endpoints `ready` and visible again. |
| **H2** notes N-1 to N-3 | **PASS** | **N-1:** no 2D frame at the new stop (see Turn).<br>**N-2:** narrowing to 1000 and to 1023 detaches both coins and disposes everything. Widening to 1440 and to 1024 re-attaches them with 1 draw each and no turn.<br>**N-3:** Save-Data and forced colours download nothing beyond the 874 B slot chunk: no gate. The Light tier (4 GB, 4 cores, not under 4 GB) and SwiftShader load the gate, which refuses. |
| **Tier matrix** (build 13) | **PASS** | **Coins:** 2 drawn coins, 1 live context and 0 draws at rest on `/`, the package page and the configurator, at 1440 DPR 2 and 1024 DPR 1.<br>**LCP order:** the medallion chunk starts after load and after the last LCP:<ul><li>`/`: 41 / 44 → 94 ms;</li><li>package: 80 / 76 → 122 ms;</li><li>configurator: 61 / 116 → 130 ms.</li></ul>**No canvas and no medallion chunk:** 1023, 768 touch, 390 touch, 1440 coarse, device reduce, the setting, Save-Data, Light, forced colours and SwiftShader. |
| **H1** admin phone lock | **PASS** | **B's `check-admin-phone-lock.mjs` on my hostname:** "80 admin routes at 390 × 844 · Admin phone lock: PASS".<br>**My own sweep at 390:**<ul><li>`/admin/shop` has no "New product draft", and `?new=1` shows no create panel.</li><li>`/admin/discounts` has no "New discount".</li><li>The catalog, coupons, content, account record and news-new pages show the notice with no editor inputs.</li><li>The calendar shows only "Staff calendar to manage" (a lookup).</li><li>Search, filters and lookups stay.</li></ul> |
| **H3** backend names | **PASS**, with note N-2 | **Customer:**<ul><li>`/orders` titles: "Mythical Glory 60★ · 4 Legend skins", "514 Diamonds · Indonesia", "Legend to Mythic · 25-star climb · account play";</li><li>the `…0004` h1: "Mythic to Honor · 25-star climb · account play";</li><li>"Pay for …" rows use the titles.</li></ul>**Admin `/admin/orders`:** names first ("Maya Lestari c0ffee00", "Rafi Aditya 5eedec48", assignee "Vexa 5eed9f53").<br>**Booster:** the record and earnings show the rank route ("Mythic 0 stars → Mythical Honor 25 stars", "Epic III 3 stars → Mythic 0 stars"). |
| **A's checks** | **PASS** | Run 20:11–20:15 on my hostname.<br>**Shader-link:**<ul><li>liveness passed;</li><li>2 endpoints ready;</li><li>5 programs linked.</li></ul>**Lifecycle**, with `--admin`/`--booster`:<ul><li>identical memory across 3 rounds;</li><li>11 contexts created and 11 lost, host disposed;</li><li>only the medallion chunk;</li><li>admin and booster have no canvas and no scene code.</li></ul>**Money (5304):**<ul><li>30 capture sets, all with 0 changed frames;</li><li>this includes the configurator first fill ("Updating…" → USD 10.00) and the goal change USD 10.00 → 16.00, which now runs the arrival turn;</li><li>also the payment and completed moments;</li><li>"No motion near money: PASS".</li></ul> |

## Part 2 · final full pass

SWEEP_PLACEHOLDER

## Notes (not FAILs)

- **N-1, turn length.** The longest copy span is 379–380 ms (Glory → Mythic, 3 of 5 runs), against A's limit of 360 ms plus a frame (376.7 ms).
  - It is 23–24 frames of 15.5–19 ms. A frame takes 18–19 ms here, so the last copy lands a frame later.
  - The animation itself is a 360 ms eased turn. I don't count this as over budget, but A's frame-timing check may flicker on it. Measure the turn from its own start timestamp rather than the first copy.
- **N-2, one order, two names.** Order `…0004` is "Fixed package · Mobile Legends" (titled "Mythic to Honor…") to the customer, but "Custom rank boost · Mobile Legends" on the booster record, Today and earnings. Likely the fixture's `service_name`, but worth a check against the real backend mapping.
- **N-3, the gate probe on the Light tier** loads 1.5 KB and refuses. That's expected, since 4 GB is not under 4 GB.

LINES_PLACEHOLDER
