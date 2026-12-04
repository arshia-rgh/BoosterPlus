# Unslop: implementation review, round 9 (build 11)

Scope, from `implementation/round-brief-9.md`:

- re-checks of the round-8 fixes;
- BT-09 round 1, the admin and booster apps;
- BT-10a, retired scenes and the motion setting.

## How it was checked

- **Browser:** Playwright Chromium, labelled **headless GPU (checks passed)**.
- **Servers:** `unslop.localhost`: storefront 5301, admin 5302, booster 5303 (fixture 8100), moments 5304 (fixture 8101). The fixtures were restarted at 13:42; the review ran from 14:22 Tehran.
- **Sign-in:** maya, owner and booster.
- **Viewports:** 1440×900, 1280, 1200, 1100, 1024×768, 768×1024, 390×844, 360 and 320 where a rule changed.
- **Moments:** each run used a fresh browser context.
- **Reduced motion:** run at 1440.
- **Screenshots:** in `screenshots/r9/`.

## Results

| Item | Verdict |
|---|---|
| F1 account-detail actions (third round) | PASS |
| F2 account total | PASS |
| F3 one status | PASS |
| F4 back links and the meta line | PASS |
| F5 "Latest update" on `…0004` | PASS |
| **F6 leave prompt** | **FAIL 1** (phones only) |
| F7 `/games` stale count, labels, "Open" | PASS |
| F8 order links | PASS |
| A1 done-check flash | PASS |
| A2 partly watched moment | PASS |
| Payment moment, seen live (round 8 couldn't) | PASS |
| BT-09 R-082 sidebar | PASS |
| BT-09 R-083 `/admin` | PASS (two notes) |
| BT-09 R-084 content | PASS |
| BT-09 R-085 finance | PASS |
| BT-09 R-086 reports | PASS |
| BT-09 R-087 catalog | PASS |
| BT-09 R-088 phones read-only | PASS (one note) |
| BT-09 R-089 / R-091 tables | PASS |
| **BT-09 R-090 `/admin/orders`: return to the row** | **FAIL 2** |
| BT-09 R-090, the rest | PASS (one note) |
| BT-09 R-092 staff records | PASS |
| BT-09 R-093 booster cards | PASS |
| BT-09 R-094 `/booster` | PASS |
| BT-09 R-095 remove window | PASS (one note) |
| BT-09 R-096 wallet and earnings | PASS |
| BT-09 R-019 no 3D in staff apps | PASS |
| BT-10a footer, motion setting, no 3D | PASS |
| B's deviations (§4) | Accepted, with one remark on R-090 |

Money did not move in any case:
- the payment moment's amount stayed "Paid USD 48.00 from your wallet" in every frame;
- no figure animates in the staff apps.

## Round-8 fixes

### F1 account actions: PASS

- **Every label starts at the card edge.** The text x positions:

  | Width | Refresh / Save / Ask |
  |---|---|
  | 1440 | 843 / 1075 / 843 |
  | 1100 | 650 / 882 / 650 |
  | 1024 | 606 / 838 / 606 |
  | 768 | 24 / 256 / 430 |
  | 390 | 16 / 16 / 190 |

- **Style:** weight 500, 44 px tall.
- **Layout:**
  - 1440, 1100 and 1024: Refresh and Save on one row, then Ask;
  - 768: all three on one row;
  - 390: Refresh, then Save and Ask (`r9/f1-390.png`).
- The ragged edge from round 8 is gone.

### F2 account total: PASS

- The total stays on one line at every width.
- Under the narrow summary, "Total" sits above the figure, as specified.

### F3 one status: PASS

On `…0004`:
- one status, "● In progress", by the h1;
- no chip in the customer card;
- the current step "In progress" at the track's normal weight (400);
- the "Latest update" chips are now 13 px pills, In queue → In progress (`r9/record-1440.png`).

### F4 header: PASS

- "← Order list" sits above the h1 (y 113 against 165 at 1440, 89 against 141 at 390).
- The pill and "Fixed package · Mobile Legends · 208636ff · Copy" sit directly under the h1, inside the header.
- "← Selling" also sits above the sell h1.

### F5 "Latest update": PASS

`…0004` now shows "In queue → In progress · Kairo started the boost · By Kairo (booster) · 19 Nov, 07:42". It agrees with the pill and the 60% card.

## FAIL 1 (F6): on phones the leave prompt fills the screen and stretches its buttons to about 260 px

- **Repro:**
  1. Open `/sell/new?slug=mobile-legends` at 390×844 (and at 360×740).
  2. Type in "Account title".
  3. Press "← Selling".
- **What's correct:**
  - the `alertdialog` opens with focus on its heading;
  - the copy is right ("Leave without saving these changes?" / "Your saved draft stays. Changes since your last save are lost.");
  - "Stay" is the one jade primary, and "Leave without saving" is secondary with danger text;
  - Escape keeps you on the page and returns focus to "← Selling";
  - at 1440 and 768 it is a compact 420 px dialog (201 px tall at 768), which is right (`r9/f6-1440.png`).
- **What's wrong:** below 768 the dialog takes the full-screen sheet rule.

  | Size | Dialog | Grid rows | Button height |
  |---|---|---|---|
  | 390 | 390 × 844 | 237 / 269 / 266 px | 258 px |
  | 360 | 360 × 740 | — | 216 px |

  The heading sits at the top, the sentence floats mid-screen, and "Stay" and "Leave without saving" become two giant tiles at the bottom (`r9/f6-390.png`).
- **Fix:**
  - Exempt the small confirm dialog (`.leave-prompt`) from the phone full-screen sheet: `block-size: auto` and `align-content: start`, or `grid-template-rows: auto`.
  - Keep its buttons at the 44 px control height (`align-self: start`, or an actions row with `align-items: center`).
  - On phones it can sit at the bottom as an auto-height sheet, as the rank sheet does.

### F7 `/games`: PASS

- At 14:22 the fixture figures are stale (`stale_at` 10:30Z), so no count shows. That is the rule working.
- Each label is `white-space: nowrap`.
- "Open" shows at 1440 and is hidden at 390.

### F8 order links: PASS

`/account`, `/orders` and `/account/wallet` contain no `?section=`, `.data` or `_routes` order link.

**Note.** On the booster home, one link still uses the query form: `/booster/orders/5eedee64-…?section=sessions`, the "View assignment" link in Next session. If F8's rule is meant for every app, it belongs in the booster app too.

### A1 and A2: PASS (5304, fresh contexts)

- **A1 (done-check flash).**
  - `…0007/progress` starts with `data-moment-pending` and the done check at opacity 0.
  - It then becomes `completed`, gets `data-moment-seen` and fills the ladder over about 600 ms.
  - The done check goes to 1 only at the end, about 725 ms in. It is never shown and then hidden.
- **A2 (partly watched).**
  - **Setup:** 1440×420, scrolled into view, then away 220 ms into the fill.
  - **Result:**
    - `data-moment-seen` is removed and the fill resets to its start;
    - on return the fill restarts from 0 and runs the full 600 ms;
    - only then is `playora.moment.*` written.

### Payment moment, seen live: PASS

`…0005/payment`, at 1440 and 390:
- the "Paid" segment's `clip-path` runs from `inset(0 100% 0 0)` to `inset(0)` over about 330 ms with ease-out;
- its check appears only at the end;
- the amount "Paid USD 48.00 from your wallet" is identical in every frame;
- the flag is written when the fill ends (`r9/moment-payment.png`).

This closes round 8's "not verifiable live".

## BT-09 round 1

### R-082 sidebar: PASS

- **Groups:** six (Work, People, Money, Catalog & shop, Content, System), each with a 32 px header button carrying `aria-expanded`. Only the current group is open: Work on `/admin`, Catalog & shop on `/admin/coupons`.
- **Items:** 36 px.
- **⌘K:** focuses "Find a module".
- **Fade:** at 1280×560 with every group open (rail 1,234 px of content in 492 px), the rail carries `data-fade-bottom` until scrolled to the end, then only `data-fade-top`.

### R-083 `/admin`: PASS, with two notes

- **No h2:** there is no "Operations overview" h2. That name is now one of two view tabs.
- **Header line:** "Refreshed … · Refresh".
- **Alert:** failing tasks are one block, "5 background tasks need attention", with "Inspect and recover tasks →".
- **Figures:** whole-tile links with the full text in `title`, for example "Customer withdrawals: 8. Processing · oldest 0 min ago, USD 64.00 held.".
- **Sessions:** "Thu 12 Nov, 17:40".
- **Fixture data:** the labels ("Customer withdrawals" five times, then product names) come from the fixture's `/admin/operations` payload, so they are not judged.
- **Not reachable:** the quiet-queues disclosure, because no queue is empty in this fixture.

1. **Five tiles a row truncate every label and sub-line at 1440.** The tiles are 205 px wide, so "Legend V to Mythic boo…" and "Processing · oldest 0 min…" are cut. The full text exists only in `title`, which touch and keyboard users never see. Four columns, about 260 px each, would let the labels fit (`r9/admin-1440.png`).
2. **The 32 px counts** (B's deviation, D1): fine. They hold the tile without shouting, and a 40 px token isn't worth adding for this.

### R-084 content: PASS

- The h1 "Site content" comes first.
- The editor choice is a segmented group of four `aria-pressed` buttons.
- The policy note is help text.
- There is one primary, "Save private draft".

### R-085 finance: PASS

- "Needs attention" and "All attempts" chips.
- Plain rows.
- No customer phrase ("Contact support", "Your checkout") anywhere on the page.

### R-086 reports: PASS

One filter bar (From, Until, Status, Search) with "Apply", and the preview under it.

### R-087 catalog: PASS

- Games are a table at 1440 and 1024, and card rows on phones.
- One primary per page, "Create draft".

### R-088 phones: PASS, with one note

- At 390, `/admin/content`, the catalog and coupons show "Editing needs a larger screen. Open this page on a computer to make changes.".
- Content renders 0 inputs.

**Note.** The entry points to editing stay live under the notice:
- "New coupon" on coupons (dimmed jade);
- "Create draft" on the catalog;
- "New article draft" as a full jade primary on News, which has no notice at all.

Each leads to a locked editor. Hide them below 768, or show the notice on the News list as well, so a phone never offers an action the next screen refuses.

### R-089 / R-091 tables: PASS

- Below 1024 the orders table becomes a card list, one link per card ("Order d4fccc3d", then customer · kind · game, then amount · updated), at 768 and 390.
- None of the 24 status pills truncates at any width (`r9/admin-orders-390.png`).

## FAIL 2 (R-090): returning to the orders list leaves the row at the bottom edge, partly cut off

- **Repro:**
  1. Open `/admin/orders` at 1440×900.
  2. Centre row 21 (Order f4d76cb1) in the viewport: row top 505, scrollY 735.
  3. Open it, then press Back.
- **Result:**

  | Row | Before (row top / scrollY) | After Back |
  |---|---|---|
  | 21, at 1440 | 505 / 735 | **869** / 371 (31 of its 40 px visible) |
  | 9, at 1440 | 476 / 284 | 760 / 0 (back at the page top) |
  | 21, at 1024 | 410 / 828 | 737 / 503, 768 viewport (31 px visible) |

  On phones the returned card lands at the top (rowTop 0), which is fine.
- **Why it fails:** the visitor comes back about 360 px away from where they were, to a row clipped at the bottom edge with no mark on it. That is not "scrolls back to the row you came from" (`r9/admin-orders-return-1440-20.png`).
- **Fix:**
  - Restore the saved `scrollY`, or the row's previous offset in the viewport, once the rows have rendered.
  - If the list changed, centre the row (`block: "center"`, allowing for the sticky header).
  - Move focus to that row's link, which also gives it a visible ring, so the eye finds it.

### R-090, the rest: PASS, with one note

- **Inner scroll box:** none at 1440 and 1280.
- **Sticky header:** the header stays at y 64 after scrolling.
- **Identity references:** buttons in Geist Mono ("c0ffee00", named "Customer c0ffee00, copy full ID"), reachable by Tab, with a tooltip on focus ("Customer ID c0ffee00-…").
- **Game column:** hidden by default.

**Note.**
- At 1024 the table region has `overflow-y: auto` with a scroll height of 1,002 against a client height of 1,000. The 2 px of inner vertical scroll make the wheel catch on the table before the page moves. Set `overflow-y: clip` or `visible` there; the sideways scroll is B's accepted deviation.
- Copying a reference posts nothing to a live region (only "Showing 1–24 of 24 orders" is there). The customer Copy does announce, so the staff one could match.

### R-092 staff records: PASS

- **Admin `/admin/orders/7d8c169a…`:**
  - status once (the "Submitted" pill), plus the staff "Your turn" banner;
  - no Revision at the top;
  - the Overview section starts at about 460, so more than 400 px of it shows at 1440×900 (`r9/admin-record-1440.png`).
- **Booster `…208636ff`:**
  - "In progress" pill, "Rank boost · Mobile Legends", a 120 px progress bar at 60%, and Refresh;
  - no ladder and no canvas;
  - the Overview content starts at about 490, about 410 px visible (`r9/booster-record-1440.png`).

### R-093 booster cards: PASS

- Each card is one link; points at the corners and the middle-bottom all hit it.
- Titled "Rank boost", never `rank_boost`.
- Pay is plain champagne text (`rgb(232,201,138)`), with no box or border, for example "USD 24.00".

### R-094 `/booster`: PASS

- **Columns:**
  - two columns from 1200 (581 + 291 at 1200; 699 + 349 at 1440) within the 1,120 px width;
  - one column at 1024, 768 and 390.
- **Next session:** one block.
- **"Response needed":** uses the amber action tone, the same amber hand icon as other "your move" pills, on the calendar.
- **Fixture data:** the six-day "Wed 18 Nov, 10:05–Tue 24 Nov, 03:15" window comes from the fixture.

### R-095 remove window: PASS, with one note

- **Button:** "Remove window" is a 40 px secondary with rose text.
- **Popover:**
  - opens as `alertdialog` "Remove this window? Sessions already confirmed stay." with focus on "Keep";
  - at 390 it spans 45–357 px;
  - Escape and Tab away both close it and return focus to the button.

**Note.** A click outside closes it, but focus goes to the body, not back to the button. For a pointer dismissal that is ordinary browser behaviour. The brief lists click-outside among the "focus returns" cases, so either return focus there too or narrow the wording.

### R-096 wallet and earnings: PASS

- **Wallet figures, one line each:**
  - Available USD 89.99 "Ready to withdraw";
  - Held USD 48.00 "Held until your withdrawal is sent";
  - Awaiting release USD 125.00 "Agreed pay, added when staff release it".
- **"How pay works" on the wallet** states: agreed pay, the separate staff release, the immediate hold on a withdrawal request, the hold left out of available earnings, and its release if the withdrawal fails.
- **"How pay works" on earnings** adds the final-pay rule: cancelled, refunded or reassigned, staff set the final pay up to the agreed amount and say why.
- **Rules:** these match the WALLET222 and FLOW231 rules (`r9/wallet-1440.png`).

**Fixture note.** The header chip reads "cash USD 125.00" while the page reads available USD 89.99. The fixture's `/booster/wallet/balance` returns `available_minor 12500` while `/booster/wallet` returns `8999`, so the fixture disagrees with itself; the client is not at fault. Worth a fixture fix before anyone judges the chip.

### R-019: PASS

No canvas and no scene requests on the booster record or anywhere in either staff app I opened.

## BT-10a: PASS

- **Footer:** there is no "Animated scenes" control on the storefront footer (`/`, `/games`, the hub, the configurator, the package, a shop item) or in the workspaces.
- **Motion setting:** `/account/preferences` and `/booster/account/preferences` show "Follow device" (default, checked) and "Reduce motion".
  - Choosing "Reduce motion" sets `html[data-motion="reduce"]` at once.
  - It persists across a reload (`playora.motion=reduce`).
  - "Follow device" clears it.
- **The device wins:** with the device set to reduce, `data-motion` is `reduce` even with "Follow device" selected.
- **No 3D:** no canvas and no `three`, `scenes/`, `ascent` or `item-stage` request on any route above, consistent with A's "no 3D anywhere" PASS.

## B's deviations (§4)

- **R-083 counts at 32 px:** accepted (see above).
- **F7 at 480 instead of 500:** accepted. It sits on the breakpoint scale, and at 390 nothing breaks.
- **F2 stacking below 420 px without `clamp`:** accepted. The figure stays on one line everywhere.
- **R-090, sideways scroll at 1024–1279:** accepted, apart from the 2 px vertical overflow noted above.

## Outside the BT-09 items (notes only)

- **`/admin/coupons` is still a legacy list.** It is a bulleted `<ul>` of bordered "Edit PLAYORA10" buttons followed by "· Enabled · revision 2", so separators start fragments, and at 390 they wrap into ragged lines (`r9/admin-coupons-1440.png`, `-390.png`). It isn't in R-082 to R-096, but it is the one staff screen that still looks unbuilt. A `DataTable` (Code, State, Revision, Edit) would match the other lists.
- **The selected record tab stays a solid jade pill.** B left this as a shared change to do by itself; it is noted, not failed.
