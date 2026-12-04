# Round 39 · Implementer A on build 42 (28 November)

**AGREE carries over, with no GPU run.** The moments' focus and scroll behaviour is unchanged.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-ae415a39`.

**Byte identity with build 41.** All 11 of A's chunks keep their build-41 content-hashed names, so their bytes are identical:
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

## The shared focus changes, read against the moments

- **`ui/route-focus.tsx`:** on a path change that carries a `#fragment`, `RouteFocus` no longer moves focus to the h1, and the fragment's target keeps it, as in a browser. First loads were already left alone, and so were hash-only and search-only changes.
  - The moment pages (`/orders/:id/progress` for the completed moment, `/orders/:id/payment` for the payment moment) carry no hash, so they focus and scroll as before.
  - A link that does carry a hash may scroll the page to its target. The moments then still start only when their own target is seen (R-078; AE11's `.rank-up` block for a completed card with a coin), so nothing plays off screen.
- **`ui/record-shell.tsx`:** new section `aliases`. A customer order asked for a section it names differently (Progress or Delivery) shows its own, and the address-correcting redirect now keeps the hash, with `preventScrollReset` as before.
  - The completed boost (f188…0007) has a Progress section, so no redirect happens and the moment card is unchanged.
  - The redirect doesn't touch `data-moment-seen` or the played flag; those belong to `useOrderMoment`, and that chunk is byte-identical.

**Unit checks, current source:** `ui/route-focus`, `ui/record-shell`, `app/orders` and `medallion.test.tsx`: 27 files, 421 tests pass. They include the moment's seen, hold, replay and flag cases, P-3 and AE11.

**Not rerun:** the moment and coin browser probes. The coordinator asked for no GPU run, and the moments probe draws the rank-up coin. The round-29 GPU results and the round-35 unit checks stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72, and orders/medallion/ladder 415 of 415.

**Not covered:**
- no browser run on build 42;
- a hash link into an order record, not exercised by A;
- other browsers and devices.

AGREE
