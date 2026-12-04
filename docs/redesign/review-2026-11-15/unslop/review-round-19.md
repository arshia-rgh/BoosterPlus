# Unslop · round 19 · build 22

**Build:** I checked the served manifests at the start (21:16) and again on resuming (22:42). Storefront and moments: `manifest-e4dd8120` / `root-DdaTfjsi`. Admin: `manifest-38b1cd6f` / `root-C8M28u3l`. Booster: `manifest-8701ac0f` / `root-pPNf1ku7`. All match the brief.

**Setup:** host `unslop.localhost`; screenshots in `screenshots/r19/`; scripts in my scratchpad (`y1.mjs`, `y2.mjs`, `ys.mjs`, `y34.mjs`, `y9.mjs`, `rej2.mjs`, `fin.mjs`, `sweep19.mjs` / `sweep19b.mjs`, `states19.mjs`, `coin.mjs`, `l519.mjs`, `done7.mjs`, `rmm.mjs`).

**Interruptions:**
- At 21:40 I stopped my sweep when the coordinator asked for a quiet GPU window from 21:55. I confirmed the pause and none of my runs went past 21:40.
- My usage limit then ran out. The window was later cancelled.
- I resumed at 22:42 and finished the sweep from the route where it stopped (`/admin/finance/deposits`). Every route before that had completed all four widths.
- All GPU timing (22:52–22:55) ran alone, with no other runs of mine going.

## Part 1: Y1–Y9

| Item | Verdict | Evidence |
|---|---|---|
| Y1 purchase total placed once | **PASS** | **Sampler (my own):** armed before the click; samples every rAF frame for 1.5 s from the first visible frame; uses the brief's viewports (1440×900 DPR 2, 1024×768, 768×1024, 390×844).<br>**Coverage:** package, custom boost, account listing and shop reviews; normal motion, device reduce and app `playora.motion=reduce`; 5 opens per cell at 768 and 3 elsewhere.<br>**Result: 168 of 168 pass.**<ul><li>The dialog box and every money figure (footer totals, line items, the boost body total) keep identical coordinates across about 91 frames.</li><li>The first visible frame already has its content in place, with opacity > 0.</li><li>Focus lands on the review h2. Escape returns focus to "Review order", or to "Continue" on the account listing.</li><li>Only the estimate, validate and quote writes were allowed, and none was blocked.</li></ul>**Disclosure:** my first run captured no money, because React renders "USD " and the number as separate text nodes, so it proved only the box. It's kept in `y1-run1-nomoney/`. The PASS is from the corrected full re-run. |
| Y2 suppliers cold-load CLS | **PASS** | Owner and administrator at 390, 768, 1024 and 1440, 5 cold loads each: **CLS 0 on all 40.** |
| Y3 shop review focus | **PASS** | 32 cases: 4 widths × pointer/keyboard opening × Escape/Close × quantity 1 and 1.5. Every one returns focus to "Review order", with `:focus-visible` on keyboard paths and after Escape. |
| Y4 keyboard retry | **PASS** | `/orders`, `/support` and `/account/wallet` at 390 and 1440, with the list read returning 503 until the second retry.<ul><li>After the failed retry, focus is on "Try again".</li><li>After success, focus is on the first restored row, or on the balance block on the wallet page, always with a visible ring (`y4_account_wallet-390.png`).</li><li>Never `<body>`.</li></ul> |
| Y5 no line-start "·" at 390 | **PASS** | All 11 routes in Y5's list: sessions (customer and booster), booster calendar and notifications, booster earnings list and both records, admin earnings list and both records, and suppliers. Suppliers was checked as both owner and administrator, so 12 runs in all. Result: 0 line-start dots and 0 overflow. |
| Y6 one jade primary | **PASS** | Every N2 screen has at most one jade fill at 768 and 1440.<ul><li>"Remove block" ×5 and "Reject customer review" / "Reject request" use the destructive variant (coral outline).</li><li>"Cancel deletion request" is secondary.</li><li>**Reject by keyboard:** empty fields show the error summary and focus the explanation field. With the fields valid, Enter opens "Reject this review?" with focus on its h2, and Tab reaches the jade "Keep reviewing". Escape returns focus to Reject, and nothing was sent (`y6-reject-dialog-*.png`).</li></ul> |
| Y7 editor labels | **PASS** | "Draft · Saved revision 1", "Block 1 · Paragraph", "Block 2 · Heading", and options "Paragraph/Heading/Quote/…". "Save draft", when unavailable, is now a quiet outline instead of a dimmed jade, which resolves my round-18 note. |
| Y8 seller-request money | **PASS** | No non-champagne amount at any of the four widths (11, 11, 11 and 16 champagne figures). "50% off" is body colour, and the commission percentages are muted. |
| Y9 one return | **PASS** | At 390, 768, 1024 and 1440 there is one return link: breadcrumb "Discounts" → `/admin/discounts?tab=requests`. With the request read failing (503 on `GET /api/v1/admin/seller-discounts/{id}`), entered directly or from the filtered list at 390 and 1440, both the error state and the state after "Try again" still show that one return. |

## Part 2: whole-product regression pass

**Coverage:** the round-17/18 route list (storefront, customer, moments, admin and booster, plus the discount list, the requests tab and the seller request), 4 widths, about 500 loads. Each load checks overflow, CLS, line-start "·", jade primaries, h1 count, raw keys, broken images, console errors and status.

**Flags:**
- `/games/mobile-legends/packages/epic_to_legend`: "Continue" and "Review order" both jade. This is my round-18 note, not a FAIL.
- Account listing at 768 and 390: "Continue" ×2, the in-page button plus the phone bar for the same action. This is my round-18 note, not a FAIL.
- `/admin/finance/deposits` at 390: see N3.

Nothing else was flagged: no overflow, no CLS over 0.01, no broken images, no console errors and one h1 everywhere.

**States** (empty and error, 390 and 1440, 19 customer, admin and booster routes) match round 18:
- Every error state has its message and a retry.
- Reports needs Apply before it shows the error, which is known.

**Coins (headless GPU, checks passed):**
- Liveness: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121 in 2 s, `document.timeline` +2,017 ms, test IntersectionObserver fired in 0–1 ms.
- Three goal turns took 337, 333 and 335 ms by `drawImage` span (about 345 ms by the medallion's own `turns()` clock), all ≤ 360.
- The largest gap between frames was 20 ms. The current-rank coin drew 0 times, and both coins drew 0 times at rest over 2 s.
- Tiers: home has 2 canvases at 1440 and 1024 and none at 768 or 390. Device reduce and Preferences reduce give 0 canvases and 0 running animations at every width.

**Moments (5304, headless GPU, checks passed, same liveness):**
- **Payment** (`…0005/payment`):
  - At 390 it doesn't play while its step sits behind the tab bar (step top 815, bar top 779) for 2.5 s.
  - Scrolled to the middle of the screen, it plays and writes one flag.
  - At 1440 it plays on load (320 ms).
  - Under both reduce settings it runs at 0.01 ms, so there's no visible motion, and it writes one flag.
- **Completed** (`…0007/progress`): `data-moment="completed"` with one flag, and no second write after reload, at 1440 and 390.
- **Ineligible** (`…0004`): no moment and no flag.

### New findings

All three are on admin finance pages that earlier rounds checked only for navigation (S1), not for content.

#### N1 (P3): raw lower-case states on the deposits and seller-earnings cards

- **Repro:** at every width:
  - `/admin/finance/deposits` card titles read "USD 48.00 · **standard**", "USD 24.99 · **active**", "USD 48.00 · **open**" (`deposits-1440.png`).
  - `/admin/finance/payouts` (Seller earnings) cards put "**requested**", "**sent**" or "**failed**" top right (`fin-payouts-1440.png`).
- **Why:** these are API keys shown as written, the same class as Y7. On the same seller-earnings list, a neighbouring card's state reads "Settlement review needed" in sentence case, so the two cards disagree.
- **Fix:** label them in sentence case ("Requested", "Sent", "Failed"; "Standard", "Active", "Open"). Better still, give the deposit's word its meaning: it isn't clear whether "standard" and "active" are a state or a kind.

#### N2 (P3): standalone money is body white across the admin finance queues

- **Repro:** at 1440 and 390, the money rule (D1, as Y8 and J6 applied it) isn't followed:

  | Page | White amounts |
  |---|---|
  | `/admin/finance/withdrawals` | "Cash held on this page USD 0.00" and each row amount (USD 12.99, 89.99, 125.00…) (`fin-withdrawals-1440.png`) |
  | Deposits | card titles |
  | Seller earnings | card headline amounts (USD 35.50, 48.00…) |
  | Order payments | "USD 48.00 · Payment review"… |
  | Wallet activity | 21 `+USD …` amounts |
  | Booster earnings | "Final pay · USD 10.00" |

  Running sentences ("Accepted wallet amount: USD 48.00 · Reviewed payable…") may stay body colour under L7.
- **Fix:** the money style on the standalone amounts (stat value, row and card amount). Labels and state text stay neutral. The values don't change.

#### N3 (P3): line-start "·" on the deposits meta line at 390

- **Repro:** `/admin/finance/deposits` at 390. The meta line "Top-up 5eed047f-…-8a819f320095 · Accepted settings 3" wraps after the ID, so the next line starts with "· Accepted settings 3".
- **Fix:** route it through `joinSeparators`, as Y5 did.

### Notes (not FAILs)

- **Seller request figures:** the figures don't add up: buyer pays 35.50 → 64.00 on a "50% off". The UI maps `figures.now` / `next` consistently (`discounts/seller-requests.tsx`), so the figures come from the fixture.
- **"64.00 USD":** on the seller-earnings list, "64.00 USD" puts the currency after the number, while every other amount puts it first. Probably the fixture's crypto-amount artefact (`environment.md` §5); I'm not counting it.
- **Header wallet chip:** with every wallet read forced to 503, the chip stays empty after the page's own retry succeeds, because the chip doesn't refetch. This was my injected failure; it's minor.

The new findings are P3 polish on staff finance pages and don't block. Y1–Y9 all pass, and the whole-product pass found no regression.

**AGREE**
