# Unslop · round 20 · build 23

**Build:** served manifests checked at 11:13 Tehran time. Storefront and moments `manifest-0efe02a9` / `root-DdaTfjsi`, admin `manifest-d7d8f851` / `root-C8M28u3l`, booster `manifest-8701ac0f` / `root-pPNf1ku7`. All match the brief.

**Setup:** host `unslop.localhost`; screenshots in `screenshots/r20/`; scripts in my scratchpad (`z.mjs`, `z23.mjs`, `z2b.mjs`, `y1.mjs`, `y2.mjs`, `ord.mjs`, `fin.mjs`, `sweep20.mjs` / `sweep20b.mjs`, `states19.mjs`, `coin.mjs`, `l519.mjs`, `done7.mjs`, `rmm.mjs`).

**GPU window:** I stopped my sweep at 11:31:39 for threejs's quiet window, with nothing of mine left running, and confirmed the pause. After "window closed" (12:04) I resumed it from the storefront account listing, whose four widths I had already finished before the stop. All GPU timing (12:24–12:27) ran with no other runs of mine going.

## Part 1: Z1–Z3 and N-1

| Item | Verdict | Evidence |
|---|---|---|
| Z1 one jade per order section | **PASS** | I took every order from `/admin/orders` (24, including `3e0d3d09…0100` and `ff94b1be…0104`) and opened its Request, Quote and Work sections at 768, 1024 and 1440, **216 views**. None has more than one jade fill. "Open the shared chat" appears in 18 of those views, always transparent (secondary). |
| Z2 supplier badges | **PASS** | `/admin/shop/suppliers`, owner and administrator, at 390, 768, 1024 and 1440:<ul><li>all 6 visible `.supplier-badge` elements are `rgb(169, 189, 177)`;</li><li>the price rule ("Fixed price") is muted;</li><li>no element without an amount is champagne.</li></ul>**Caveat:** the "Customer preview" amounts (USD 125.00, 24.99, …) are body white. That was already the case before Z2 and is the admin money family carried over below as C2, so I'm not failing Z2 for it (`z2-amounts-1440.png`). |
| Z3 refund headings at 390 | **PASS** | Payment section of all 24 orders at 390. The two with refunds, `1b7f17f9` ("Refund · 12.00 USD · PLAYORA wallet") and `60860a64` ("Refund · 8.00 USD · PLAYORA wallet"), have no line-start "·". Their amounts are champagne. No overflow. |
| N-1 breadcrumb label | **PASS** | At 390, 768, 1024 and 1440 the seller request shows one return, "Seller requests" → `/admin/discounts?tab=requests`. Clicking it lands on that URL with the Seller requests tab selected. Y9's one return still holds. |

## Part 2: closing whole-product pass

**Sweep:** the round-17/18/19 route list across all four apps, at 4 widths. It ran 6 min 46 s before the window and 464 loads after; the first part's routes and the account listing finished all four widths.

Flags:
- `/games/mobile-legends/packages/epic_to_legend`: "Continue" and "Review order" are both jade. This is the round-18 note.
- Account listing at 768 and 390: "Continue" ×2, the in-page button plus the phone bar. This is the round-18 note.
- `/admin/finance/deposits` at 390: carried over as C3.

Nothing else was flagged: no overflow, no CLS above 0.01, no broken images and no console errors; every page has one h1 and no extra jade.

**Y1, lighter re-check (my sampler):** 48 opens at 390, 768 and 1440. They cover package, custom boost, account and shop in all three motion modes. All pass, with the money captured: the dialog box and every amount stay fixed from the first visible frame for 1.5 s.

**Y2:** supplier settings show CLS 0 on all 40 cold loads (owner and administrator, four widths, five loads each).

**Admin order record by keyboard:** I tried this on `3e0d3d09`, `ff94b1be` and `1b7f17f9` at 390 and 1440. Enter on each section link goes to its section and focuses the section panel, with `:focus-visible`: Overview, Request & decisions, Quote & agreement, Work, Messages & proof, Payment & cases, plus the activity link.

**States:** the empty and error states at 390 and 1440 on 19 routes match round 19. Reports still needs Apply before it shows its error; that's a known item.

**Coins (headless GPU, checks passed):**
- Liveness: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121–122 in 2 s, `document.timeline` +2,016 ms, and a test IntersectionObserver fired in 0 ms.
- Three goal turns took 336, 335 and 336 ms by drawImage span (344 ms by `turns()`), all within 360. The largest gap was 18 ms. The current coin was drawn 0 times, and nothing was drawn at rest over 2 s.
- Home shows 2 canvases at 1440 and 1024 and none at 768 or 390. Device reduce and the Preferences setting give 0 canvases and 0 running animations at every width.

**Moments (5304, headless GPU, checks passed):**
- **Payment:**
  - At 390, it holds behind the tab bar (step top 815, bar top 779) for 2.5 s with no flag. Mid-screen, it plays and writes one flag.
  - At 1440, it plays on load (320 ms).
  - Under both reduce settings it runs 0.01 ms, so no visible motion, and writes one flag.
- **Completed:** one flag, and no rewrite after reload, at 1440 and 390.
- **Ineligible** (`…0004`): no moment and no flag.

### Carried over from round 19 (P3, still present on build 23, not blocking)

My round-19 N1–N3 weren't taken into `round-19-fixes.md`. They reproduce unchanged:
- **C1:** raw lower-case states.
  - `/admin/finance/deposits` card titles: "USD 48.00 · standard / active / open".
  - `/admin/finance/payouts` (Seller earnings) cards: "requested", "sent", "failed", beside a sentence-case "Settlement review needed".
- **C2:** standalone amounts in body white across the admin finance queues:
  - Withdrawals: the "Cash held" stat and each row amount.
  - Deposits: card titles.
  - Seller earnings: card amounts.
  - Order payments.
  - Wallet activity: 21 amounts.
  - Booster earnings: "Final pay · USD 10.00".
  - Also the "Customer preview" amounts on `/admin/shop/suppliers`.

  Running sentences may stay body colour (L7).
- **C3:** `/admin/finance/deposits` at 390. The meta line "Top-up 5eed047f-… · Accepted settings 3" starts a line with "·".

### Notes (not FAILs)

- **Supplier rows:** they show "Supplier unit cost **USD Ready**" and "Customer preview · **×Standard**", which read like text values that landed in the unit-cost and quantity fields. I take them as fixture artefacts, as with "6400 USD · bsc", and don't count them. If the fixture is faithful to the API, the UI should not prefix "USD" to a non-numeric value.
- **Seller request figures:** these are inconsistent, buyer pays 35.50 → 64.00 on "50% off". They come from the fixture (round 19 note).

Z1–Z3 and N-1 pass, Y1 and Y2 still hold, and the closing pass found no regression. The carried-over items are P3 polish on staff finance pages.

**AGREE**
