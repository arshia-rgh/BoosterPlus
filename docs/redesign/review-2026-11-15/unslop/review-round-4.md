# Unslop: implementation review, round 4 (build 5)

Scope, from `implementation/round-brief-4.md`:

- BT-02 round 3, the final round for BT-02.
- BT-03 round 2.
- BT-04 round 1.
- B's configurator CLS correction (`BT-03-B.md` §8.2).

## How it was checked

- **Browser:** Playwright Chromium on the unslop review servers (storefront 5301, booster 5303), labelled **headless GPU (checks passed)**. The renderer reported "ANGLE Metal Apple M4 Pro", and the four §6 checks passed.
- **Viewports:**
  - d: 1440×900, DPR 2
  - l: 1024×768
  - t: 768×1024, mobile UA
  - m: 390×844, DPR 3
- **Extra ladder widths:** 768, 1024, 1100, 1199, 1200, 1240, 1280, 1366, 1439, 1440, 1536 and 1920.
- **Extra phone widths:** 320 and 390.
- **Keyboard:** tabbing onto the ladder radiogroup, arrows, Space.
- **Reduced motion:** at d.
- **Clean state:** each case started with `localStorage` and `sessionStorage` cleared, keeping only the scenes setting.
- **Screenshots:** in `screenshots/r4/`.

## Results

| Item | Verdict |
|---|---|
| BT-02 R-007 header and title stability | PASS |
| BT-02 R-030 no broken images | PASS |
| BT-03 R-048 / D2 ladder pitch | PASS |
| BT-03 R-049 / D16 names and phone sheet | PASS |
| BT-03 R-050 same-family ticks | PASS |
| BT-03 R-059 empty phone rows | PASS |
| BT-03 R-041 phone sheet | PASS |
| Configurator CLS correction | Accepted for this build; fix required in the next build |
| BT-04 R-062 / PR-5 fields by step | PASS |
| BT-04 R-064 / D13 "Where you play" and timezone | PASS |
| BT-04 R-061 one Continue, bar and card | PASS |
| BT-04 R-060 climb recap and Edit goal | PASS |
| BT-04 R-065 review dialog | PASS |
| BT-04 step URL (R-044 rule) | **FAIL** (minor) |

Money did not change in any case. Every price came from the fixture estimate response; for example, USD 16.00 for Epic V ★2 → Mythic ★0. The estimate text has `transition-duration: 0s` and no animation, with and without reduced motion.

## BT-02 round 3 (final)

### R-007: PASS

- **Setup:** `name=slow&ms=3000`. Routes `/account`, `/orders`, `/support` and the order progress record on the storefront; `/booster` and `/booster/calendar` on the booster app. Four viewports.
- **Result:**
  - CLS was 0 with no layout-shift entries on all 24 route/viewport pairs.
  - The h1 kept one position for the whole load.
  - "Sign in" never appeared for a signed-in visitor.
  - The order record keeps "Order details" as the h1, with "Order 208636ff" as the h2.

### R-030: PASS

- **Setup:** every image request aborted. Seven routes, at m and d: home, game hub, boosting, accounts, custom, shop and news.
- **Result:**
  - No visible `img` with `naturalWidth` 0.
  - No `svg image` elements, so the 390 story backdrop from the round-3 note is fixed on this build.

## BT-03 round 2

### R-048 / D2: PASS

- The ladder pitch is at least 84 px at every width from 1024 up.
- At 768 the track is under 760 px and the pitch is 67.2 px. D2 sets the 84 px pitch only on a track of at least 760 px, so this is within the rule.
- No emblems overlap at any width.
- There is no horizontal scroll at any width (`scrollWidth` equals the viewport width).
- **Screenshots:** `r4/ladder-768.png`, `ladder-1200.png`, `ladder-1366.png`, `ladder-1440.png`.

### R-049 / D16: PASS

- The only multi-line name is "Grand-master", which breaks at its soft hyphen. No other name breaks inside a word at any of the 12 widths.
- The smallest gap between neighbouring names is 4.7 px, at 1100 px. It is tight but they do not touch.
- The phone sheet is a 5 × 2 grid with no overlapping labels at 320 or 390.
- At 320, "Mythical Honor", "Mythical Glory" and "Mythical Immortal" each wrap to two lines between words, and all three are readable.
- **Screenshot:** `r4/phone-sheet-320.png`.

### R-050: PASS

For a same-family climb, the ticks fill jade as soon as the climb exists; the probe counted 2 of 5 jade.

### R-059: PASS

- The empty phone rows ("From" / "To") show a 40 px neutral circle and no `img`.
- **Screenshot:** `r4/phone-empty-390.png`.

### R-041 (sheet): PASS

- The sheet is a modal `dialog` anchored to the bottom, starting at y = 546 and 298 px tall at 390 × 844.
- Focus moves into the sheet.
- Escape and × close it.

### Keyboard and reduced motion (ladder)

- Tabbing reaches the first stop with a solid focus ring.
- Arrow keys move along the stops, and Space selects (checked at d and l).
- On touch at t, the rows open the sheet.
- Under reduced motion nothing moves on the page.

## Configurator CLS correction (§8.2)

**Measured:**

| Viewport | CLS | When | Cause |
|---|---|---|---|
| d (1440) | 0.0196 | about 100 ms after load | the "Preparing your form…" line is removed at hydration |
| l (1024) | 0.0255 | about 100 ms after load | same |
| m (390) | 0 | — | — |

**Judgement:**

- Accepted for build 5. It is below 0.05 and predates BT-03.
- It is not accepted as closed. B's planned fix must ship in the next build, before BT-04 closes: keep the status line out of the flow with a reserved slot or an absolute overlay, so hydration moves nothing.
- Re-check: CLS 0 at d, l and m on three cold loads each.

## BT-04 round 1

### R-062 / PR-5: PASS

- Goal holds only the fields the estimate needs.
- The optional preferences sit on Details.
- Changing the win-rate preference on Details sends exactly one estimate request.
- The price row keeps its height while it updates.

### R-064 / D13: PASS

- "Where you play" is one select, grouped by region.
- The stored answers are unchanged: the region and location option keys are the same as before the merge.
- "Your timezone" is a searchable field, pre-filled from the browser (Asia/Tehran here), with one short example line.

### R-061: PASS

- There is exactly one Continue on screen:
  - in the 64 px bottom bar below 1440 (`selection-bar-continue`);
  - in the sticky card from 1440 (`selection-card-continue`), with no bar.
- "Price & selections" is gone.
- Continue before the answers are complete:
  - sends no request;
  - stays on Goal;
  - focuses "Where you play";
  - names each missing answer under its field.
- **Screenshot:** `r4/bt04-early-continue-d.png`.

### R-060: PASS

- Details opens with the one-line recap "Epic V ★2 → Mythic ★0 · Edit goal".
- Edit goal returns to Goal with every answer kept: the climb, "Where you play" and the hours.
- **Screenshots:** `r4/bt04-details-d.png`, `bt04-details-m.png`.

### R-065: PASS

- The review dialog shows:
  - "Step 3 of 3 · Review" with a "← Details" link;
  - "Estimate USD 16.00";
  - the goal as "Epic V ★2 → Mythic ★0";
  - "24 hours" and "72 hours" for the completion window;
  - one primary action, "Request a quote".
- **Screenshots:** `r4/bt04-review-d.png`, `bt04-review-m.png`.

### Step URL: FAIL (minor)

- **Rule:** R-044 as agreed (`implementation-plan.md` §R-044): "`?step=` matches the visible step."
- **Repro, at every viewport (d and m captured):**
  1. Sign in as maya.
  2. Open `/games/mobile-legends/boosting/custom` and set Epic V ★2 → Mythic ★0, "Where you play" and the hours.
  3. Press Continue.
- **Observed:**
  - The stepper reads "Step 2 of 3 · Details", but the URL is `?step=review`.
  - Opening `?step=details` directly lands on Goal.
  - Reloading on Details shows Goal with the line "Check your restored choices…".
- **Cause:** `ServiceDetails` in `catalog/public.tsx` still writes the old two-stage key. Its "order" stage sets `step=review`, and BT-04 now shows that stage as Details.
- **Fix:**
  - Write `?step=details` on Details.
  - Write `?step=review` only while the review dialog is open, so Back closes the dialog.
  - Keep reading `step=review` on sign-in return, so the existing resume-to-review path in `dynamic-form.tsx` still works.
- **Not a money issue.** No request is sent, and nothing about the price changes.

## For the owner

BT-02 closes with no FAIL, so nothing goes to the owner from this round.
