# Round 35 · Implementer A on build 38 (28 November)

**AGREE carries over, with no GPU run.** P-3 on a real climb is unchanged.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-1940ce74`.

**A's 11 chunks against build 37:**
- **9 are byte-identical** (same content-hashed names):
  - `medallion-BCHBYxqN.js` (the coin scene)
  - `medallion-slot-CTYV7VPk.js`
  - `moment-slot-8SMkQnLq.js` (AE11, P-3)
  - `gate-DlIidsvh.js`
  - `portal-router-a_GV99Ek.js`
  - `rank-emblem-B4wlC1WV.js`
  - `medallion-B6yAm9V1.css`
  - `rank-emblem-90buZ-lY.css`
  - `rank-goal-fields-CSDUv7-A.css`
- **2 are identical apart from imported chunk names, at the same sizes:**
  - `rank-goal-fields` (`Cbqb5mLv` → `RI-kktt5`, the Rank Ladder with D10, 19,575 B);
  - `portal` (`DeHDHRhD` → `Dfuk4_UH`, 781 B).
- Compared against A's tested D10 build and the saved build-37 copy. Build 38's copies are now saved in A's scratchpad.

**The RankUp change** (`orders/rank-up.tsx`) is one line in the no-climb branch. Answers that make no climb (a fixed package) used to render nothing and now render the card's own heading and reason, `<>{children}</>`. The real-climb path is unchanged: `.rank-up`, `.rank-up-coin` with the goal coin and `turnFrom`, and the rank text. It still renders only when there's a climb, so:
- **AE11's seen target** (`.rank-up` with a marked coin box) still applies only when there is a climb;
- **a no-climb card** has no `.rank-up` and no coin, so its moment uses the rail or half-card rule as before.

**Unit checks, current source:** `app/orders`, `medallion.test.tsx` and `rank-ladder.test.tsx`: 26 files, 415 tests pass. Those include the P-3 and AE11 cases: the rank-up rests, turns and rests again; a card already seen stays still; the coin hold is capped at 2.5 s; the rank-up block is the target, with a late mark and a refusal. No GPU run was requested.

The round-29 GPU results stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72.

**Not covered:**
- no browser run on build 38;
- the no-climb card's rendering, which is B's change and B's tests;
- other browsers and devices.

AGREE
