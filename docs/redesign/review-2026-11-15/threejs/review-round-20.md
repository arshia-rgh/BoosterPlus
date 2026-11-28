# threejs · review round 20 · Z1–Z3, N-1 and the closing pass (build 23)

25 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 23 on 5301–5304, with fresh fixtures 8100/8101.
- **Listeners:** on this machine's clock they started at 11:11:04–05. The brief says 11:20.
- **Manifests:** before the first run, each app served the brief's manifest: storefront and moments `manifest-0efe02a9.js`, admin `manifest-d7d8f851.js`, booster `manifest-8701ac0f.js`.
- **Per-page check:** every layout script also checks the served manifest on each page (`R17_MANIFESTS=0efe02a9,d7d8f851,8701ac0f`).

All runs are mine, from 11:13 on, on `threejs.localhost`.

**Evidence** is in `threejs/screenshots/r20/`. It uses the round-19 harness, copied unchanged, plus:
- `z20.mjs`: Z1, Z2, Z3 and N-1;
- `z2b.mjs`, `z2c.mjs`: the supplier amounts.

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

## Part 1 · Z1–Z3 and N-1

| # | Verdict | Evidence on build 23 |
|---|---|---|
| **Z1** | **PASS** | Every order on `/admin/orders` (24, including `3e0d3d09…0100` and `ff94b1be…0104`), in Request, Quote and Work, at 768, 1024 and 1440: **216 views, none with more than one jade control** and no jade destructive action. Each view has at most one jade primary: "Save progress", "Start work", "Resume work", "Prepare quote", "Preview quote" or "Review pay", or none. "Open the shared chat" is no longer jade (`z20-iSCFhs/Z1*.jsonl`). |
| **Z2** | **PASS** | `/admin/shop/suppliers` at 390, 768, 1024 and 1440, with every disclosure opened:<ul><li>all 16 `.supplier-badge` / `.supplier-price-rule` elements are `rgb(169, 189, 177)`;</li><li>no text without an amount is champagne;</li><li>the "15.00% markup" lines are muted.</li></ul>The per-offer "Customer preview" amounts are a separate item, AA1, below. |
| **Z3** | **PASS** | The Payment section of all 24 orders at 390. Two have a refund:<ul><li>on `1b7f17f9` the heading "Refund · 12.00 USD · PLAYORA wallet" wraps to two lines, and the second doesn't start with "·";</li><li>on `60860a64`, "Refund · 8.00 USD · PLAYORA wallet" fits on one line.</li></ul>No line starts with "·" on any of the 24 (same line-start test as Y5, `z20-iSCFhs/Z3*.jsonl`). |
| **N-1** | **PASS** | On seller request `5eed215b` at all four widths, the record shows exactly one return, "Seller requests" → `/admin/discounts?tab=requests`. That held on direct entry, on entry from the requests tab, in the 503 state and after recovery. The label matches the destination (`z20-iSCFhs/N1.jsonl`). |

## Part 2 · closing whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the inventory ran, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- 2,448 Tab samples, 1,620 price samples and 136 representative screenshots.

**0 flags**: no overflow, broken images, missing h1, page errors, unexpected statuses, staff canvases or scene requests, or settled-price changes. Every tabbed element was visible with a ring. **No layout shift over 0.01 on any visit** (`coverage-summary.json`). That covers every section of the admin order record, the supplier page, the refund headings and the seller request, each in all three motion modes at four widths.

**Y1 (lighter re-check):** with `y1b.mjs`, the sampler armed before Review order, I made 75 opens: 768 twice, and 390, 1024 and 1440 once each. That covered the package (`legend_to_mythic`, `package_1`), custom-boost, shop and account reviews in default, device-reduced and Preferences-reduced motion. Every total was captured from its first visible frame (at least 72 frames per open), with **0 moves** (`y1b-*/y1.jsonl`).

**Y2 (lighter re-check):** `/admin/shop/suppliers` for owner and administrator, 5 cold loads at each of four widths: **0 on all 40** (`supcls.txt`).

## Three.js, motion and money

The GPU window ran 11:56:08–12:04:24 Tehran. The coordinator confirmed every other session had paused and that no sweep or headless browser process was left. It was a headless GPU run with the checks passing:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible, rAF 121–122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired;
- the same at the start and the end, at every viewport;
- 2 endpoint canvases at the three desktop viewports, none at 390 (`gpu/live-start.json`, `gpu/live-end.json`).

Results:
- **Shaders, lifecycle and money:** all pass.
  - Shaders: 5 programs linked.
  - Lifecycle: admin has no canvas or scene code on 4 pages, booster none on 2.
  - Money: "No motion near money: PASS" on 5301 and 5304.
- **Coin turn:** 10 selections at 1440 and 1024. Each turn takes 320–351 ms over 22–23 frames, with gaps of at most 19 ms. Only the changed endpoint draws, with 0 flat frames, 0 draws at rest, and the money text unchanged (`gpu/turn-*.json`). This matches builds 20–22.
- **X6 account review:** USD 105.00 at 390 holds 0 px over 34 frames, in all three modes.
- **Moments on 5304:**
  - eligible payment plays once in about 450 ms (23 frames);
  - completed boost plays in about 715 ms (39 frames);
  - with device reduced motion the payment settles in about 130 ms;
  - "Paid USD 48.00 from your wallet" is constant in every frame, and second visits show the settled state.
- **Ineligible controls on 5304:** the Weekly Pass, account and Diamonds delivery orders mount no canvas and run no animation. Only the shared slot-loader chunks are requested, as before (`gpu/inelig.txt`).

## Findings

**AA1 · P3 · non-blocking (already registered, with a fix on B's private build).** On `/admin/shop/suppliers`, each supplier offer's "Customer preview · ×…" amount (`dd`, for example USD 125.00, 24.99 and 89.99) is body white `rgb(238, 243, 236)`, not champagne. The page has ten of them (`suppliers/library.tsx` around line 571, `z2b.mjs`, `z2c.mjs`). Design-taste and impeccable found it too. It isn't part of Z2's badge fix, and it doesn't move.

## Notes (not FAILs)

- **N-1 · admin focus after sign-in** (round 18 N-2) and **N-2 · money in ledger rows and sentences** (round 18 N-3) stay as recorded. They weren't re-tested in this round.
- **Not covered:** physical devices, real touch and trackpad input, human assistive-technology use and live transactions. Layout evidence is headless Chromium 153 throughout; WebKit 26.6 was covered for X1 in round 18.

**AGREE.** Z1, Z2, Z3 and N-1 pass on build 23. The closing sweep has 0 flags and no layout shift, Y1 and Y2 still hold, and the 3D, motion and money checks pass in a confirmed quiet GPU window. The one open item, AA1 (P3), doesn't block.
