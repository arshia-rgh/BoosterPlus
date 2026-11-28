# Impeccable · Round 19 · Build 22

**AGREE, with two P3 notes.** Y1 is closed: the purchase total never moves across 96 review opens. Eight of the nine Y items pass. Y6 failed on one screen, the Work section of order 3e0d3d09, which shows two jade buttons. I reported it at once, and it is logged as **Z1**. The whole-product pass found nothing new at P2 or above. It found one older P3, which predates this round: supplier status labels use the money colour. Neither P3 blocks agreement.

**Candidate:**
- `impeccable.localhost`, ports 5301–5304, serving build 22 since 21:14. I confirmed the manifests myself: storefront and moments `manifest-e4dd8120`, admin `manifest-38b1cd6f`, booster `manifest-8701ac0f`.
- Sign-ins were fresh, against fresh fixtures.

**Browser and conditions:**
- Chromium 153 headless. The frame and motion runs used the Metal GPU, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", visible, 120–121 frames in 2 s, timeline +1000 ms. That makes this **headless GPU (checks passed)**.
- Viewports: 390 × 844 (Pixel 5 emulation), 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2, plus 767 for X2.
- The 21:55 GPU window was confirmed and then cancelled. My sweep had already finished at 21:47.

**Evidence:** everything is in `r19-evidence/`. Harness failures are kept and labelled. My own checks are in `y-items.mjs`.

## Part 1: re-checks

| Item | Verdict | Evidence |
| --- | --- | --- |
| Y1 · Purchase total placed once | **PASS** | I ran my round-18 frame sampler, armed before the click, on the boost, package, shop and listing reviews. That covered four widths, normal motion, device-reduced and in-app reduce, with 5 opens per review and mode at 768 (60 there). **96 of 96 opens pass.** In every open, the total is present in the first visible frame and its coordinates never change. Translate stays 0 throughout. [Full matrix](r19-evidence/public-frames-t0nH5L/results.jsonl), plus four more 768 runs in `public-frames-*` |
| Y2 · Supplier settings cold-load CLS | **PASS** | Owner and administrator, four widths, 5 cold loads each: **CLS 0.0000 on all 40 loads**. X2 still holds. At 390 and 767 the notice shows and no settings controls are reachable (4 of 4). At 768 and wider, Manage automation opens the editor in place. Nothing was saved. [CLS](r19-evidence/y2-*/results.jsonl) · [X2](r19-evidence/admin-X2-7YlZZo) · [Desktop editor](r19-evidence/supplier-desktop/1440-click.png) |
| Y3 · Shop review focus | **PASS** | Quantity 1.50 at four widths, opened by pointer and by keyboard, closed with Escape and with Close: **16 of 16**. Focus returns to "Review order", with the focus ring when opened by keyboard. [Results](r19-evidence/y3-BhY0jG/results.jsonl) |
| Y4 · Customer list keyboard retry | **PASS** | On `/orders`, `/support` and `/account/wallet`: a 503, then a keyboard "Try again", at four widths. **12 of 12** leave a visible focus ring on the first restored item: the first order link, the first conversation link, and the balance region. Focus never lands on `<body>`. [Results](r19-evidence/y4-loyhns/results.jsonl) |
| Y5 · Line-start "·" at 390 | **PASS** | I checked across text nodes and pseudo-elements on 10 routes. These were the admin and booster earnings lists and records, `/admin/shop/suppliers` and `/booster/account/sessions`. The rest were `/booster/calendar`, `/booster/notifications`, `/account/sessions` and `/admin/account/sessions`. **No line starts with "·"** on any of them. Wrapped lines end with the dot and continue on the next line, which is the `joinSeparators` pattern. [Results](r19-evidence/y5-RBAIsb/results.jsonl) |
| Y6 · One jade primary | **FAIL → Z1 (P3)** | At 768, 1024 and 1440, the article editor, supplier library, both privacy pages, payment policy and admin review each have one jade control or none. So do Availability and eight orders' Request, Quote and Work sections. **One exception:** the in-progress order `3e0d3d09` Work section has two, "Save progress" and "Open the shared chat". Both are visible together at 1440. B's probe used order 208636ff, which has no shared-chat block. The Reject confirm works by keyboard: focus moves into the dialog, "Keep reviewing" is the jade action, Reject is danger-styled, Escape returns focus to Reject, and nothing is written. [Counts](r19-evidence/y6-*/results.jsonl) · [Capture](r19-evidence/y6-3e0d-Open-the-shared-chat.png) |
| Y7 · Article editor labels | **PASS** | At four widths the editor shows "Draft · Saved revision 1" and "Block 1 · Paragraph". The block-type select reads Paragraph, Heading, Quote, and so on. My first regex flagged ordinary sentence text such as "Insert paragraph block" and "Save draft". That run is kept, and the direct read in `y7b.mjs` confirms the labels. [Capture](r19-evidence/y7-editor-1440.png) |
| Y8 · Seller request money style | **PASS** | At four widths, every amount is champagne with tabular numerals: 11 at 390, 768 and 1024, and 16 at 1440. "50% off", "10% of listing price" and "Listing price + 5% buyer commission" stay in body colour. [Results](r19-evidence/y8y9-0MYWEm/results.jsonl) · [Phone](r19-evidence/y8y9-0MYWEm/390-direct.png) |
| Y9 · One return on the seller request | **PASS** | There is one way back at four widths, by direct entry, filtered entry (keyboard from `?tab=requests`), the error state (503) and the recovered state (keyboard retry). It is the breadcrumb "Discounts", linking to `/admin/discounts?tab=requests`. [Captures](r19-evidence/y8y9-0MYWEm) |

## Findings

1. **P3 · Z1, two jade primaries on an in-progress order's Work section.** This is the Y6 row above, reported when it reproduced and logged as Z1.
   - **Fix:** make "Open the shared chat" secondary. It goes to the chat; it isn't the section's main action.
2. **P3 · Supplier status labels use the money colour. This predates round 19 and is not a regression.**
   - **Where:** "Automatic updates on" on `/admin/shop/suppliers` measures `rgb(232, 201, 138)`, which is exactly `--money`.
   - **Cause:** the rule `.supplier-badge, .supplier-price-rule { color: var(--money) }` at `suppliers/suppliers.css:58`, unchanged since d9a067d9 (13 November).
   - **Also affected:** the same class colours "Sandbox delivery" (`shop/supplier-delivery.tsx:275`) and the customer shop's "Sandbox product · simulated delivery" (`shop/detail-intro.tsx:150`).
   - **Why it matters:** D1 keeps champagne for money only.
   - **Fix:** give `.supplier-badge` a neutral or status colour. `.supplier-price-rule` can keep money styling only where it shows an amount.
   - [Measurement](r19-evidence/chk-status.mjs)

## Part 2: whole-product coverage

**Public discovery and purchase.**
- **Route sweep:** 75 of 76 cells pass, across home, Games, the MLBB hub, boosting, configurator, package, shop and item, account market and listing, news, How it works, sign-in, rank edges, the empty shop, slow filters and the filter error.
- **The one failure:** the configurator press-then-read harness race at 768, known from round 18. Rerun alone, all four configurator cells pass. [Rerun](r19-evidence/public-storefront-vgQ5Iw)
- **Reduced motion:** 16 of 16. The signed-out shop link keeps the item's return path at four widths.
- **Signed-in reviews:** Maya reached the actual Review dialog for:
  - custom boost, USD 10.00;
  - package, USD 50.00;
  - account, USD 100.00 + 5.00 = 105.00;
  - shop, USD 2.20, and USD 3.30 at quantity 1.50.

  Each matched its response. Every run stopped before submission.

**Money dialogs.**
- **Wallet receipt:** focus returns to its link in 24 of 24 repeats. The frame runner's 4 "dismissal" misses at 768 and 1024 read focus too early; they also appeared in round 18.
- **Phone goal chooser:** every closing frame keeps "Your goal rank" and the selection.
- **Credit grant:** couldn't be frame-tested this round, because the fresh fixture's grant detail fails client validation. `GET /api/v1/wallet/grants/5eeda409…` returns 200 with `categories: ["Reviewed","Ready",…]`, but `grantSchema` (`wallet/model.ts:75`) allows only shop, accounts and boosting.
  - The receipt therefore shows "The service is unavailable. Please try again." with a working retry.
  - The list row ("USD 10.00 remaining of USD 12.00") comes from the valid wallet read.
  - This is a fixture artefact, not a product change. It held still 12 of 12 on build 21.

[Frames](r19-evidence/logs/frames-money.log) · [Receipt](r19-evidence/logs/receipt.log) · [Grant trace](r19-evidence/grant-net.mjs)

**Customer.**
- **Sweep:** 185 of 189 cells. The 4 misses are the runner's "6 conversations" navigation marker; Maya has 10.
- **Route focus, checked by hand:** Orders, Messages, Wallet, Selling and Overview each focus their h1 at 1440, 768 and 390. [Route focus](r19-evidence/logs/route-focus.log)
- **States:** 9 of 9.
- **Record returns:** 32 of 32.
- **Moments on 5304, headless GPU:** the paid `a211eed5` fill and the completed `f188c5f3` both play at four widths. Neither replays on reload, and 21 of 21 eligibility cells pass.
- [Customer](r19-evidence/logs/ws-customer.log) · [Moments](r19-evidence/workspaces-moments-Vd9dOa)

**Booster.**
- **Sweep:** 117 of 129 cells. The 12 misses are the runner's "reads did not settle" wait and two navigation timeouts, as in round 18.
- **Checked by hand:**
  - the header chip shows USD 89.99 once loaded and doesn't change after, matching the balance response (`available_minor` 8999);
  - Maya's chip shows USD 65.61, matching hers (6561);
  - Orders, Calendar, Earnings, Wallet and Home each focus their h1 at 1440, 768 and 390.
- [Chip](r19-evidence/logs/chip.log)

**Admin.**
- **Routes:** 412 route and interaction events, with zero failures.
- **Settled modules:** 111 views, all clean.
- **Phone editor locks:** pass.

**Cross-portal and accessibility.**
- **Portal samples:** 40, each with a visible "Skip to content" on the first Tab and no page errors.
- **axe:** 16 scans, **0 violations**.
- **Sign-in:** 12 of 12 local flows.
- **Authenticator setup:** one primary at four widths. Cancel now returns focus to "Set up authenticator" straight away. Round 18's note 2 (about 400 ms late) no longer reproduces.
- [Accessibility](r19-evidence/accessibility-GDUVnh/results.jsonl)

**Coins.** The full-tier goal coin turned once in 343 ms at 1024 and 341 ms at 1440, over 22 frames each, with the same liveness checks. [Motion](r19-evidence/motion-dIbR15/events.jsonl)

## Notes (not findings)

1. **Fixture data on seller request 5eed215b doesn't add up.** Buyer pays rises from 35.50 to 64.00 while the listing price falls from 89.99 to 35.50. The page shows the response as sent, so I didn't judge it.
2. **Account listing load-failure copy is unchanged.** It still says "That didn't go through. Try again." for a read failure (round 18, note 3).
3. **Not covered:** natural trackpad scrolling, physical devices and human assistive-technology use, as in earlier rounds.

**AGREE**
