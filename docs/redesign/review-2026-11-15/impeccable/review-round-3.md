# Impeccable: review round 3 (BT-01 round 3, BT-02 round 2, BT-03 round 1)

16 November 2026. Review servers on `impeccable.localhost` (5301–5303), B's build 4. The fixture was fresh after §14, so I signed in again.

## Method
- **Browser.** Headless Chromium from `frontend/node_modules`, run with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, with a fresh context per case.
- **Liveness.** Checked before every timing result: `document.timeline` advanced, and there were about 60 rAF frames a second in each run.
- **Viewports.** 1440×900, 1366, 1280, 1200, 1024×768, 768×1024 and 390×844. Reduced motion uses `reducedMotion: "reduce"`.
- **Keyboard.** Real key presses.
- **Network.** POST requests recorded per case.
- **Evidence.** Screenshots and JSON in `screenshots/r3/`: `r3-bt03.json`, `r3-b.json`, `r3-c.json` and `r3-bt02.json`.

| Item | Verdict |
|---|---|
| BT-01 R-042 interim (final round) | **PASS** |
| BT-02 R-007 Loading shell | **FAIL** (order record h1) |
| BT-02 R-010 Admin primary centring | **PASS** |
| BT-02 R-012 Enable authenticator | **PASS** |
| BT-02 R-013 Refresh controls | **PASS** |
| BT-02 R-017 Empty and error | **PASS** |
| BT-02 R-030 Failed pictures | **FAIL** (story overlay emblems; the backdrop is known and fixed in source) |
| BT-02 regression check | **PASS** |
| BT-03 R-041 Ladder (phone sheet part) | **FAIL** |
| BT-03 R-042 Invalid goal (P0) | **PASS** |
| BT-03 R-043 Equal goal | **PASS** |
| BT-03 R-044 Continue validation | **PASS** |
| BT-03 R-045 Live estimate | **PASS** |
| BT-03 R-046 Sticky | **PASS** |
| BT-03 R-047 Long climb (P0) | **PASS** |
| BT-03 R-048 Fixed sizes, D2 | **FAIL** (1200–1439) |
| BT-03 R-049 Names, divisions, stars | **FAIL** |
| BT-03 R-050 Never overlap | **FAIL** (1200–1279) |
| BT-03 R-051 to R-059 | **PASS** |
| Owner decisions D1, D3, D14, D15 | **PASS** |
| Owner decision D16 (phone sheet) | **FAIL** (names collide) |
| PR-1, PR-2, PR-3 | **PASS** (PR-1 with the BT-04 deferral accepted) |
| PR-6 (phone sheet) | **FAIL** (with D16) |
| A's motion parts | **PASS** |
| Money stays still | **PASS** |

## 1. BT-01 round 3: R-042 interim: PASS

Every required preference was filled: Southeast Asia, Singapore, play on my account, completion 24–72 h.

| Case | Viewport | Estimate POSTs | USD shown | Message |
|---|---|---|---|---|
| Mythic ★20 → ★10 | 1440 | 0 | none | "Your goal must be above Mythic, 20 stars" |
| Mythic ★20 → ★10 (via From and To sheets) | 390 | 0 | none | as above |
| Mythic ★20 → ★20 (equal) | 1440 | 0 | none | "Your goal must be above Mythic, 20 stars"; Warrior to Legend dimmed |
| Mythic ★20 → ★21 | 1440 | **1** | "USD 5.35" | none |
| Mythic ★20 → ★21 | 390 | **1** | "USD 5.35" in the bar | none |
| Epic V ★2 → Mythic, then current Mythical Glory | 1440 | 0 after the change | none | "Your goal must be above Mythical Glory" |

Screenshots: `r042-final-below-1440.png`, `r042-stars-below-1440.png`, `k-phone-390.png`.

The P0 is closed for every route I could find into a below-current goal: by rank, by stars, by a later change to the current rank, and on the phone.

## 2. BT-02 round 2

### R-007 Loading shell: FAIL (order record only)
- **Measured.** Run under `slow&ms=3000`, sampled for 16 s until no "Loading" text remained, with liveness held (`r3-bt02.json`).

| Route | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/account` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| `/orders/208636ff…?section=progress` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| `/booster/calendar` | 0.0019 | 0.0045 | 0.0045 | 0.0054 |
| `/orders`, `/booster` | ≤ 0.0075 | | | |

- **What passes.**
  - Every CLS is far under 0.05: the `/account` help line and the record banner no longer shift.
  - "Sign in" never shows, and "Loading order…" and "Refresh order" are gone.
  - `/account` and the booster calendar keep their h1 fixed.
- **What fails.** On the order record the h1 does not stay put. The acceptance says "the h1 does not move".
  - The sampled h1 top is 118 then 113 at 1440 and 1024, and 171 then 166 at 768.
  - Visually it is worse than 5 px. At 3 s the page shows the 32 px "Order details" header row above the skeleton (`r007-record-768-3000.png`).
  - By about 6–9 s that row is gone and the skeleton has jumped up about 88 px to sit under the tabs (`r007-record-768-9000.png`).
  - At about 10–11 s the record appears with its own small title "Order 208636ff" (`r007-record-768-12000.png`).
  - The swap remounts the skeleton, so CLS doesn't register it, but the visitor sees the heading vanish and the page jump.
- **Repro:** at 768×1024, sign in as maya, then open `/api/v1/__review/scenario?name=slow&ms=3000` and `/orders/208636ff-0de7-4000-8000-000000000004?section=progress`. Watch from 3 s to 12 s.
- **Required fix.**
  - Keep one page heading in one place from the first frame to the loaded record. Either:
    - keep the visible "Order details" h1 row throughout, with the record's "Order 208636ff" under it; or
    - render the record's title as the h1 in that same row from the first frame, with a fixed-width skeleton for the reference until it loads.
  - Keep the first skeleton mounted until the record replaces it. Don't swap it for a second skeleton that starts higher.

### R-010 Admin primary centring: PASS
`/admin/login`, `/booster/login` and `/login` primaries, and the real admin "Verify" step: label centre equals button centre (720 = 720 at 1440), `display: grid`, jade (`r010-admin-verify-1440.png`).

### R-012 Enable authenticator: PASS
At 1440 and 390, as `new` on `/account/security`:
- **Empty code, or three digits:** 40% jade tint `color(srgb 0.185 0.441 0.319)`, label `rgb(238,243,236)` (about 5.3:1), opacity 1, not `disabled`. Enter with three digits shows "Enter the complete verification code using numbers only.".
- **Six digits:** solid jade `rgb(91,227,160)` with `rgb(4,20,12)` label, 510×48 at 1440 and 358×48 at 390. Enter opens "Save your recovery codes" (`r012-empty-*.png`, `r012-six-*.png`).

### R-013 Refresh controls: PASS
- **Customer and booster pages show no button or link naming refresh:** `/account`, `/orders`, `/support`, `/account/wallet`, `/notifications`, `/sell`, `/account/security`, the order record, `/booster`, `/booster/orders`, `/booster/calendar`, `/booster/wallet`, `/booster/earnings` and `/booster/notifications`.
- **Staff pages:** `/admin/orders` and `/admin/support` show one `staff-refresh-button`; `/admin/finance` shows two (queue and top-ups), each a 16 px icon with "Updated …". The text button is gone.

### R-017 Empty and error: PASS
- **`/support` empty, at 1440 and 390:** the only control is "New conversation". No search and no Filters. A 40 px icon, "No conversations yet" and one line (`r017-support-empty-*.png`).
- **Errors:**
  - `/account`: "Your orders and messages didn't load", with one "Try again".
  - `/support` and `/orders`: one region error each, with one "Try again", and no search or filters.
- **Note:** an empty `/support` still has a "Conversation results" heading over the empty block. Drop it when there are no results; that is copy, not a FAIL.

### R-030 Failed pictures: FAIL (story overlay emblems at 390 and 768). The backdrop is known and fixed in source.
- **What passes.**
  - With every picture request aborted, at 1440 (with and without reduced motion) there are no visible broken images on `/`, the hub, `/boosting`, the configurator, shop, accounts or news.
  - The stage frames lose their ground and their `::after` hairline (A's ScenePoster fix).
  - Ladder emblems fall back cleanly.
- **Known, fixed in source (brief addendum).** At 390 and 768 the home story's climb backdrop `climb-640.avif` (`.story-climb-picture img`, 356×356) still shows the broken-image glyph on build 4.
  - B's source change (`story.tsx` `data-failed`, `story.css:85`) hides it in the next build.
  - Recorded as known and fixed in source, not a new FAIL.
- **What fails (a different broken image).** Inside the same box, the overlay's two rank emblems are SVG `<image href={rankSprite}>` elements in `svg.story-climb-overlay` (`app/home/story.tsx:216`). They draw two more broken-image glyphs when the sprite fails, found with `elementsFromPoint` at the box centre (`r030-story-climb-390.png`, the two small glyphs mid-box).
  - B's source fix covers only the backdrop `<img>`, not these `<image>` elements. They would still show in the next build.
- **Repro:** at 390×844, abort image requests (`route.abort()` for `.avif`, `.webp`, `.png`, `.jpg`), open `/` and scroll to "Pick where you are and where you want to be".
- **Required fix:**
  - Give the overlay's `<image>` elements the same failure path: `onError`, plus a mount-time check through an off-screen `Image()` of `rankSprite`, then `visibility: hidden` on the `<image>`.
  - Or hide the whole `.story-climb-overlay` emblems when the sprite failed, keeping the trail and ticks. The ladder's `RankEmblem` falls back to the service icon, and the story can do the same.

### Regression check on the BT-02 items that passed: PASS
- **Wallet chip at 390:** "USD 65.61", credit dot, full accessible name.
- **Notification rows:** 7 single-link rows; the link now fills the row (356 = 356 px); one "Mark all read".
- **Wallet hash change:** zero API requests.
- **Sign-in:** one inline error each on `/login` and `/admin/login`, and no art.
- **Staff refresh** on `/admin/orders`: 16 px icon, "Updated just now".

## 3. BT-03 round 1: Rank Ladder and Goal step

### PASS items, with what I measured
- **Layout (R-041, R-056, R-057, R-058).** One horizontal listbox of ten stops, Warrior to Mythical Immortal, at 1440, 1280, 1200, 1024 and 768. `<canvas>` count 0, no painted stair, no camera. Both ends show family, division and stars as text ("Epic V ★2", "Legend V ★0").
- **Sizes at the acceptance widths (R-048, D2).**
  - 1440: 56 / 72 / 80 px emblems, pitch 85.1 px, stop hit area 85×132.
  - 1024: one column, 56 / 72 / 80 px, pitch 95.2.
  - 768: 40 / 56 / 64 px, pitch 67.2, hit area 67×116.
  - Track 851 / 952 / 672 px. No horizontal scroll.
  - 1200–1439 fails; see §3.2.
- **Editing switch (D3).** A visible "Now / Goal" radiogroup above the track that starts on Now. After the current rank is picked, by click or by Enter on the keyboard:
  - it moves to Goal;
  - the polite live region says "Editing your goal. Pick your goal rank.";
  - the listbox is renamed from "Current rank" to "Goal rank".
- **Keyboard (R-051, R-054).**
  - Tab from the switch lands on the first stop, with a solid focus-visible ring.
  - ArrowRight ×2 moves to Master; Enter selects the current rank; ArrowRight ×2 then Space selects the goal Epic.
  - The accessibility tree has unique names: options by family; "Lower/Raise current division", "Lower/Raise goal division", "Current stars (0–5)", "Goal stars (0–5)", plus a "Your climb" list with "Current: Epic V, 0 stars" and "Goal: Epic I, 3 stars".
- **Invalid goal (R-042 P0, D1), at 1440 and 768.** Current Mythical Glory, goal Mythic:
  - the goal stays selected;
  - the stretch is a 45° amber `repeating-linear-gradient`, with an amber ring on the goal and a neutral ring on the current rank;
  - the message "Your goal must be above Mythical Glory" comes with **Set goal to Mythical Immortal**;
  - the summary reads only the message, with no climb and no USD;
  - both Continue buttons have `aria-disabled="true"`, are not `disabled`, have `tabIndex` 0 and `aria-describedby` pointing at the message, with a muted label at about 8:1;
  - pressing Continue keeps "1 Goal", leaves the URL unchanged, sends zero POSTs and moves focus to the message;
  - the fix button sets the goal to Mythical Immortal in one press (`b-invalid-1440.png`, `b-invalid-768.png`).
- **Equal goal (R-043, R-053).**
  - Epic V → Epic V, reached with "Lower goal division" from Epic IV, shows "Your goal must be above Epic V" once.
  - The four stops below Epic are dimmed and `aria-disabled`.
  - "Pick a rank above" no longer appears anywhere (`c-equal-1440.png`, `c2-equal-stars-1440.png`).
- **Nothing chosen (R-044).** Continue stays on Goal with focus on "Choose your current rank". It sends zero POSTs and leaves the URL unchanged (`d-empty-continue-1440.png`).
- **Live estimate (R-045).**
  - One `POST …/estimate` 418 ms after the last change; none while current stars is empty or invalid.
  - The card stays 370.6 px and the price row 63 px before, through six "Updating…" samples and after, with a 1.5 s delayed response.
  - The figure is `.ui-money-number` in champagne `rgb(232,201,138)` with tabular figures, and equals the API's `amount_minor` (1000 → "USD 10.00"). No animation (`e-estimate-1440.png`).
- **Sticky (R-046, PR-1).**
  - From 1200 the 8/4 split is back, and the summary card is the only sticky content (`top: 88px`); the header and game bar are site chrome.
  - At 1024 and 768: one column, with the summary as the bottom bar (78 px) and nothing sticky at the top.
  - I accept B's deferral of the inline summary card and the exact 64 px bar to BT-04 (R-061). The bar already holds the estimate and the D1 Continue, so nothing is lost meanwhile.
- **Long climb (R-047 P0).** Warrior II → Mythical Immortal: all ten stops; current 72 px and goal 80 px, the same sizes as a one-step climb. Both ends as text ("Warrior II", "Mythical Immortal ★100") (`f-long-1440.png`).
- **Same family (R-050 at the acceptance widths, PR-2, D14).** Epic V ★0 → Epic I ★3:
  - one emblem at the Epic stop, 80 px at 1440, 1200 and 1024, 64 px at 768, with nothing offset;
  - two rings, neutral inside and jade outside;
  - one line "Epic V ★0 → Epic I ★3";
  - five 6 px ticks in a 54 px row (12 px pitch), all on for V to I, `aria-hidden` and not controls;
  - text, emblem and tick boxes are disjoint, and nothing reaches the Grandmaster or Legend emblem at any width (`g-same-family-*.png`).
- **Stars-only (D15).** Mythic ★20 → ★21 draws `.rank-ladder-bar` (60×4 px) with the label "Mythic ★20 → Mythic ★21" (`d15-stars-only-1440.png`).
- **Stars (R-055, PR-3).**
  - The labels carry the catalog range: "Current stars (0–5)", "Goal stars (0–5)"; Mythic gives 0–24 and Mythical Glory 50–99.
  - Current stars starts empty; "Add your current stars" appears in the summary and on the phone From row; no POST fires until it is valid.
  - Goal stars shows 0.
  - Typing 9 gives "Epic V has 0 to 5 stars.", hides the hint, sends no POST, and "9 stars" never reaches the summary.
- **Empty state (R-059).** Ten idle 56 px stops with "Pick your current rank".
- **Motion (A).** Measured from the home "Build this climb" hand-off ("We filled in Epic V to Legend V.").
  - The fill goes pending (127 ms), then initial (143 ms). The clip-path grows from 55.6% to 44.47% with ease-out samples, done by about 600 ms (`r3-c.json`, and the hand-off run in my scratchpad).
  - Scrolling away and back leaves `data-fill="change"`, with no replay and no running animation except the header edge.
  - A later goal change on a valid climb animates the right inset 44.4 → 22.35% over about 290 ms of samples.
  - Under reduced motion the first fill is complete by the next frame (165 ms after initial) and a change is complete in the first sample.
- **Money (OA-1).** `getAnimations()` on the price element and its ancestors stayed at 0 in every frame, during the ladder fill too. The value changed once, "USD 10.00" → "USD 20.65", with no intermediate figures.
- **R-052.** In Goal mode, pressing the current family's stop selects the next division above, never the current rank. I accept B's reading.
- **Admin boundary.** Not re-run by me; B's §4 step 9 and A's boundary check report no scene code in admin or booster.

### 3.1 FAIL: R-049 names (and D16 / PR-6 on the phone)
- **Repro (desktop):** open `/games/mobile-legends/boosting/custom` and look at the "Grandmaster" stop name.
  - It breaks inside the word, as "Grandmaste / r" at 1440 (the acceptance width) and "Grandmas / ter" at 1200, 1280 and 1366.
  - At 768 it reads "Grandma / ster".
  - Only 1024 fits on one line (measured as two lines for a one-word name; `a-valid-1440.png`, `overlap-onestep-1200.png`, `a-valid-768.png`).
  - Cause: the stop is exactly one pitch wide (67–85 px), and the name has `overflow-wrap: break-word` at 14 px.
- **Repro (phone):** at 390, press **From**. In the 5×2 sheet the name under the Grandmaster emblem is wider than its 68 px cell and runs into "Epic", so it reads "GrandmasterEpic" (`k-sheet-390-b.png`). That breaks D16's "the name under each emblem" and PR-6.
- **Required fix:**
  - Never break a rank name inside a word. Use `overflow-wrap: normal; hyphens: manual`, and let the name use the gap: `inline-size: max-content; max-inline-size: calc(var(--ladder-pitch) + 16px)`, centred, at 13 px when the pitch is below 84.
  - Where it still doesn't fit (768, phone sheet), allow a soft hyphen in the text, "Grand&shy;master", so the break reads "Grand- / master".
  - In the phone sheet, give names `max-inline-size: 100%` of the cell with the same soft hyphen, so neighbouring names never touch.
  - Add a test that no `.rank-ladder-name` has more lines than words at 1440, 1200, 1024, 768 and in the sheet.

### 3.2 FAIL: R-048, R-050 and the owner's D2 at 1200–1439 (the brief's question)
- **Measured:** the 8/4 column gives the track:

| Width | Track | Pitch | One-step climb (Epic 72 px → Legend 80 px) |
|---|---|---|---|
| 1200 | 733 | 73.3 | **overlap 2.7 px**; the rings touch (`overlap-onestep-1200.png`) |
| 1280 | 744 | 74.4 | **overlap 1.6 px** |
| 1366 | 801 | 80.1 | 4.1 px gap; the rings almost touch |
| 1440 | 851 | 85.1 | 9.1 px gap |

- **Does it break D2?** Yes.
  - The owner chose 56 / 72 / 80 px with emblems at least 84 px apart.
  - From 1200 to about 1439 the build keeps the sizes but not the spacing.
  - At 1200–1279, R-050's "never overlap" also fails on the most common climb, a one-step climb.
  - The plan's PR-1 says "the ladder spans the full content width at D2's desktop sizes", so a narrower column was never agreed.
  - 1280 and 1366 are common laptop widths, so this is not an edge case.
- **Layout that fixes it without a new owner decision:**
  - From 1200 to 1439, put the "Your goal" card's ladder **across the full content width, above the 8/4 split**. The track is then about 1136 px at 1200 and 1238 px at 1366, so the pitch is at least 84 at every width.
  - The Now / Goal switch and the ladder sit in that full-width band. The stars, divisions and other Goal fields continue in the 8 column below, beside the sticky summary card (`top: 88px`).
  - This keeps D2's sizes and pitch, PR-1's "only the summary card sticky" and R-046.
  - From 1440 the current layout already fits and may stay. Using the full-width band at every width ≥ 1200 is simpler and fine too.
- **Alternatives that need a decision:**
  - (a) Start the 8/4 split at 1440 and use the one-column bottom-bar layout up to 1439. That changes PR-1's 1200 breakpoint, so all five reviewers would need to agree.
  - (b) Use the 768 sizes (40 / 56 / 64) between 1200 and 1439. That changes D2 and needs the **owner**.

  I recommend the full-width band, which needs neither.

### 3.3 FAIL: R-041 phone sheet presentation (with D16 / PR-6)
- **Repro:** at 390, press **From**.
  - The "sheet" is a full-screen dialog (0, 0, 390×844).
  - Its ten cells sit in the top 260 px, above about 580 px of empty panel (`k-sheet-390-b.png`).
  - R-041 and the plan specify **bottom sheets**.
- **What passes:** focus starts in the radio group. Tab cycles Close, the group and the browser chrome (native modal behaviour; it never reaches the page behind). Escape and a pick both return focus to the From row. Cells are 68×90 with 48 px emblems, 5 per row in 2 rows. The From and To rows are 354×56. The mini track is 12 px. No sideways scroll.
- **Required fix:**
  - Anchor the dialog to the bottom (`margin: auto 0 0`, `max-block-size: 85dvh`, top radius 16) so it sizes to its content, about 300 px.
  - Leave the page visible under the scrim, as the filter sheet does at 480–767.
  - Fix the names as in §3.1.

### 3.4 Smaller notes (not FAILs)
- **R-044 copy.** With nothing chosen, an error summary also appears: "Check the highlighted details before continuing: **Starting rank / division**: Choose your current rank". "Starting rank / division" is the label of the retired grid. Use "Current rank", or drop the summary line on Goal (R-011's one-message rule).
- **D1 description.** Continue's `aria-describedby` points at the message container, which includes the fix button. A screen reader then reads "…above Mythical GlorySet goal to Mythical Immortal", with no space. Point it at the message text only.
- **Spacing.** At 1440 there is about 80 px of empty space between the ladder labels and "Current division", and a similar gap at 390 under the mini track. Check this when BT-04 reworks the Goal step.
- **Two Continue buttons at ≥ 1200** (form and summary card) are R-062 (BT-04).
- **Hub and boosting list loading the configurator chunk.** Acceptable to move to BT-06; it's +4.1 KB with no visual effect.
