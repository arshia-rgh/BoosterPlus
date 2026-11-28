# Unslop: implementation review, round 8 (build 10.3)

Scope, from `implementation/round-brief-8.md`:

- BT-06 round 3;
- BT-07 round 2;
- BT-08 round 1: workspace, orders, order moments, conversation and sell.

## How it was checked

- **Browser:** Playwright Chromium, labelled **headless GPU (checks passed)**.
- **Servers:** `unslop.localhost` 5301 (fixture 8100) and 5304 for moments (fixture 8101).
- **Viewports:**
  - d: 1440×900, plus 1280, 1200 and 1100 where a breakpoint mattered;
  - l: 1024×768;
  - t: 768×1024, mobile UA;
  - m: 390×844.
- **Fixtures:** signed in as maya for BT-08, and as `new` for the empty workspace.
- **Moments:** each run used a fresh browser context, so no `playora.moment.*` key was set beforehand.
- **Reduced motion:** run at 1440.
- **Screenshots:** in `screenshots/r8/`.

## Results

| Item | Verdict |
|---|---|
| BT-06 featured card rhythm | PASS |
| BT-06 game bar, first Tab | PASS |
| BT-06 `/games` Shop count in the first HTML | PASS |
| BT-06 settled items: no phone strip or gap, 24/30 name with 120 px rows, hub thumbnail beside the h1 | PASS |
| BT-07 stray "· PLAYORA" caption | PASS (not reproducible on this fixture) |
| BT-07 shop and accounts lists, CLS on load | PASS |
| BT-07 package From/To rows | PASS (one note) |
| BT-07 failed account screenshot falls back | PASS |
| **BT-07 account-detail secondary actions** | **FAIL 1** |
| BT-08 R-075 `/account` | PASS |
| BT-08 R-076 `/orders` | PASS (one note) |
| **BT-08 R-077 order record** | **FAIL 2** (two parts) |
| BT-08 R-078 played flag | PASS |
| BT-08 R-079 completed-boost moment | PASS |
| BT-08 R-079 payment moment | **Not verifiable live** (the fixture's window closed before this round) |
| BT-08 R-080 conversation | PASS |
| **BT-08 R-081 sell: leave confirmation** | **FAIL 3** |
| BT-08 R-081 sell: page, stepper, validation, 12ch inputs, no "· 1" | PASS |
| Money (A's check) | PASS |

Money did not move in any case:
- the order record's amounts are static;
- the moment fills animate only the ladder's `clip-path`;
- no price element moves.

## BT-08 moments (checked first, on 5304)

### Completed boost, `…0007/progress`: PASS

| Check | Result |
|---|---|
| Start | The ladder starts at `data-fill="pending"`, with its fill clipped to the Legend → Mythic segment at zero width (`inset(0 44.44% 0 55.56%)`). It never draws full first. |
| The fill | Within the 1440×900 frame it grows to `inset(0 33.33% 0 55.56%)` in about 600 ms with the ease-out curve. The `rank-ladder-first-fill` animation runs 600 ms. |
| Other widths | 1024, 768 and 390 show the same 600 ms animation; at 390 it plays on the From / To rows' mini track. |
| Check mark | `order-moment-check` uses `step-end`, so the check appears when the fill ends with no motion of its own (D8). |
| Reduced motion | The fill is instant. |
| Screenshot | `r8/moment-completed-d.png` |

### R-078, the played flag: PASS

- **Below the fold** (1440×420, ladder at y = 637 on load):
  - the card stays at `data-moment="completed"` and `pending` with no fill until scrolled into view;
  - then it gets `data-moment-seen`, fills over about 600 ms, and only then writes `playora.moment.*`.
- **Scrolled away mid-fill** (about 200 ms into the fill): no flag is written, and a reload plays the moment again.
- **Reduced motion:** the flag is written as soon as the card is in view, because there is no fill to watch.

### Payment moment, `…0005/payment`: not verifiable live

- **What I saw:** at 09:08 Tehran (05:39 UTC) the card had no `data-moment` and the "Paid" segment was static. No flag was written.
- **Why:** the fixture's `payment_verified` event for `…0005` is at `2026-11-19T02:13Z`, so its 24-hour window closed at 05:43 Tehran this morning, before this round started.
- **What is not affected:** only the completed moment still qualified, as the brief warned.
- **Evidence instead:**
  - A's `b10-money3` run shows the 320 ms fill playing with "Paid USD 48.00 from your wallet" in view and 0 changed frames;
  - the CSS uses `order-moment-fill` over `--dur-value` with a `step-end` check.
- **Recheck:** if the parent wants it seen live, a fixture with a fresh `payment_verified` time is needed.

## BT-06 round 3

| Item | Result |
|---|---|
| **Featured card rhythm** | Every card in a row has one height: home 165 px, hub 217 px at 1440 and 1024; home 139, hub 169 at 768; home 131, hub 161 at 390. The hub difference is its detail line, as stated. |
| **First Tab** | On a fresh hub load, the first Tab lands on "Skip to content" at all four widths. The game bar's `scrollLeft` is 0. |
| **`/games` count** | The first HTML contains `<span class="mono">10</span>+ items`. Cold CLS on `/games` is 0 at all four widths (round 7 measured 0.0001–0.0003). |
| **`/games` rows** | The name is 24/30 at every width. Rows are 120 px at 1440, 1024 and 768; the phone row is unchanged, as agreed. |
| **Phone boosting band** | No ladder, and 20 px from the text to "Build a custom boost". The 52 px gap is gone. |
| **Hub thumbnail** | Beside the h1, top-aligned, at 160×90 from 768. Above the name at 112×63 on phones. |

## BT-07 round 2

### Stray "· PLAYORA" caption: PASS (not reproducible)

- The fixture's articles have no picture, so the failed-picture case can't be made live.
- On `season-38-patch-notes` there is no figure and no caption.
- The only lone "·" is the `aria-hidden` separator in the "Mobile Legends · Patch notes" kicker, which is correct.
- B's tests cover the removed figure.

### Shop and accounts lists on load: PASS

Cold, signed out, at 1440, 1280, 1024, 768 and 390, CLS is 0 on all of these: shop list, accounts list, news, `epic_to_legend` and the account detail.

### Package From/To rows: PASS, with one note

- At every width the package shows the From / To rows (56 px emblems, 40 px on phones) with no border, plus the mini track.
- The rows read as facts now, not fields, which closes round 7's note.
- The ten-stop track is gone, as the brief explains.

**Note.** At 1440 the two 747 px rows hold a 56 px emblem and two short lines each, so most of each row is empty. The mini track below is inset 37 px from the rows on both sides, so it doesn't line up with them (`r8/pkg-1440.png`). Either span the track to the rows' edges, or cap the rows at about 480 px and centre the track under them.

### Failed account screenshot: PASS

- **One picture failing** (image 0 of `…0100`): the gallery drops it and renumbers to "Reviewed screenshot 1 of 2", with 2 thumbnails and no broken image.
- **All its pictures failing:**
  - the list card falls back to the typographic card: emblem, "125 heroes", "240 skins";
  - the detail page shows the typographic card at 755×472;
  - no "P" tile anywhere (`r8/acc-fail-list-d.png`, `acc-fail-all-detail-d.png`).

## FAIL 1 (BT-07): the stacked account actions don't share a left edge

- **Repro:** open `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100` and scroll to the actions under the purchase summary.

| Width | Layout | Text start: Refresh / Save / Ask |
|---|---|---|
| 1440 | Refresh and Save on one row, Ask wraps | x 859 / 1119 / 843 |
| 1100 | stacked | x 666 / 666 / **650** |
| 1024 | stacked | x 622 / 622 / **606** |
| 768 | one row | — |
| 390 | stacked | x 32 / 32 / **16** |

- **What's wrong:** all three are now 16 px in 44 px boxes, which fixes round 7's size mismatch. But "Refresh availability & terms" and "Save to favorites" keep a 16 px inline padding and "Ask about this account" has none. In the stacked layout the third line therefore starts 16 px to the left of the two above it, and the column looks broken (`r8/acc-actions-390.png`).
- **Fix:** round 7's fix. Set the same `padding-inline: 0` on all three text actions, so every label starts at the card's edge, and keep the 44 px height.

## BT-08 round 1

### R-075 `/account`: PASS

- **Columns:**
  - two columns from 1200 (main 581 + rail 291 at 1200; 699 + 349 at 1440), inside the 1120 px maximum;
  - one column at 1024, 768 and 390.
- **Rails:**
  - for maya: wallet, next session and recent messages;
  - for a new user, and for maya under `empty`: only the wallet, so the empty rails are dropped.
- **"Pay for" rows:** they carry the product ("Pay for Legend to Mythic · USD 20.00").
- **CLS:** 0.

**Note.** One "In progress" row still links with the old form, `/orders/208636ff…?section=progress`. The redirect works, but 10.1's rule is path-form links everywhere.

### R-076 `/orders`: PASS, with one note

- The title is the product ("Legend to Mythic", "Custom rank boost").
- The meta reads kind · game · "Ref" plus the ref in mono.
- The jade next-action line is kept ("Check payment instructions", "Follow delivery").

**Note.** For shop and account orders the title is the kind, which is an owner decision, so the meta line repeats it: "Account purchase", then "Account purchase · Mobile Legends · Ref fa29eecc". When the title equals the kind, drop the kind from the meta line (`r8/orders-1440.png`).

## FAIL 2 (BT-08, R-077): the order record still states status more than once, and its "Latest update" is stale

Repro: `/orders/208636ff-0de7-4000-8000-000000000004`, at all four widths, on 5301 and 5304 alike.

### (a) Two pills and a repeated word

- **What shows:**
  - an "In progress" pill under the h1;
  - a second pill, "Booster's turn", heading the status card;
  - the panel heading "Kairo is working on your order: 60%.";
  - the step track's current label, "**In progress**" in bold.
- **The spec:** "one status pill by the h1; the panel heading states the next action; the step track shows progress without repeating the word" (`register.md` R-077).
- **Screenshot:** `r8/record-top-1440.png`.
- **Fix:**
  - Keep one pill, by the h1, coloured by whose move it is, as on the order list (owner, LISTS232).
  - Remove the in-card "Booster's turn" pill.
  - Leave the current step's label at the track's normal weight, so the word isn't stated a second time.

### (b) "Latest update" is not the newest event

- **What shows:** "Awaiting payment → In queue · Payment verified; waiting for a booster · By PLAYORA support · 18 Nov, 07:43".
- **The data:** the order's events are `created` (17 Nov 22:13Z), `payment_verified` (18 Nov 04:13Z) and **`assigned` (18 Nov 10:13Z)**.
- **The result:** the card shows the booster working at 60%, with a pill reading "In progress", directly above an update that says the order is waiting for a booster. This is the exact problem R-077 was raised for: "'Latest update: Awaiting payment → In queue' sits on an order that is 'In progress, 60%'".
- **Comparison:** `…0007` correctly shows its newest event, `approve_completion`.
- **Fix:**
  - "Latest update" takes the newest customer-visible event of any kind. Here that is the assignment, "In queue → In progress", with its reason.
  - If `assigned` is deliberately not customer-visible, the status change it caused still is, and that is what should show.

**Working parts of R-077:**
- the h1 is the product title at 32 px and stays in place across Overview, Payment, Help and Progress, with CLS 0;
- the ref `208636ff` is in Geist Mono beside "Copy" (name "Copy order reference"), which announces "Reference copied.";
- there is no Refresh and no "Updated" line;
- the forecast reads "Your booster's schedule changed. We'll confirm a new finish date.";
- recent events show "15 h ago" with the absolute time as the `<time>` title; older ones show the absolute date.

**Visual note (not a FAIL).** The From → To chips in "Latest update" are 16 px, bordered and 36 px tall. They look exactly like the outline buttons and sit right under the primary "Open messages". As statements they want the 13 px pill scale, with no stroke or a hairline. The selected record tab is also a solid jade pill ("Overview", "Progress & sessions"), the same weight as the primary action above it; an underline or tinted selection would keep jade fill for the action.

### R-080 conversation: PASS

- "Show earlier messages" is a borderless jade text button, centred in the thread column.
- "Send message" is the only filled primary on the page (`r8/conversation-1440.png`).

## FAIL 3 (BT-08, R-081): the leave confirmation offers two primaries and contradicts itself

- **Repro:** at 1440 and 390:
  1. open `/sell/new?slug=mobile-legends`;
  2. type into "Account title";
  3. press "← Selling".
- **What appears:** an inline panel at the top of the page:
  - heading "Keep your submission drafts?";
  - red text: "Your saved draft stays. Leaving discards unsaved account details.";
  - two **jade-filled** buttons: "Stay on submission" and "Discard drafts and leave".
- **Screenshots:** `r8/sell-leave-1440.png`, `sell-leave-390.png`.
- **What's wrong:**
  - **Two primaries.** Jade fill is for the one primary action. Here both answers are primary, and the destructive one is styled as the main action.
  - **Contradictory copy.** The question asks about keeping *drafts*, the body says the saved draft *stays*, and the button says "Discard *drafts* and leave". A visitor can't tell what is lost. The body is also set in the danger red while nothing has gone wrong yet.
- **Fix:**
  - Ask one question about the one thing at risk: "Leave without saving these changes?". Use a body in `--text-2`: "Your saved draft stays. Changes since your last save are lost."
  - "Stay" is the jade primary. "Leave without saving" is a secondary (outline) button, or the danger outline if the design system has one.
  - Keep the panel next to the "← Selling" link that opened it, or use the modal pattern, so on phones it doesn't open above the fold, away from the tap.

### R-081, the rest: PASS

- **Page:** a full page with h1 "Sell your Mobile Legends account", not a dialog.
- **Stepper:** "1 Account · 2 Photos & video · 3 Review", and "Step 1 of 3 · Account" on phones.
- **Deep links:** steps can be deep-linked once a draft exists (`&draft=…&step=media`), as B notes. A bare `&step=photos` on a new submission stays on Account, which is correct.
- **Validation:**
  - an empty "Save and add photos" focuses "Account title", marks all six required fields with one message each, and shows "6 fields need an answer";
  - with only "Highest rank" missing, focus goes to it, and the count is hidden below four.
- **Numbers:** numeric inputs are 118 px, which is 12ch, with no "· 1".
- **Labels:** "Hero" and "Skin " come from the catalog, an owner content item, so they are not failed.

## Keyboard and reduced motion

- **Keyboard:**
  - the first Tab reaches the skip link on game pages;
  - Copy has an accessible name and announces;
  - sell validation focuses the first wrong field;
  - the conversation's "Show earlier messages" and "Send message" are reachable.
- **Reduced motion:** the completed-boost fill is instant, and its flag is written once the card is visible. Hover transitions are the only other motion.
