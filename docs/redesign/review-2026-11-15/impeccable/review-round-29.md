# Round 29 · impeccable · build 32 (partial: stopped at my usage limit)

**Status:** incomplete. The checks below were run on build 32 on 27 November 2026; the rest are listed as not done. No verdict line yet.

**Build:** 5301/5304 `manifest-333072de`, 5302 `manifest-8a327bed`, 5303 `manifest-7721e37e`. Headless Chromium 153, DPR 2, non-GET aborted, 200% text as root `font-size: 200%` (as `layout.spec`). Evidence: `impeccable/r29-evidence/` (`r29.mjs`, `d4*.mjs`, `d7*.mjs`, `d11.mjs`, `pxdiff.mjs`, `r29/results.jsonl`, `logs/`).

## Part 1 · Fixes

| ID | Verdict | Evidence |
|---|---|---|
| D1 | **PASS** | 320/200%: 0 sideways scroll on `/`. The h1 breaks mid-word only in "diamonds" and "accounts" (accepted by ruling). At 100% the h1 is unchanged (pixel diff below). |
| D1b | **PASS** | 320/200%: 0 scroll on `/` and the hub, 0 mid-word breaks in service rows. At 100% `.service-row-text` keeps `flex-basis: 0%` at 320–1440 (the query never fires). Full-page pixel diff against my round-28 build-31 captures at 390 and 1440: home and hub differ only in one 12 px fixture-text band each (a relative review date, 24 → 25 Nov, and the new "412 skins, ownership verified." description). |
| D14 | **PASS** | `/games` 320/200%: 0 scroll, 0 broken words; at 100% `.game-row-text` basis 0% at five widths. (No build-31 capture of `/games` to diff.) |
| D2 | **FAIL (P3)** | axe `heading-order` is clean on the news publication and history sections, shop basics/publication/variants, accounts images/details/publication, three admin submission sections, `/sell/new` and both `/sell` records, at 1440 and 390. **But** the news editor's editor section still fails at 768, 1024 and 1440: "Article body" is an `<h3>` straight under the record h1 (`app/news/blocks.tsx:51`), not in B's list. Reported to the coordinator. |
| D4 | **PASS** | The repo's `workspace-dialog` spec, 5 repeats on desktop and Pixel 7, with its own fixture server (no review server touched): 40/40. On the review servers, Back between sections of one record keeps the composer draft (by design, no prompt). I found no GET-only in-record note dialog to repeat the leave case live. |
| D6 | **PASS** | `/admin/finance/wallets/…` at 390: "Grant spending credit" hidden, "Editing needs a larger screen. Open this page on a computer to make changes." shown. At 768 and 1024 the button is offered. |
| D7 | **PASS, with a P3** | With an injected long name at 1280 and 1440 (Shop products, Accounts inventory): 0 page scroll, the cell wraps inside its region, money/pills unchanged, header sticks at `--header-h` (64). With D7 reverted in-page, real review data on Accounts inventory at 1280 scrolled 69 px, so the fix also helps real data. **P3:** at 1280 the accounts table still ends 22 px past its region (the header row runs past the page rule), and the "Game" header breaks mid-word ("Gam / e"), before and after D7. Fine at 1360 and 1440. |
| D8 | **PASS** | 320×800/200%: header scrolls away, footer sticky (229 px), body 571 px. 390/100%: footer 69 px. 1024×600: dialog 536 px, scrolls as a whole, unchanged. |
| D9 | **PASS** | `/sell/new` step 1 at 320, 768, 1280: "Save and add photos", the fields, their labels and the step h2 share one left edge (16, 24, 304); fieldset border and padding 0. |
| D10 | **PASS** | Cold load at 1280: 0 dimmed frames in 150. Fieldset disabled in the DOM: all 10 stops `aria-disabled`, `tabindex -1`, 0.45, not-allowed; click, Space and Enter leave the climb unchanged; re-enabling unlocks all 10. Paused release (simulated by rewriting `"paused",false` in the route's `.data` GET): same, at 1280 and 390. |
| D11 | **PASS, note** | Paused, at 1280 and 390: Continue is `aria-disabled`, described by "This isn’t available to order right now.", a press focuses that note, no navigation. **Note (P3):** the paused page shows four near-identical messages ("Ordering is paused for this game.", "This isn’t available…" twice, "Not available to order right now."), and Continue keeps its full-contrast outline (`r29/d11-1280.png`). |
| D12 | **PASS** | `/games/mobile-legends/services/missing`: 404, title "Option unavailable — PLAYORA", `noindex`, axe clean, signed in and out, 1440 and 390. |
| D13 | **not checked** | maya has orders, so "Start with a game" doesn't render; the empty-overview simulation wasn't run. |
| D5 | **not checked** | Needs a top-up POST; the repo unit test wasn't run. |

## Part 2 · Regression smoke

- Done: list pages (home, hub, boosting, shop, MLBB accounts, `/accounts`) at 390 and 1440 render with 0 page errors, 0 sideways scroll, 0 broken images; every USD amount champagne. Boosting, shop and both accounts lists are pixel-identical to build 31.
- **Not done:** the jade-on-state sweep, the AF2 plate re-run, the rank-up moment/coins check, and cold-load CLS on the changed routes.

## Verdict

Not given: the round is incomplete. Findings so far: D2 misses `news/blocks.tsx` (P3); D7 leaves a 22 px table overhang and the "Gam / e" header break at 1280 (P3, the latter pre-existing); D11's paused page repeats its message four times (P3). No P0–P2 found in what was checked.
