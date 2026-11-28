# Impeccable: review round 8 (BT-06 round 3, BT-07 round 2, BT-08 round 1)

20 November 2026, build 10.3.

**Servers:**
- `impeccable.localhost` 5301 (fixture 8100);
- 5304 for moments (fixture 8101).

**Browser:** headless Chromium with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` (headless GPU, `environment.md` §10). Each case gets a fresh context.

**Viewports:** 1440×900, 1280×800, 1200, 1199, 1150, 1024×768, 768×1024 and 390×844. Reduced motion uses `reducedMotion: "reduce"`.

**Inputs:** real clicks, key presses and wheel scrolls.

**Signed in as:** Maya (`/api/v1/__review/signin?as=maya`).

**Evidence:** `screenshots/r8/`. The scripts are in my scratchpad (`r8m*.mjs`, `r8a–f.mjs`, `r8s*.mjs`); their outputs are quoted below.

**Result:** 13 PASS, 4 FAIL, and one new finding.

| Item | Verdict |
|---|---|
| BT-06 featured card rhythm | **PASS** |
| BT-06 game bar, first Tab | **PASS** |
| BT-06 `/games` Shop count in the first HTML | **FAIL**: it is in the first HTML, but it also shows when the figures are stale |
| BT-06 settled items (no phone strip, `/games` 24/30 name with 120 px rows, hub thumbnail beside the h1 from 768) | **PASS** |
| BT-07 stray "· PLAYORA" caption | **PASS** |
| BT-07 shop and accounts lists shifting on load | **PASS**: CLS 0 everywhere, including scrolling during load |
| BT-07 package ladder rows | **PASS**, with one note |
| BT-07 failed account screenshot | **PASS** |
| BT-07 account-detail secondary actions | **FAIL**: Refresh and Save keep 16 px inline padding |
| R-075 `/account` | **PASS** |
| R-076 `/orders` | **PASS** |
| R-077 order record | **FAIL** (minor): the status pill and meta line are separated from the h1 |
| R-078 played flag | **PASS** (both moments, including below the fold) |
| R-079 order moments | **PASS** (payment checked with a pinned clock, see §3.4) |
| R-080 conversation | **PASS**, with one deviation noted |
| R-081 sell page | **PASS** (label text is catalog content, per the brief) |
| Money | **PASS** |
| New: account total wraps at 1024 | **FAIL** (minor) |

---

## 1. BT-06 round 3

### Featured card rhythm: PASS
Each card's parts now have margin 0. The gaps inside the card are 8 px everywhere, and the note sits 16 px under the row.

| Width | Home | Hub | Boosting list | Shop | Accounts |
|---|---|---|---|---|---|
| 1440 | 165 | 217 | 217 | 169 | 195 |
| 1024 | 165 | 217 | 217 | 169 | 195 |
| 768 | 139 | 169 | 169 | 169 | 169 |
| 390 | 131 | 161 | — | — | — |

- The differences are content only: a two-line title, plus the detail line in the shell.
- Screenshots: `feat-1440-*.png`, `feat-390-*.png`.

### Game bar, first Tab: PASS
- **After load:** the first three Tabs are "Skip to content", "PLAYORA home", then "Games" (1440) or "Menu" (390). This holds on `/`, `/games`, the hub, boosting, shop, accounts, news and a package page.
- **Shortly after load:** Tab on the shop 1.5 s after load also gives "Skip to content".
- **At 390:** the bar centres the current item without moving focus (`scrollLeft`: shop 17, accounts 102, news 187 of 198).
- **At 1440:** the bar doesn't overflow, so it doesn't scroll (0/0).

### `/games` Shop count: FAIL
**What works:**
- "10+ items" is in the server HTML: it is present with JavaScript disabled.
- With JavaScript enabled it is there at the first mutation (8 ms), with no layout shift.

**What fails:** the `/games` row shows the count even when the figures are stale.
- **Repro:** at 05:44 UTC, both `/api/v1/catalog/games/mobile-legends/figures` and the site figures return `stale_at: 2026-11-19T16:31:00Z`, which is already past.
- **Viewport:** any width. Screenshot: `games-stale-count-1440.png`.

| Page | Clock "now" (stale) | Clock pinned to 16:10 UTC on 19 Nov (fresh) |
|---|---|---|
| `/games` | **"10+ items"** | "10+ items" |
| hub `/games/mobile-legends` | nothing | "24/7 support →", "10+ items" |
| home `/` | nothing | "10+ items" |

- **Why it matters:** STATS234 (AGENTS.md) says "Loading, failed and stale figures show nothing". The hub and home follow it through `useLiveFigures`; `/games` doesn't. The same figure is shown on `/games` and hidden one click later on the hub.
- **Cause:** `catalog/game-cards.tsx` calls `countOf(figures?.service_floors?.[…])` on the seed or resource without checking `stale_at`.
- **Fix:**
  - Pass the figures through the same deadline check as `useLiveFigures` (`now === 0 || Date.parse(stale_at) <= now` → no count), using the evidence clock.
  - On the server, have `loadFigureSeeds` drop a seed whose `stale_at` has passed, so the first HTML never contains a stale count.
- **Note (390, minor):** the count wraps away from its label, as "Shop 10+ / items" (`games-390.png`). Keep "10+ items" together with `white-space: nowrap`.

### Settled items: PASS
**`/games` name:**
- 24/30 px, weight 600, at every width.
- Rows are 120 px at 768, 1024 and 1440.
- At 390 the row is 231 px, because the thumbnail and services stack; R-037 sets no phone height.

**Hub thumbnail:**
- 160×90 beside the h1 at 768 (24,170 with the h1 at 208,170), at 1024 and at 1440.
- At 390 it is 112×63 above the h1 (`hubtop-*.png`).

**Phone strip:**
- At 390 there is no strip.
- The thumbnail starts 40 px under the game bar, the normal page gap, so the old 52 px gap is gone.
- The hub's intro sentence is hidden under 768. That is the existing `game-shell.css` rule ("Phones drop the lead"), unchanged from the baseline.

---

## 2. BT-07 round 2

### Stray caption: PASS
- **Article checked:** `season-38-patch-notes`, at 1440 and 390, both with normal loading and with every non-brand picture aborted.
- **Result:** no `<figure>` renders without its picture, and no leaf element starts with "·".
- **One "·" remains:** the separator in "Mobile Legends · Patch notes" (`.news-kind`), which is correct.
- Screenshots: `art-*-fail0.png`, `art-*-fail1.png`.

### Shop and accounts lists shifting on load: PASS
**Routes:**
- `/games/mobile-legends/shop`;
- `/games/mobile-legends/accounts`;
- `/accounts`;
- the boosting list;
- news;
- the article.

**Cold loads:** CLS **0.0000** on every route, two cold loads each, at 1440, 1280, 1024, 768 and 390. No layout-shift entry was recorded.

**Scrolling during load:** at 768 and 390 I wheel-scrolled 12 times every 50 ms from the `commit` event on the shop and both accounts lists. CLS stayed **0.0000**; in round 7 this case reached 0.46.

### Package ladder rows: PASS, with one note
Checked on `package_1` and `epic_to_legend`:

| Width | Rows | Emblem |
|---|---|---|
| 1440 | 747×72 | 56 px |
| 1280 | 653×72 | 56 px |
| 1024 | 541×72 | 56 px |
| 768 | 720×72 | 56 px |
| 390 | 358×56 | 40 px |

- No row has a stroke. The ten-stop track is hidden, and nothing overflows.
- **Reads well:** "From Epic II ★1" and "To Mythic ★1" state the climb in one glance, beside the "Fixed package" panel (`pkg-1440-package_1.png`, `pkg-390-package_1.png`).
- **Note (not a FAIL):** the 12 px mini track under the rows doesn't line up with them. At 1440 it runs from x 101 to 773, while the rows run from 64 to 811. It has no stop ticks, so at desktop width its lone jade segment reads like a loading bar.
  - **Fix:** align it to the rows' text inset and add the nine stop ticks.
  - **Or:** drop it on the package page from 768 up; the rows already say the climb.

### Failed account screenshot: PASS
Checked on `acc…0100` (three screenshots). Each failure was injected before hydration (immediate abort) and after it (abort after 2.5 s):

| Failed | Result |
|---|---|
| first only | "Reviewed screenshot 1 of 2", thumbnails images/1 and images/2, no broken image |
| second only | "1 of 2", images/0 and images/2 |
| all | no gallery label; the typographic card (755×472 at 1440, 358×224 at 390) |

- The list with every image failed shows five typographic cards, no "P" tile and no broken image.
- Screenshots: `accfail-*.png`, `accfail-list-*.png`.

### Account-detail secondary actions: FAIL
**Repro:** `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100`, at 1440, 1150, 1024 and 390. Screenshots: `accact-1440.png`, `accact-1024.png`.

**Measured:**

| Width | Refresh | Save | Ask |
|---|---|---|---|
| 1440 | x 843, padding-left 16 px | x 1103, 16 px | x 843, 0 px, alone on the second row |
| 1024 | 606, 16 px | 606, 16 px | 606, 0 px (stacked) |
| 390 | 16, 16 px | 16, 16 px | 16, 0 px |

**Problems:**
- The labels of Refresh and Save start 16 px to the right of "Ask about this account" and of the purchase card's edge. In the stacked layout the three labels form a ragged left edge (1024 screenshot).
- B's report says the group has "no inline padding", but two of the three buttons do.

**Cause:** in the features layer, `.account-detail-help .catalog-actions :is(.button, button)` has specificity (0,3,0) and sets `padding: var(--space-2) var(--space-4)`. It beats `.account-text-actions > :is(button, a)` at (0,1,1), which sets `padding: 0`. The `<a>` (Ask) isn't matched by the first rule, so only it gets 0.

**Fix:**
- Raise the group rule, e.g. `.account-detail-help .account-text-actions > :is(button, a)`, or exclude `.account-text-actions` from the `.catalog-actions` button rule.
- With the 32 px of padding gone, Refresh + Save measure 208 + 24 + 126 = 358 px. That fits the 386 px column at 1024, so R-072's "one row" can hold there too: let the group wrap instead of forcing a stack under 430 px.

---

## 3. BT-08 round 1

### 3.1 R-075 `/account`: PASS
| Width | Layout |
|---|---|
| 1440 | Main 699 px, rail 349 px (x 1027) |
| 1200 | Main 581 px, rail 291 px (x 877) |
| 1199 | One column: Needs you, In progress, rail blocks, Selling |
| 1024 / 768 / 390 | One column, as at 1199 |

- **Width:** the content is 1072 px at 1440, within 1120.
- **Rail:** Your wallet, Next session ("Fri 20 Nov, 19:13 GMT+7") and Recent messages (two).
- **Pay rows:** "Pay for Legend to Mythic · USD 20.00" and "Pay for Account purchase · USD 283.50". Account orders have no product field, as the brief allows.
- **In-progress rows:** titled "Mythic to Honor", "Custom rank boost", "Epic to Legend", "Shop purchase". "Mobile Legends" is never used as a row title.
- **`/account/wallet`:** at most 1072 px wide.
- **No sideways scroll** at any width.
- Screenshots: `account-*.png`.
- **Note:** the Next session block's link reads "All orders". "All sessions" or the order's Progress link would describe where it goes.

### 3.2 R-076 `/orders`: PASS
- **Title:** the product ("Legend to Mythic", "Custom rank boost"), or "Account purchase" / "Shop purchase" where there is no product.
- **Meta line:** "Fixed package · Mobile Legends · Ref a6626d9d", with the ref in Geist Mono.
- **Next action:** the jade line is kept ("Check payment instructions", "Follow delivery", "Waiting for staff review").
- **Width:** the list is 1072 px at 1440 (`orders-1440.png`).
- **Note:** on shop and account orders the meta repeats the title ("Shop purchase · Mobile Legends"). When there is no product title, the meta could start with the game.

### 3.3 R-077 order record: FAIL (minor)
Checked on `208636ff…0004` and `f188c5f3…0007`, at 1440, 1024, 768 and 390 on 5301, and on `…0007` on 5304.

**What passes:**
- **h1:** the product title at 32 px. "Order details" turns into "Mythic to Honor" or "Legend to Mythic" at 83–107 ms, at the same top (118 / 171 / 94 px) and height (37 px).
  - CLS is 0 on a cold load.
  - CLS is 0 on a client navigation from the `/orders` card, which lands on `/orders/:id/progress`, so the 10.1 link fix holds.
- **Ref and Copy:** the ref `208636ff` is in Geist Mono. Copy is a button named "Copy order reference", 44×24. Pressing Enter writes the full ID to the clipboard, and the `role=status` line says "Reference copied."
- **Removed:** no Refresh button and no "Updated …" line.
- **Latest update:**
  - From → To chips, with the reason in plain muted 14 px and no box;
  - "By PLAYORA support · 15 h ago" on 5304, a `<time>` titled "19 Nov, 17:43";
  - on 5301 the event is over a day old, so the line shows the date itself.
- **Keyboard:** from the h1, Tab gives ← Order list, Copy, the action, then the section tabs, all with a focus ring.
- **Forecast copy:** neither record has a forecast event, so it couldn't be seen. No staff wording appears.

**What fails: the status pill is not "by the h1".**
- **Repro:** `…0004` at 1440 (`rec-0004-1440.png`) or 390 (`m2-done-390-mid.png`).
- **Layout:** the h1 is at y 118. Under it come the page header's rule and then "← Order list". The pill and meta line ("In progress · Fixed package · Mobile Legends · 208636ff Copy") only start about 100 px below the h1. The title and the facts about it read as two blocks with a navigation link between them.
- **Spec:** R-077 places "one status pill by the h1" and the ref "in a mono meta line" under it.
- **Fix:** in `ui/record-shell.tsx` (`bare`) or `ui/page-header.tsx`:
  - move "← Order list" above the h1, like the package page's breadcrumb;
  - render the pill and meta line directly under the h1, inside the header, before its rule.

**Minor, same item:**
- **Rank names on the card's ladder at 1440:** "Mythical Honor" and "Mythical Glory" are 8 px apart, measured from text range to text range, so they read as one phrase (`m2-done-1440-mid.png`). At 1200–1280 the names wrap and the gaps are 30–40 px. Let "Mythical" names break onto two lines at every width, as they do at 1280.
- **Keyboard and tooltip:** the "15 h ago" `<time>` has `tabindex -1`, so its absolute-time tooltip is mouse-only. Consider showing the absolute time in the visible text for keyboard and touch users ("15 h ago · 19 Nov, 17:43"), or make it focusable.

**Fixture note:** on `…0004`, "Latest update: Awaiting payment → In queue" sits on an order that is "In progress", with "Kairo is working on your order: 60%". It is the newest event in the fixture's timeline, so it isn't a code defect. It is the same data caveat uxpro raised in round 0.

### 3.4 R-078 / R-079 order moments (5304, headless GPU): PASS
Every frame was sampled with `requestAnimationFrame`. The script recorded the moment attributes, the computed `clip-path` of the fill, the opacity of each check, the ladder's `data-fill`, the played keys and every `[data-money-slot]` (text, rect, transform, opacity). Data: `r8m.out`, `r8m2.out`.

**Completed boost (`…0007/progress`), at 09:10 Tehran, inside the window:**

| Width | What happens |
|---|---|
| 1440 | The ten-stop track (958 px) fills from `inset(0 44.4% 0 55.6%)`, which has zero width, to `inset(0 33.3% 0 55.6%)` between 125 and 740 ms, a 600 ms ease-out. The flag is written at 725 ms, 600 ms after seen. The Done check goes 0 → 1 in one step at 758 ms (D8). |
| 768, 390 | The mini rail fills the same way between 115 and 750 ms. |
| 1024 | The mini rail starts at y 817 in a 768 px viewport, so nothing plays or is written until it is scrolled into view. It then fills over 600 ms and writes the flag. |

- **Never full, then empty:**
  - The first sample with the card (`pending`) already has the zero-width inset.
  - The ladder goes `pending` → `initial` → `change`.
- **Second visit:** `play` is false and `data-fill="still"`.
- **Below the fold (1440×360):** no flag after 4 s at the top. After scrolling, `seen` is set, the fill runs and the flag is written 600 ms later (R-078).
- **Reduced motion:** the fill completes within one frame, and the flag is written immediately.
- **What is gone:** no painting, no separate moment region and no canvas.

**Payment (`…0005/payment`): the window had lapsed on 8101.**
- **Data:** the fixture's `payment_verified` event is `2026-11-19T02:13Z`; at 05:40 UTC on 20 Nov that is 27.5 h old. `momentFor` gives no moment after 24 h, so no `data-moment` appears at any width.
- **For the parent:** the brief's payment check needs the same per-request time fix the estimate expiry got. Otherwise no reviewer sees it after 02:13 UTC.

I checked the payment moment with `page.clock.setFixedTime("2026-11-19T03:00Z")`. This affects only `Date`; CSS animations and `requestAnimationFrame` run normally.

| Width | What happens |
|---|---|
| 1440 | The "Paid" segment is held at `inset(0 100% 0 0)` until seen, then fills between 103 and 471 ms (320 ms ease-out). The flag is written at 423 ms, 320 ms after seen. The check goes 0 → 1 at the fill's end (D8). |
| 768 | The same. |
| 1024, 390 | The "Paid" step is below the fold (y 883 and 887), so it holds and plays on scroll. |

- **Below the fold (1440×300):** no flag until scrolled; then the same 320 ms fill.
- **Reduced motion:** filled within one frame.
- **Second visit:** filled, no animation.
- **Known limit (A):** I saw no "filled → empty" frame before the decision. The first sample with the card already holds the segment empty.
- **Artefact:** with the clock pinned to 19 Nov, the header's wallet and avatar slots stay empty (`m2-payclk-1440-mid.png`). That comes from the pinned clock; unpinned runs show the header normally.

**Money:** "Paid USD 48.00 from your wallet" keeps the same rect at every frame of every run, with `transform: none` and `opacity: 1`, during and after the fill. No amount sits inside a step.

### 3.5 R-080 conversation: PASS, with one deviation noted
- **Placement:** "Show earlier messages" (thread `…0001`) is a 14 px text button with no fill, 30 px tall and centred within 7 px. It is underlined on hover at 1440 and 390.
- **Primary:** "Send message" is the only filled button in the conversation at 1440, 768 and 390. The thread list's selected row at 1440 is a tint, not a button fill.
- **Deviation:** the colour is jade `rgb(91,227,160)`; R-080's agreed text says "muted". It is still a quiet text button, and jade marks it as an action. The designer may keep it or switch it to `--text-muted`; this isn't a FAIL.
- Screenshots: `conv-0001-*.png`.

### 3.6 R-081 sell page: PASS
- **Page, not a dialog:**
  - the h1 is "Sell your Mobile Legends account";
  - "← Selling" is above the stepper (1 Account / 2 Photos & video / 3 Review, step 1 current);
  - there is no close button.
- **Validation:** an empty "Save and add photos" focuses the "Account title" input and marks six fields `aria-invalid`, each with one message, under "6 fields need an answer". Filling two fields moves focus to "Highest rank", with "4 fields need an answer".
- **Number inputs:** 118 px wide at 16 px (about 12ch), with no "· 1" after the labels.
- **Leaving:** with unsaved input, "← Selling" doesn't leave. It shows "Keep your submission drafts?" (`role=alert`, focused). "Discard drafts and leave" goes to `/sell`.
- **Labels:** "Hero", "Skin", "Matches" and the lower-case help text are catalog content (brief §4), not judged.

**Notes (not FAILs):**
- **Leave prompt** (`sell-leave-1440.png`): this is the shared record draft boundary from the baseline, now shown on the sell page.
  - It has two filled jade buttons, so the destructive "Discard drafts and leave" looks as primary as "Stay on submission".
  - Its h2 is 32 px, the page-title size.
  - Its copy says "Your saved draft stays" beside a button that says "Discard drafts".
  - Worth a pass in the batch that owns shared dialogs: one primary ("Stay"), a quiet or danger secondary, a section-size heading, and copy that matches the action.
- **Deep link:** `/sell/new?slug=mobile-legends&step=media` with no draft shows step 1 but keeps `&step=media` in the address. Under R-044's rule the address should agree with the visible step (drop `step` when it falls back). I didn't save a draft to test the real deep link, because that would write to the shared 8100 fixture.

### 3.7 Money (BT-08): PASS
- **Order amounts:** 0 changed frames through both fills (§3.4).
- **Featured rows:** the same as A's run.

---

## 4. New finding: account total wraps at 1024 (FAIL, minor)
- **Repro:** `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100` at 1024×768 (`accact-1024.png`).
- **Problem:** the purchase summary's total breaks into "USD" and "105.00" on two lines, in the 386 px card.
- **Fix:** keep the total together (`white-space: nowrap`) and let the price token step down a size in narrow cards, or put the "Total" label above the figure there.

## 5. Other notes
- The footer still has "Animated scenes Auto / On / Off" (BT-10a, known).
- **For the parent (fixture):** the payment moment on 8101 has passed its 24-hour window (§3.4), and the 8100 figures are stale, which is how the `/games` FAIL showed up.
