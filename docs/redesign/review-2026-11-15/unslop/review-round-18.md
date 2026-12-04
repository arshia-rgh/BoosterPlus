# Unslop: whole-product review, round 18 (build 21)

Scope, from `implementation/round-brief-18.md`:

- re-checks of X1–X15 (`round-17-fixes.md`);
- a fresh whole-product pass with the round-17 coverage.

My last report is `review-round-17.md` (OBJECT on build 20: supplier settings, discount decision and the paused-order credential prompt).

## How it was checked

- **Servers:**
  - `unslop.localhost`: 5301, 5302 (`/admin`), 5303 and 5304 all answered 200 on build 21, restarted at 18:17 Tehran.
  - I used the same origins for every run, and signed in fresh as maya, owner, admin and booster.
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024, and 390×844 (phone emulation, DPR 2). 767 and 800 were added where a breakpoint mattered.
- **Engines:**
  - **Chromium:** Playwright's bundled Chromium (headless) for layout, focus and CLS.
  - **WebKit:** my own WebKit 26 run for X1.
  - **GPU:** motion, coins and moments ran **headless GPU (checks passed)** on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`. Every run recorded visible, rAF 121–122 in 2 s, `document.timeline` +2,000–2,017 ms and a firing IntersectionObserver.
- **Motion settings:** default, device reduced motion, and the Preferences setting (`playora.motion=reduce`).
- **Slow and failed reads:** held with Playwright request routing on the named read: `/orders/…/cases`, `/site/retention`, `/booster/fulfillment/…/readiness`, `/admin/catalog/games` and the listing and booster list reads. Each delay was confirmed to hit its request.
- **Screenshots:**
  - `screenshots/r18/`, with the sweep's flagged pages in `r18/sweep/` and states in `r18/states/`.
  - The coin script still pointed at round 12's folder, so its four coin captures (`coin-before-run1–3.png`, `coin-after-run1–3.png`) overwrote round 12's files in `screenshots/r12/`. Round 12's numbers in its report are unaffected.

## Part 1: X1–X15

| Item | Verdict | What I observed |
|---|---|---|
| X1 standalone support help | **PASS** | WebKit 26 and Chromium, 1024 and 390, both opening orders (Details first, Attach first). On standalone `/admin/support/e8c451fd…` and the order conversation, 35 of 35 points hit Image limits, and a genuine centre click opened it (`x1-webkit-*.png`). The order conversation was first checked on `208636ff`'s coordination channel. After the 18:29 fixture fix I rechecked it at 19:06 on `fa29eecc`'s default support channel, with the same result. |
| X2 phone supplier settings | **PASS** | Owner and admin at 390 and 767: with every disclosure opened, no Save automation, Pause, Import, Refresh catalog now or markup editor. The only fields left are the list's environment, search and filter controls. At 768 and 1440 all the actions are back, and the owner alone has Pause new live purchases. |
| X3 money figures | **PASS** | All champagne with tabular figures, at 1440 and 390: <ul><li>Maya's wallet USD 65.61, held USD 30.00 and credit USD 10.00;</li><li>refunds USD 12.00 and USD 8.00;</li><li>booster wallet USD 89.99, 48.00 and 34.00;</li><li>booster earnings net figures;</li><li>admin wallet amounts;</li><li>the custom boost Review "Estimate **USD 16.00**", with the label in body text.</li></ul>Sentence amounts ("Paid USD 54.00 from your wallet") stay body colour. |
| X4 leaving Wanted accounts | **PASS** | With the catalog read held, both a pointer click and Enter on Submissions (sidebar at 1440, menu sheet at 390) end on `/admin/submissions`. The only history entry is one push, and Back returns to `/admin/wanted-accounts?game=mobile-legends`. A direct load keeps "Mobile Legends" selected. |
| X5 case-first action | **PASS** | `3cd72184` Overview, Payment and Progress at 390 and 1440, ordinary and with the cases read held 2.5 s. Every banner frame read "Work is paused while we look into your help request. Open Help". No credentials prompt ever appeared, and CLS was 0. |
| X6 money in the dialog | **PASS** | Account purchase review at 390 and 1440 in all three motion settings. USD 100.00, USD 5.00 and USD 105.00 moved **0 px** over 70 sampled frames from the first visible frame. The dialog has no transform, focus goes to "Review your order", and Escape returns focus to Continue. The shop and boost review dialogs also held their amounts still. |
| X7 article preview | **PASS** | No document overflow at 390, 768, 800, 1024 or 1440. The code sample scrolls inside itself (scroll width 766 against 654 at 768) and is reachable by keyboard (`tabindex=0`). |
| X8 phone discount decision | **PASS** | Owner and admin at 390 and 767 get the notice "Editing needs a larger screen…" and the status "Waiting for review", with no Approve or Reject and no fields. At 1440 Approve discount and Reject are there. |
| X9 listing refresh failure | **PASS** | Refresh availability, then a forced 503, at 390 and 1440:<ul><li>focus moves to "Try account again";</li><li>the error and Retry sit in view (390: y 285 and 337), both hit-test to themselves;</li><li>no price or buy action shows while it has failed.</li></ul>Retry by Enter restores the listing and price and returns focus to Refresh. |
| X10 booster readiness | **PASS** | `3cd72184` (Resume work) and `a211eed5` (Start work) at 390, four loads each: CLS 0. With the readiness or work read held 1.5 s, 0.0027 and 0.0031. |
| X11 privacy controls | **PASS** | `/privacy`, four widths, ordinary and with `/site/retention` held 1.5 s: CLS 0 in all 32 loads. |
| X12 booster list retry | **PASS** | `/booster/orders` and `/booster/earnings` with a 503 at 390 and 1440 show a "Try again" button. Enter on it reloads the list (4 rows) on the same page and puts focus on the first row. |
| X13 record returns | **PASS** | Listing, booster pay, news, product, discount and submission records have one return to their list. Two other cases go to different places by design:<ul><li>The seller request has "Discounts" (crumb) plus "← Seller requests", which goes to the requests tab.</li><li>Booster pay's "All booster pay for this order" is a filtered list.</li></ul>The support thread's "All conversations" is the inbox pane's own control at 1440, not a second return. |
| X14 stale rank error | **PASS** | At 1440, 1024 and 768: after an equal Epic V climb, raising the current rank to Legend V makes the message read "Your goal must be above **Legend V**", with the repair "Set goal to Legend IV". A valid goal (Mythic) then continues to the next step. |
| X15 phone goal sheet | **PASS** | At 390, default and device reduced motion: until it closes, every frame of the closing sheet reads "Your goal rank" with Mythic checked. Focus returns to "To Mythic ★0". |

## Part 2: the whole-product pass

### Coverage

- **Route sweep:** 123 routes × 4 widths = **492 cold loads**, each in a fresh context.
  - **Public:** home, `/games`, hub, boosting list, configurator, package, shop and two items, accounts and listing, news and article, How it works, sign-in, terms and contact.
  - **Customer:** account, orders and all 16 order records plus delivery, payment and help sections; wallet, settings, security, preferences, sessions, privacy, sell and three submissions, reviews and two records, support and two threads, notifications, favorites and availability.
  - **Moments origin:** three records on 5304.
  - **Admin:** every rail module (27), five finance views and twelve records.
  - **Booster:** Today, orders and four assignments, calendar, wallet, earnings and two records, notifications, account pages and preferences.

  **Result:** 0 sideways scroll, 0 CLS over 0.01, 0 broken images, 0 raw keys, `undefined` or `NaN`, 0 console errors, and exactly one h1 on every page.
- **States:** empty and error scenarios at 390 and 1440 on 19 customer, admin and booster pages, 76 cells. Every page kept its h1, showed a plain message (with Try again on errors), had no overflow and showed no money. "Reports" reads nothing until Apply, so its error scenario correctly shows the form.
- **Purchase flows:**
  - **Shop:** Maya, at 390 and 1440, on both items. Fractional quantity 0.5 with Player ID and Server filled; the quote POST and the review dialog agree.

    | Item | Quote response | Review dialog |
    |---|---|---|
    | 55 Diamonds · Global | `amount_minor` 110, quantity 0.5, matching product and release | USD 1.10, champagne, tabular |
    | 1412 Diamonds · Global | 2199 | USD 21.99 |

  - **Custom boost:** through "Review your boost request" at 390 and 1440.
  - **Account:** through "Review your order", as X6.
- **Sign-out:** all three apps were already checked in round 15. I didn't re-run it here beyond the signed-out sweep pages.
- **Coins and moments, headless GPU (checks passed):**
  - **Coin turn:** the configurator at 1440 DPR 2, Epic → Legend, then goal to Mythic, three runs.
    - One goal turn of **343.0–344.0 ms** on its own clock, 22 frames.
    - The unchanged coin made **0** copies during the turn.
    - Largest gap 18 ms, 0 frames without the medallion, 0 draws at rest over 2 s.
  - **Tiers:** home shows 2 canvases at 1440 and 1024 and none at 768 or 390. Device and Preferences reduce give 0 canvases and 0 running animations at every width.
  - **Payment moment** (`…0005/payment`):
    - At 390 it doesn't play under the tab bar for 2.5 s.
    - Mid-screen it plays and writes one flag.
    - At 1440 it plays on load.
    - With both reduce settings the flag is written at once, with no motion.
  - **Completed moment** (`…0007/progress`): `data-moment="completed"` and one flag, with no second write after reload, at 1440 and 390.
  - **Ineligible control** (`…0004`): no moment and no flag.

### New findings

#### N1 (P3): long titles and meta lines start phone lines with "·" again

- **Repro:** at 390, the K1 rule (no "·" at a line start) is broken on surfaces that now carry the longer package names (M5) and on meta lines that were never run through `joinSeparators`:

  | Route | Text | Breaks as |
  |---|---|---|
  | `/booster/earnings` and both earnings records | "Mythic to Honor · 25-star climb · account play · Mobile Legends" | "… 25-star climb" / "· account play · Mobile Legends" (`sweep/390-5303-_booster_earnings.png`) |
  | `/admin/finance/booster-earnings` and its record | same title | same break |
  | `/account/sessions` and `/booster/account/sessions` | "Last active 24 Nov, 18:29 · Started 23 Nov, 12:29 · Expires 24 Dec, 18:29" | a line starts with "·" |
  | `/booster/calendar` | "Sun 22 Nov, 14:52–Sat 28 Nov, 08:02 · Asia/Jakarta" | a line starts with "·" |
  | `/booster/notifications` | "Maya Lestari sent a message · Order 208636ff" | a line starts with "·" |
  | `/admin/shop/suppliers` | a product row, "Mobile Legends: Bang Bang · Diamonds · Indonesia" | a line starts with "·" |

- **Fix:** route these strings through the shared `joinSeparators` (a no-break space before every " · "), as order titles already are. The booster earnings title is built from `service_name` plus the game, so join the game part the same way.

#### N2 (P3): jade fills on repeated row actions and destructive actions

The single-primary rule (L8, S3) holds on the screens it was applied to. Several other screens still fill every action jade:

| Screen | Jade fills |
|---|---|
| Admin article editor (`/admin/news/5eed8606…`, ≥ 768) | each block has five: "Insert … before", "Insert … after", "Move up", "Move down" and **"Remove block 1"** (destructive). The page has 28 (`jade-news-blocks-1440.png`). |
| `/admin/shop/suppliers` (≥ 768) | "Manage automation" and "Refresh catalog now" on every supplier card, 30 fills |
| Customer `/availability` | a jade "Stop emails for …" or "Reactivate emails for …" on every alert card (`jade-availability-1440.png`) |
| Customer `/privacy` | "Download selected category" plus three jade "Cancel deletion request" |
| Admin `/admin/privacy` | four jade "Recheck holds and retention" |
| Admin review record (≥ 768) | "Publish customer review" and **"Reject customer review"** both jade. That's the same destructive-as-primary pattern L8 and S3 fixed elsewhere. |
| Admin order Work section | "See activity", "Save progress", "Calculate delivery forecast" and "Change booster" |
| Admin order Quote section | "Message customer", "Add quote line" and "Preview quote" |
| Admin payment policy | "Save policy draft" and "Preview saved payment policy" |
| Customer quoted order `869e825c` | "Review price" (banner) and "Accept quote" (section), on the record's money decision |

- **Fix:**
  - Row and list actions go secondary or quiet: block insert and move, Manage automation, Refresh catalog now, Stop or Reactivate emails, Cancel deletion request, Recheck holds.
  - Destructive actions get the `destructive` variant: Remove block, Reject customer review (behind its confirm, as L8).
  - Each view keeps one fill for its real next step: Save draft, Save progress, Publish, Accept quote.

#### N3 (P3): raw lower-case keys in the article editor

- **Where:** `/admin/news/5eed8606…` at 1440. The meta line reads "**draft** · Saved revision 1". The block legends read "Block 1 · **paragraph**", "Block 2 · **heading**", and the "New block type" select shows "paragraph".
- **Why:** these are the API's state and type keys, shown as written. Everywhere else, states and kinds read in sentence case ("Draft", "Awaiting review").
- **Fix:** label them "Draft", "Paragraph" and "Heading".

### Notes (not FAILs)

- **`/availability`:** has an h1 "Package alerts" and, straight under it, an h2 "Your availability alerts" that says the same thing. Keep one.
- **Article editor:** "Save draft" and "Move block 1 up" (first block) render as a dimmed jade when unavailable. That reads like a pressed state; an outline or quiet disabled style would read as unavailable.
- **Package page:** "Continue" in the summary and "Review order" in the sticky bar both fill jade on all widths. "Continue" ×2 on the account listing at 768 and 390 is the in-page button plus the phone bar for the same action, which is fine. On the package page the two labels differ for the same step; one label would read better.
- **Fixture (resolved):** before 18:29, admin order "Messages & proof" without `channel=coordination` showed "Conversation access is unavailable".
  - The cause was the fixture: it had no handler for `POST /api/v1/admin/conversations`, so the follow-up read returned 404.
  - The coordinator fixed it and restarted fixture 8100 at 18:29.
  - At 19:06 I rechecked `fa29eecc`, `208636ff` and `a211eed5` on the default, support and coordination channels. All nine load the conversation with Attach image, and none of the earlier failure counts.
- **Overlap with threejs's quiet GPU window (18:40–18:59):** the coordinator's pause request reached this session only after the window had closed, so I didn't honour it.
  - According to the file timestamps, my state checks, shop flow and route sweep ran from about 18:40 to 18:59: the sweep finished at 18:59:47.
  - Those runs were headless CPU layout checks (no GPU timing). Their layout and CLS results are deterministic and I keep them.
  - **Threejs's timing measurements in that window may have shared the machine with them.**
  - My own GPU timing (coins 19:01–19:03, moments about 19:04) ran after the window, alone.

## Verdict

All fifteen re-checks (X1–X15) pass on build 21, including the three round-17 P2s that made me object. The whole-product pass found nothing at P0–P2:

- no overflow, load shift, false state, money motion or focus loss;
- money from real data in champagne, not moving;
- keyboard and both reduced-motion settings behave;
- the coins and moments behave on the real GPU.

The three new findings (N1, N2, N3) are P3 polish and don't block.

**AGREE**
