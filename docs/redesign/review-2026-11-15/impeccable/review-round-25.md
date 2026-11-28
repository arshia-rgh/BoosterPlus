# Round 25 · impeccable · build 28

**Build checked:** 5301 and 5304 `manifest-c3375c88` (root `root-C75z7t-n`), 5302 `manifest-48ca3fbf`, 5303 `manifest-d84aac8b`, read from the served HTML on 26 November 2026 from 13:20 Tehran time. Fixture state fresh; signed in again as maya, owner and booster on `impeccable.localhost`.

**Method:**
- Headless Chromium 153 at 390×844, 768×1024, 1024×768 and 1440×900, DPR 2.
- Every non-GET request is aborted.
- Motion evidence is labelled "headless GPU (checks passed)", with the renderer string, and runs only in the coordinator's GPU window.
- Evidence: `impeccable/r25-evidence/`.
  - AE re-checks: `p25.mjs` (`p25/results.jsonl` and screenshots), `ae2-clip.mjs`, `jade-state.mjs` (`jade-state/results.jsonl`), `ae11-cpu.mjs` and `cls-src.mjs`.
  - Build-27 re-checks: `p24.mjs` rerun (`p24/`).
  - Class sweep: `sweep.mjs` (`sweep-*/`). Closing pass: `run25.sh` (`logs/`).

## Part 1 · Re-checks (`round-24-fixes.md`)

### P2

| Item | Verdict | Evidence |
|---|---|---|
| AE1 portal bytes | **PASS** | 0 `/artwork/portal/` requests at 390 and 768, cold and with `Save-Data: on`. The hidden source is a 1×1 `data:` GIF. At 1024 and 1440 `mlbb-plate-960.avif` loads at once, LCP is `#home-title`, and CLS is 0, with and without Save-Data. |
| AE2 rail badges | **FAIL (P2)** | The pill no longer wraps (`nowrap`, one line), but the collapsed rail now clips it. At 768, `nav.admin-rail-nav` (`overflow: auto`) ends at x = 56. The real "12" pill spans 36–62, so its right 6 px are cut (square end, no ring). "99+", injected into the same element, spans 36–69 and reads "99". `ae2-clip.mjs`, `p25/ae2-768-wide.png`. Repro and fix in Part 2. |
| AE3 coverless news | **PASS** | News list and "More news" at four widths: no headline on the plate (the plate shows the kind), no frame border, copy inset equal to the shop and account tiles (plate edge, 0 px), plates 4:3, and no empty band below the copy (0–2 px). Four in one row at 1440. |
| AE10 shop at 390 | **PASS** | One column. No marker–numeral overlap on any of the 12 plates. Nothing clipped. The other widths are 2/3/4 columns, with no overlap or clipping. |
| AE11 rank-up at 1024×768 and 1366×768 | **PASS** (GPU section) | Without the GPU, at 1366×768 and 1280×800 the card is seen at scroll 0, one flag is written, the rows are final on scroll, and reload plays nothing. At 1024×768 with no coin (no GPU), the moment keeps its original target and plays when the rows scroll in, which is within the fix's scope ("a card with a coin"). The coin turn is timed in the GPU window. |
| AE13 phone hub banner | **PASS** (requests) | `currentSrc` is the 640 AVIF at 390, the 960 at 768, and the 1920 only from 1024. The 1920 file is in the `srcset` only for `(min-width: 1024px)`. I did not repeat B's throttled phone-profile LCP; B measured cold 5,820 ms and warm 748 ms, against build 26's 5,468 and 732. |

### P3

| Item | Verdict | Evidence |
|---|---|---|
| AE4 one primary | **PASS** | At 390 and 768, with the form's submit row in view, `.package-action-bar` is `data-covered` and not visible. "Review order" is the only primary on screen (`p25/ae4-*-at-form.png`). |
| AE5 line-start "·" | **PASS** | 0 line-start "·" in any tile title (accounts, listings, home and hub featured, shop, boosting) at four widths, by a per-character check. |
| AE6 + AE7 jade on state elements | **PASS** | My own sweep (`jade-state.mjs`), using the agreed allowances: controls, selection marks, the climb, the aperture rim, the loader and flow progress. 350 views across the storefront, booster and admin, at 1440 and 390, with disclosures open: **0 hits** (colour, fill, border, outline, shadow, SVG paint, `::before` and `::after`). Sanity check: with the allowances off, the same scan finds 9 marks on one order, all controls or the climb. The timeline's left rule and the wanted chip are neutral. |
| AE8 featured headline once | **PASS** | Home and hub featured plates show the kind, never the title, at four widths. |
| AE9 auto-fit plate grid | **PASS** | 1440: boosting 4 (one row), news 4 (one row), shop 4/4/4, accounts 4 + 1, home featured 3 across at 421 px. 1024: the spec's own `auto-fit minmax(17rem, 1fr)` gives 3 columns, so 4 packages are 3 + 1 there. That follows the ruled grid (DP7), not a cap. |
| AE12 P-6 on service pages | **PASS** | Boosting, shop, accounts and news each have a full-bleed sunken band under the h1 (48, 64 or 96 px end padding). Boosting then has a canvas FAQ. I judge B's note acceptable: on the one-band pages about 64 px of canvas sits between the band and the footer rule. It is a subtle tone step that lets the footer rule read on canvas, as P-6 asks. Note: `/accounts` (all games) has no band. |
| F-12 "Grandmaster" | **PASS** | Whole on one line at 13 px, no soft hyphen, `hyphens: manual`. Checked on the home hero track, boosting, custom boost, the in-progress record ladder and the phone sheet, at four widths. |

### Build-27 passes still hold

`p24.mjs` rerun on build 28 at four widths:
- **AC1–AC5:** the class sweep finds 0 off-style amounts on wallets, quote and history, the requests tab and the case checklist. No raw `Offer:` or `Transfer:` state.
- **AD1:** each amount within 2 px of its label, champagne, at four widths.
- **DP1:** no notice on a fresh load.
- **DP2:** 0 jade chips.
- **F-02:** underline tab at weight 600.
- **F-03:** no stepper.
- **F-04:** sticky card right of the h1 at ≥ 1024.
- **F-05:** FAQ on the hub and boosting only.
- **F-07 and F-08:** unchanged; overview screenshots look as in round 24.
- **P-1:** pair 128/160 and 96/120, hidden below 1024; "Build this climb" ends at 592 and 530; LCP is the h1.
- **P-2:** plates 4:3, `--surface-2`, no jade, no champagne.
- **P-3 static:** 96/120/160, "Mythic ★0", no amount, no canvas under reduced motion.
- **P-4:** 480 and 360, 28 px; blocked image `[data-failed]`.
- **P-5:** 2.333, beside or above the h1; first row at 758.
- **P-6:** home sunken, canvas, …, ending on canvas; padding 48/64/96; `scenario=empty` alternates.

## Part 2 · Closing whole-product pass

### Findings

**AE2 (still failing, P2): the collapsed admin rail clips count badges.** Reported at about 13:35.
- **Repro:** 5302 `/admin` as owner, 768×1024.
  - `.admin-rail-count` now has `white-space: nowrap` and grows correctly: "2" is 18×16, "12" is 26×16, "99+" is 33×16.
  - But `nav.admin-rail-nav` has `overflow: auto` and a right edge at x = 56, and `aside.admin-sidebar` ends at 64.
  - The "12" pill spans x = 36–62, so its last 6 px are cut: the end is square and the ring is missing on that side.
  - "99+" (injected into the live element to test the acceptance case) spans 36–69 and reads "99".
- **Evidence:** `p25/ae2-768-wide.png`, `p25/ae2-768-rail.png`, `ae2-clip.mjs` (ancestor clip report).
- **Fix:** anchor the pill so it grows toward the icon (`inset-inline-end` fixed near the icon's right edge, `inset-inline-start: auto`), or keep it inside the 56 px column. One option is a "9+" cap on the collapsed rail, with the full count in the accessible name, which is already correct.
- **Acceptance (unchanged):** "2", "12" and "99+" render whole, on one line, inside the pill, at 768.

**Notes (P3, not blocking):**
- **Home layout shift at 768.** On a cold load (signed in or out), the first service row's text block grows from 84 to 111 px about 90 ms after load (CLS 0.0003; build 27 showed the same at 768). It is 0 at 390 and 1440. Most likely a late count line; reserving its height would make it 0.
- **`/accounts` (all games) has no P-6 band,** unlike the game's accounts page. P-6 lists `/accounts`.
- The build-27 notes on featured package and account plates (name or kind only) and the phone hub's dropped lead still apply, both by decision.

### Coverage (CPU, no GPU)

| Area | Result |
|---|---|
| Class sweep, four widths | 840 cells (customer 160, booster 92, admin 396, admin order sections 192), 0 errors. The hits are the known ones: the struck "was" price, fixture titles, "12500 USD", "Merchant configuration: pending", the booster's split money spans (champagne), and line-start candidates (0 real, as in round 24). The ✓ and "Ready ✓" jade hits from round 24 are gone (AE7). |
| Public storefront | 76/76. Reduced motion 16/16. Shop entry 4/4. Purchases 8/8. Asset navigation passes (games menu thumbnail; hub banner). |
| Workspaces | Customer 185/189: the stale "6 conversations" marker, as in rounds 22 and 24. 188 views with no overflow, no broken images, no bad tokens. Booster, with a fresh context per view: 127/128, the one known `waitForURL` timeout from round 22. States 8/8. Moments: 20 views, 0 errors. |
| Admin | Routes 412/412. Settled 111 views, 0 bad. Locks 32/32. Section navigation 16/16. Z1 216/216 with nothing written, Z2 8/8, Z3 24/24. |
| Cross-portal | Accessibility and skip link 40/40. Sign-in 12/12. Authenticator 4/4. Customer return 32/32. Route focus lands on the h1 at four widths. Receipt dialog ok at four widths. Y1 48/48. Y2 CLS 0 on 40/40. |
| New surfaces | axe (WCAG 2.2 AA tags) 18/18 clean: home, hub, shop, accounts, news, package, payment, rank-up record and admin overview, at 390 and 1440. The keyboard walk of the home hero is unchanged: the pair is not focusable, and every stop has a 2 px ring. |

### Motion timing: headless GPU (checks passed)

Renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", Chromium 153. Coordinator's window, 15:04:48–15:08:39; nothing else of mine was running.

**AE11 (`ae11.mjs`, `ae11/`): PASS.** On 5304 `f188c5f3…0007/progress`, fresh context, page at scroll 0:

| Viewport | Seen at scroll 0 | Coin in view | Turn | Turn start vs seen | Running at 650 ms | Flags | Rows on scroll | Reload |
|---|---|---|---|---|---|---|---|---|
| 1024×768 | yes | yes | 336 ms | 0 ms | 0 | 1 | final, no new animation | nothing plays, no canvas |
| 1366×768 | yes | yes | 339 ms | 0 ms | 0 | 1 | final (fill 891 px), none | nothing |
| 1280×800 | yes | yes | 340 ms | 0 ms | 0 | 1 | final (fill 814 px), none | nothing |

The script's own `pass` field reads false only because it counted the header's scroll-linked `header-edge` as an animation. Every AE11 criterion holds. Without the GPU (no coin), 1366 and 1280 behave the same. At 1024 the coinless moment keeps its original row target, which is within the fix's scope.

**A's 7-case probe, unchanged (`gpu25-a-probe/`): 7 of 7.**
- P-3 at 1440: turn 339 ms, 0 ms from seen, fill −11 ms, 0 running at 650 ms, one flag, still between 650 and 950 ms, faces 42,066 B.
- P-3 reload, 768, 390 and reduced motion: no canvas, no faces.
- P-1 at 1440 and 1024: 2 canvases in the pair at 128/160 and 96/120; goal turns of 350 and 343 ms.

**Regression (`motion.mjs`): payment and coin cases pass; one completed case fails per run, in the harness.**
- Payment moments play once at four widths, with 0 events on reload. Configurator coins turn in about 336 ms (22 frames).
- In each of two runs, one completed case at a coin width (1024 in run 1, 1440 in run 2) failed `assert.ok(state.flags.length)`: no flag right after the fill's `animationend`.
- **Cause:** the harness reloads, then immediately scrolls `.rank-ladder` into view, which pushes the AE11 target `.rank-up` partly out of view while the fill is still running. By R-078's rule (`moment-slot.tsx`: only one whole, uninterrupted, in-view fill writes the flag), that run is "interrupted" and writes no flag. So this is intended behaviour meeting the harness's scroll, and it is timing-dependent, which is why the failing width changes.
- **Check without that scroll** (`flag-timing.mjs`, 1024×768, fresh and after clearing and reloading as the harness does): the flag is present at the fill's end, at +300 ms and at +1 s.
- **Not a blocker, but a note:** since the target is now `.rank-up`, a visitor at 1024×768 who scrolls down more than about 275 px within the first 600 ms leaves the moment unflagged, so it plays again on the next visit. This follows R-078, but it is more likely now than when the target was the rows. AE11's acceptance ("one flag is written") holds for a visitor who doesn't scroll during the fill.

## Verdict

Every check in this round passes except AE2:
- Part 1: AE1, AE3–AE13 and F-12 pass, and every build-27 pass still holds.
- The money, jade and motion rules hold on every surface: 0 jade state marks across 350 views; the rank-up turns once in under 360 ms and is still by 650 ms.
- AE2 still fails at P2: the badge no longer wraps, but the collapsed rail's `overflow: auto` cuts "12" and turns "99+" into "99" at 768.

OBJECT: AE2 (P2): at 768 the collapsed admin rail clips the count badge ("12" cut, "99+" reads "99").
