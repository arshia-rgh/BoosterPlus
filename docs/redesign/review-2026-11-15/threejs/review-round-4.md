# threejs: review round 4 (BT-02 r3 final, BT-03 r2, BT-04 r1), 16 November 2026

Reviewer: threejs. Build 5 on `threejs.localhost:5301–5303`. Judged against `register.md` §5, `owner-answers.md` (D1, D2, D13, D16), plan PR-1/PR-5/PR-6, `round-brief-4.md` and `environment.md` §1.

**Method.**
- My own Playwright probes (`screenshots/r3/`, `screenshots/r4/`, `screenshots/bt02/`):
  - CLS and layout probes in headless Chromium;
  - the motion probe in headless Chromium with the GPU arguments: **headless GPU, checks passed** (ANGLE Metal, Apple M4 Pro; visible; 120–122 rAF in 2 s; `document.timeline` +2,000 ms over 2 s; test IntersectionObserver fired).
- Implementer evidence where I did not re-run (noted per item).

## Summary

| Batch | Result |
|---|---|
| BT-02 r3 (final) | **R-007 PASS**, **R-030 PASS** |
| BT-03 r2 | R-048/D2 PASS, R-049/D16 PASS, R-050 PASS, R-059 PASS, R-041 sheet PASS, R-046 PASS; motion re-check PASS |
| BT-03 configurator CLS correction | **Acceptable for now, not a FAIL**, with the condition below |
| BT-04 r1 | R-060, R-061, R-062/PR-5, R-064/D13, R-065: PASS |

## 1. BT-02 round 3 (final)

| R | Result | Evidence |
|---|---|---|
| **R-007** | **PASS** | My CLS probe (`bt02/cls-probe.mjs`, `cls-booster.mjs`), `slow&ms=3000`, until loaded plus 9 s: **CLS 0 with no `layout-shift` entry at all** on `/account`, `/orders`, `/support` and `/orders/…0004` (Maya, 5301) and on `/booster` and `/booster/calendar` (booster, 5303), at 390, 768, 1024 and 1440. My round-2 header finding is fixed: the wallet and account slots hold their loaded widths from first paint, and the nav count slot is reserved. The order-record h1 position per B's `order-h1-timeline.txt` (not re-run). |
| **R-030** | **PASS** | My probe now counts SVG `<image>` too (`r3/r030b.mjs`): every image request aborted, `/`, the hub and the configurator at 390 (mobile), 768 and 1440 show no visible `img` without pixels and no SVG `image` at all. Visual at 390: the Climb picture frame is empty with the path dots and the jade stretch, and no glyph (`r4/r030-home-390-images-blocked.png`). |

## 2. BT-03 round 2

| Item | Result | Evidence |
|---|---|---|
| **R-048 / D2** pitch | **PASS** | My probe (`r3/pitch4.mjs`). Pitch: 67.2 at 768 (tablet sizes), 95.2 at 1024, 112.7–130.3 at 1199–1439 (one column with the 64 px bottom bar), 85.1 at 1440, 1600 and 1920 (8/4 split, sticky card). **≥ 84 px at every width from 1024 to 1920.** No sideways scroll anywhere. The breakpoint move to 1440 is option 2 from my round-3 review (§3.3), which the parent chose; D2's sizes are unchanged. |
| **R-049 / D16** names | **PASS** | No word spans two lines except "Grand-/master" at its soft hyphen (an intended break, accepted). The smallest gap between neighbouring names' text: 8.5 px at 768, 28.2 at 1024, 26.4 at 1440 and 1920. Accessible names stay plain (`aria-label` with the catalog name, per B). Phone sheet cells per B's `phone.txt` (not re-run). |
| R-050 | PASS | B's `ladder.txt`: same-family ticks filled `--action`. |
| R-059 | PASS | B's `phone.txt`: neutral 40 px circles on empty phone rows. |
| R-041 phone sheet | PASS | B's `phone.txt`: bottom sheet 298 px (y 546–844) at 320 and 390. |
| R-046 sticky | PASS | My probe: summary `position: sticky` only from 1440; B's `sticky.txt`: 15 px below the game bar. |
| **Motion re-check** (layout changed) | **PASS** | `r3/motion.mjs` on build 5, 1440 DPR 2, home hand-off Epic V → Legend V:<ul><li>first fill from the collapsed clip to Legend, `change` at 652 ms;</li><li>no replay after scrolling away and back;</li><li>change to Mythic settles at 302 ms;</li><li>reduced motion: complete by the second frame (51 ms), the change in one frame;</li><li>0 animations on the summary or money ancestors in every sample.</li></ul> |

### The configurator CLS correction (B §8.2): acceptable for now

My measurement (`r3/cls-cfg.mjs`, fresh fixture, Maya signed in, no `slow` scenario):

| Width | CLS | Main shift | Other |
|---|---|---|---|
| 390 | 0.0283 | the whole `.configuration-layout` moves up 51 px (y 511 → 460) at about 100–112 ms | `.header-actions` 90 → 174 px at about 420 ms, 0.0023 |
| 1024 | 0.0255 | the same 51 px at about 96 ms | header 166 → 254 px, 0.0012 |
| 1440 | 0.0196 | the same 51 px at about 94 ms | none |

**Judgement: not a FAIL in this round. It is acceptable only as a deferral to the next build, and it must not be carried past it.**
- It is under the plan's 0.05, it predates the redesign (`fb31bb08`), and B's fix is concrete and right: take the "Preparing your form…" status out of the flow, keeping it for assistive technology.
- But a 51 px jump of the entire form 100 ms after first paint is visible on every load, on the page the redesign is centred on. It also removes a large share of the CLS headroom (0.020–0.028 against 0.05).

**Condition:** the next build shows configurator CLS ≤ 0.005 at 390, 1024 and 1440, with no shift source in `.configuration-layout`.

**New observation, not a BT-02 FAIL (R-007's scope is the workspace frame):** on public storefront pages with a signed-in customer (seen on the configurator), the header's action group still widens when the chips arrive (390: 90 → 174 px; 1024: 166 → 254 px). Build 5 reserves the slots only on workspace pages. The same reservation should apply on every storefront page that shows the signed-in header. That is a small cross-app header fix; I suggest carrying it with BT-05 (home) or BT-06 (site header, R-038), where the header is next touched.

## 3. BT-04 round 1

| R | Result | Evidence |
|---|---|---|
| **R-060** recap | **PASS** | My probe at 1440: Details opens with "Epic V ★2 → Mythic ★0 · Edit goal", spoken as "Your goal: Epic V, 2 stars to Mythic, 0 stars". "Edit goal" keeps every answer, per B's `behave.json`. |
| **R-061** bar, card, one Continue | **PASS** | My layout probe: a 64 px sticky bar at 768–1439 (bar `position: sticky`, 64 px); from 1440 no bar and the card is sticky. Exactly **one** visible Continue at 390 and at 1440. An early Continue (`aria-disabled`, pressable, D1) focuses "Choose your current rank" with no request. Named missing answers and focus per B's `early-390.png`. |
| **R-062 / PR-5** placement | **PASS** | Goal holds the ladder, stars, play mode, "Where you play" and the two required completion fields. Optional estimate preferences (win rate, lane and heroes) are on Details. My probe: changing the win-rate preference on Details sent **one** estimate request. During the 2.5 s sample the price element stayed "USD 16.00", 63 px tall, with **0 animations** on it or its ancestors (that answer did not change the price). B's `behave.json` shows the same-height "Updating…" then USD 16.30 for a price-changing answer. |
| **R-064 / D13** | **PASS** | My probe: one "Where you play" select with 7 option groups; selecting a server sets both stored values, per B's `behave.json` (`region: option_1, server: option_1`; "Other / not listed" sends `other` / `other`). Timezone pre-filled with the device's IANA zone, per B. D13's live-catalog confirmation remains the parent's read-only check before release. |
| **R-065** plurals | PASS | B's `pack.json`: "Epic II ★1 → Mythic ★1", "24 hours". Not re-run. |
| Money | PASS | No animation on any price in my Details sample, the motion probe or B's step-11 money check on build 5 (0 changed frames). |

## One line per item

- BT-02 R-007 (final): PASS (CLS 0, no shift entries, 6 routes × 4 widths)
- BT-02 R-030 (final): PASS (no broken `img` or SVG `image` with images blocked)
- BT-03 R-048/D2: PASS (pitch ≥ 84 px from 1024 to 1920)
- BT-03 R-049/D16: PASS (only the "Grand-/master" soft-hyphen break; text gaps ≥ 8.5 px)
- BT-03 R-050, R-059, R-041 sheet, R-046: PASS
- BT-03 motion re-check: PASS (first fill 652 ms, change 302 ms, reduce instant, no replay, money still)
- Configurator CLS (0.020–0.028, 51 px form jump at hydration): acceptable for the next build only; required next: ≤ 0.005
- BT-04 R-060: PASS
- BT-04 R-061: PASS
- BT-04 R-062/PR-5: PASS
- BT-04 R-064/D13: PASS (live-catalog check still with the parent)
- BT-04 R-065: PASS
- Note: the signed-in header still widens on public storefront pages; carry to BT-05/BT-06
