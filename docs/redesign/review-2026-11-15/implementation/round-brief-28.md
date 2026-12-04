# Round 28 brief · build 31

27 November 2026. A focused round. Build 30 was agreed by everyone in round 27. Build 31 changes one thing: the featured offer plates now read the backend's new fields instead of parsing the offer title (AF2). The owner asked for this: "let the backend session do the backend things".

## Build

The review servers were restarted on build 31 and the updated fixture, and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-38a9c5d0` | `root-C75z7t-n` |
| 5302 admin | `manifest-277d0ace` (unchanged) | `root-DK6gNX8w` |
| 5303 booster | `manifest-38784806` (unchanged) | `root-DuDLCrvI` |

**What changed:**
- **Backend:** uncommitted, no schema change; see `backend-fields.md`, "Featured offer plate fields (27 November 2026)". `CatalogPromotionView` gains three optional fields:
  - `rank_route` (packages, from the variant's published preset answers);
  - `account_rank` (accounts, the listing's published rank);
  - `skin_count` (accounts, the explicit public total only).
- **Fixture** (`env/mock-api/world.mjs`):
  - `season-start` carries `rank_route` Legend V ★0 → Mythic ★0;
  - `collector-account` carries "Mythical Glory" and 412;
  - `weekly-pass` carries none of them.
- **Frontend:**
  - `catalog/public-discovery.ts` keeps the three fields;
  - `catalog/featured-plate.tsx` draws the plates from them;
  - `titleRanks()` is removed.
  - Only the storefront changed. B's private proof is in `R27-B-build31.md`.

## Part 1 · Re-check (AF2)

On home and the MLBB hub, at 390, 768, 1024 and 1440:
1. **Season-start:** the plate shows the Legend → Mythic emblem pair with "Legend V → Mythic".
2. **Collector-account:** the plate shows the Mythical Glory emblem with "412 skins".
3. **Weekly-pass:** the plate shows as in build 30 (the diamond numeral or the name plate).
4. **P-2 still holds:** 4:3, `--surface-2`, no rim, no picture, no champagne plate text, one plate height per row, the title printed once under the plate. CLS 0 from the featured grid.
5. The public responses expose nothing private: only the three new fields, with public values.

## Part 2 · Regression smoke

There is no full closing pass this round. Check that:
- home, the hub and the boosting, shop and accounts lists still render as in build 30;
- money is unchanged and champagne;
- the jade-on-state sweep still finds 0;
- the admin and booster apps are unchanged (same manifests).

## Known, don't fail

- **The hub's Shop card "10+ items" count** appears after load, with a whole-page shift of 0.0001–0.0005 (hub at 390, 1024 and 1440; home at 768). It is from `.service-row-text` and was there before this build: 8100's figures had gone stale at 00:06 and hid it, and the restart refreshed them. It is recorded as a follow-up (reserve the count's line). Note it if you see it; it doesn't block.
- **Account rank without emblem art** shows the rank name, per DESIGN.md §6.7. The fixture doesn't exercise it.
- **Shop amounts** are still read from the title, because no structured amount exists. That needs an owner or catalog decision.
- Everything listed as accepted in round 27 still stands.

## GPU

None is needed for reviewers. No scene code changed. B's §4 scene steps will ask for one short window, which I'll announce.

## Where to write

Write `<your folder>/review-round-28.md`, ending **AGREE** or **OBJECT** with findings, then message the coordinator. Read-only: no product code changes, no commits.
