# Art director · round 40 · build 43

28 November 2026. A very short round against `implementation/round-brief-40.md`: AL1 (the `#wanted-accounts` arrival), `#purchase-review`, route focus, two spot-checks, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-f48641f4`;
- 5302: `manifest-133662d7`;
- 5303: `manifest-c7d54f86`.

All runs were read-only (GET and HEAD only). No GPU was used. Evidence is in `r40/`: `r40.json`, `fallback.json`, `wanted-cold-*.png`, `wanted-clientnav-*.png`, `goal-390.png`, `r40-tables.json`, `r40-sections.json`, `r40-weights.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. AL1, `#wanted-accounts` | **PASS** | **Cold:** three cold loads each at 1440, 1024 and 390 of `/games/mobile-legends/accounts#wanted-accounts`. Each ends with the section at y 144 (1440 and 1024) or y 136 (390), below the sticky header (which ends at 65 or 57), focus on `section#wanted-accounts`, and CLS 0 (`wanted-cold-1440.png`).<br>**Client navigation:** driven through the router's history from the hub, with the document kept (a `window` marker survives), at 1440 and 390. It also ends with the section at y 144 or 136 and focus on the section (`wanted-clientnav-*.png`). The hub has no link that carries `#wanted-accounts`, so a "real click" with that hash isn't available on this fixture.<br>**My harness:** my earlier injected plain `<a>` probes caused full document loads, so they measured cold arrival, not client navigation. The CLS values from the synthetic history navigation (0.2–0.88) count the whole route swap as shift, because no user input precedes it. They don't reflect the product; cold arrival is 0. |
| 2. `#purchase-review` unchanged | **PASS** | `f188c5f3…0007` lands on `/progress#purchase-review`, and `54cdc1db…0008` on `/delivery#purchase-review`. At 1440 and 390 the heading is at y 108 or 97, focus is on the h2 "Your purchase review", CLS is 0, and there is exactly one scroll. |
| 3. Route focus elsewhere | **PASS** | **Normal navigation:** a client navigation from the hub to the Shop focuses the h1 "Mobile Legends shop".<br>**Missing target:** a client navigation to a fragment that never appears (`/games/mobile-legends/shop#nope`, `/games#nope`, at 1440 and 390) keeps focus on `body` for the 2 s wait, then focuses the page h1 ("Mobile Legends shop", "Games").<br>**Cold load:** on a cold load the browser's focus is kept (`body`), as specified. |

### Spot-checks from the build-42 mobile run

- **Custom boost "Your goal" at 390:** `section` "Your goal and estimate" is 358 px wide (16–374), with nothing overflowing and no sideways scroll. The From and To rows, the empty climb rail and the estimate bar are all in place (`goal-390.png`). I see nothing wrong.
- **Admin shop order "Action" select at 768:** not reachable. The control is in the staff delivery work panel (`shop/delivery.tsx`, `DeliveryWork`), which shows only for a pending shop delivery. All five fixture shop orders are completed or expired, so no "Action" select renders.

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Font weights:** nothing computes above 600 except default `bolder` on `strong`.
- **Storefront heights (fixture state, not a build change):** home and hub are 26–28 px shorter than in rounds 32–39 (home 4792/4717/5025/5812, hub 2857/2794/3578/3678), and the hub's known `.service-row-text` shift is now 0. The fixture's figures went stale at 16:57 UTC (`stale_at`); it is past 19:00 UTC now. As designed (STATS234), stale figures show nothing, so the Shop "10+ items" count and the "N+ products" part of the home hero line are hidden ("Support answers 24/7" remains). That is the same fixture-staleness effect the round-28 brief described, not build 43.

**AGREE:** AL1 is fixed for cold and client arrivals, `#purchase-review` and the h1 fallback hold, and nothing has regressed. The admin "Action" select isn't reachable on this fixture.
