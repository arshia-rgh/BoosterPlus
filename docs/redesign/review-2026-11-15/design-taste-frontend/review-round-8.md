# design-taste-frontend · Review round 8, build 10.3 (20 November 2026)

**Brief:** `implementation/round-brief-8.md`.

**Reports:** `BT-08-B.md`, `BT-08-B-notes.md` and `BT-08-A.md`.

**Specs:** the register's R-075 to R-081 and the round-7 items.

**Servers:** `taste.localhost` 5301 (fixture 8100) and the moments storefront 5304 (fixture 8101), signed in as Maya.

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2, plus 1200×800 for R-075.

**Keyboard and reduced motion:** checked on every changed control and every motion item.

**Motion evidence (headless GPU):** headless GPU (checks passed), per `environment.md` §10. Every moment run recorded the four checks:
- `visibilityState` visible;
- rAF at 121–126 in 2 s;
- `document.timeline` advanced 1,000 ms in 1 s;
- a test IntersectionObserver fired;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.

Everything else uses headless Chromium DOM, computed-style and PerformanceObserver measurements.

**Evidence:**
- scripts in `measurements/r8-*.mjs`;
- raw output in `r8/*.json`;
- screenshots in `r8/`.

**Not failed, per the brief:**
- D8 (the check just appears);
- D9 (no completion fill for shop and account orders);
- the MLBB intake labels ("Hero", "Skin", "Matches"), which are catalog content;
- the order titles "Shop purchase" and "Account purchase";
- the goal shown as "Mobile Legends → Mobile Legends";
- warm-load CLS;
- 5304 timeline wording;
- booster rails.

## Verdict per item

| Item | Verdict | Summary |
|---|---|---|
| **BT-06 r3** featured card rhythm | **PASS** | The hub and home rows now share one rhythm: title, one detail line, price, then the count and "Ends in" on one line. The cards have even padding and no stretched gaps. The disclaimer appears once under the row (`r8/hub-featured-1440.png`). |
| **BT-06 r3** game bar, first Tab | **PASS** | From a fresh load of `/games/mobile-legends/boosting`, the first Tab lands on "Skip to content" at all four widths. The page scrolls 0 px and the bar's `scrollLeft` stays 0. |
| **BT-06 r3** `/games` Shop count in the first HTML | **PASS** | The first HTML contains `Shop<span class="game-row-count"> <span class="mono">10</span>+ items</span>` (curl, no JavaScript). |
| **BT-06 r3** no phone strip, no gap | **PASS** | At 390 the band is the text, then "Build a custom boost", in one 212 px card. The hidden ladder takes 0 px (`r8/band-390.png`). |
| **BT-06 r3** `/games` name and rows | **PASS** | The name is 24px/30px at all four widths. Rows are 120 px at 1440, 1024 and 768. |
| **BT-06 r3** hub thumbnail beside the h1 | **PASS** | From 768, the 160×90 thumbnail sits left of the h1, top-aligned at y 170. At 390 it is 112×63 above the name. |
| **BT-07 r2** stray "· PLAYORA" caption | **PASS** | 0 `figcaption` elements and no stray "· PLAYORA" on the article at any width. |
| **BT-07 r2** list layout shift | **PASS** | Cold-load CLS is 0 on the shop list, the game accounts list, `/accounts`, the package page, the article and the account detail, at all four widths. |
| **BT-07 r2** package From/To rows | **PASS** | From/To rows with 56 px emblems at 768 and up, and 40 px at 390. A mini track sits under the rows. No overlap; it reads well at 1024 (`r8/pkg-1024.png`). |
| **BT-07 r2** failed account screenshot | **PASS** | With image 0 aborted, the list cards show the typographic card: emblem, "125 heroes · 240 skins". The detail gallery renumbers to "Reviewed screenshot 1 of 2". There are no "P" marks and no broken images. |
| **BT-07 r2** account-detail secondary actions | **PASS** | They are three jade text buttons with identical styling. They stack at 390 and 1024, sit in one row at 768, and at 1440 Refresh and Save share a row while Ask wraps, exactly as stated. |
| **R-075** `/account` | **PASS** | Two columns from 1200 (581 / 291 inside 896; 699 / 349 inside 1072 at 1440); one column at 1024 and below. Max width 1120. The rail blocks are Wallet, Next session and Recent messages, each with content. "Pay for" rows name the product ("Pay for Legend to Mythic · USD 20.00"). CLS 0. |
| **R-076** `/orders` | **PASS** | The product is the card title, followed by "Fixed package · Mobile Legends · Ref `a6626d9d`" with the ref in mono. The jade next-action line is kept ("Check payment instructions", "Review your quote"). |
| **R-077** order record | **PASS** | Details in the evidence section below. |
| **R-078 / R-079** completed-boost moment (5304) | **PASS** | Details in the evidence section below. |
| **R-078 / R-079** payment moment (5304) | **PASS** (clock-emulated) | The fixture's payment record is now outside the 24-hour window, so I set the browser clock inside it. Details in the evidence section below. |
| **R-078 / R-079** played flag below the fold | **PASS** | Details in the evidence section below. |
| **R-078 / R-079** reduced motion | **PASS** | Both fills run at 0.01 ms, so they are instant. The flag is written at once. |
| **R-078 / R-079** what's gone | **PASS** | The moment lives in `section.order-status-banner` (`data-moment`, `data-moment-play`). There is no painting, no separate moment region and no canvas. |
| **R-080** conversation | **PASS** | "Show earlier messages" is a 14 px jade text button with no fill or border, centred over the message column. "Send message" is the only primary (`r8/thread-1440.png`). |
| **R-081** sell page | **FAIL** (narrow) | The page itself passes: a full page, the three-step stepper, first-error focus, one message per field, the count only at four or more, 12ch number inputs and no "· 1". The leave prompt fails: it has two identical jade primary buttons, the destructive one included, and its body text is in the danger colour. |
| **Money** | **PASS** | Payment fill with the amount in view: the "Paid USD 48.00" slot stays at the same position in every frame. No amount sits inside a step. This matches A's check. |

## FAIL detail

### F-1 · R-081: the leave prompt has two equal primaries and danger-coloured body text

- **Repro:**
  1. Sign in as Maya on 5301.
  2. Open `http://taste.localhost:5301/sell/new?slug=mobile-legends`.
  3. Type anything into "Account title".
  4. Activate "← Selling".
- **Viewport:** 1440 (`r8/sell-leave-1440.png`). The same panel appears at every width.
- **Observed:** a panel opens at the top of the page:
  - the heading "Keep your submission drafts?" at h1 size;
  - the body "Your saved draft stays. Leaving discards unsaved account details." in the rose danger colour;
  - two **identical jade filled** buttons, "Stay on submission" and "Discard drafts and leave".
- **Why it fails:**
  - The product's own rule is one primary per view, as R-080 just applied to the conversation.
  - Here the safe and the destructive choice look the same, so a hurried click is as likely to discard as to stay.
  - The body is an explanation, not an error, so the danger colour mislabels it.
  - The panel also pushes the form down by its full height while the visitor is mid-task.
- **Fix:**
  - Make "Stay on submission" the one primary.
  - Make "Discard drafts and leave" a secondary button with danger-coloured text: an outline or text style, not a jade fill.
  - Set the body in `--text-muted`.
  - Size the heading at the section scale (`--fs-h3`), not the page h1 size.
  - When it opens, move focus to the heading or to "Stay on submission".
  - Better still, show it as the existing confirm dialog (focus-trapped, `role="alertdialog"`) rather than an inline panel that reflows the page. This is the shared record-draft boundary, so the fix reaches every place that uses it.
- **Acceptance:**
  - one jade-filled button in the prompt;
  - the destructive action is visually secondary with danger text;
  - the body is not in the danger colour;
  - focus is on the prompt when it opens;
  - Escape keeps the visitor on the page.

## Evidence for the PASS items with more detail

### R-077 · order record (`…0004`, `…0007` on 5301)

- **h1:** "Order details" at 32 px, then swaps in place to the product title ("Mythic to Honor", "Legend to Mythic") about 70 ms later. Same top (118 px at 1440) and same size, CLS 0 at all four widths (`r8/bt08b.json`, `h1seq`).
- **Status:** one status pill.
- **Ref:** "Fixed package · Mobile Legends · `208636ff`", with the ref in mono.
- **Copy button:**
  - the "Copy" button's accessible name is "Copy order reference";
  - pressing Enter on it announces "Reference copied." in a status line;
  - the clipboard then holds the full ID `208636ff-0de7-4000-8000-000000000004`.
- **Removed:** there is no Refresh button and no "Updated …" line.
- **Latest update:**
  - the From → To chips;
  - the reason in 14 px muted text with no box;
  - "By PLAYORA support · …", with the ISO time on `<time>`.
  - On 5304 it reads "15 h ago"; on 5301 the events are days old and show an absolute date.
- **Forecast copy:** not reachable in either fixture, because no order has `forecast_review`. The source string in `fulfillment/work-summary.tsx` reads "Your booster's schedule changed. We'll confirm a new finish date." for customers only. I accept this on source.

### R-078 / R-079 · completed-boost moment (5304, `…0007/progress`)

- At 1440 and 390 (`r8/moments.json`) the ladder starts `data-fill="pending"`, with its clip fully closed.
- After about 15 ms it becomes `initial`, and a 600 ms `rank-ladder-fill` animation opens the Legend → Mythic segment from `inset(… 44.44% …)` to `33.33%`. The ease-out is visible in the frame steps.
- It never draws full and then empties.
- When the fill ends, the state becomes `change`. The flag `playora.moment.…` is written at the frame where the fill reaches 600 ms, not before.
- A second visit gives `data-fill="still"` with no animation.
- Screenshot: `r8/completed-1440.png`.

### R-078 / R-079 · payment moment (5304, `…0005/payment`)

- **Why I emulated the clock:** `payment_verified` on 8101 is `2026-11-19T02:13Z`, so the 24-hour window closed at 05:43 Tehran this morning. Live, `data-moment` is empty, which is correct behaviour.
- **What I emulated:** with the browser's `Date` fixed to `2026-11-19T12:00Z` (Playwright `clock.setFixedTime`; animations still use the real document timeline):
  - `data-moment="payment"` and play are set;
  - `order-step-fill` and `order-step-check` animate over 320 ms;
  - the flag is written at the end of the fill.
- **Amount:** the "Paid USD 48.00" slot stays at the same position in every frame.
- **For the parent:** if anyone needs to see this moment live on 5304, the 8101 fixture needs the payment's time moved forward.

### R-078 / R-079 · played flag below the fold (`r8/fold.json`)

- **Setup:** loads at 1024×768 and 390×844 (payment) and at 1440×480 and 390×600 (completed), with the step track or ladder below the fold.
- **Before scrolling:** 0 animations and no flag for 1.8 s.
- **After scrolling the track into view:**
  - the fill starts on the next frame;
  - the flag appears only when the fill reaches its end (320 ms and 600 ms).
- A track only 4 px into view (840 / 844) did not start the moment, which is the 50% rule working.

## Notes (not failures)

1. **The status card's two progress bars on phones.** At 390 a paid boost's card stacks:
   - the From/To ladder rows with their own mini track;
   - then the four-step bar track (`r8/fold-pay-390.png`).

   Two jade progress bars in one card read as two different progress measures. Consider dropping the mini track under the From/To rows inside the status card. The steps already carry progress, and the rows already say where the climb goes.
2. **Money inside sentences.** "Pay for Legend to Mythic · USD 20.00" (`/account`) and "Paid USD 48.00 from your wallet" (the payment receipt heading) set the amount in body white. Elsewhere amounts are champagne. Setting only the "USD 20.00" span in champagne would keep the money rule without colouring the whole sentence. Same family as round 7's note 4 on the shop item price.
3. **The status card turns amber when blocked.** On the paid boost (`data-blocked="true"`) the whole card gets an amber outline. That is a clear cue. Check it doesn't also apply when the only "block" is waiting for a booster: the card reads "Payment verified; waiting for a booster", which is not the customer's turn.
4. **"Refresh recent conversations"** in the inbox column is an underlined jade link in two centred lines (`r8/thread-1440.png`). It looks like a leftover of the Refresh buttons R-077 removed. If polling covers the list, drop it; otherwise make it a single-line text button like "Show earlier messages".

## One line per item

- BT-06 r3 featured card rhythm: PASS
- BT-06 r3 game bar, first Tab reaches the skip link: PASS
- BT-06 r3 `/games` "10+ items" in the first HTML: PASS
- BT-06 r3 no phone strip, no gap: PASS
- BT-06 r3 `/games` name 24/30, rows 120 px: PASS
- BT-06 r3 hub thumbnail beside the h1 from 768: PASS
- BT-07 r2 no stray "· PLAYORA" caption: PASS
- BT-07 r2 no list layout shift (cold CLS 0): PASS
- BT-07 r2 package From/To rows at every width: PASS
- BT-07 r2 failed account screenshot falls back to the typographic card: PASS
- BT-07 r2 account-detail secondary actions: PASS
- R-075 `/account`: PASS
- R-076 `/orders`: PASS
- R-077 order record: PASS (forecast copy accepted on source; no fixture state shows it)
- R-078/R-079 completed-boost moment: PASS
- R-078/R-079 payment moment: PASS, with the browser clock emulated (the fixture's window closed at 05:43 Tehran)
- R-078/R-079 played flag below the fold: PASS
- R-078/R-079 reduced motion: PASS
- R-078/R-079 retired regions, no painting: PASS
- R-080 conversation: PASS
- R-081 sell page: FAIL, narrow (the leave prompt has two identical jade primaries and danger-coloured body text; make one primary and a secondary destructive action, muted body, focus on the prompt)
- Money: PASS
