# Round 40 · Implementer A on build 43 (28 November)

**AGREE carries over, with no GPU run.** The moments are unaffected.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-f48641f4`.

**Byte identity with build 42.** All 11 of A's chunks keep their build-42 content-hashed names, so their bytes are identical:
- `medallion-BCHBYxqN.js` (the coin scene)
- `medallion-slot-CTYV7VPk.js`
- `moment-slot-Blatm7-Z.js` (AE11, P-3)
- `gate-DlIidsvh.js`
- `portal-router-C1E64ot5.js`
- `portal-7xEZBVJl.js`
- `rank-emblem-B4wlC1WV.js`
- `rank-goal-fields-RI-kktt5.js` (the Rank Ladder with D10)
- `medallion-B6yAm9V1.css`
- `rank-emblem-90buZ-lY.css`
- `rank-goal-fields-CSDUv7-A.css`

## The fragment-target wait, read against the moments

`ui/route-focus.tsx`'s new `arrive()` runs only when the address has a `#fragment`, now on first loads too. It waits up to 2 s for the target to render, then scrolls it to the top and focuses it, or focuses the h1; a page that handles its own target wins.
- The moment pages (`/orders/:id/progress`, `/orders/:id/payment`) carry no fragment. On a first load `RouteFocus` returns early as before, and nothing moves focus or scroll.
- With a fragment, the page may scroll to that target. The moments still start only once their own target is seen (R-078; AE11's `.rank-up` block when the card has a coin). If the scroll leaves the card out of view, the fill waits and the flag stays unwritten, so the moment plays when the card is scrolled into view, never off screen.
- On a client navigation without a fragment, the h1 is brought into view with `block: "nearest"`. A record-section switch focuses its own content and is left alone, so a moment's card isn't moved by it.

**Unit checks, current source:** `ui/route-focus`, `ui/record-shell`, `app/orders` and `medallion.test.tsx`: 27 files, 424 tests pass.

The round-29 GPU results and the round-35 unit checks stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72, and orders/medallion/ladder 415 of 415.

**Not covered:**
- no browser run on build 43;
- a fragment link into an order record, not exercised by A;
- other browsers and devices.

AGREE
