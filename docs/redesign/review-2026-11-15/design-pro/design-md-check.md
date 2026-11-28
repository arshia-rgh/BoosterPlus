# design-pro · DESIGN.md v2 check against build 30

27 November 2026. Read-only. No browser runs: every finding comes from the source and my own round-24 to round-27 measurements on build 30.

**Read:**
- DESIGN.md v2 (all 1,225 lines);
- `frontend/app/ui/tokens.css`, `ui/type-scale.css` and `ui/tile-plate.css`;
- `home/home.css`, `catalog/featured-plate.tsx`, `catalog/rank-ladder.css`, `orders/rank-up.css` and `wallet/balance.tsx`;
- `stylelint.config.mjs`, `scripts/stylelint-design-rules.mjs` and `eslint.config.js`;
- `scripts/check-home-budget.mjs` and `check-scene-budget.mjs`;
- `register.md` (R-008 and the motion row);
- `art-director/proposals-spec.md` (P-2, P-3, P-4 and P-6);
- `implementation/round-24/25/26-fixes.md`;
- `owner-decisions.md` and `owner-answers.md`;
- the retired v1.

## Verdict

**Most of the file matches build 30, including:**
- every primitive and semantic colour;
- the type scale and weights;
- spacing, radius, z-index, control and motion tokens, and the `--rim-aperture` and `--shadow-float` values;
- the register and density themes;
- the reduced-motion mechanism;
- the budgets in §11.3;
- the lint rules in §13.2;
- the wallet chip (R-008);
- the admin groups and "9+" (R-082, AF1);
- the hero `min-block-size`;
- the plate grid and plate emblem sizes;
- the rank-up sizes;
- the header border after scroll;
- the D1–D17, F-12, OA and P-1 to P-6 records, and D4's "Keep the links" source.

**Two rules contradict shipped code and a later agreed ruling (P2).** A developer following them would undo agreed work. There are also seven smaller mismatches (P3) and one nit.

## Findings

### F1 · P2 · §4.2: "The section before the footer is always canvas" contradicts AF4(a)

- **DESIGN.md §4.2:** the last section is canvas, and "if the count would end on sunken, the last two share canvas". §13.3 points the design gate at this rule.
- **Source:** this is P-6's original wording (`proposals-spec.md` P-6 §2). Round 25's AF4(a) then changed it for one-band service pages: "move that padding inside the last band so it meets the footer rule" (`round-25-fixes.md` AF4).
- **Shipped (build 30):**
  - On `/games/:slug/shop`, `/accounts` and `/news`, and on `/accounts` (all games), the single band is `--surface-sunken` and runs to the footer: 0 px between them at 390, 768, 1024 and 1440 (`r27/ag2-ag3.log`, `toFooter=0`).
  - Home ends on canvas, as §7.4 says.
- **Fix:**
  - State both cases: "On home, the hub and boosting, the section before the footer is canvas. On one-band service pages (shop, accounts, news, all-games accounts), the single sunken band runs to the footer rule (AF4)."
  - Keep the "last two share canvas" sentence only for pages with more than one band.

### F2 · P2 · The homepage portal has a gradient scrim and words on its art, which §1.3, §3.5, §5.5 and §13.1 forbid

- **DESIGN.md says:**
  - §1.3 principle 3 and §5.5: "Words never sit on art, except the NewsCard overlay".
  - §3.5: "The only gradient is the NewsCard overlay".
  - §5.5: "It is static… and it carries no words".
  - §13.1: no "scrims behind hero text", no "translucent overlays over art", no gradients on UI "(the NewsCard overlay excepted)".
- **Source:** P-4 requires the scrim: "a `linear-gradient(to top, rgb(6 17 13 / .7), transparent 45%)` over the image, so both emblem labels pass contrast" (`proposals-spec.md` P-4 §2, the ≥ 1280 row). P-1 puts the labels "Epic V" and "Legend V" under each pair emblem, which sits on the portal.
- **Shipped:**
  - `home/home.css:240–242`: `.home-portal::before` is that gradient over the picture.
  - `home.css:255–259`: the pair labels sit over the art on an `rgb(6 17 13 / 82%)` backing.
  - DESIGN.md itself records this in §3.4: "Labels over the homepage portal measured ≥ 4.5:1 (P-4 acceptance)". So the file contradicts itself.
- **Fix:**
  - Name the P-4 portal scrim as the second permitted gradient.
  - Name the hero pair's labels (`aria-hidden`, on a canvas 82% backing) as the second words-on-art exception.
  - Make the change in §1.3, §3.5, §5.5 ("carries no words of its own; the pair's labels pass over it") and §13.1.
- **Why it matters:** removing the scrim to obey §3.5 would fail P-4's measured contrast.

### F3 · P3 · §6.7, "Featured": the plate isn't always "the plate of its underlying kind"

- **DESIGN.md §6.7:** "Featured: the plate of its underlying kind". §15.1 item 1 repeats it.
- **Source:** AE8 (`round-24-fixes.md`) forbids repeating the title in the plate. AF2 (`round-25-fixes.md`) then restored the item's own face where there is one.
- **Shipped** (`catalog/featured-plate.tsx:37–90`):
  - A shop item with an amount shows its numeral.
  - A package shows its rank pair, and an account its emblem, both read from the title.
  - **Everything else shows its kind word,** never its own name plate: a pass without an amount ("Weekly Diamond Pass") shows "In-game item" with the shop glyph, and the fallbacks are "Boost package", "Account" and "News".
  - So a pass's featured plate differs from its list plate, which shows the name.
- **Fix:** "Featured: the item's own face where it has one (numeral, rank pair, rank emblem); otherwise its kind word ('In-game item', 'Boost package', 'Account', 'News') with the kind glyph, so the title under the plate is never repeated (AE8, AF2)."

### F4 · P3 · Two width values say 118% where the code uses 112%

- **§11.2, rank-up:** "the target rank… in `--fs-h1` width 118%". The code has `font-stretch: 112%` (`orders/rank-up.css:46`). P-3 says "display wide", which P-2 defines as 112%.
- **§6.7, Packages plate:** the route "in `--fs-h3`, width 118%". The code has 112% (`ui/tile-plate.css:115`), and P-2 again says "display wide".
- **Fix:** change both to 112%. Numerals (118%) and the display h1 (118%) are correct.

### F5 · P3 · §6.11 and §12: the rank-sheet thresholds, and the 4 px rule at 5 across

- **"3 across up to about 408 px":**
  - Measured on build 30 (`r27/ag1.jsonl`, `p27b.mjs`), it's 3 across through a 411 px sheet and 4 across from 412.
  - That's because `auto-fill` fits a fourth 92 px column at a 380 px grid (4 × 92 + 3 × 4).
  - Write "up to about 411 px (4 across from 412)".
- **"5 × 2 from a 490 px sheet" (§12):**
  - The query is on the grid's container, not the sheet.
  - 5 across begins at a 520 px sheet (`auto-fill` gives five 13 px columns at 520–521).
  - The 14 px 5 × 2 grid begins at a 522 px sheet (a 490 px grid).
  - Write "from a ~520 px sheet".
- **"Every name at least 4 px inside its own cell"** holds from 320 to 521. It doesn't hold where 5 across first applies: at a 550 px sheet, a selected "Mythical Glory" (one line, 14 px) sits 0.5 px inside its 2 px jade border, and 1.1 px at 556 (`r27/ag1-sheet-550-glory.png`, round 27 note).
  - Either narrow the rule ("…from 320 to 521 px") or add it to §15.8's open items.
  - §15.8 lists only the uneven wrapping at 320.

### F6 · P3 · §10.2 rule 5, "Lists stagger 30 ms per item, maximum eight items", has no source and isn't implemented

- **Source:** it's copied from v1 (`retired/DESIGN-2026-11-15.md:933`). No register final spec or proposal carries it, and the register's motion row mentions stagger only for a hero entrance that R-033 removed.
- **Shipped:** nothing does it. No list uses `animation-delay` or `transition-delay`; the only delays are the tooltip's in `ui/site-chrome.css`.
- **Conflict:** it also contradicts rule 2 (no entrance motion, no scroll-reveal), since a list stagger is an entrance.
- **Fix:** delete the rule, or reword it as "No list entrance or stagger".

### F7 · P3 · §4.1: "Arbitrary values are rejected by lint" isn't true for spacing

- **What lint enforces:** `playora/token-values` (`scripts/stylelint-design-rules.mjs:35–46`) checks `font-size`, `border-radius`, `z-index` and transition and animation durations only. §13.2 lists exactly those.
- **Spacing isn't linted.** Shipped CSS has raw spacing values, for example `home.css` `min-block-size: 44px` and `block-size: 32px`, and `--rank-up-size` px values.
- **Fix:** "Use only these values. Lint enforces the type, radius, z-index and duration tokens (§13.2); spacing is checked in design review."

### F8 · P3 · §11.3: "Every numeric limit is enforced by the scripts" overclaims

- **What the scripts enforce:** the byte budgets only (Three.js 130 KB, emblems 60/600/130 KB, home JS, CSS and root CSS 12/8/9 KiB, portal plate).
- **What they don't:** the "Phone LCP within build 26 + 10%" and "Web vitals" rows. Those come from review measurements.
- **Fix:** say the byte limits are script-enforced, and the LCP, CLS and INP rows are review targets measured on request.

### F9 · Nit · §6.9, sign-in card

DESIGN.md says `margin-top: clamp(48px, 12vh, 120px)`. The code puts that value on the gate's `padding-block-start` (`identity/sign-in-gate.css:11`). The visual result is the same; change "margin-top" to "top padding".

## Missing decisions

- **AF4(a):** the one-band band-to-footer ruling (F1).
- **P-4's portal scrim and the pair labels over the portal** (F2).
- **AE8 and AF2:** the featured kind-word fallback (F3).
- **The 5-across inset at a 522–575 px sheet,** as an open item or a narrowed rule (F5).

Everything else I traced has a source: D1–D17, F-12 and the D16 amendment and clarification, OA-1 to OA-3, the asset approvals, P-1 to P-6, design-pro P-1 and P-2, R-008, R-035, R-082, AD1, AG4 and its ineligible-shift note.

Round 1 verdict, superseded below: OBJECT on F1 and F2 (P2). §4.2's "always canvas before the footer" undoes AF4(a), and §1.3, §3.5, §5.5 and §13.1 forbid the P-4 portal scrim and the pair labels that build 30 ships and P-4's contrast acceptance needs. Each fix is a sentence or two. I'll agree once both are amended. F3–F8 are worth fixing in the same pass but don't block.

## Recheck after the amendments (27 November 2026)

Read-only, source only. No browser runs were needed: every value checked is one I had already measured on build 30.

| Finding | Result | Where |
|---|---|---|
| F1 | **Fixed.** Canvas before the footer now applies to the homepage. Single-band pages (the shop, accounts and news lists, and `/accounts`) run the sunken band to the footer (AF4). The hub and boosting end on canvas through the alternation itself. | §4.2 |
| F2 | **Fixed.** Two gradients are named, both over art, and the pair labels on 82% backings are the second words-on-art exception. The scrim CSS and label backing are in §5.5. | §1.3 item 3, §3.5, §5.5, §13.1 |
| F3 | **Fixed.** Kind-word fallback ("In-game item") and package ranks from the offer title (AF2). | §6.7 Featured |
| F4 | **Fixed.** 112% on the package route and on the rank-up rank. | §6.7, §11.2 |
| F5 | **Fixed.** 3 across through ~411 px, 4 across from ~412, 5 × 2 from ~520. The 522–575 px "Mythical Glory" inset is in the open items. | §6.11, §12, §15.8 |
| F6 | **Fixed.** The stagger rule is removed and rules renumbered 1–6. | §10.2 |
| F7 | **Fixed.** Spacing is enforced by the design gate, not lint. | §4.1 |
| F8 | **Fixed.** The scripts enforce byte limits only. | §11.3 |
| F9 | **Fixed.** `padding-block-start`. | §6.9 |

**Leftovers, P3, not blocking. One sentence each:**
- **§6.7, the "NewsCard with a cover" row,** still says "The only words-over-art in the system (D5)". Make it "one of two (D5; P-4 pair labels)".
- **§15.4's "still in force" list** says "no glass or words on art (D5 excepted)". Add "and the P-4 pair labels", or mark it as superseded by §5.5.
- **Line 287 (§2.2 `--fs-micro`) and line 786 (§6.11)** still say "below a 490 px sheet". Line 480 (§4.3) says "the phone rank sheet's 490 px" container query.
  - The 490 px query is on the sheet's grid container, about 32 px narrower than the sheet. That's why 5 × 2 starts at a ~520 px sheet, as §6.11 and §12 now say.
  - Write "a 490 px grid (about 520 px sheet)" in those places.
  - §15.8 D16 quotes the owner's words, so it stays.

**AGREE:** F1–F9 are fixed and DESIGN.md v2 matches build 30, apart from the three P3 wording leftovers above.
