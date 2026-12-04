# Design Taste · round 30 · build 33

**AGREE.** Both round-29 objections are fixed, and so is the mono-ref and header note. The regression smoke matches rounds 27–28, and I've covered what round 29 left out.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-ae713c72` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-163cf182` / `root-F4j2xstW`;
  - booster 5303: `manifest-c9c9a7dd` / `root-C7oQplLL`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. Every check aborted non-GET requests, except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: `measurements/r30-*.mjs`;
  - outputs: `r30/` (`tables.jsonl`, `sweep.log`, `af2.log`, `smoke.log`, `cls2.jsonl`, `items.jsonl` and screenshots).

## Part 1 · Re-checks

| Item | Verdict | Observation |
| --- | --- | --- |
| D2 · news editor | **PASS** | On `/admin/news/5eed8606…?section=editor` at 768, 1024 and 1440:<br>• `H1.record-title` is followed by `H2.section-heading` "Article body" at 16 px / 600 / 20.8 px, the same look it had as an h3;<br>• axe heading-order, page-has-heading-one and empty-heading are clean. |
| D7 · admin tables | **PASS** | Details below. |

**D7, admin tables:** checked at 1280, 1366 and 1440 on orders, shop, accounts, discounts, submissions, news, customers and reviews (24 views).
- **Fit:** no table runs past its frame or the content edge, and there is 0 page scroll.
- **Words stay whole:**
  - no word splits mid-word in any header or cell;
  - "Game", "Reduction" and "c0ffee00" stay whole;
  - "Assigned booster" wraps at its space, onto 2 lines;
  - "25-star" breaks only at its hyphen.
- **Header:** `thead th` stays sticky.
- **Accounts "Buyer pays":** visually hidden from 1280, but still in each cell's text ("Buyer pays USD 24.99"), so screen readers hear it. The column now reads as the champagne price alone (`r30/d7-admin-accounts-1280.png`).
- **Below 1280, unchanged:**
  - at 1024 the tables scroll inside their region, with the same overruns as round 29 to within about 5 px;
  - at 768 they're cards, and "Buyer pays" shows in full as before.

**Taste note, not a fail:** at 1280 the Orders Product column is narrow, so long product names wrap to four or five lines. It reads, but it's the tallest row driver on that page.

## Part 2 · Regression smoke, and round 29's leftovers

- **The 128-route money and jade sweep** (390 and 1440, all apps) is line-for-line identical to rounds 27 and 28: bad 20, champNo 64, jadeNo 0, raw 8, line-start dots 0, overflow 0, jadeChrome 49. All of these are the known non-findings.
- **AF2** (home and hub, four widths): as in round 28 on every view.
  - The season-start emblem pair with "Legend V → Mythic", the Glory emblem with "412 skins", and the weekly pass unchanged.
  - P-2 holds, and the featured grid causes 0 shift.
  - The driver's "money" flag is its own card-selector limit; it doesn't reach the price under the plate. Prices pass in the sweep and the six-page check.
- **Six storefront pages at four widths** (24 views): money is champagne, 0 jade on state, 0 sideways scroll. The known Shop-count shift shows (0.0002–0.0005), as before.
- **Cold loads:** 400 public, customer, admin and booster loads at four widths, which includes the changed admin tables and the news editor. Maximum CLS 0.0088, on the support thread as before; 0 overflow, 0 console errors, 0 5xx.
- **Moments (P-3):**
  - the rank-up coin is 96 / 120 / 160 / 160 px at 390 / 768 / 1024 / 1440, with no amount in its card;
  - scanning all 16 of Maya's orders, the block appears only on the completed eligible boost f188c5f3.
- **D13:** passed in round 29. With no work there is one labelled "Start with a game" navigation, and axe is clean.
- **D5:** not reachable on the review fixture without a POST. It's covered by the repository suite, as the brief says.
- **D4:** recorded as a follow-up for the owner (the brief's "known" list). My round-29 composer observation, no prompt in 12 of 12 tries, is consistent with it.

**AGREE:** the redesign is done, apart from notes: the narrow Orders Product column at 1280, plus the follow-ups already recorded.
