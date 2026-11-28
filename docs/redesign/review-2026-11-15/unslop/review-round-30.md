# Unslop · round 30 · build 33

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-ae713c72` / `root-Bf1fyo_a`.
- Admin: `manifest-163cf182` / `root-F4j2xstW`.
- Booster: `manifest-c9c9a7dd` / `root-C7oQplLL`.

**Setup:**
- Host `unslop.localhost`. Screenshots are in `screenshots/r30/`.
- Scripts are in my scratchpad: `r30.mjs` (D2 and D7), then `sweep30`, `ab30`, `jade30`, `done30` and `af2r30`.
- axe ran with CSP bypassed in my own browser only. No GPU.

## Part 1: re-checks

| ID | Verdict | Evidence |
|---|---|---|
| D2 news editor | **PASS** | `/admin/news/{id}?section=editor` at 768, 1024 and 1440:<br>• "Article body" is `h2.section-heading`, directly under the record's h1;<br>• axe heading-order and page-has-heading-one are clean at all three widths.<br>It renders at 16 px / 600 / 20.8 px, the `.section-heading` look the other D2 headings use. |
| D7 admin tables | **PASS** | I checked 13 admin pages with data tables at 1280, 1366 and 1440: orders, shop products, shop orders, accounts, customers, staff, boosters, submissions, news, discounts, reviews, jobs and media.<br>**On every table, at every width:**<br>• no table runs past its region or the content edge (−1 px);<br>• no page scroll;<br>• the header row is `sticky`;<br>• no text in a header, header button, row link or reference breaks mid-word.<br>**Accounts:** "Game" stays whole and "Buyer pays" wraps at its space (`d7-accounts-1280.png`). The table now ends on the content edge, under "Add a PLAYORA account". Each price cell shows "USD …" while the full text still reads "Buyer pays USD …", because the prefix is visually hidden.<br>**Below 1280:** at 1024 the tables still scroll sideways inside their region, the page doesn't scroll, and the "Buyer pays" prefix is still visible, so nothing changed there. |

## Part 2: regression

- **Sweep** (`sweep30`): all four apps at four widths, against round 29.
  - 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01.
  - Only the known account-listing "Continue" × 2.
  - **Text and layout changes against round 29:** only admin accounts at 1440 (+5 characters, from the hidden "Buyer pays" text). The h1s are unchanged everywhere.
- **Money** (`ab30`): 1,689 amounts over 232 loads, all champagne. The flags are identical, line for line, to round 29.
- **Jade:** 0 in 104 loads.
- **AF2 plates:** the same three plates at four widths on home and the hub, with one height per row and 0 CLS from the grid.
- **Moments:** the completed order plays and flags once; the in-progress order shows no moment and writes no flag. Both are unchanged.

## Notes (non-blocking)

1. Admin accounts at 1440 now records a whole-page CLS of 0.0014 (below 0.001 in round 29). It's far under the 0.01 line, and I don't treat it as a finding.
2. The recorded follow-ups in the brief still stand, including the "Report a problem" draft loss on Back that I noted in round 29.

**AGREE:** both round-29 findings are fixed in build 33, and nothing regressed.
