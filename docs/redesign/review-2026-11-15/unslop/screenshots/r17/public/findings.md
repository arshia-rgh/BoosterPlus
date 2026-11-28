# Build 20 public storefront and purchase review

The reviewer used Chromium 153.0.8010.12 against the local Unslop fixture. Each recorded case began in a fresh browser context. The public route and state measurements used 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024, and 390 × 844 touch emulation at DPR 2. The 12 main interaction flows ran in normal motion, system reduced motion and the application's saved reduced-motion setting.

| Selection | Completed | Observed result |
|---|---:|---|
| Public and sign-in routes | 132 | 33 destinations or redirect variants per width. Exactly one page heading on each. The selected rows had zero document overflow, broken rendered images or uncaught page errors. The missing URL showed recovery navigation. Both boosting redirects returned 301 and the old listing URL redirected to the game-scoped record. |
| Public interactions | 144 | 12 flows × four widths × three motion settings. Enter followed the actual directory, hub, boosting, shop, accounts and news links. Home carried the selected endpoints into the configurator. Invalid rank goals kept the user in the form. Valid ranks produced the fixture estimate. Neither reduction mode showed ready medallions. |
| Email-code sign-in | 16 | Maya, owner, administrator and booster authenticated on the real local entry forms at each width. Staff completed the authenticator challenge. The records include challenge focus and the resulting fixture identity. |
| Representative fixture states | 20 | Rich support inbox → conversation, new customer's empty inbox, delayed pending → content, failed inbox → Retry → content, and shop's genuine empty product grid after applying region and category filters. |
| Rank edge cases | 4 | Six states per width across empty, equal, lower, same-family, stars-only and long climbs. Epic V to Epic I shared one labelled emblem with separate rings and five division ticks. Mythic 5 to 20 filled 62.5% of the 4 px desktop bar. Phone showed separate From and To rows, a 5 × 2 grid of rank names, 44 px minimum controls, Escape dismissal and focus return. |
| Pre-submission purchase reviews | 12 | Each width reached three fully loaded dialogs with a focused heading and unchecked consent. The fresh custom estimate was USD 10.00, the package was USD 18.00 and the account showed USD 100.00 plus USD 5.00 for USD 105.00. Escape closed each dialog. |
| Additional homepage checks | 4 | Keyboard menu, main destination, FAQ and featured offers. All three prices matched rich-fixture amounts, including original and discounted amounts when supplied. |

The [case index](evidence-index.csv) identifies the JSONL file and line for each of these 332 successful checks. The [prepared route matrix](coverage.md) lists destinations and register references. Original failed attempts remain in their own directories. A narrower repeat corrected each harness assumption, including focus on a checked native radio, fractional dimensions, a changing loading label, counting highlight links inside the empty product result, settling the purchase panels and waiting for fixture responses under concurrency.

## Appearance, keyboard and money

I inspected all four [desktop](public-1440.jpg), [small desktop](public-1024.jpg), [tablet](public-768.jpg) and [phone](public-390.jpg) contact sheets. The [purchase](purchase-dialogs.jpg), [home](home-details.jpg), [rank](rank-edge-states.jpg), [sign-in](signins.jpg) and [support and policy](utility-and-support.jpg) sheets show selected interaction states. The purchase dialogs keep the amount, payment or quote action and consent readable. The 390 px phone uses separate endpoint buttons in place of the wide rank stage, and the rank chooser returns focus to the originating row.

An early nine-frame sample saw ten offscreen price or summary rectangles change viewport position in four interaction cells. The [two-second frame traces](flows-geometry/records.jsonl) distinguish those changes from amount animation. On the hub, the price and its card moved together during page arrival, keeping a constant internal offset of 88.7 px on tablet and 84.7 px on phone. During Goal → Details the app reset scroll from 535 to 0. The summary followed the new page layout, and the visible sticky estimate stayed at y=991.2. The recorded price text did not change in these transitions. The trace found zero active animations on the price and its ancestor chain and no transform on the amount. The [settled purchase rows](purchase-settled/records.jsonl) retain the actual amount, next action, consent and dialog focus.

## Directory → hub footer measurement

A [controlled comparison](hub-layout-first/records.jsonl) measured three fresh direct hub loads and three keyboard navigations per width at 768 and 390 under device reduction. All six direct loads recorded zero CLS. On all six navigations, the Games footer remained at y=794.6 or 669.6 until the Mobile Legends heading replaced the Games heading. The longer hub put the footer below the viewport. The observer reported that replacement 14–29 ms after the heading change, with a raw shift of 0.223633 at 768 and 0.206161 at 390. Two of three tablet replacements occurred outside Chromium’s recent-input window and counted in its document-level metric. All three phone replacements and one tablet replacement were excluded as recent input. There were no subsequent shifts in these six traces. The separate price traces captured smaller service-content shifts of 0.000457 at 768 and 0.002656 at 390 on the newly loaded hub.

The large event belongs to the requested page change. The source footer stayed still while waiting, and the destination did not move by that magnitude after its heading rendered. I found no reading disruption or animated amount that warrants a public-surface objection. The raw document-level high value remains in the record.

## Fixture and device limits

For quantity 2 of the 55 Diamonds SKU the review fixture returned an HTTP 200 quote for a different product and release, with quantity “Standard.” The UI correctly displayed “We couldn’t check the price. Try again.” The listed unit price matched USD 1.10. This fixture cannot confirm a successful SKU checkout preview. The shop fixture also expects a different text-search parameter from the documented API. The category and region controls produced the real empty grid. The new support persona and the failed, delayed and recovered responses supplied independent fixture states.

The browser captured emulated input and rendered output. No real order, reservation or payment was issued. This review provides no physical-device, human assistive-technology or dedicated foreground GPU timing evidence.

## Supplemental shop preview

The [raw quote sweep](sku-first/all-products.json) covered all 12 available products at their published minimum quantity. Every HTTP 200 response mismatched the requested product ID, release ID and quantity. The [original 55 Diamonds browser check](sku-first/records.jsonl) also found mutually inconsistent discount, original and final amounts. It displayed price recovery.

For **50 Diamonds · Indonesia**, the published supplier variant explicitly prices the minimum quantity of 0.5 at USD 1.05. The raw quote contained no discount or original-price fields. A browser-local response correction allowed the actual purchase dialog to render. The four corrected responses each changed exactly five fields.

| Quote field | Raw value | Browser-only value | Source |
|---|---|---|---|
| `product_id` | `5eed9a4d-4014-400a-8128-4bc54c999796` | `00000000-0000-4000-8000-000000000102` | The product loaded by the page and selected quote URL. |
| `release_id` | `5eed7655-348e-40e1-8372-d5258fe158cb` | `5eed8512-8d61-43a3-8cd3-e6fc54482ef9` | The published SKU and the browser's own quote request. |
| `quantity` | `Mobile Legends` | `0.5` | The entered quantity, also the supplier's published minimum. |
| `amount_minor` | `3550` | `105` | The enabled supplier variant's published minimum price in USD minor units. |
| `testing` | `false` | `true` | The published supplier definition's testing flag. |

The native review headed “Review your order” took focus at all four widths. It displayed quantity 0.5, masked Player ID, Europe, a USD 1.05 total, unchecked consent and “Continue to payment.” The reviewer dismissed it with Escape. The original fixture supplied the expiry, which produced a long synthetic countdown. Across these four contexts, the only POST was the quote request.

These four cases establish frontend presentation with a browser-adapted response. The 332-case index retains its original counts and the unadapted supplier-quote limitation. [Raw and adapted fields, focused heading, terms, amount and requests](sku-settled/records.jsonl) · [1440](sku-settled/1440.jpg) · [1024](sku-settled/1024.jpg) · [768](sku-settled/768.jpg) · [390](sku-settled/390.jpg)
