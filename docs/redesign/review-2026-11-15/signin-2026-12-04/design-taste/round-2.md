# Design Taste · split sign-in · round 2 · build 2

**PASS.** P0: 0, P1: 0, P2: 0, P3: 0 open.

All of my round-1 findings are fixed, and I found no regressions.

## How I checked

- **Build:** a fresh private scratch build of the current working tree (storefront, admin and booster), served on 127.0.0.1:4517. It was stopped afterwards, and `frontend/build` was not touched.
- **Session:** mocked as signed out. GET only.
- **Browser:** headless Chromium with `--disable-gpu`, plus one run with classic scrollbars shown.
- **Measurements:** I re-ran every round-1 measurement unchanged ([r1.mjs](r1.mjs) to [r2-out.jsonl](r2-out.jsonl); [sb.mjs](sb.mjs) to [r2-sb.jsonl](r2-sb.jsonl)) and added [r2.mjs](r2.mjs) ([r2-extra.jsonl](r2-extra.jsonl)) for the settle and slow-session changes.

## Round-1 findings

| Finding | Verdict | Evidence |
| --- | --- | --- |
| **P2-1 · phantom scroll** | **Fixed** | Details below. |
| **P3-1 · the 78 px magic number** | **Fixed** | `--sign-in-bar` holds it once (`.admin-app .sign-in-layout`), and both the split's min-height and the frame read it. The comment points to `admin.css`. Not moving it into `admin.css` is fine. |
| **P3-2 · the threshold with classic scrollbars** | **Fixed (recorded)** | DESIGN.md §6.9 now reads "`64rem` of page width … about 1039 px windows with classic scrollbars". |

**P2-1 · phantom scroll, measured:**
- **1440 × 1200, where the card fits:** `scrollHeight − innerHeight` is 0 on customer, admin and booster (it was 1, 14 and 1).
- **Classic scrollbars:** at 1440 × 900, customer and booster show no scrollbar (client width 1440).
- **1030 × 1200:** the split now shows on all three portals with no scroll. In round 1 the single card showed, with a leftover scrollbar.
- **Remaining scroll is real:** where the staff card is taller than the window (admin at 1440 × 900: 56 px), the scroll is the card's own. At 1024 × 768 with classic scrollbars, that real scroll collapses admin and booster to the single card, as DESIGN.md now records.

## The other build-2 changes

- **Settle to `still` at 1.3 s:**
  - Per frame on customer and admin, the animations reach identity at 1,163 ms, and `data-brand` flips to `still` at 1,299–1,312 ms.
  - The only change at the flip is `matrix(1,0,0,1,0,0)` → `none`, with opacity 1 → 1, so nothing visible jumps.
  - Showing the stage again therefore can't replay.
- **Slow session check (5 s):**
  - The stage goes `wait` → `still` and never `play`.
  - From 4.3 s on, the svg and all four mint parts stay at opacity 1 on every frame.
  - There's no rebuild of a logo that was already shown.
- **`brandDecided` on every decision:** covered by the implementer's unit test. I didn't re-measure the single-frame blank it fixes.

## Regression checks (unchanged from round 1)

- **Split geometry:** 1920, 1440, 1280 and 1024 on all three portals are exact. The logo is 460, 432, 384 and 307 px wide and centred within ±0 px of the visible area. It is now exactly centred, because the frame uses the real bar height.
- **Below 64rem:** at 1023, 768 and 390 (phone emulation) the page is today's, and the panel positions match the live site.
- **CLS:** identical to round 1. Customer 0; staff 0.0013–0.0038, the same with the split off.
- **Sticky:** customer and booster stay centred when scrolled. Admin is unchanged: −39 px after its bar scrolls away, accepted in round 1.
- **Motion off:**
  - OS reduced motion and account Reduce motion: `still` with 0 animations.
  - Forced colours: 0 animations, system-colour fills, the logo whole.
  - "Animated scenes: Off" still plays, as accepted in round 1.
- **Sideways scroll:** none at any width.

## Not covered

WebKit and Safari, real devices, screen readers, an actual window resize or rotation across 64rem (I checked the switch to `still` that prevents the replay), and the tab order, which the e2e suite reports.
