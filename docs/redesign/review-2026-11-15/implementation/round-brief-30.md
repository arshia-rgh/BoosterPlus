# Round 30 brief · build 33

27 November 2026. A focused round. Build 33 is build 32 plus the two round-29 findings. Notes are in `R28-B-build33.md`, and the details in `R28-B/e2e/defects.md` ("D2, round 29 miss" and "D7 follow-up, round 29").

## Build

The review servers were restarted on build 33 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-ae713c72` | `root-Bf1fyo_a` |
| 5302 admin | `manifest-163cf182` | `root-F4j2xstW` |
| 5303 booster | `manifest-c9c9a7dd` | `root-C7oQplLL` |

## Part 1 · Re-checks

1. **D2, news editor:** "Article body" is now `h2.section-heading`. axe `heading-order` is clean on `/admin/news/{id}?section=editor` at 768, 1024 and 1440, and the heading looks unchanged.
2. **D7 at 1280, 1366 and 1440, on every admin table:**
   - headers and reference buttons wrap only between words: "Game", "Reduction" and "c0ffee00" stay whole, and "Assigned booster" wraps at its space;
   - no table runs past its region or the content edge;
   - the header stays sticky;
   - nothing changes below 1280;
   - on accounts, the "Buyer pays" prefix is hidden visually but kept for screen readers, so each price cell still reads "Buyer pays USD …".

## Part 2 · Regression smoke

Short. Admin and storefront render as in build 32, money is unchanged and champagne, jade-on-state is 0, and CLS is 0 on the changed routes.

**impeccable:** your round 29 was partial. Please also cover the items you couldn't reach: D5, D13, the jade sweep, AF2, the moments and cold-load CLS.

## Known, don't fail

- **Recorded follow-ups, not in this build:**
  - D11's repeated "not available" messages;
  - the admin overview at 390, 26 px taller;
  - the order composer and "Report a problem" dialog losing typed text on Back (pre-existing, for the owner);
  - the hub Shop "10+ items" line and the wallet chip shift.
- **Fixture limits:** D4, D5, D10 and D11 depend on states the review fixture can't reach. They're covered by the repository suite and the server runs.

## Where to write

Write `<your folder>/review-round-30.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
