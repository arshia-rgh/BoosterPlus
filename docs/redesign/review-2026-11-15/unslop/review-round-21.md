# Unslop · round 21 · build 24

**Build:** I checked the served manifests at 13:58 Tehran time:
- Storefront and moments: `manifest-7b1bfce8` / `root-DdaTfjsi`.
- Admin: `manifest-e2581c2b` / `root-C8M28u3l`.
- Booster: `manifest-de187b85` / `root-pPNf1ku7`.

All match the brief.

**Setup:** host `unslop.localhost`; screenshots in `screenshots/r21/`; scripts in my scratchpad (`aa.mjs`, `cases.mjs`, `rc2.mjs` / `rc2a.mjs` / `rc4.mjs`, `sweep21.mjs`, `y1.mjs`, `y2.mjs`, `states19.mjs`, `kb.mjs`, `wm.mjs` / `wm3.mjs`, `coin.mjs`, `l519.mjs`, `done7.mjs`, `rmm.mjs`).

**GPU windows:**
- **Pause:** I stopped my first sweep at 14:12:42 for threejs's window, with nothing of mine left running.
- **My timing:** the coordinator then gave me my own window, and the coin and moment timing ran alone from 14:23:07 to 14:26:37.
- **Resume:** after "window closed" (14:27) I reran the sweep from the start (14:27–14:45), now logging each finished route. The first attempt didn't record where it stopped.

## Part 1: AA1–AA4 and the shared receipt

| Item | Verdict | Evidence |
|---|---|---|
| AA1 supplier amounts | **PASS** | `/admin/shop/suppliers` as owner and administrator at 390, 768, 1024 and 1440:<ul><li>all 10 amounts per width are champagne `rgb(232, 201, 138)` with `tabular-nums`;</li><li>no element without an amount (badge, rule, percentage, "Unavailable") is champagne (`aa-_admin_shop_suppliers-1440.png`).</li></ul> |
| AA2 Finance amounts | **PASS** | The seven views × 4 widths × owner and administrator, 56 cells. Every standalone amount is champagne and tabular:<ul><li>overview 10 (as my probe counts nested spans), withdrawals 6, deposits 5, wallet activity 21, seller earnings 5, order payments 10, booster earnings 5;</li><li>"Cash held" and "Final pay · USD 10.00" are included;</li><li>no label, state or percentage is champagne;</li><li>the seller-earnings "64.00 USD" now reads "USD 64.00", like the rest (`aa-_admin_finance_payouts-390.png`).</li></ul>The five per-person wallet pages (3 amounts each) also pass. |
| AA3 sentence-case states | **PASS** | <ul><li>Deposits read "Standard", "Active" and "Open".</li><li>Seller earnings read "Requested", "Settlement review needed", "Sent" and "Failed", so the cards now agree.</li><li>No raw key remains on either view at any width.</li></ul> |
| AA4 no line-start "·" at 390 | **PASS** | Every `/admin/finance/*` view at 390: overview, all 10 tabs and 5 wallet pages, 16 views with 0 line-start dots. The deposits meta line now wraps with the "·" at the line end (accepted), and the next line starts "Accepted settings 3" (`aa-_admin_finance_deposits-390.png`). |
| Shared `WalletEntryReceipt` | **PASS** | <ul><li>**Coverage:** customer `/account/wallet`, booster `/booster/wallet` and the admin wallet page; 4 widths × normal, device-reduce and `playora.motion=reduce`; every receipt at 1440 normal and 2 per cell otherwise. That's 32 customer, 27 booster and 27 admin opens.</li><li>**Money:** every amount (−USD 32.40, +USD 200.00, −USD 8.99 / −USD 2.00, …) is champagne and tabular. No non-money text is champagne, and nothing overflows.</li><li>**Movement:** the dialog box and every amount keep their coordinates in every frame from the first visible frame for 1.5 s.</li><li>**Focus:** it lands on the "Wallet receipt" h2, and Escape returns it to the opening "View receipt".</li></ul>One note on the admin path from Wallet activity, under Notes. |

## Part 2: closing whole-product pass

**Sweep:** the round-17–20 route list plus the AA surfaces (`/admin/finance`, wallet activity, order payments, refunds, supplier settings and a wallet detail page): 132 routes × 4 widths, **528 loads**, all finished.

Flags:
- `/games/mobile-legends/packages/epic_to_legend`: "Continue" and "Review order" are both jade. This is the round-18 note.
- Account listing at 768 and 390: "Continue" ×2, the in-page button plus the phone bar. This is the round-18 note.

Nothing else was flagged: no overflow, no CLS above 0.01, no line-start "·", no broken images, no console errors, no 4xx, and one h1 everywhere. The deposits flag from rounds 19 and 20 is gone.

**Y1, lighter re-check (my sampler):** 36 opens at 390, 768 and 1440, covering package, custom boost, account and shop in all three motion modes. All pass with money captured: the box and every amount stay fixed from the first visible frame for 1.5 s.

**Y2:** supplier settings show CLS 0 on all 40 cold loads (owner and administrator, four widths, five loads each).

**Keyboard:** at 390 and 1440, I tabbed 70 stops through each of these:
- the seven Finance views, Refunds and supplier settings;
- the customer wallet and the booster wallet and earnings pages.

Every stop inside main shows a `:focus-visible` ring.

**States:** the empty and error states at 390 and 1440 on 19 routes match round 20. Reports still needs Apply before it shows its error; that's a known item.

**Money on the customer and booster pages:** `/account`, `/booster`, `/booster/wallet` and `/booster/earnings` show every standalone amount in champagne at all four widths. `/account/wallet` has its balance and stats in champagne; for its list rows, see N2.

**Coins (headless GPU, checks passed):**
- Liveness: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121–122 in 2 s, `document.timeline` +2,017 ms, and a test IntersectionObserver fired in 0–1 ms.
- Three goal turns took 335, 335 and 334 ms by drawImage span, all within 360. The largest gap was 19 ms. The current coin was drawn 0 times, and nothing was drawn at rest over 2 s.
- Home shows 2 canvases at 1440 and 1024 and none at 768 or 390. Device reduce and the Preferences setting give 0 canvases and 0 running animations at every width.

**Moments (5304, headless GPU, same liveness):**
- **Payment:**
  - At 390, it holds behind the tab bar (step top 815, bar top 779) for 2.5 s with no flag. Mid-screen, it plays and writes one flag.
  - At 1440, it plays on load (320 ms).
  - Under both reduce settings it runs 0.01 ms, so no visible motion, and writes one flag.
- **Completed:** one flag, and no rewrite after reload, at 1440 and 390.
- **Ineligible** (`…0004`): no moment and no flag.

### New findings (P3, not blocking)

Both are the AA3 and AA2 classes on views those items didn't list.

#### N1 (P3): raw lower-case keys on the admin Refunds tab

- **Repro:** `/admin/finance/cases` (tab "Refunds"), at every width.
- **Raw keys:**
  - The case link reads "**dispute** · Order 3cd72184", over "**open** · 23 Nov, 11:51".
  - Each outgoing exception reads "Mobile Legends · **standard** ·", "Reviewed · **active** ·" or "Mobile Legends · **open** ·" (`new-_admin_finance_cases-1440.png`).
- **Empty segments:** those lines also end in a "·" with nothing after it, which looks like an empty last field joined in. It isn't a wrap, so it isn't the accepted trailing dot.
- **Fix:** sentence-case labels through the existing label maps, as AA3 did. Drop empty segments in `joinSeparators`, or filter them before joining.

#### N2 (P3): raw states and white amounts in the customer and booster wallet lists

- **Repro:** at every width. Under `/account/wallet` "Withdrawal requests" and "Recent top-ups", each row's state is shown as its key: "**requested**", "**sent**", "**credited**" (`.wallet-row-status`). The booster wallet's withdrawal rows read "**standard**", "**active**" and "**open**"; those words are probably fixture strings, but they go through the same unlabelled path (`wallet-withdrawals-5301-390.png`).
- **Amounts:** the row titles "USD 30.00 withdrawal", "USD 200.00 top-up" and "USD 10.00 remaining of USD 12.00" are body white `rgb(238, 243, 236)`. These are short headings rather than running sentences, so by AA2's rule ("USD 48.00 · standard") the amount alone should take the money style.
- **Why it matters:** this is customer-facing, and the same wallet's balance block and receipt dialog already use the money style and sentence case.
- **Fix:** sentence-case the row states through a label map ("Requested", "Sent", "Credited"). Wrap only the amount in each row title with the money style.

### Notes (not FAILs)

- **Admin receipt from Wallet activity:** "View full receipt" goes to the person's wallet page and opens the receipt dialog there.
  - At 1024 and 1440, the dialog sometimes shows "Loading this wallet receipt…" (186 px tall) for one frame (about 16 ms) before the full receipt (410 px, 112 px higher). I saw it in 3 of 6 opens at 1440.
  - No amount is shown during that frame, and from the frame the amounts appear nothing moves. At 390 the dialog is full-screen, so it doesn't jump.
  - It's imperceptible in practice. If the team wants it gone, open the dialog once the entry is loaded or keep the loading state at the receipt's height.
- **Fixture strings:** supplier "USD Ready" / "×Standard" and the seller-request 35.50 → 64.00 figures are fixture artefacts, as before.

AA1–AA4 and the shared receipt pass. Y1 and Y2 still hold, and the closing pass found no regression. The two new items are P3 polish of the same classes AA2 and AA3 fixed.

**AGREE**
