# Build 31 (AF2 follow-up) · Implementer B · private build 5431–5433

27 November 2026. The featured plates now read the backend's new plate fields (`backend-fields.md`, "Featured offer plate fields"). This is the proof on the private build only:
- nothing is written to `frontend/build`, and nothing is committed;
- I didn't touch 5301–5305 or 8100/8101;
- the private servers run against my own copy of the updated fixture on **8150**, started from a scratch copy so it doesn't append to the shared fixture's logs.

## 1. Private build

| App | Manifest |
| --- | --- |
| Storefront | `manifest-38a9c5d0.js` (new) |
| Admin | `manifest-277d0ace.js` (unchanged from build 30) |
| Booster | `manifest-38784806.js` (unchanged from build 30) |

It was built in a scratch copy with the same steps as `npm run build:<app>` and its postbuild. Evidence is in `R27-B/checks/private31/`.

## 2. What changed

| File | Change |
| --- | --- |
| `catalog/public-discovery.ts` | The promotion schema keeps `rank_route` (the existing `rankRouteSchema`), `account_rank` (≤ 80) and `skin_count` (whole number, 0–10,000). Before this, Zod dropped them as unknown keys. A malformed value is dropped (`.catch(undefined)`), so it falls back instead of failing the whole read. |
| `catalog/featured-plate.tsx` | **Package:** with `rank_route`, it shows the emblems of `from.label` and `to.label` through `rankArtwork`, which already maps a division label such as "Legend V" to its family, and the label line `Legend V → Mythic`, as in the package tile (P-2). Without `rank_route` it shows the kind word "Boost package" with the package glyph; the title is never parsed. **Account:** with `account_rank`, it shows the emblem, plus `skin_count` as "412 skins" only when present; otherwise the emblem is centred. **Shop:** unchanged. **`titleRanks()` is removed**; nothing else used it. |
| `catalog/featured-plate.test.ts` → `.test.tsx` | The title-parsing test is replaced by three render tests. **Package:** a route with a rank-free title shows its pair; no route shows the kind word, even with a rank-naming title. **Account:** the emblem shows with the count only when `skin_count` is present; with no `account_rank` the plate shows the kind word, and a label with no emblem art shows the rank name. |

One choice to note: an account rank with no emblem art (another game, or an unmapped label) shows the **rank name**, as the account list's own plate does (`AccountPlate`, P-2). `backend-fields.md` suggested the kind word instead. Neither case occurs in the fixture. It's a one-line change if you want the kind word instead.

## 3. Results

| Check | Result |
| --- | --- |
| Typecheck, lint (ESLint and Stylelint), format, `contract:check` | 0, 0, 0, 0 |
| Full Vitest | 0: **417 files, 3,143 tests**. That is 3,141, minus the one removed test, plus three new ones. |
| `test:server`, SEO, budgets (home, experience, scenes `--boundary`) | 0, 0 (4 of 4), 0, 0, 0 |
| **b31 acceptance**, motion on / reduced | **16 of 16 / 16 of 16** (corrected: I first reported this as 24 of 24) |
| b30, b29 and b28 acceptance, both motion modes | 60 of 60, 48 of 48 and 69 of 69 each |
| AC1–AC5 | 68 of 68 |
| b27 acceptance | 113 of 125. The 12 failures are the replaced "P-6 game" rule, as in builds 28–30. |
| P-4 label contrast; AE7 jade sweep | pass; 0 hits |

### b31 in detail (`b31-accept.jsonl`, `b31-accept-reduced.jsonl`)

The plates were checked on `/` and `/games/mobile-legends` at 390, 768, 1024 and 1440 (8 checks per motion mode):
- **Season start:** the label reads `Legend V → Mythic`. The emblems are `legend` and `mythic`, and both images load.
- **Collector account:** the `glory` emblem loads, and the count reads "412 skins".
- **Weekly pass:** the plate's markup is **identical** to build 30 on my preview 5401, at every width.
- **Champagne:** no plate text is in the money colour.
- **P-2 and AE8:** all plates in a row have one height, and no plate repeats its card title.
- **Layout shift:** cold loads have **0** shift with any source inside the featured grid.

The fallbacks were checked on `/` at all four widths (8 checks per motion mode), by rewriting the page's own discovery read:
- the season-start title is renamed "Season start special" and its `rank_route` kept, and the pair still shows;
- with `rank_route` removed, the plate shows "Boost package" with no emblems.

The hub reads discovery on the server, where an in-page rewrite can't reach it. It renders the same component, which the unit tests also cover.

## 4. Finding for the coordinator: a small shift from the fixture's fresh figures

Whole-page CLS on cold loads is **0.0001–0.0005** on some routes:
- the hub at 390, 1024 and 1440;
- home at 768.

None of it comes from the plates. The source in every case is `.service-row-text`: the Shop service card's "10+ items" count (STATS234) arrives with the figures after hydration and adds a line.

Build 30 gives the same values against 8150 (the build in `frontend/build` was served briefly on my port 5433). It shows no shift on 5401 only because 8100's figures are stale: `stale_at` was 00:06 today, so the count is hidden there. **Once 8100/8101 restart with the new fixture, reviewers will see this count appear, along with the same small shift.** It is far below 0.1 and existed before this build, so I haven't changed it; build 31 stays this one item. Reserving the count's line would remove it. Tell me if you want that.

## 5. Not covered

- **GPU steps** (lifecycle, scene money, measure) were not run. No scene or hub-stage code changed; only the plate component and the discovery schema did.
- **Shop amount numeral:** not exercised, because the fixture's featured shop row has no amount in its title. This is unchanged code.
- **Devices:** no physical device, Safari or screen reader.
- **8150:** still running for you to inspect, along with my private servers 5431–5433. I'll stop them when you clear the build.
