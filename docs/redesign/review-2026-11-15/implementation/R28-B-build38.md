# Build 38 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it (round 34 closed, build-37 mobile half in). The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-1940ce74.js` |
| Admin | `manifest-687a6a30.js` |
| Booster | `manifest-4a990c14.js` |

Identical to the proven private build.

## Contents

- **Round 34 (impeccable P3), weights:**
  - The 35 declarations between 601 and 999 (650 ×28, 750 ×5, 620 ×2, in 14 files) are now 600.
  - New Stylelint guard (`stylelint.config.mjs`): `font-weight` only 100–600, `normal` or `inherit`. The `font` shorthand rejects bold, bolder and 601–999. tokens.css also allows its @font-face ranges.
- **Build-37 server run** (the same five failures on desktop and mobile; "Build 37 server run triage" in `R28-B/e2e/changes.md`):
  - **fulfillment, a product defect:** `RankUp` returned null for answers that make no climb, which also threw away the status card's h2 and reason. It now renders them unwrapped. The regression, `orders/rank-up.test.tsx`, fails on the old code.
  - **orders:** the customer h1 is the product (R-077); the game and pill are in the meta line (round 8, F3).
  - **payments:** server-rendered account pages can't take a browser-injected gallery. The journey asserts the real R-070 state, and media202-review.spec covers the gallery (retired.md; the coordinator records it as reduced persisted coverage).
  - **support:** environment, the admin session returned 502 (desktop and mobile). The coordinator is rerunning support.spec alone.
  - **shop-purchase:** K7 removed the raw-state tiles. It now asserts the pill "Completed" and the status card h2.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint (with the new weight guard), format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 419 files, 3,162 tests |
| Computed weights, private build, 26 pages across three apps at 1440 | only `strong` and `th` browser defaults above 600 |
| Customer order status cards, private build (16 mock orders) | every card has its h2; the climb keeps its rank block |
| Phone (Pixel 7): order meta pill, facts, h1 and status h2 | shown |
| Section sweep (PER=6) and look probe | 0 of 272 views failing, 0 differences in 277 headings |

## Limits

- **Persisted specs:** updated from the build-37 desktop and mobile evidence, not run against a backend locally.
- **Account type card:** not seen on the mock. Its first six listings all have screenshots, so the R-070 type-card state is covered by media202-review.spec ("detail-none") only.
- **WebKit:** not checked.
