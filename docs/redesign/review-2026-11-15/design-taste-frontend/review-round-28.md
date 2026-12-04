# Design Taste · round 28 · build 31

**AGREE.** AF2 passes on backend fields, and the regression smoke matches round 27.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-38a9c5d0` / `root-C75z7t-n`;
  - admin 5302: `manifest-277d0ace` (unchanged);
  - booster 5303: `manifest-38784806` (unchanged).
- **Browser:** headless Chromium 153 with `--disable-gpu`. Every check aborted non-GET requests. No GPU was used.
- **Evidence:**
  - drivers: [r28-af2.mjs](measurements/r28-af2.mjs) and [r28-money.mjs](measurements/r28-money.mjs), plus `r28-ab.mjs` (a copy of the round-27 sweep);
  - outputs: `r28/` (`af2.jsonl`, `smoke.log`, `sweep.log` and screenshots).

## Part 1 · AF2

Checked on `/` and `/games/mobile-legends` at 390, 768, 1024 and 1440 (8 of 8 views).

| Check | Verdict | Observation |
| --- | --- | --- |
| 1. Season-start | **PASS** | The Legend and Mythic emblems (two `ranks-256` sprite cells, joined by the arrow glyph) above "Legend V → Mythic". |
| 2. Collector-account | **PASS** | The Mythical Glory emblem beside "412" with "skins" under it. |
| 3. Weekly-pass | **PASS** | As in build 30: the ticket glyph and "In-game item", with no emblem. |
| 4. P-2 | **PASS** | Details below. |
| 5. Public response | **PASS** | Details below. |

**P-2 (check 4):**
- Every plate is 4:3 (1.333) on `--surface-2`, with no border, outline or shadow, and no picture other than the emblems.
- No plate text is champagne.
- There is one plate height per row.
- Each title is printed once, under the plate and never inside it.
- Prices stay champagne, and struck originals keep their line-through.
- No layout shift comes from the featured grid (0 in 8 of 8 views).

**Public response (check 5):** `GET …/discovery` adds only the three new fields, with public values.
- **Season-start:** `rank_route` holds `{from: {rank: option_20, label: "Legend V", units: "0", units_display: "0 stars"}, to: {… "Mythic" …}}`.
  - These are the package's public preset answers.
  - `option_20` is the public option key the package page's ladder already reads, not a new exposure.
- **Collector-account:** `account_rank: "Mythical Glory"` and `skin_count: 412`.
- **Weekly-pass:** none of the three.
- **Other keys:** unchanged. `remaining_basis` dates from FEATURED207 (`445ecffe`).
- **Nothing private:** no description, terms, region, media, seller, cost or commission data appears beyond what the read already published.

**Taste:**
- The account plate is the real improvement. "412 skins" beside the Glory emblem reads as a product fact rather than a label, and the three plates now have comparable weight.
- The shop plate is still the quietest of the three. That is the accepted note (no structured amount, owner or catalog decision).

## Part 2 · Regression smoke

- **The established sweep** (128 routes at 390 and 1440, storefront, customer, admin and booster) matches round 27 line for line, with the same totals: bad 20, champNo 64, jadeNo 0, raw 8, line-start dots 0, overflow 0, jadeChrome 49. All of these are the known non-findings.
- **Six storefront pages at four widths** (home, hub, boosting, shop, MLBB accounts and `/accounts`, 24 views):
  - all return 200, with no sideways scroll;
  - every whole price element is champagne or struck;
  - 0 jade on state elements.
- **The known Shop-card count shift** shows up as expected: 0.0004 on home at 768, and 0.0005 and 0.0003 on the hub at 1024 and 1440. Nothing else shifts.
- **Admin and booster:** same manifests as build 30.
- **Capture artefact:** my tall element screenshot at 390 (`r28/af2-hub-390.png`) shows the sticky header and "Skip to content" over the plates. A direct probe confirms this is how fixed elements render while Playwright stitches the screenshot. On a normal load and after scrolling, the skip link sits at top −90 px, without focus, outside the viewport.

**AGREE:** the redesign is done, apart from notes: the quiet shop plate (AF2, needs a structured amount) and the Shop card count shift (an existing follow-up).
