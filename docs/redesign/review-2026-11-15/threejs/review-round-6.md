# threejs: review round 6 (BT-03 `?step=`, BT-04 r3, BT-05 r2, BT-06 r1), 20 November 2026

Reviewer: threejs. Build 8.1 on `threejs.localhost:5301`: asset fingerprint `8c27e921…`, the same as A's run on 5401.

Judged against:
- `register.md` §5 and `owner-answers.md`;
- the plan's BT-05 and BT-06 acceptance;
- `round-brief-6.md`;
- my round-5 addendum (the two conditions for C).

**Method.**
- Probes are my own Playwright scripts in `screenshots/r6/`; every output (`*.json`, `*.txt`, `*.log`) and screenshot is in that folder.
- Layout, CLS, keyboard and history were measured in headless Chromium. The money and lifecycle checks ran with the GPU arguments.
- Sign-in and fixtures use the review endpoints on 5301 only.
- Four viewports throughout (1440 × 900, 1024 × 768, 768 × 1024, 390 × 844), plus 1440 at 2×, 1280 × 800 and 360 × 740 where they matter.

## Summary

| Batch | Result |
|---|---|
| BT-03 `?step=` (last round) | **PASS.** The round-5 case is fixed. One residual history quirk is recorded in §1; it is not a FAIL. |
| BT-04 r3 | **PASS** |
| BT-05 r2 | Hero C, first screen, R-035 font on home, assets 1, 7, 8 and 9, money check and negatives: **PASS**. **FAIL:** "Build this climb" with an invalid climb drops the visitor's ranks without a word (§3.2). |
| BT-06 r1 | R-037, R-038, R-039 and R-040, A's lifecycle check, no WebGL: **PASS**. **FAIL:** R-035 not applied on the hub and the boosting list (§4.2). **FAIL (minor):** `/games` loads the full Geist Mono ASCII font (§4.3). |

## 1. BT-03 `?step=`: PASS

Probe: `stepaddr.mjs` at 1440 and 390, in Maya's session. The browser's own history entries were read with the Navigation API after every step (`stepaddr-1440.txt`, `stepaddr-390.txt`; summarized with `summ.py`).

| Path | 1440 and 390 |
|---|---|
| Review order | `?step=review`, dialog open, focus on its title, one `validate` |
| Back | `?step=details`, dialog closed, focus on "Review order" |
| **Forward into review (the round-5 case)** | **`?step=review`, dialog open, focus on its title, one `validate`.** Repeated twice: the same each time. |
| Escape in the page, then Forward | Back to the Details entry, then Forward reopens the dialog |
| Forward with answers that no longer pass (timezone "Mars/Olympus") | No dialog. The entry becomes `?step=details`, "Choose a time zone from the list." shows and focus is on the field. Forward then stays put, and Back/Forward stay on Details. |
| Reload with the dialog open | Goal, the param dropped, the restored-choices notice shown |
| Old `?step=details` and `?step=review` links | Goal, the param dropped |

The address names the visible step on every path. The round-5 failure (Forward showing `?step=review` with no dialog) no longer occurs.

**Residual (not a FAIL; please fix in passing).** A review dialog that was *reopened by Forward* and is then closed in the page replaces its entry with Details. That leaves two Details entries, so the next Back appears to do nothing.
- Repro, 1440 and 390 (`min2-1440.txt`, `min2-390.txt`; `stepaddr-1440-*-n-escape2.png`, `-n-back1.png`):
  1. Review order.
  2. Escape.
  3. Forward (the dialog reopens).
  4. Escape.
  5. Back: still Details. Entries are `goal, details, details`. A second Back reaches Goal.
- Why it isn't a FAIL: R-044's rule ("`?step=` matches the visible step") holds on every path, and nothing is mislabelled or lost.
- Cause (`catalog/public.tsx`): `reviewPushed` is false when the dialog was opened by the Forward check, so closing it takes the `replace` branch instead of `navigate(-1)`.
- Fix: set `reviewPushed.current = true` when the Forward check opens the dialog. A `review` entry only ever sits on top of a Details entry (it is pushed only from Details, and `decline` replaces it), so going back one entry is always correct.

## 2. BT-04 round 3: PASS

Probe: `bar.mjs`. Details step, `slow&ms=2500`, then "Exactly 100%" chosen. The bar was sampled every animation frame for 7 s (`bar-out.json`, `bar-*.png`).

| Viewport | Bar sequence | "No estimate yet" | Bar height |
|---|---|---|---|
| 1024 × 768 | USD 10.00 → "Updating…" `[data-updating]` at 453 ms → USD 10.00 at 6.9 s | never | 21 px throughout |
| 768 × 1024 | the same (Updating… from 455 ms) | never | 21 px |
| 390 × 844 | the same (from 458 ms) | never | 21 px |
| 1024, reduced motion | the same (from 447 ms) | never | 21 px |
| 1440 × 900 | no bar; only the card, which shows `data-updating` | — | — |

## 3. BT-05 round 2

### 3.1 Hero C, first screen, assets, fonts: PASS

Probe: `home6.mjs` across seven viewports, signed out (`home6-out.json`, `home6-*.png`).

| Viewport | "Build this climb" | In view |
|---|---|---|
| **1440 × 900** (1× and 2×) | 785–837 | yes |
| 1280 × 800 | 742–794 | yes |
| **1024 × 768** | 706–758 | yes |
| 768 × 1024 | 571–623 | yes |
| **390 × 844** | 558–610 | yes |
| 360 × 740 | 558–610 | yes |

- **Hero contents.**
  - No steppers: the only inputs are the Now/Goal switch; on phones, the From/To rows.
  - No price, no money hooks and no POST at any width.
  - The label reads "Example climb. Pick your own ranks."; the ladder is a `listbox` with 10 stops.
- **No 3D.** 0 `getContext("webgl…")` calls and no canvas, before and after scrolling the whole page.
- **CLS:** 0 at every width when signed out.
- **R-035 font (home): PASS.**
  - `/` requests only `playora-sans-latin` and `geist-mono-subset`, at 1×, 2× and 3× and at all seven viewports.
  - Featured meta is in Playora Sans; only "7" and "2" are Geist Mono.
- **Asset 1: PASS.** `ranks-128-v2.avif` at 1×, `ranks-256-v2.avif` at 2× and 3×, on home, the hub and the boosting list.
- **Asset 7: PASS.** The home Accounts row has a 96 × 72 decorative picture (`alt=""`).
  - Note: it loads `accounts-card-800.avif` (22.5 KB) at every DPR. A 288 w copy of the same approved file would cover 3× and save about 18 KB. This is optional.
- **Asset 8: PASS** on source, tests and file:
  - `og:image` points to `playora-share-v2.jpg`, 1200 × 630, 111,690 B, served as `image/jpeg`;
  - `twitter:card` is `summary_large_image`, with no `twitter:image` (`brand/share.test.tsx`).
  - The review server has no HTTPS public origin, so `shareMetadata()` emits no tags there by design. Check the tags once on a configured origin before release.
- **Asset 9: PASS.**
  - The `apple-touch-icon` (180²) and `manifest` links are in the head.
  - The manifest is `display: browser` and lists icon-192 (`any`) and the maskable 192 and 512.
  - All four PNGs are 200 `image/png` at their stated sizes.

### 3.2 Hero C conditions (my round-5 addendum)

Probes: `heroc.mjs` and `heroinv.mjs` at 1440 and 390, signed in.

| Condition | Result | Evidence |
|---|---|---|
| Keyboard model (BT-03) | **PASS** | <ul><li>Tab from the switch lands once on the track, on the `option` with `tabindex=0`; only one stop is tabbable.</li><li>ArrowRight and Home move focus, and Enter and Space choose.</li><li>2 px solid focus ring.</li><li>Phone: the To sheet opens with focus on the current goal, and has no steppers.</li></ul> |
| R-042 in the hero | **PASS** | Now → Mythic with the goal at Legend (`heroinv-1440-above.png`):<ul><li>the goal is kept (Legend, `data-invalid`, amber ring);</li><li>an amber 45° hatch spans 135 px;</li><li>"Your goal must be above Mythic" shows with "Set goal to Mythical Honor";</li><li>no jade on the invalid stretch.</li></ul>Same at 390. Same-rank case: "Your goal must be above Legend V". |
| Hand-off carries ranks only (valid pair) | **PASS** | Epic V → Mythic gives "We filled in Epic V to Mythic. Change anything below." Only ranks are named; current stars are empty with "Add your current stars"; the summary reads "No estimate yet" and no estimate is sent until the stars are in. Same at 390. An untouched example says "We filled in the example climb, Epic V to Legend V". |
| **Hand-off with an invalid climb** | **FAIL (P2)** | See below |

**FAIL: "Build this climb" with an invalid climb drops the visitor's ranks without a word.**
- **Repro** (1440 × 900 and 390 × 844, signed in or out):
  1. On `/`, keep Goal = Legend and set Now = Mythic. At 1440: focus the Now switch, Tab, Home, ArrowRight × 6, Enter. At 390: the From sheet, Mythic.
  2. The hero shows the R-042 state correctly.
  3. Press the jade "Build this climb" (enabled, no `aria-disabled`).
- **Result:** the configurator opens on Goal with neither rank chosen ("Pick your current rank", "Choose your goal rank") and no notice. The same happens for a same-rank pair.
- **Screens:** `heroinv-1440-above.png` → `heroinv-1440-above-handoff.png`; `heroinv-390-*`; data in `heroinv-1440.json` and `heroinv-390.json`.
- **Cause:** `catalog/climb-choice.ts`, `climbChoiceHandoff()`, `if (from < 0 || to <= from) return;` discards the whole choice. Meanwhile the hero's primary action looks and behaves as if the climb were ready.
- **Why it fails:**
  - C-1 and my condition 1 require "Build this climb" to carry the visitor's pair; it carries nothing.
  - R-042's principle (the visitor's goal is kept, never silently dropped) breaks across the hand-off.
  - The configurator's own primary action does not behave like this (D1).
- **Fix (recommended):** give "Build this climb" the D1 treatment while `check.state !== "valid"`:
  - the owner's D1 look and `aria-disabled="true"`, still focusable;
  - pressing it focuses the message line (`${id}-message`, which it already describes itself with) and does not navigate.
- **Alternative:** carry the invalid pair, and let the configurator open with the kept goal and its own R-042 message plus the "We filled in…" notice. Either is acceptable; the first keeps the hero and Goal step on one rule.

### 3.3 Reduced motion: PASS

Probe: `misc.mjs`.
- Home under `reduce`: the ladder goes `pending` → `initial` → `change` and is complete by 100–117 ms at 1440, 1024 and 390, with 0 running animations.
- Without `reduce`, the first fill animates once from about 65 ms.

### 3.4 A's money check on 8.1: PASS (re-run by me on 5301)

- **The current script, no injection** (`money-5301.log`, exit 0):
  - Configurator first fill and goal change: 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200.
  - Home: no hero price, and **3 featured slots** (USD 59.40, 283.50, 1.99) with 0 changed frames over 12 captures at each viewport.
- **Negatives** (A's harness on 5301):
  - `INJECT=featured`: **exit 1**, 6 count-up values caught (`neg-featured-5301.log`).
  - `INJECT=first`: **exit 1**, 12 values caught (`neg-first-5301.log`).
  - A's 8.1 `INJECT=change` log shows exit 1 with 11 values; I did not repeat it.
- **The harness** is the money script with only the import line changed plus the injection (67 diff lines, no deletions besides the import).
- **Numeric audit** of `round5/check-scene-money.diff`: every added literal already existed:
  - 0 and 1;
  - 12 and 14 × 70 ms;
  - 900, 1024, 1200 and 1440;
  - the goal-change indices 6 and 7.

  No new tolerance. My round-5 loophole (first-fill count-up) is closed.

## 4. BT-06 round 1

Probes: `bt06.mjs` (4 routes × 5 viewports, `bt06-out.json`, `bt06-*.png`), `cards.mjs` (links and Tab order), `menu.mjs` (fonts, Games menu), `misc.mjs` (signed-in CLS) and `band.mjs`.

### 4.1 R items

| Item | Result | Evidence |
|---|---|---|
| **R-037** `/games` | **PASS** | <ul><li>One live row: 1312 × 132 at 1440, 960 × 132 at 1024, 720 × 132 at 768 and 358 × 232 at 390.</li><li>The row is one `<a>` holding the name, services with "10+ items" and "Open".</li><li>The thumbnail is 160 × 90 (the 320 × 180 file at 2× and 3×; 112 × 63 on phones), `alt=""`.</li><li>"Coming later" is a plain list of 5 names with 0 links and 0 images.</li><li>No "Get notified" (there are no alerts).</li><li>Name size: 32/40 at 1440, 24/30 at 390 (open point 2).</li></ul> |
| **R-038** header | **PASS** | <ul><li>Game pages: the header holds logo, Games, Help and account.</li><li>The game bar (Mobile Legends, Boosting, Shop, Accounts, News, Reviews) has exactly one `aria-current` link.</li><li>Non-game pages keep the service links.</li><li>Note: the hub has no game bar; its underline is "Games" in the header. The acceptance names `/games/:slug/*`, which I read as the sub-pages. If the parent reads it as including the hub, "Reviews" is reachable from the hub only through a sub-page.</li></ul> |
| **R-039** hub | **PASS** | <ul><li>No painting, no `<canvas>` and 0 WebGL calls.</li><li>Four whole-row service links, one Tab stop each, in order, with a 2 px ring.</li><li>No "Explore" or "Plan a climb".</li><li>The thumbnail is 160 × 90.</li><li>Note: it sits *above* the h1, where R-039 says "beside the game name". At an 88 px h1 the stack reads well, but it is a deviation from the agreed wording; the parent's call.</li></ul> |
| **R-040** boosting list | **PASS** | <ul><li>No aside.</li><li>The band's ladder is `role=group` with 10 stops, 0 options, 0 buttons, no endpoints and no jade, plus "Build a custom boost".</li><li>Columns: 3 at 1440, 3 at 1024, 2 at 768 and 1 at 390.</li><li>Each package is one link (Tab once per card) with the rank pair, three facts and a champagne price.</li><li>No `/catalog-assets/` request.</li><li>Notes:<ul><li>The card link's accessible name starts with the emblem captions ("Epic II Mythic New season boosting…"). Name the link by its title and price (`aria-labelledby`), or put the title first in DOM order.</li><li>At 390 the band has a 52 px empty gap between its text and the button, where the hidden ladder was (`band-390.png`).</li></ul></li></ul> |
| No 3D | **PASS** | 0 WebGL calls and 0 canvases on `/games`, the hub and the boosting list at every viewport, with no scene chunk requested |
| A's lifecycle check, "no 3D anywhere" | **PASS** | <ul><li>I rebuilt the exact script A ran on 8.1: `HEAD` + `BT-05-A`, `lifecycle-bt06` and `round5` diffs (`lifecycle-bt06-as-run-on-8.1.mjs`). It equals today's working file except for hops added later.</li><li>Run on 5301: `/`, `/games`, the hub, the boosting list and `/terms` request no scene chunk; after keep-alive `created 0, lost 0, canvases 0`; PASS, exit 0 (`lifecycle-bt06-5301.log`).</li><li>Note: the working file has since gained BT-07 hops (package, shop, shop item). On 8.1 it fails there as expected, since those pages still have stages (`lifecycle-5301.log`: 2 contexts, scene chunks). Judge that in BT-07.</li></ul> |
| CLS | **PASS** | <ul><li>Signed out: 0 on the hub and the boosting list at every width.</li><li>`/games`: 0.0002–0.0004, from the font in §4.3.</li><li>Signed-in header: open point 3.</li></ul> |
| Asset 3 | **PASS** | 160 × 90 on `/games` and the hub, 112 × 63 on phones, 2× file from DPR 2; 64 × 64 in the desktop Games menu (owner decision). The phone menu sheet shows it at 40 × 40, under the same owner decision; noted only. |
| Asset 2 (shop) | **PASS** | <ul><li>Weekly pass and bundle pictures: 310 × 310 (304 at 1024, 350 at 768, 173 at 390) from the 480 w file at 1×, and 960 w at 2× and 3×.</li><li>`alt=""`; diamond cards stay typographic.</li><li>For BT-07, not BT-06: `/games/mobile-legends/shop` still requests `stage-*.js`, and has CLS 0.0408 at 1440 (`game-faq` collapses from y 796 at about 40 ms).</li></ul> |

### 4.2 FAIL (P2): R-035 not applied on the hub or the boosting list

- **Where:** `/games/mobile-legends` "Featured offers" and the `/boosting` "Boosting highlights", at 1440 and 1024. R-035's *Where* names the hub.
- **Seen** (`bt06-mobile-legends-1440@1.png`, `bt06-boosting-1440@1.png`):
  - a "Featured" badge on every card;
  - "Not reserved. Price and availability are confirmed when you continue." repeated on every card;
  - three cards in a four-column grid, leaving an empty column at 1440;
  - "7 remaining" and "Ends in 2 days" in Playora Sans, not mono figures.
- **Fixed on home in BT-05:** none of these four issues appears on `/`.
- **Fix:** render the hub and boosting-list offers with the home featured component (`home/featured.tsx`):
  - no badge;
  - the disclaimer once;
  - the auto-fill grid;
  - mono figures only;
  - `data-money-slot` and `data-money-card` on the prices, so A's money check can watch them there too.

  The boosting list's "Boosting highlights" also repeats the Legend → Mythic package shown just above it (R-040's original problem). Consider dropping it there.

### 4.3 FAIL (minor): `/games` loads the full Geist Mono ASCII font

- **Where:** `/games` at every viewport and DPR (`menu-out.json`). The page requests `geist-mono-ascii-*.woff2` as well as the subset.
- **Cause:** `catalog/game-cards.tsx` wraps " 10+ items" in `.game-row-count`, which is `font-family: var(--font-mono)`. Neither "+" (U+002B) nor the letters are in the subset's `unicode-range`.
- **Rule:** DESIGN §15.1 item 4 (owner-accepted) allows that file only on pages that reveal protected values or recovery codes. This is the same failure as round-5 R-035 on home.
- **Side effect:** the font swap moves the row's text 1 px (CLS 0.0002–0.0004).
- **Fix:** set only the digits in mono (`<span class="mono">10</span>+ items`), as `home/featured.tsx` does.

## 5. B's open points: my positions

1. **Compact rank strip in the phone boosting band: yes.**
   - R-040's final spec puts a static read-only ladder of all ten ranks in the band and does not exempt phones.
   - What to build: ten 28 px emblems in one row, about 36 px per stop at 358 px.
     - No names, and `aria-hidden`: the band's text already says what it is.
     - No rings, row chrome or chevrons, so it never looks tappable.
   - It uses the 256 sheet the page already loads at 3×, so it costs 0 extra bytes. It also fills today's 52 px gap.
2. **Fixed 24 px game name: no, keep `--fs-h2`.**
   - The type scale is the system. 24/30 was a figure in a spec summary, and the token already gives 24/30 on phones.
   - On desktop, 32/40 in a 132 px row beside a 160 × 90 thumbnail keeps a clear step under the 48 px h1.
   - A ninth size for one label is worse design than a fluid step. I accept the deviation.
3. **Signed-in header chips on public pages: fix before release; P2, not blocking BT-06.**
   - Measured signed in (`misc-out.json`):
     - at 1440 the header actions grow from 194 to 297 px about 400 ms after load, so Help and the account jump 103 px left;
     - at 1024 they grow from 151 to 254 px;
     - CLS is 0.0007–0.0017 on `/`, `/games`, the hub, the boosting list and the configurator;
     - phones show no shift.
   - It is small in CLS terms but a visible header jump on every page, which I first raised in round 4.
   - Fix: read the session on the server for the header, as the hub loader now does for offers, so the chips are in the first HTML. Failing that, reserve the chips' width whenever a session cookie is present.

## One line per item

- BT-03 `?step=` (final): PASS; round-5 Forward case fixed at 1440 and 390. Residual, not a FAIL: a Forward-reopened dialog closed in the page leaves a duplicate Details entry (one dead Back); one-line fix in §1.
- BT-04 r3 bar while updating: PASS ("Updating…", never "No estimate yet"; 1024, 768, 390 and reduced motion; fixed 21 px)
- BT-05 hero C first screen: PASS (837 at 1440×900, 758 at 1024×768, 610 at 390×844; also 794, 623, 610)
- BT-05 hero C contents: PASS (no steppers, no price or money hooks, no requests, no WebGL, CLS 0)
- BT-05 hero keyboard and R-042 in the hero: PASS
- BT-05 hand-off, valid pair: PASS (ranks only, notice names ranks, current stars asked for)
- BT-05 hand-off, invalid climb: FAIL P2; "Build this climb" drops both ranks silently. Fix: the D1 treatment on the hero action (§3.2).
- BT-05 R-035 font on home: PASS (subset only, all DPRs)
- Assets 1, 7, 8, 9: PASS. Notes: the share tags are not checkable on the review server, so check them on a real origin; Accounts card 800 w for a 96 px slot.
- Reduced motion: PASS
- A's money check on 8.1: PASS (re-run on 5301; 3 featured slots, 0 changed frames)
- A's count-up negatives: FAIL as intended (featured 6 values, first fill 12; harness = script + injection; no new numbers)
- BT-06 R-037: PASS (name size: keep the token)
- BT-06 R-038: PASS (note: the hub has no game bar)
- BT-06 R-039: PASS (note: the thumbnail is above the title, not beside it)
- BT-06 R-040: PASS (notes: card link names, 52 px phone gap)
- BT-06 lifecycle, "no 3D anywhere": PASS (exact 8.1 script on 5301, 0 contexts). The working file is now in BT-07 mode and fails on 8.1 as expected.
- BT-06 assets 2 and 3: PASS
- BT-06 R-035 on the hub and boosting list: FAIL P2; badge, repeated disclaimer, empty column, figures not mono. Reuse `home/featured.tsx`.
- BT-06 `/games` font: FAIL minor; "10+ items" in mono loads the full ASCII file. Set only the digits in mono.
- Open point, phone strip: yes, ten 28 px emblems, static and `aria-hidden`
- Open point, 24 px name: no, keep `--fs-h2`
- Open point, header chips: fix before release (103 px jump at 1440, CLS ≤ 0.0017); render the session server-side
- Carry to BT-07: the shop list still loads `stage-*.js`, and has CLS 0.0408 at 1440

## Addendum: round-6 follow-up (three points)

1. **Phone rank strip in the boosting band: AGREE (withdrawn).**
   - On a 358 px band, text plus "Build a custom boost" is the clearer entry, and the configurator's ladder is one tap away.
   - Text only on phones is acceptable. One condition: close the 52 px empty gap left where the hidden ladder was (`band-390.png`).
2. **Fixed 24/30 game name on `/games`: AGREE (withdrawn).**
   - R-037's agreed spec, which I agreed to in round 1, says name 24/30 in 120 px rows.
   - The brief says DESIGN.md is history, so the "no ninth type size" argument no longer outweighs the agreed number. Use 24/30 at every width and bring the row back to 120 px.
3. **Hub thumbnail placement: beside the h1 from 768 up, above on phones.**
   - This matches R-039's agreed wording ("beside the game name") and agrees with unslop and impeccable.
   - Below 768 there is no room beside an h1 that wraps, so stacking it above is fine there.
