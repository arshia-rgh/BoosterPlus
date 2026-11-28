# Impeccable: review round 9 (round-8 fixes, BT-09 round 1, BT-10a)

20 November 2026, 14:20–15:30 Tehran, build 11.

**Servers on `impeccable.localhost`:**
- 5301 storefront, fixture 8100;
- 5302 admin, signed in as `owner`;
- 5303 booster, signed in as `booster`;
- 5304 moments, fixture 8101.

**Sign-in:** through `/api/v1/__review/signin`.

**Browser:** headless Chromium. The 5304 motion runs used `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` (headless GPU, `environment.md` §10). Each case gets a fresh context.

**Viewports:**
- 1440×900, 1280×800, 1200, 1199, 1100, 1024×768, 1023, 768×1024, 480, 479, 390×844 and 320;
- 1440×300/360 for below-the-fold cases.

**Reduced motion:** `reducedMotion: "reduce"`.

**Inputs:** real clicks, key presses (Tab, Escape, Enter, ⌘K/Ctrl+K) and history navigation.

**Evidence:**
- screenshots in `screenshots/r9/`;
- scripts in my scratchpad (`r9a.mjs`, `r9m.mjs`, `r9ad–af.mjs`, `r9bo.mjs`, `r9bz.mjs`), with outputs quoted below.

**Result:**
- **Round-8 fixes:** all 10 PASS.
- **BT-09:** 12 PASS and 4 FAIL (R-088, R-091, and the minor R-090 and R-092 FAILs).
- **BT-10a:** PASS.

| Item | Verdict |
|---|---|
| F1 account-detail actions | **PASS** |
| F2 account total | **PASS** |
| F3 one status | **PASS** |
| F4 back link and meta by the h1 | **PASS** |
| F5 "Latest update" | **PASS** |
| F6 leave prompt | **PASS** |
| F7 `/games` stale count | **PASS** |
| F8 order links | **PASS** |
| A1 done check held | **PASS** |
| A2 partly watched moment | **PASS** |
| R-082 sidebar | **PASS** |
| R-083 `/admin` | **PASS** (D1 deviation accepted) |
| R-084 site content | **PASS** |
| R-085 finance | **PASS** |
| R-086 reports | **PASS**, with a note |
| R-087 catalog | **PASS** |
| R-088 phone editor lock | **FAIL** |
| R-089 phone order rows | **PASS** |
| R-091 wide tables below 1024 | **FAIL** |
| R-090 orders table | **FAIL** (minor): returning to the list doesn't restore your place |
| R-092 staff records | **FAIL** (minor): the section tabs aren't sticky |
| R-093 booster cards | **PASS** |
| R-094 booster Today | **PASS** |
| R-095 Remove window | **PASS** |
| R-096 wallet and earnings | **PASS** |
| R-019 no 3D in staff apps | **PASS** |
| BT-10a footer and motion setting | **PASS** |

---

## 1. Round-8 fixes

### F1 account-detail actions: PASS
Checked on `acc…0100` (`f12-*.png`). Every label's text starts at the group's edge, which is also the card's edge. Each action has 0 px padding, weight 500, 44 px height and a 24 px gap.

| Width | Layout |
|---|---|
| 1440, 1280, 1100, 1024 | Refresh and Save on one row (Save at +232), Ask below at x 0 |
| 768 | All three on one row (0 / 232 / 406) |
| 390 | Refresh, then Save and Ask |
| 320 | Stacked |

### F2 account total: PASS
- **1024:** "Total" sits above "USD 105.00", and the figure is on one line (`f12-1024.png`).
- **1100, 390 and 320:** stacked, on one line.
- **1440 and 768:** side by side.
- **No sideways scroll** at any width.
- **D3 (type token, no `clamp`):** accepted.

### F3 one status: PASS
- **Pill:** one status pill by the h1, on `…0004` and `…0007` at 1440, 1024, 768 and 390.
- **Status card:** has no status chip. The only chips are "Latest update"'s From → To, at the 13 px pill scale.
- **Step labels:** the current step label keeps weight 400, like the done steps (`f34-*.png`).

### F4 back links and meta: PASS
**Order record** (`f34-0004-1440.png`):
- "← Order list" sits above the h1 (y 113, h1 at 165 at 1440).
- The pill and "Fixed package · Mobile Legends · `208636ff` · Copy" follow directly under the h1, inside the header and before its rule (Copy at y 214, rule at 251).

**Sell page:** "← Selling" sits above the h1 (113 / 157 at 1440; 89 / 133 at 390).

### F5 latest update: PASS
`…0004` now shows "In queue → In progress · Kairo started the boost · By Kairo (booster)", matching the "In progress" pill.

### F6 leave prompt: PASS
- **Dialog:** `<dialog>` with `role="alertdialog"`, opened modally (`:modal` is true). Focus lands on the h2 "Leave without saving these changes?" at 20 px.
- **Body:** muted (`rgb(169,189,177)`).
- **Buttons:** "Stay" is the only jade fill. "Leave without saving" has a transparent fill, rose text and a neutral border.
- **Escape:** closes it, keeps the URL and the typed value, and returns focus to "← Selling".
- **Tab:** cycles Stay → Leave → browser chrome → Stay. That third stop is the native modal-dialog behaviour; nothing behind the dialog is reachable.
- Screenshots: `f6-1440.png`, `f6-390.png`.

### F7 `/games` stale count: PASS
- **Stale (after 14:00, now):**
  - no count on `/games`, the hub or home at 1440, 768, 480, 479 or 390;
  - the first HTML has none.
- **Fresh (clock pinned to 10:20Z):** "10+ items" shows on all three, with every service label on one line.
- **"Open →":** shown at 480 and up, hidden at 479 and 390. No sideways scroll.
- **480 instead of 500 (B's deviation):** accepted.
- Screenshots: `f7-stale-*.png`, `f7-fresh-390.png`.

### F8 order links: PASS
- **Customer pages:** no link with `?section=`, `.data` or `_routes` on `/account`, `/orders`, `/account/wallet`, notifications, `/support`, bookings or reviews.
- **`/orders` cards:** link to `/orders/:id/payment`, `/delivery` or `/progress`.
- **Legacy links:**
  - `?section=payment` → `/orders/:id/payment`;
  - `?section=progress&_routes=…` → `/orders/:id/progress`.
- **Note (booster app, not F8's scope):** `/booster`'s "View assignment 5eedee64" links to `/booster/orders/…?section=sessions`. Consider moving it to the section-path form too.

### A1 done check: PASS
**Frame logs, headless GPU on 5304, `…0007/progress`, at 1440, 1024 (with scroll) and 390:**
1. `pending`, with the Done check at opacity 0;
2. `completed, play`, still 0;
3. the fill runs for about 600 ms;
4. the check goes to 1 only on the last frame.

The check is never shown and then hidden.

### A2 partly watched moment: PASS
**Payment (1440×300):**
1. Scrolled in: the fill reached 96%.
2. Scrolled away after 150 ms: `seen` cleared and the fill reset to `inset(0 100% 0 0)`. No flag was written, and the check stayed at 0.
3. Returned 1.2 s later: the fill restarted from 0. The flag was written only at the end of that complete fill, and the check appeared then.

**Completed boost (1440×360):** the same. It was left at `inset(0 34.2%…)` with no flag; on return it refilled from the zero-width state, and the flag was written once.

### Notes B left
Judged as notes, per the brief. One note from my round 8 is still present: on the order card's ladder at 1440, "Mythical Honor" and "Mythical Glory" are 8 px apart (`f34-0004-1440.png`). It wasn't in the fix list and isn't a FAIL here.

---

## 2. BT-09: staff apps

### R-082 sidebar: PASS
- **Groups:** six group headers (Work, People, Money, "Catalog & shop", Content, System), each 32 px with `aria-expanded` and `aria-controls`. Only Work is open on `/admin`; only System is open on `/admin/reports`.
- **Items:** 36 px.
- **Collapse button:** 32×32, named "Collapse sidebar", `aria-pressed`, in the header.
- **Fade** (1024×768, every group open, `.admin-rail-nav` 1234 px of content in 700 px):

| scrollTop | Top fade | Bottom fade |
|---|---|---|
| 0 | off | on |
| 200 | on | on |
| 534 (max) | on | off |

  The mask gradient follows the same pattern (`082-scrolled-1024.png`).
- **⌘K and Ctrl+K:** both focus "Find a module", at 1440 and 1024.
- **Every module** is reachable by opening its group.
- **Note:** in the collapsed rail at 768, the "12" (Discounts) and "2" (Activity) badges sit over their icons (`091-orders-768.png`).

### R-083 `/admin`: PASS
- **Headings:** no "Operations overview" h2. The only h2s are the alert, "Oldest requests to review" and "Next confirmed sessions". "Operations overview" is now just the first view tab, which is fine.
- **Tiles:**
  - ten whole-tile links, 205×121;
  - each `title` holds the full text, e.g. "Customer withdrawals: 8. Processing · oldest 0 min ago, USD 64.00 held";
  - counts are Geist Mono 32 px with tabular figures. The `--fs-h2` D1 deviation is accepted.
- **Alert:** one block ("5 background tasks need attention") with "Inspect and recover tasks →".
- **Sessions:** five, all absolute with a weekday ("Thu 12 Nov, 17:40"), none relative.
- **Not exercised:** the quiet-queues disclosure, because every fixture queue has a count.
- **Fixture artefacts** (B §4): five "Customer withdrawals" tiles, "oldest 0 min", and past dates under "In the next 24 hours".

### R-084 `/admin/content`: PASS
- **Order:** the h1 "Site content" comes first.
- **Editor choice:** a segmented group, "Homepage" `aria-pressed=true` and three others false.
- **Policy note:** muted help under it.
- **Primaries:** one jade primary, "Save private draft"; "Check current draft" is secondary.

### R-085 finance: PASS
- **Filters:** "Needs attention" and "All attempts" are `aria-pressed` chips.
- **Rows:** plain rows.
- **Wording:** staff only, e.g. "Reconciling · 2 provider payments need review" and "Needs review".
- **No customer phrases:** none of "Contact support", "Your checkout", "your order" or "Pay now" appears.

### R-086 reports: PASS, with a note
**Filter bar widths at 1440:**

| Field | Width |
|---|---|
| Report | 247 |
| From | 159 |
| Until | 159 |
| Status | 159 |
| Search | 247 |

- That is 3/2/2/2/3 of 12 columns, with the help line and "Apply" under them.
- After Apply with valid dates, the preview table appears under the bar (`086-reports-applied-1440.png`).

**Note:** the Status options show raw keys ("needs_information", "awaiting_payment", "in_progress"). That's a staff view, and wording goes to copy review. Still, raw snake_case reads as a defect, the same kind R-093 removed from booster cards. Use the status labels the orders table already has.

### R-087 catalog: PASS
- **Games table:** Game, Slug, Status, Revision.
- **Primaries:** one jade primary on the page ("Create draft"). "Reload catalogs" is secondary.
- **Fixture:** every game's slug reads `mobile-legends`; that's fixture data.

### R-088 phone editor lock: FAIL
**Repro:** 390×844, as `owner`. Screenshots: `088-catalog-390.png`, `088-detail-*.png`.

**What works:**
- `/admin/content`, `/admin/finance/policy`, `/admin/discounts/new`, the article editor and the shop product editor show the notice card.
- They render no inputs.

**What still renders below 768:**

| Page | Still rendered |
|---|---|
| `/admin/catalog` | The "Create a game draft" form: "New game name" and "New game slug" inputs, plus "Create draft" and "Reload catalogs", under the notice card |
| `/admin/coupons` | Enabled "Edit PLAYORA10" / "Edit SEASON38" buttons under the notice. Clicking does nothing visible. |
| `/admin/wanted-accounts` | "Add wanted account" and "Delete" buttons, plus "Edit" buttons that are disabled |
| `/admin/shop/:id` | A "Save product draft" button under the notice |
| `/admin/accounts` | "Add a PLAYORA account" |
| `/admin/team/staff` | "Add staff access" |

**Spec:** R-088 says "no edit tabs or inputs rendered; card 'Edit' buttons become secondary 'View' links".

**Fix:**
- Mark the catalog create form and the shop editor's action bar with `data-editor-region`.
- In the coupon and wanted-account cards, render a secondary "View" link instead of Edit/Delete/Add below 768. Don't render a disabled Edit.
- Gate "Add a PLAYORA account" and "Add staff access" the same way. Search inputs and list filters can stay, since read-only lists stay usable.
- Server checks are unchanged; this is presentation only.

### R-089 phone order rows: PASS
- **Cards** at 390 (`089-orders-390.png`) have three lines:
  1. "Order `fa29eecc`" and the pill;
  2. customer ref · kind · game;
  3. champagne total · updated.
- The meta wraps to a fourth line only when long.
- **Pill:** "Awaiting payment" is 134/134 px, not truncated.
- **Links:** one link per card, plus the "⋯" row menu.

### R-091 wide tables below 1024: FAIL
- **Orders:** `/admin/orders` switches to the card list at 1023, 768 and 390.
- **Other wide tables** at 768 and 1023 are tables restyled as stacked label/value blocks, not the agreed card list:

| Page | Card height | Contents |
|---|---|---|
| `/admin/shop/orders` | 269 px | seven label/value rows: Game, Status, Delivery, Payment, Total, Assignment, Updated |
| `/admin/submissions` | 150 px | label/value rows |
| `/admin/customers` | 121 px | an empty "Account" label row, and four links |

- **Repro:** `/admin/shop/orders` and `/admin/customers` at 768×1024. Screenshots: `091-orders-768.png` (Shop deliveries) and `091-customers-768.png`.
- **Spec:** R-091 asks for "a card list (title, status pill, total, updated)". B's deviation keeps label/value stacks for tables without a `card`. That keeps the phone rows as tall as R-089 set out to fix.
- **Fix:**
  - Give the shop deliveries, submissions and customers `DataTable`s a `card` (title, pill, total or key figure, updated), so each card has one link.
  - Drop rows whose value is empty: customers shows "Account" with nothing after it.

### R-090 orders table: FAIL (minor)
**What passes:**
- **1440 and 1280:** no scroll box around the table. The header is `position: sticky; top: 64px`, and it stays at y 64 after scrolling 900 px (`090-sticky-1440.png`).
- **Identity refs:** mono buttons ("c0ffee00", Geist Mono) named "Customer c0ffee00, copy full ID". On keyboard focus the tooltip "Customer ID c0ffee00-0000-…0001" shows (`aria-describedby`, visible; `090-tip-1440.png`). Enter copies the full ID.

**Small note:** after the copy, no "copied" text appeared in any live region I could find. The customer Copy button announces "Reference copied."; this one could match.

**At 1024 (deviation accepted):** the table sits in an inner box that scrolls sideways (984/718 px). It also has a 2 px vertical overflow (1002 / 1000 px), so a vertical scrollbar can appear. Make the box `overflow-y: visible` (or clip) so only the sideways scroll remains.

**What fails: returning to the list doesn't restore your place.**
- **Repro:** at 1440×900, scroll `/admin/orders` to y 735, so row 14 ("Order cd9df5bd") is at y 216. Open it, then come back with the browser Back button or the "Orders" breadcrumb.
- **Result:** the page lands at y 91, with row 14 at 860–900, on the last 40 px of the screen. Focus is on `<body>`.
- **Expected:** the row you came from is where it was, and focus is on its link.
- Screenshots: `090-return-back-1440.png`, `090-return-crumb-1440.png`.
- **Fix:** store the list's scroll offset (or the row's viewport offset) with the return state and restore it, rather than `scrollIntoView({ block: "nearest" })`. Then focus the row's order link.

### R-092 staff records: FAIL (minor)
**What passes:**
- **Admin record** (`092-admin-*.png`):
  - breadcrumb Admin › Orders › Order;
  - the h1;
  - one status pill · game · "Refresh order";
  - a compact action strip ("Customer's turn · Nothing to do until the customer pays. · Check payment");
  - then the tabs at y 395. The section starts at about 470, so more than 400 px of it is visible at 1440×900.
  - No "Revision" or steps above the tabs, and no kicker.
- **Booster record** (`092-booster-0004-1440.png`):
  - pill · "Rank boost · Mobile Legends" · a 120×6 `<progress>` at 60% · "Refresh assignment";
  - tabs at y 432;
  - no ladder and no canvas.

**What fails: the tabs aren't sticky.**
- **Repro:** `/booster/orders/208636ff…0004` at 1440×900. Scroll down 510 px: the "Overview / Progress / Messages & proof" tabs end at y −78, off screen (`092-sticky-booster.png`).
- **Admin:** the record isn't long enough to show it fully. The tabs reach y 19, under the 64 px header, so they aren't sticky there either.
- **Spec:** the BT-09 acceptance asks for "The section tabs stay sticky". Taste's R-092 spec: "sticky section tabs under it".
- **Fix:** `position: sticky; top: var(--header-h)` on the record's section nav, with the page ground behind it. Both records share `RecordShell`.

### R-093 booster cards: PASS
On `/booster/orders`:
- **Title:** "Rank boost" from `serviceLabel`. No raw key appears anywhere on the page.
- **Meta line:** "Mobile Legends · Play on account · `208636ff`".
- **Body:** the next step, then the %, then the next session.
- **Links:** exactly one per card.
- **Pay:** "USD 24.00" is plain champagne `rgb(232,201,138)` text, not inside a link.
- **Note:** the pay is set in Playora Sans; R-093's spec mentions mono. That's optional.

### R-094 booster Today: PASS
| Width | Layout |
|---|---|
| 1440 | "Needs you" and "Assigned orders" at 699 px; rail (Next session, Pay) at 349 px; content 1072 px |
| 1200 | 581 + 291 |
| 1199 | One column: work, then the rail |
| 390 | One column |

- **Next session:** one block. No bullets and no raw keys.
- **"Response needed":** the fixture's are on `/booster/calendar`, not Today. They use the amber hand icon of the "your move" tone, the same pattern as the customer lists, which I accept as amber.

### R-095 Remove window: PASS
- **Button:** 40 px tall, transparent fill, rose `rgb(255,143,128)` text.
- **Popover:** `role="alertdialog"` with "Remove this window? Sessions already confirmed stay. | Keep | Remove", and focus on Keep.
- **Placement:** it ends at the button's end at 1440 (1023–1343), and fits at 390 (45–357).
- **Closing:**
  - Escape and Keep close it and return focus to "Remove window";
  - Tab away closes it, with focus back on "Remove window";
  - a click outside closes it, and focus goes where you clicked. That is normal for a pointer.
- Screenshots: `095-pop-*.png`.
- **Note:** the screen now has no jade primary at all. "Add availability" is a disclosure row at the bottom. R-095 named "Add availability" as the one primary; consider giving its summary or its submit the primary style.

### R-096 wallet and earnings: PASS
**`/booster/wallet`**, one line under each figure:
- "Ready to withdraw";
- "Held until your withdrawal is sent";
- "Agreed pay, added when staff release it".

**"How pay works" (wallet)** is a button disclosure, `aria-expanded=false` until opened. It says:
- pay reaches available earnings only after a separate staff release;
- a withdrawal request holds the amount at once;
- a failed withdrawal releases the hold.

That matches WALLET222 and FLOW231.

**`/booster/earnings`**: one line, "The net pay you agreed for each piece of work."

**"How pay works" (earnings)** adds that "If an order is cancelled, refunded or reassigned, staff set your final pay, up to the amount you agreed, and tell you the amount and why". That matches FLOW231's final-pay rule. No line misstates a rule.

### R-019 no 3D in staff apps: PASS
- **Checked:** five admin and five booster routes, including both order records, calendar and wallet.
- **Result:** 0 canvases, and no request for three.js, scene, moment, medallion, `.glb` or poster files.
- **Animations:** admin has no running animation. In the booster app, the only one is `header-edge`: the shared site header's scroll-linked border fade (`ui/site-chrome.css`). That is functional, not decorative.
- **Records:** the booster record shows the progress bar, not the ladder.

---

## 3. BT-10a: PASS
- **Footer:** no "Animated scenes" control on the storefront or booster pages.
- **Preference pages:** `/account/preferences` and `/booster/account/preferences` both have "Follow device" (checked by default) and "Reduce motion".
- **Choosing "Reduce motion":**
  - sets `html[data-motion="reduce"]` at once, with no reload;
  - persists across a reload, with the radio still checked;
  - applies on other pages (`--dur-fill: .01ms` on the configurator and `/booster`).
- **Choosing "Follow device":** clears the attribute.
- **Device set to reduce** (`prefers-reduced-motion: reduce`) with "Follow device": `data-motion="reduce"` and `--dur-fill: .01ms`. The device wins.
- Screenshots: `10a-pref-*.png`.

---

## 4. Summary of fixes asked for
1. **R-088:**
   - lock the catalog create form, the shop editor's save bar, and the coupon and wanted-account card actions ("View" links instead);
   - gate "Add a PLAYORA account" and "Add staff access" below 768.
2. **R-091:** give the shop deliveries, submissions and customers tables a compact `card` (title, pill, total, updated; one link). Drop empty label rows.
3. **R-090:** restore the list's scroll offset on return and focus the row's link. Also remove the 2 px vertical overflow at 1024.
4. **R-092:** make the record section tabs sticky under the header, on both admin and booster records.

Notes, not FAILs:
- raw status keys in the Reports filter;
- the booster "View assignment" link uses `?section=`;
- the collapsed-rail badges overlap their icons at 768;
- no jade primary on the calendar;
- the copy confirmation on identity refs isn't announced;
- the 8 px gap between "Mythical Honor" and "Mythical Glory" at 1440.
