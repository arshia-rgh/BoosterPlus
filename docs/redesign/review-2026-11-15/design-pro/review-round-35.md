# design-pro · review round 35 · build 38

28 November 2026. Read-only review of build 38. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-1940ce74` `root-Bf1fyo_a`, 5302 `manifest-687a6a30` `root-D3nbonhS`, 5303 `manifest-4a990c14` `root-C7oQplLL`.

**Probes:**
- `p35b`: every stylesheet each app's manifest lists, grepped.
- `p35a`: computed-weight and axe sweep, 175 views per width at 390 and 1440 (`r35/sweep.log`).
- `p35c`: completed orders.
- `p35f`: CLS on the fixed order card.
- `capture35` + `scan35`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · Weights | **PASS.** Two checks agree:<br>• **Served CSS:** all stylesheets the three manifests list (storefront 67, admin 60, booster 35) contain no `font-weight` above 600 and no `bold` or `bolder`.<br>• **Computed:** across all 350 swept views, the only text computing above 600 is `<strong>` at the browser's default `bolder` (700, 656 instances), which the 600-cap face draws at 600. No `th` appeared in the sweep's text check, and nothing else is above 600.<br>The nine 650 rules I flagged in round 34 are gone: `.wallet-disclosure-title`, the legends, `dd`, the inline price and the disclosure triggers. Nothing looks different: 232 captures are identical to build 37. | `p35b`, `r35/sweep.log`, capture diff |
| 2 · Completed boost without a climb | **PASS.** Order `60860a64…0016`, a completed custom boost with no rank-up, now shows its status card: h2 "Your order is finished." (20 px / 600) and the line "See the proof and your review.". This holds on 5301 and 5304 at 390 and 1440. Cold-load CLS is 0 in 5 of 5 loads at each. On `f188c5f3` the rank-up block is unchanged (18 px / 400 lead, block present), and so is its moment. | `p35c`, `p35f` |

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on 350 views. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 37: 0 differences.** |
| Jade sweep | 0. |
| AF2, moments, D7 | Unchanged: 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**AGREE:** no author CSS above 600 remains in any served stylesheet or computed style, the no-climb completion card is back with CLS 0, and nothing else moved against build 37.
