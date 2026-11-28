# Findings from the build 29 review (round 26): build 30 scope

**Round 26 verdicts on build 29:** A and impeccable AGREE. The art director, design-taste-frontend, threejs, ui-ux-pro-max and design-pro OBJECT on AG1 only. unslop also OBJECTs on AG1 only. AF1 (the rail badge), AF2 and AF4 pass for every reviewer.

Build 30 is build 29 plus the items below. B builds it. Prove on private builds, including every width named here. **Don't write into `frontend/build` until the coordinator clears it.** No value, backend, schema or API change. Don't commit, push or deploy.

## Blocking (P2)

| Item | Finding and acceptance | Found by |
| --- | --- | --- |
| AG1 (AF3 not yet passing) | **"Grandmaster" overflows its cell in the phone rank sheet** ("Your current rank" and "Your goal rank" on `/` and `/boosting/custom`). The name stays at `--fs-small` (13 px, about 82 px wide) in a cell of about 68 px. It starts at the cell's left edge and spills right only. At 390 Epic's checked 2 px jade border (the home "From" default) runs 11.7 px into the word; at 360 the gap to "Epic" is 0.4 px; at 320 the names overlap by 6 px ("GrandmasteEpic"). AF3's container query only resizes `.rank-ladder-name`, and `--fs-micro` is also 13 px, so it frees no room. **Fix:** widen the cells below about 440 px (auto-fill columns of at least 5.5rem, a fixed 4 columns, or content-sized `repeat(5, max-content)` with `justify-content: space-between`), or take a real step down in size (for example 12 px) for the sheet row, or both. Centre the label in its cell. Centring alone is not enough, because the word would then overflow both sides. Shrink, never truncate (R-049); no soft hyphen (F-12); one size and baseline per row (AF3). **Acceptance:** at 320, 360, 375, 390 and 430, with Grandmaster and each of its neighbours selected, every name's ink stays inside its own cell at least 4 px from the cell border, nothing crosses a selection border, gaps between names are at least `--space-1`, there's no sideways scroll, and 5 columns remain wherever they fit. **Also:** on the `/games/mobile-legends/boosting` "Custom boost" card's ladder at 768, "Master" and "Grandmaster" are 3.2 px apart; make it at least `--space-1`. | ui-ux-pro-max, design-taste, threejs, art director, design-pro; impeccable (the 768 card) |

## Also fix (P3)

| Item | Finding | Found by |
| --- | --- | --- |
| AG2 | **The visible band spacing is still lopsided** (AF4b): news at 1440 has 95 px above and 211 px below, shop 119 above and 180 below. Cause: `section.news-index`'s 115.2 px bottom padding, and `.shop-grid` (32 px) and `section.game-panel` (24 px) bottom margins on the last child inside `.game-band`. Fix: zero the last child's bottom padding and margin inside `.game-band`, so the space above and below match (boosting and accounts already show 120/120). | art director G-11 |
| AG3 | **On `/accounts` (all games) at 768, 1024 and 1440**, the new `.market-band` starts flush under the page header: the h1 glyphs run 5–7 px into the band, and "Sell an account →" ends at the band top. Other pages have 17 px. Fix: give the `/accounts` header the same bottom spacing as the game shell header before its band. | impeccable |

| AG4 | **Layout shift on the order record after AF3.** On order `f188c5f3` `/help` and `/progress`, CLS is 0.026–0.031 from `order-status-ladder`: the steps and mini rail swap for the emblem rows about 142–250 ms after load. It showed in 2 of 2 sweep views at 1440 and 1 of 60 cold loads (0 of 40 on builds 27–28). Likely lead: AF3 made `.rank-ladder` an inline-size container (`rank-ladder.css:12`), so its layout resolves after the container's size is known. Fix: settle the ladder's layout before first paint (for example, reserve its box size or apply the container query without a layout swap). **Acceptance:** order record CLS 0 on cold and warm loads at 1440 and 390 (at least 20 cold loads), and AG1's acceptance still holds. | ui-ux-pro-max (F-2); threejs saw a related 0.0297 earlier |
## Notes, not fixes

- AF2: a shop item with no amount shows "In-game item" with the coins glyph, while its shop tile uses the ticket glyph. Align the glyph if trivial; otherwise it's a note.
