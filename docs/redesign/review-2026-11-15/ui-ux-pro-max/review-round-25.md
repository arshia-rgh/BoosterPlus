# ui-ux-pro-max · Review round 25 · build 28: AE1–AE13, F-12, the carried checks and the closing pass

26 November 2026, Tehran, on build 28: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), on `uxpro.localhost`.

**Served manifests** (`review-round-25/candidate.mjs`), matching the brief:
- storefront and moments `c3375c88`;
- admin `48ca3fbf`;
- booster `d84aac8b`.

**Ground rules kept:**
- I signed in again with the shortcut, because the fixture state was fresh.
- I started, stopped and restarted no server, edited no source and submitted nothing. Every non-GET request in my GPU and moments runs was aborted.
- I paused my chain (SIGSTOP) for the batched GPU block. I timed only inside my own window, and resumed on "window closed".

**Method:** as in round 24, with these changes:
- **Jade sweep (new):** an independent sweep for jade at any alpha (`focus/jade25.mjs`). It reads text, borders, background, outline, shadow, SVG paint and `::before`/`::after` on every visible element outside actions, selection, climb, apertures, loader and steppers. This replaces round 24's text-only probe, which could not see AE6 or AE7.
- **GPU:** headless Metal, the same renderer as round 24.

**Evidence:** everything is in `review-round-25/`:
- scripts in `focus/`;
- logs in `runs-log/`;
- screenshots in `evidence/`;
- runner outputs in `runs/`, `workspaces/b28-*` and `admin/*-b28`.

## Part 1 · Re-checks

### P2 items

| ID | Verdict | What I saw |
|---|---|---|
| AE1 · portal bytes | **PASS** | **Phones:** at 390 and 768 the portal `<img>` resolves to the empty 1×1 data GIF, and the network log has no `/artwork/portal/` request.<br>**Larger widths:** 1024 loads `mlbb-plate-480`, 1440 loads `mlbb-plate-960`.<br>**Regressions:** none. The portal is 480 / 360 px; a blocked image gives `data-failed` with CLS 0; LCP is `#home-title` at every width (`focus/p25.jsonl`). |
| AE2 · rail badges | **FAIL (P2)** | **What's fixed:** the wrap. The badge is now `nowrap` and one line box.<br>**What breaks:** it is still anchored at `left: 36px` and grows to the right, and `.admin-rail-nav` (`overflow: auto`) clips it at its right edge (56 px at 768; 60 px on the collapsed rail at 1440).<br>**Clipping measured:**<br>• "12" at 768: loses 6 px, the pill's right edge (`evidence/rail25-768.png`);<br>• "99+" at 768: loses 8 px, so the "+" is gone;<br>• "99+" on the collapsed rail at 1440: loses 4 px of text.<br>"99+" was simulated in the DOM only (`focus/rail25b.mjs`); the fixture count is "12".<br>**Fix:** anchor the badge with `inset-inline-end` so it grows left, over the icon, or let the nav's inline overflow be visible for the badge. |
| AE3 · coverless news cards and "More news" | **PASS** | On the news list and on an article's "More news", at four widths:<br>• the headline prints once;<br>• there is no empty band;<br>• the copy inset matches the shop tiles.<br>Card heights differ only where a title wraps (`focus/n25.mjs`, `evidence/news-*.png`, `evidence/morenews-*.png`). |
| AE10 · shop at 390 | **PASS** | One column at 390: 12 rows of full-width plates. There is no marker–numeral overlap at any of the four widths (`evidence/game-shop-390.png`). |
| AE11 · rank-up at 1024×768 and 1366×768 | **PASS** | **In view on load:** with no scroll, the 160 px coin spans 299–459 inside a viewport 768 tall.<br>**First view, 1024×768 and 1366×768:**<br>• `data-moment-seen` is set at scroll 0;<br>• the canvas first changes at 6–7 ms and last changes at 356–357 ms (the product logs a 338–339 ms turn);<br>• the 600 ms fill and check start in the same frame, and nothing is running at 650 ms;<br>• one `playora.moment.*` flag is set, and only the Legend and Mythic faces download.<br>**After a scroll:** no new animation runs and the flag count stays 1.<br>**Reload:** no canvas, no pixel change and no scene request.<br>(`focus/rankup25.mjs`, `focus/rankup25.json`. The `evidence/rankup25-1024-first.png` capture was taken after the scroll step.) |
| AE13 · phone hub LCP | **PASS on the requests; LCP taken from B** | **Banner per width:**<br>• 390: `mlbb-banner-640` (34,823 B);<br>• 768 and 1024: `mlbb-banner-960` (65,878 B);<br>• 1440: `mlbb-banner-1920` (134,184 B).<br>No 1920 request below 1024. The high-priority preloads are media-scoped.<br>I didn't time LCP myself; I cite B's cold 5,820 ms and warm 748 ms. |

### P3 items

| ID | Verdict | What I saw |
|---|---|---|
| AE4 · one primary on the package page | **PASS** | I wheel-scrolled `legend_to_mythic` and `epic_to_legend` at 390 and 768 the way round 24 did (`focus/ae4.mjs`). No step shows the action bar's button and "Review order" together. |
| AE5 · line-start "·" | **PASS** | No tile title starts a line with "·" on accounts, shop, hub or home at 1440, 1024 or 768. |
| AE6, AE7 · jade on state elements | **PASS** | My new sweep (`focus/jade25.mjs`) covered 378 route-views with **0 hits**:<br>• customer: all 118 matrix routes plus the five game pages;<br>• booster: 31 routes;<br>• admin: 34 rail routes;<br>• each at 1440 and 390.<br>That includes the timeline rule and the wanted-account chips that round 24's probe could not see. |
| AE8 · featured headline once | **PASS** | The hub's three featured plates read "Boost package", "Account" and "In-game item". Their titles ("Legend to Mythic, season start", "Mythical Glory 60★ account", "Weekly Diamond Pass") appear only below, at four widths (`focus/ae8.mjs`). |
| AE9 · auto-fit grid | **PASS** | **1440:** Boosting shows its four packages as one row of four.<br>**1024:** 3 + 1. That is the auto-fit track's own wrap at the tile minimum, not a column cap, so I read it as the intended behaviour.<br>**News:** the three-column cap is gone. |
| AE12 · P-6 bands on service pages | **PASS** | `game-local-content game-band` is sunken `rgb(3, 10, 7)` on the hub, Boosting, Shop, Accounts and News, followed by the canvas FAQ where there is one. The service band's top padding is 32 px. See note N-2. |
| F-12 · "Grandmaster" | **PASS** | No soft hyphen. "Grandmaster" sits on one line at 13 px at every width.<br>**Ladder:** at 768, 820 and 900 px, gaps to its neighbours are ≥ 8 px.<br>**390 phone sheet:** centred, about 8 px from "Epic" (`evidence/f12-*.png`). |

### Build-27 passes still hold

**PASS** (`focus/p25.jsonl` and the sweeps):
- **AC1–AC5 and AD1:** wallet and breakdown amounts are champagne and tabular. Label and amount tops are within 2 px. Done rows are neutral.
- **DP1:** no false "Selections changed" notice.
- **DP2, F-02, F-03:** neutral chips; the selected tab has an underline and no fill; there is one tracker and no stepper.
- **F-04 to F-08:** F-05's FAQ appears on the hub and Boosting only; the rail and its divider are unchanged; the overview tiles aren't truncated.
- **P-1:** the hero pair is 128/160 and 96/120 px. The GPU coins sit in their boxes and are unchanged across 1 s; none at 768.
- **P-2:** every plate is present; numerals are body colour.
- **P-3:** the static coin under reduced motion is 144 px in a 160 px box, and the 768 and 390 coins are 120 and 96 px, with no face or Three.js request.
- **P-4:** see AE1.
- **P-5:** the banner is 2.333. It sits right of the h1 at ≥ 1024 and above it below 1024. The first service row's top is 758.
- **P-6:** the home bands alternate sunken and canvas, with padding 96 / 96 / 64 / 48 px.
- **"Build this climb" bottom:** 592 / 530 / 623 / 610 px at 1440 / 1024 / 768 / 390.

### Money, jade and motion

**PASS.**
- **Money:** every standalone amount is champagne and tabular. The remaining body-coloured money is inside sentences ("I agree to the payment terms and to pay USD 20.00 this way.", "You need USD 207.89 more.") and the "Paid … from wallet" status line, as ruled.
- **Jade:** 0 hits in the sweep above.
- **Motion:** the rank-up turn is ≤ 360 ms, still under reduced motion, and the card holds no amount. The hero coins have no ambient loop.

## Part 2 · Closing whole-product pass

### Results

| Area | Result |
|---|---|
| Customer workspace sweep (`workspaces/b28-customer`) | 472 views at four widths: no overflow, no broken image and no CLS above 0.01. The ten recorded shifts are all under 0.008. Body-coloured money appears only inside sentences. The only error text is the known blocked-write notice and the fixture "unavailable" states. |
| Booster sweep | 124 views, no overflow or broken images. The 14 recorded shifts are each about 0.0001. |
| States | 72 views and 24 recoveries. 20 show Retry. The 4 that don't are `/account/wallet` at each width, unchanged since round 22: its data still renders. |
| Interactions | 111 views and 29 interactions, no overflow, no broken images and no CLS above 0.01. The only blocked background writes are 14 "mark as read" POSTs.<br>Two exceptions (a `locator.focus` and a `main` wait, both at 1440) happened at the point where I suspended the run for the GPU block. A clean re-run at 1440 (`workspaces/b28r-interactions`: 28 views, 8 interactions) had no exceptions, so I count them as pause artefacts. |
| Sign-in | Exit 0. |
| Admin | **Pass:** supplier, discount, article and roles (exit 0); inventory, 1,148 rows with 0 failures.<br>**Known runner gaps:** wanted accounts has the 4 fixture failures; returns has 18 X13 filtered-runner timeouts (19 in round 24). |
| Public journeys | 589 observations and 0 exceptions:<br>• no overflow;<br>• no view with more than one primary;<br>• the only error text is the four intended invalid time zone messages.<br>The X9 recovery run exits 0. Its script was missing from my round folder, so the chain's X9 step failed to start; I copied the script and ran it straight after. |
| WebKit and skip link | 8 observations each, no failures. |
| Accessibility | 24 cells, 0 violations. |
| Order CLS | 385 of 385 cold loads, worst 0, no errors. |
| Review and seller CLS | 79 loads, worst 0. |
| Phone lock | 268 admin routes at 390 × 844: PASS. |
| Y1 · purchase dialogs (package, custom, listing and shop at 390 and 768, three motion modes) | 96 of 96: money still, focus inside the dialog, and focus returned to the opener. |
| Y2 · admin CLS (suppliers, deposits and payouts, owner and admin) | 20 of 20 cells at 0 across 5 loads each. |
| Y3–Y9 | **Still pass:**<br>• Y3: 16 of 16.<br>• Y4: 4 of 4 on wallet activity.<br>• Y5: 17 routes clean.<br>• Y6: at most one jade fill on all 40 screen checks; destructive actions are danger-secondary.<br>• Y7: labels unchanged.<br>• Y8: every amount champagne, "% off" in body colour.<br>• Y9: one "Seller requests" return, 16 of 16. |
| X13 · record returns | My direct and filtered checks pass at 390 and 1440:<br>• every family has one contextual return;<br>• from a filtered list the return keeps the filter;<br>• at 1440 the crumbs lead with Admin. |
| Moments on 5304 (GPU, `runs/moments-gpu/attempt-1`) | Payment and completion each play once at four widths; the second view isn't playing and holds one flag.<br>"Paid USD 48.00 from your wallet" holds one y per width across 315–316 frames (1,035.2 / 1,064.6 / 1,115.7 / 1,086.1 at 1440 / 1024 / 768 / 390).<br>The run exits 1 only because of the six known X6 receipt rows: their "View receipt" links are in closed disclosures. The 15 other X6 dialogs are still, hold focus and return it. |
| First screens | `evidence/` has home, hub, the four service pages, the package page, three order records and the admin overview at four widths. |

### Findings

| ID | My evidence | Severity |
|---|---|---|
| **AE2** · the rail badge is clipped | The wrap is fixed, but the badge grows right from `left: 36px` into `.admin-rail-nav`'s scroll edge:<br>• "12" at 768 loses 6 px of its pill (`evidence/rail25-768.png`);<br>• "99+" loses its "+" at 768 and 4 px of text on the collapsed rail at 1440 (`focus/rail25.mjs`, `focus/rail25b.mjs`).<br>Anchor it to the inline end, or let it overflow visibly. | **P2, blocking** |

### Notes (not fixes)

- **N-1 · AE9 at 1024:** four packages are 3 + 1, because that is the auto-fit track's natural wrap at the tile minimum. At 1440 they form one row, as specified. I don't read this as the old column cap.
- **N-2 · AE12:** the 64 px canvas strip above the footer on one-band service pages reads as a deliberate margin (B's note).
- **N-3 · AE13:** I checked the requests only; the LCP figures are B's.
- **N-4 · the pause:** suspending the chain for the GPU block caused the two interaction timeouts and stretched ws-interactions to 95 minutes of wall time. The 1440 re-run is the evidence I rely on.

**OBJECT:** AE2 blocks agreement. Build 28 fixes the wrap, but the badge is still clipped: "12" loses its pill edge and "99+" its "+" at 768, and "99+" is cut on the collapsed rail at 1440. Every other item in Part 1 passes, and the closing pass found nothing new.
