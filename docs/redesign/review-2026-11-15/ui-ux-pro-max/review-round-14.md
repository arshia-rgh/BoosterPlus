# ui-ux-pro-max · Review round 14 · Round-13 re-checks (build 17)

23 November 2026, Tehran, on build 17: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), as restarted by the parent at 04:27, on `uxpro.localhost`. All four answered (5302 gives 404 at `/` by design). I signed in with the shortcut for Maya, the owner and the booster, and through the admin UI's own sign-out once. I started, stopped and restarted nothing. The only fixture write was signing out of my own admin session.

**Method:**
- Playwright Chromium (the repository's install).
- **Focus:** each admin record type opened from its list by a real click and by keyboard Enter on the visible link, then `document.activeElement` read after the read settled. Also list-to-list moves from the sidebar at 1440 and through the menu sheet at 390.
- **Sign-in boundary:** client-side request interception only (no fixture change) to make the admin session read answer "no user", or answer late.
- **Layout shift:** cold loads, two fresh contexts per cell, at 1440 × 900, 1024 × 768, 768 × 1024, 390 × 844 with phone emulation, and 390 × 844 without it.
- **Also:** the device reduced-motion setting and the Preferences "Reduce motion" setting.

None of M1–M6 involves 3D or motion, so no GPU run was needed this round.

**Evidence:** `review-round-14/` (screenshots, `m1.json`, `probe.json`, `cls.json`); scripts in `review-round-14/scripts/`.

## Part 1 · M1–M6

| # | Verdict | What I saw |
|---|---|---|
| M1 admin route focus | **PASS** | **All nine admin record types, at 1440 and 390, by click and by Enter (36 opens):** `document.activeElement` is the record's single visible h1 every time.<br>• order "Mythical Glory 60★ · 4 Legend skins"<br>• account listing "Account listing 5eed3820"<br>• shop product "Product 5eed7dc7"<br>• news article "Article 5eed8606"<br>• submission "Account sale 6008cc5b"<br>• review "Review 730280b5"<br>• discount "Season 38 launch"<br>• seller discount request "Legend V to Mythic boost"<br>• support conversation<br>**List to list** (Orders → Messages, Orders → Calendar, Calendar → Orders, Customers → Finance), from the sidebar at 1440 and the menu sheet at 390: focus is on the new page's h1 each time.<br>**Storefront and booster are unchanged:** the booster assignment, customer order and customer conversation still focus their h1.<br>**The boundary:**<br>• when a navigation's session read answers "no user", the page shows no sidebar and no staff name (`m1-expired-1440.png`);<br>• after a real sign-out through the account menu, going Back lands on `/admin/login` with no staff chrome (`m1-signout-back-1440.png`);<br>• a fresh tab whose session read is still pending shows no sidebar, no staff name and no data rows (`m1-freshtab-pending-1440.png`).<br>So the remembered chrome only bridges a navigation inside an authorized tab, as B describes. |
| M2 account listing and shop product CLS | **PASS** | **Cold, two loads per cell, at 1440 / 1024 / 768 / 390 phone / 390 plain:** `/admin/accounts/5eed3820…?section=details` is 0 everywhere (round 13: 0.0115 at 768), and `/admin/shop/5eed7dc7…` is 0 everywhere. |
| M3 review records | **PASS** | **Admin and customer, at all four widths:** the h1 reads "Review 730280b5", and its accessible name keeps the full ID ("Review 730280b5-4e7a-4000-8000-000000000001"). The meta line shows the full ID in Geist Mono. The document title is "Review 730280b5 — PLAYORA". No sideways scroll at 390 (`m3-admin-390.png`, `m3-customer-390.png`). |
| M4 champagne on the quote and seller offers | **PASS** | **The quoted order `…0002`:** the headline "USD 62.50" (`p.package-price`) is `rgb(232, 201, 138)` on the customer record (Overview) and the admin record (Quote section), at every width. The amounts inside running lines ("Rank climb: USD 62.50", "Revision 1 · Issued · USD 62.50") stay body colour, as L7 set.<br>**Seller offer headlines** (in "Previous offers" on the seller and admin submission records, once opened): champagne at 1440 and 390 (`m4-offer-*.png`).<br>The values are unchanged. See note N-1 for the fixture's offer amount. |
| M5 package names on booster and admin surfaces | **PASS** | **Package order `208636ff`, at all four widths, on all five surfaces:** booster Today, the booster assignment record, booster earnings, admin booster earnings (`/admin/finance/booster-earnings`) and the admin order record's Service row show "Mythic to Honor · 25-star climb · account play". The earnings and assignment rows append " · Mobile Legends".<br>**Custom order `a211eed5`:** still "Custom rank boost" on the booster record and the admin Service row.<br>No raw `rank_boost` or `mythic_to_honor` anywhere (`m5-*.png`). |
| M6 customer names on admin alerts | **PASS** | **The table at 1440 and 1024, and the cards at 768 and 390:** named rows read "Nadia Petrova 5eed819a" and "Tom Becker 5eedb77d", and unnamed rows show the reference only ("5eedac7d"). The copy button's name is "Customer Nadia Petrova, reference 5eed819a, copy full ID". `scrollWidth` equals the viewport at every width (`m6-alerts-390-crop.png`). |

## Part 2 · Regressions on the touched surfaces

**No regression found in:**
- **admin navigation:** every list and record above, the sidebar, the menu sheet at 390, sign-in and sign-out;
- **cold-load CLS on the touched records**, all 0 at every width:
  - the admin and customer review records;
  - the customer and admin quoted order `…0002`;
  - the admin order `…0004`;
  - the submission overview (admin) and the seller's `/sell/6008cc5b`;
  - `/admin/alerts`;
  - `/admin/catalog`.

  `/admin/orders` reads at most 0.0022 (390 without phone emulation).
- **Reduced motion, both settings:** the admin order and review records, the customer quoted order and admin alerts have `data-motion="reduce"`, 0 running animations and 0 canvases.
- **The money rule:** every amount I read comes from the record and sits still.

I opened the catalog package editor's discount strip only by its cold-load CLS on `/admin/catalog`. I didn't open a package editor.

No new FAILs.

## Notes (not failures)

- **N-1 · Seller offer headlines read "12500 USD · bsc"** while the same card's "Your net proceeds" reads "USD 125.00". This is the fixture: `SellerTerms.amount` is a decimal string in the backend (`resale/model.go`, parsed with `nowpayments.Decimal`), but the contract generator fills `amount` with a minor-units integer. Not judged. The product's own format still shows the raw network code ("bsc"), not "BNB Smart Chain", as the checkout route label does. Worth aligning when convenient.
- **N-2 · On the seller payout section**, "Proposed wallet credit · USD 35.50" is a muted h4 (`rgb(169, 189, 177)`), so the money in it is not champagne. It isn't a `package-price` and wasn't in M4's scope, but it's the one remaining money label in grey on that screen.
- **N-3 · Alerts cards at 390** wrap "Last sent 8 / Nov, 19:33" inside the date. A non-breaking space in the date would keep it whole. An unnamed row's reference starts with a small leading gap where the name would be.
- **N-4 · The B notes** (`AccountRouteFocus` kept, no hand-off from `<body>`, the in-memory chrome from the last authorized session) are sound. I found no case where it showed staff chrome without an authorized session in that tab.
- **Owner items** (not judged): the device, screen-reader and trackpad pass.

## Verdict

M1–M6 all pass on build 17, measured at four widths with the keyboard and both reduced-motion settings. The sign-in boundary holds, and I found no regression on the touched surfaces. The four items above are notes.

**AGREE**
