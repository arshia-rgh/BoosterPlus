# Review round brief: BT-06 round 3, BT-07 round 2, BT-08 round 1

This round runs on **build 10.3**, served by the review servers 5301–5303 (fixture 8100) and the moments storefront 5304 (fixture 8101). Sign in again if needed. The implementers' report is `BT-08-B.md` (§1 the round-7 fixes, §4 the checks), with `BT-08-B-notes.md` for BT-08 and A's runs in `BT-08-A.md`.

Build 10 was replaced twice before this round:
- **10.1** fixed a real defect: clicking an order card landed on `/orders/:id.data/progress`. Order links now use section paths (`/orders/:id/progress`), and old `?section=` links still work. The same defect is in the pre-redesign baseline, so production may have it; that is recorded for the owner, not for you.
- **10.2–10.3** fixed the shop list's layout shift.

## 1. BT-06 round 3: the items that failed in round 7

- **Featured card rhythm** (impeccable). Cards own their margins and leading. Measured at 1440: home 165 px, hub 217 px; the difference is the hub's extra detail line and one 8 px gap.
- **Game bar, first Tab** (impeccable). The bar scrolls only its own scroller, and only when it overflows. The first Tab from a fresh load should reach the skip link.
- **`/games` Shop count** (unslop). "10+ items" is in the first HTML.
- **The three items settled after round 6, now built.** Check each is met:
  - no phone strip, and no 52 px gap where it was;
  - the `/games` game name at 24/30 with 120 px rows;
  - the hub thumbnail beside the h1 from 768.

## 2. BT-07 round 2: the items that failed in round 7

- **Stray "· PLAYORA" caption.** A missing or failed article picture removes the whole figure, caption included. A caption shows a separator only when it has both text and a source.
- **Shop and accounts lists shifting on load.** Featured offers and the accounts list's first page come in the first HTML, and ready shop products render outside the skeleton. B measures CLS 0 on 13 routes at 1440, 1280, 1024, 768 and 390.
- **Package ladder at 1024–1280.** D2 needs emblems 84 px apart, which needs about 792 px for the ten-stop track. The package column is 747 px at every desktop width. So the package page now shows the From and To rows, with 56 px emblems, at every width.
  - **Judge:** whether that reads well.
  - **Don't fail:** the ten-stop track no longer appearing on the package page. That track at 79 px apart would break D2.
- **"P" tile for a failed account screenshot.** A failed screenshot counts as no screenshot. The card falls back to the typographic card. The gallery drops the screenshot and renumbers the rest.
- **Account-detail secondary actions.** Refresh, Save and Ask are one group of identical text buttons. Under 430 px of column (phones, and the 1024–1150 desktop column) they stack. At 768 they are one row. At 1440, Refresh and Save share a row and Ask wraps.

## 3. BT-08 round 1: customer workspace, orders, order moments, conversation, sell

Sign in as Maya. Check every BT-08 R item, R-075 to R-081, against `register.md`, the owner answers and the acceptance list in `implementation-plan.md` (BT-08):

- **R-075 `/account`.** Two columns from 1200, with one 1120 px maximum width. Rail blocks (wallet, next session, recent messages) appear only when they have content. "Pay for" rows carry the product name.
- **R-076 `/orders`.** The title is the product, then kind · game · ref in mono. The jade next-action line is kept.
- **R-077 order record** (`…0004`, `…0007`).
  - The h1 is the product title at 32 px, and it changes in place with no shift.
  - One status pill.
  - The ref is in mono, with a named Copy button that announces the copy.
  - No Refresh button and no "Updated …" line.
  - "Latest update" has its From → To chips, the reason, and "By PLAYORA support · 2 h ago" with the absolute time in a tooltip.
  - The customer forecast copy.
- **R-078 / R-079 order moments: use 5304 only.**
  - **Payment:** `/orders/a211eed5-0de7-4000-8000-000000000005/payment`. The "Paid" segment fills over 320 ms on first view, and the amount never moves.
  - **Completed boost:** `/orders/f188c5f3-0de7-4000-8000-000000000007/progress`. Its ladder fills once over 600 ms. It must never draw full and then empty.
  - **Played flag:** it is written only after the region has been at least 50% visible for the whole fill. Load with the track below the fold to check.
  - **Reduced motion:** the fill is instant.
  - **What is gone:** the moment lives in the status card. There is no painting and no separate moment region, and the request moment is retired.
  - **Watching again:** a moment plays once per browser, per hostname, per order. To watch it again, remove the `playora.moment.*` keys on your own host.
  - **Time window:** the completed moment qualifies only until about 17:40 Tehran time today (24 hours after it completed in the fixture). Check it early.
  - **On 5301:** no moment qualifies there, and that is expected.
- **R-080 conversation.** "Show earlier messages" is a quiet centred text button. "Send message" is the only primary action.
- **R-081 sell** (`/sell/new?slug=mobile-legends`).
  - A full page, not a dialog, with the three-step stepper. Steps can be deep-linked.
  - "← Selling" leaves, and asks first when there is unsaved work.
  - Validation focuses the first wrong field, with one message per field. The "N fields need an answer" count shows only at four or more.
  - Numeric inputs are 12ch wide, with no "· 1" after the label.
- **Money.** A's check PASSES: the payment fill plays with its amount in view, and every amount shows 0 changed frames.

## 4. Owner decisions and content items: don't fail these

- **D8:** the check mark just appears when a step fill finishes. It has no motion of its own.
- **D9:** shop and account orders get a plain status change with a still check when they complete. Only boosts get a completion fill.
- **Sell labels** ("Heroes owned", "Skins owned", "Ranked matches played", and sentence-case help) are authored in the MLBB catalog intake. They change through a staff catalog edit, which is recorded for the owner. The old labels still showing is not a code failure. The "· 1", the 12ch inputs and the validation are code, so judge them.
- **Shop and account order titles** stay "Shop purchase" and "Account purchase", because those orders carry no product field.
- **"The goal: Mobile Legends → Mobile Legends"** in Order details is fixture data from the server's shared fields.
- **Warm-load CLS** of 0.001 (0.004 on phones) is the same in build 9, so it predates this work. Cold loads are 0.
- **Timeline wording on 5304** follows the backend action names, so it can differ from 5301. 5304 is closer to production.
- **Booster workspace rails** are BT-09. Only the shared 1120 px maximum width reaches booster pages in this build.

## Where to write

Write `<folder>/review-round-8.md`, with PASS or FAIL for each item. For each FAIL, give the repro, the viewport, a screenshot and the fix. Cover four viewports, keyboard and reduced motion. For motion, use the liveness checks (`environment.md` §6), or headless GPU labelled as such (§10).
