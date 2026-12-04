# Impeccable: review round 6 (build 8.1)

20 November 2026. Review servers on `impeccable.localhost` (5301–5303), build 8.1.
- **Browser.** Headless Chromium with GPU flags, with a fresh context per case. Liveness held in every timed run.
- **Viewports:** 360×740, 390×844 (DPR 3), 768×1024, 1024×768, 1199×900, 1440×900 (DPR 1 and 2) and 1920×1080. Reduced motion uses `reducedMotion: "reduce"`.
- **Inputs:** real clicks, key presses and history navigation.
- **Image failure:** forced with `route.abort()` on picture requests (brand files allowed).
- **Evidence:** `screenshots/r6/` (`r6-cfg.json`, `r6-home.json`, `r6-bt06.json` and the PNGs).

| Item | Verdict |
|---|---|
| BT-03 R-044 `?step=` (last round) | **PASS** |
| BT-04 R-045 bar during an update on Details | **PASS** |
| BT-05 hero C, first screen | **PASS** |
| BT-05 R-035 Geist Mono subset on home | **PASS** |
| BT-05 asset 1, rank emblems 1× / 1.5× | **PASS** |
| BT-05 asset 8, share image and `twitter:card` | **PASS** on source (not observable here, see note) |
| BT-05 asset 9, app icons | **PASS** |
| BT-05 asset 7, Accounts card picture | **FAIL** (R-030: broken-image glyph on failure) |
| BT-05 A's money check on 8.1 | **PASS** |
| BT-06 R-037 games directory | **FAIL** (name size; asset 3 failure glyph) |
| BT-06 R-038 header and game bar | **PASS** (note on the hub) |
| BT-06 R-039 hub | **FAIL** (asset 3 failure glyph; featured cards break R-035 on the hub) |
| BT-06 R-040 boosting list | **PASS** |
| BT-06 asset 2, shop item pictures | **FAIL** (R-030: broken-image glyph on failure) |
| BT-06 A's lifecycle "no 3D anywhere" | **PASS** |

The FAILs come from three small causes:
- **Missing failure fallback.** Three new pictures (asset 7 Accounts card, asset 3 game thumbnail, asset 2 shop items) have no failure path, which breaks R-030. One shared fix covers all three.
- **Games directory name size.**
- **The hub's featured cards** still use the old badge-and-disclaimer card.

## 1. BT-03 `?step=`: PASS (the third round, so I record the exact cases)
The same sequence at 1440×900 and 390×844, with every row matching at both widths:

| Action | Address | Visible state |
|---|---|---|
| Continue | `?step=details` | 2 Details |
| Review order | `?step=review` | dialog open, focus on the h2 "Review your boost request" |
| Back | `?step=details` | dialog closed |
| **Forward** (threejs's case) | `?step=review` | **dialog reopened, focus on its title** |
| Back, then Forward (second round) | `details`, then `review` | dialog closes, then reopens |
| Escape | `?step=details` | Details |
| Forward | `?step=review` | dialog reopened |
| Back from Details | none | Goal |
| Reload | none | Goal |
| Old `?step=review` link | none | Goal, "Check your restored choices…" |
| Back after the old link | none | Goal |

**Forward with an answer that no longer passes:** Review opened, Back, timezone changed to "Mars/Olympus", then Forward.
- The address becomes `?step=details`, there is no dialog, and focus lands on "Your timezone" with "Choose a time zone from the list.".
- It sends no POST, and a further Forward stays on Details.

The address and the visible state agree in every case.
- **Note (not a FAIL):** after that replacement, history holds two consecutive Details entries, so the next Back appears to do nothing. Replacing the review entry with a *pop* (`navigate(-1)` and then showing the issues) would avoid the dead press. Optional.

## 2. BT-04: bar during an update on Details: PASS
With the estimate delayed by 1.8 s and "Exactly 100%" chosen on Details, I sampled 14 times every 180 ms at 1024×768, 1199×900 and 390×844:
- "USD 16.30" → "Updating…" with `data-updating` for the whole wait → "USD 16.30";
- never "No estimate yet";
- the bar holds 64 px throughout.

## 3. BT-05 round 2

### Hero C: PASS
- **No steppers or money:** zero spinbuttons or stepper buttons, zero `data-money-*` and no stars copy in the hero.
- **Label:** "Example climb. Pick your own ranks.".
- **"Build this climb" ends in view:**

| Viewport | Ends at | Viewport height |
|---|---|---|
| 1440×900 (1× and 2×) | 837 | 900 |
| 1024×768 | 758 | 768 |
| 768×1024 | 623 | 1024 |
| 390×844 | 610 | 844 |
| 360×740 | 610 | 740 |

- **Tab order from the h1:** the four service links, the Now / Goal switch, the ladder (one stop), then **Build this climb**, **Browse packages** and "All games". All are focus-visible.
- **Hand-off:** carries "We filled in Epic V to Mythic. Change anything below." with "Current: Epic V", "Goal: Mythic".
- CLS is 0 at every width (`home-hero-*.png`).

### R-035 font subset: PASS
At every viewport and DPR, `/` requests only `playora-sans-latin` and `geist-mono-subset`.

### Asset 1, rank emblems: PASS
- The `<source>` offers `ranks-128-v2.avif 1x, ranks-256-v2.avif 2x`.
- At DPR 1 only `ranks-128-v2.avif` loads; at DPR 2 and 3 only `ranks-256-v2.avif`.
- When pictures fail, the emblems fall back with no glyph on the boosting list.

### Asset 8, share image: PASS on source
- `brand/share.ts` writes `og:image` (v2, 1200×630, JPEG, with alt text) and `twitter:card = summary_large_image`.
- The image itself is served (200).
- **Not observable here:** `shareMetadata()` returns nothing without a public HTTPS origin, and the review servers have no `PUBLIC_SITE_ORIGIN` (environment.md). So no `og:` or `twitter:` tag is in the served HTML of `/`, `/games`, the hub, `/news` or `/terms`.
- **Release check:** confirm the tags in the live HTML (or with the origin set) before release.

### Asset 9, app icons: PASS
- **Head:** the HTML carries `apple-touch-icon` (180×180) and `manifest`.
- **Manifest:**
  - name "PLAYORA Games";
  - `display: browser`;
  - theme and background `#06110D`;
  - `icon-192` with purpose `any`;
  - the 192 and 512 maskable icons with purpose `maskable`.
- **Files:** all four icons return 200 `image/png` with no `x-robots-tag`.

### Asset 7, Accounts card: FAIL (R-030)
- **Repro:** at 1440×900 or 390×844, abort picture requests and open `/`.
- **What appears:** the 96×72 Accounts picture slot keeps its framed box with the browser's broken-image glyph in the corner (`failed-img-1440-home.png`).
- **The `<img>`:** `naturalWidth` 0, visible, no failure attribute.
- **Required fix:** give `.service-row-picture` the same failure path as `LoadingImage`, `ScenePoster` and `RankEmblem`: an `onError` plus a mount-time check. On failure, hide the picture slot entirely, so the row becomes text-only as B describes. One shared component for assets 2, 3 and 7 fixes all three.

### A's money check on 8.1: PASS
- **Money:** `b81-money.log` reports 0 changed frames on the three home featured price slots at 1024×900, 1440×900 and 1440×1200, and on the configurator, and ends "No motion near money: PASS, exit 0".
- **Negative tests:** the three count-up negatives (first fill, change, featured) each exit 1 and name the intermediate value, as intended.

## 4. BT-06 round 1

### R-037 games directory: FAIL
- **What passes:**
  - one full-width row per live game, one link: 1312×132 at 1440, 960×132 at 1024, 720×132 at 768, 358×232 at 390;
  - the 160×90 thumbnail (112×63 on phones);
  - services with a real count ("Shop 10+ items") and "Open";
  - "Coming later" as plain text: World of Warcraft, League of Legends, VALORANT, Dota 2, Wild Rift. There are no links or pictures, and no "Get notified" because no alert feature exists;
  - no canvas, no sideways scroll, CLS ≤ 0.005.
- **Fail 1, name size.** The acceptance and R-037 ask for the name at 24/30. It measures 32/40 at 1440, 30/38 at 1024 and 28/35 at 768; it is 24/30 only at 390 (`games-1440.png`).
  - My view on B's open point (§6): fix it at 24/30 at every width.
  - **Required fix:** `font-size: 1.5rem; line-height: 1.25` on the row name, as a component size, not a new type token.
- **Fail 2, thumbnail failure (R-030).**
  - Repro: abort pictures and open `/games` (1440 or 390).
  - The 160×90 slot shows its frame and the broken-image glyph (`failed-thumb-1440-games.png`).
  - Fix: the shared failure path above. On failure, hide the slot, so the name stands alone (the agreed no-thumbnail state).

### R-038 header and game bar: PASS
- **Section pages** (boosting list, configurator, shop, accounts, news) at 1440 and 1024:
  - the header holds logo, Games ▾, Help and Sign in;
  - the game bar holds "Mobile Legends · Boosting · Shop · Accounts · News · Reviews";
  - exactly **one** underline, on the current game-bar link (`aria-current="page"`; `nav-1440-boosting.png`).
- **Games menu:** keeps its 64×64 art (owner decision; now asset 3's crop).
- **Note on the hub:** `/games/mobile-legends` has **no game bar**, and the one underline sits under "Games" in the header (`nav-1440-mobile-legends.png`).
  - That still gives one underline, so I don't fail it. But the hub is the one game page without the bar, so "Reviews" is unreachable from the hub except by the footer, and the header changes shape between hub and sections.
  - **Recommendation:** show the game bar on the hub too, with "Mobile Legends" as the current item, so every `/games/:slug` page has the same two rows.

### R-039 hub: FAIL
- **What passes:**
  - no painting, stage or canvas, and no scene requests;
  - the title block is one column;
  - whole-card service rows (Boosting with the Epic → Legend emblem pair), with no "Explore" or "Plan a climb";
  - **Keyboard:** Tab lands once per card ("Boosting", "Shop", "Accounts", "News", each focus-visible with a solid ring), and Enter on Boosting opens `/games/mobile-legends/boosting`;
  - the thumbnail is 160×90 (112×63 on phones);
  - CLS 0 at every width;
  - the first service row ends at 693, 725, 784 and 532 px.
- **Fail 1, thumbnail failure (R-030):** the same broken glyph as `/games` (`failed-thumb-1440-mobile-legends.png`). The fix is shared.
- **Fail 2, featured offers on the hub break R-035.** R-035's "Where" names "`/` featured offers (and the hub)". The hub's "Featured offers" cards, and the boosting list's "Boosting highlights" card, still use the old card (`hub-1440.png`):
  - a **"Featured" badge** on each card;
  - the **"Not reserved…" disclaimer repeated on every card** (three times on the hub);
  - "Ends in 2 days · 7 remaining" in the text face, not the mono figures;
  - a link line ("Review package") inside each card.
  - **Required fix:** use the home featured component (`home/featured.tsx`, already PASS on R-035 and A's money check) on the hub and the boosting list: no badge, the disclaimer once under the row, mono figures, auto-fill grid.
- **Note (not a FAIL):** R-039 places the thumbnail "beside the game name"; the hub puts it above the h1. At ≥ 768, set it to the left of the name; keep it above on phones.

### R-040 boosting list: PASS
- **Band:** a full-width "Custom boost" band holds a read-only ladder of 10 stops, with no focusable control, nothing selected and no fill, plus "Build a custom boost" as the jade primary.
- **No aside.**
- **Cards:** 5 package cards, each one whole-card link with no nested link or button, holding:
  - the 2D rank pair (`ranks-128-v2`);
  - three facts ("Epic II, 1 star → Mythic, 1 star", "Play on my account", "No win-rate preference");
  - the catalog price in champagne ("USD 50.00");
  - the time estimate.
- **Grid:** 3 columns at 1440 and 1024, 2 at 768, 1 at 390.
- **Other checks:**
  - no `/catalog-assets/` picture (owner decision);
  - no canvas, no sideways scroll, CLS 0;
  - no animation under reduced motion;
  - emblems fall back cleanly when pictures fail.

### Asset 2, shop items: FAIL (R-030)
- **Repro:** abort pictures and open `/games/mobile-legends/shop` at 1440 or 390.
- **What appears:** the weekly pass and bundle cards keep a 310×310 (173×173 on phones) framed box with the broken-image glyph and the region badge floating over it (`failed-img-1440-shop.png`).
- **The `<img>`:** has `data-picture="pass-weekly"` and `naturalWidth` 0.
- **Required fix:** the shared failure path. On failure, drop to the typographic card that diamond packs already use (R-066).

### A's lifecycle check: PASS
`b81-lifecycle.log` reports "no 3D anywhere: no scene chunk across 3 rounds" and "Scene lifecycle: PASS, exit 0", with liveness logged before and after.

## 5. Measurement
- The hub's first load is about a third of build 6's, with zero scene bytes and CLS 0 (B's figures, consistent with my CLS runs).
- Retina home is about 73 KB heavier at first load because of the 256 px emblem sheet. That is the price of sharp emblems, and it is only served from 1.5×. **Acceptable.**

## 6. B's open points: my positions
1. **Compact rank strip in the boosting band on phones: no.**
   - Ten stops in 358 px means emblems of about 28 px with no names: decoration that can't be read or used.
   - The band's job on a phone is the sentence and **Build a custom boost**, and the configurator's From/To rows are the phone picker.
   - Keep the text band. If a visual is wanted, use the 2D emblem pair Epic → Legend (as on the hub's Boosting row), not a strip.
2. **Game name on `/games`: fixed 24/30 at every width.**
   - The row is a list item under the page's h1 "Games". At 32 px a one-game list reads like a second page title.
   - 24/30 keeps the row calm, matches the agreed R-037 spec and leaves the services line as the row's information.
   - Implement it as the row's own size; no new global token is needed. This is a FAIL item above, not an open question.
3. **Signed-in header chips on public pages: reserve them now, in this batch (R-038 owns the header).**
   - Measured signed in at 1440, the header's action group goes 194 → 209 → 297 px within about 400 ms on `/`, the hub and the boosting list (and 293 → 240 → 328 px at 768).
   - CLS stays ≤ 0.0024, but the visitor sees "Sign in" flash and then turn into their chips: the same thing R-007 removed from workspace pages.
   - **Fix:**
     - Let the frontend server render the signed-in header slots (neutral outlines at the chips' widths) when the request carries a session cookie. Its presence is enough; no validation and no API change.
     - Keep "Sign in" only for requests with no session cookie.
     - If the session then turns out invalid, show "Sign in" in the reserved slot.
