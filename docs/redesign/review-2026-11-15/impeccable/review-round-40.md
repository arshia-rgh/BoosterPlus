# Round 40 · impeccable · build 43

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-f48641f4` | `root-Bf1fyo_a` |
| 5302 | `manifest-133662d7` | `root-D3nbonhS` |
| 5303 | `manifest-c7d54f86` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- This round was interrupted by a network drop and resumed. All results below come from complete runs on build 43.
- Evidence is in `impeccable/r40-evidence/`:
  - **AL1:** `al1.mjs`, `al1-client.mjs`, `r40/al1*.jsonl`, `logs/fragment-client.log`.
  - **Purchase review:** `recheck.mjs`.
  - **Route focus:** `focus.mjs`.
  - **The two mobile-run items:** `extra.mjs`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `weights35.mjs`, `smoke40.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls40.mjs`, `jade-state.mjs`.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| 1. AL1, `#wanted-accounts` | **PASS, with a latent P3** | **Cold load** of `/games/mobile-legends/accounts#wanted-accounts` at 1440, 1024 and 390, 5 loads each, one of them signed out: the section heading lands at y 229 (221 on the phone), below the header and game bar, which end at y 121 (113). Focus is on the section, the page scrolls exactly once, and layout shift is at most 0.00064 (the known `.wallet-chip`).<br>**The admin "View on site ↗" target** opened directly lands the same way: focus on `SECTION#wanted-accounts`, heading at y 144.<br>**Client navigation:** from the hub (cold, or reached by a client click with its h1 focused), and from the accounts page's own `#wanted-accounts` link: in view, focus on the section, layout shift 0.<br>**Latent P3:** hub → Shop by client click, then a client navigation to `/accounts#wanted-accounts`, does **not** land. Focus stays on the same h1 element, now reading "Mobile Legends accounts", and the section stays at y 1720. The game shell reuses that h1 across service pages, and RouteFocus gave it `tabindex=-1`, so `deliberate()` in `ui/route-focus.tsx` takes it for a page's own focus and skips the landing. No link in the app takes that path today; the hub's link works and the admin link opens a new tab. |
| 2. `#purchase-review` unchanged | **PASS** | Four orders (boost `f188c5f3` and `60860a64`, shop `54cdc1db`, account `2beb26da`) at 1440, 1024 and 390, each by click, old bookmark and cold load: 36 of 36 cases land on `progress#` (boost) or `delivery#` (shop and account). In every case the tab is right, the panel is clear of the sticky header and focus is on "Your purchase review". Layout shift is 0 on all 60 cold loads; one scroll each. |
| 3. Route focus elsewhere | **PASS** | **Normal client navigations focus the h1:** `/` → Games, hub → shop, account → Wallet, admin → Orders, booster → Activity. Record section tabs focus their panel, as before.<br>**A client navigation to `/games/mobile-legends/shop#no-such-target`** keeps focus where it was for the 2 s `arriveMs` wait, then falls back to the shop's h1, at 1440 and 390.<br>**A cold load of the same URL** keeps the browser's focus, as `route-focus.tsx` documents for first loads. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Weights | 346 views across the three apps at 1440 and 390: **0** author-styled text above 600; only the browser-default `strong` at 700 (182), drawn at 600. |
| Section sweep | 352 views: **0** heading-order or landmark-unique failures, **0** look differences. |
| Storefront | Pixel diff against build 42: 8 of 12 pages identical. Home and the hub differ only by the hidden "10+ items" line, in the bands seen in rounds 31 and 37: the fixture figures went stale at 16:57 UTC and I captured at 19:13 UTC. No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 39. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 broken words. |
| Layout shift on changed routes | **0** on the 10 order, review and channel routes at 390 and 1440, on the 60 purchase-review cold loads and on the AL1 loads above; only the known wallet chip appears. |
| Custom boost "Your goal" on phones | At 320, 390 and 430: one region named "Your goal" (284–394 px wide, no sideways overflow) and no page scroll. Tapping the goal row opens the "Your goal rank" sheet at full width, inside the viewport, with no overflow. axe (WCAG tags plus `landmark-unique` and `region`) is clean. I couldn't reproduce the build-42 failure here (`r40/goal-*.png`). |
| Admin shop order "Action" select at 768 | Not reachable in this fixture. The shop delivery record (`cdebd876`, fulfillment section) shows the phone-lock note and no select at 768 or 1024, so there is no "Action" select to check (`r40/action-*.png`). |

## Findings

No P0, P1 or P2.

**P3 (latent):** in `ui/route-focus.tsx`, a client navigation with a `#fragment` from another game service page doesn't land when the game shell's h1 is still focused. `deliberate()` reads that kept, focused h1 as page-owned focus. A fix would ignore the h1 RouteFocus itself focused, for example by marking it, when checking `deliberate()`. Nothing triggers it today.

The recorded follow-ups from rounds 28–39 still stand.

## Verdict

AL1 now lands on the wanted-accounts section from a cold load, from the admin link's target and from the hub. The purchase review is unchanged, and route focus falls back to the h1 as described. The smoke is clean, and the custom boost goal region holds on phones. One latent focus case in the shared code is noted.

AGREE: build 43 is done, apart from the latent P3 in `ui/route-focus.tsx` noted above.
