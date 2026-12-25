---
version: 3.0
name: PLAYORA — the Claude Design canvas and the PLAYORA design system (version 2.2)
description: "A dark green-black storefront for competitive-game services with two registers under one brand. The World (home, games, game hub, boosting, shop, accounts, news, reviews) uses the publishers' own game art, a rank ramp and each game's own colour. The Ledger (sign-in form, checkout, wallet, orders, messages, settings, booster and admin panels) is a calm, exact receipt with small game marks only, and nothing in it moves near money. Jade #5BE3A0 means 'you can act', 'you selected this', or 'done / active / discounted'. Champagne #E8C98A means money, and it also colours review stars. Each game keeps its own signature colour on its own marks and as a soft glow behind its art. Surfaces separate by tone and hairline; one shadow exists, for floating layers. Type is Playora Sans (a Latin subset of Mona Sans) with Geist Mono for identifiers."

colors:
  # Ground and surfaces (green-black ramp)
  canvas: "#06110D"
  surface-1: "#0C1A15"
  surface-2: "#12241D"
  surface-3: "#183026"
  surface-sunken: "#030A07"
  # Text
  text: "#EEF3EC"
  text-muted: "#B3C5BA"
  text-subtle: "#8FA79A"
  # Action (jade): actions, selection, success and active labels, discount badges (§3.5)
  action: "#5BE3A0"
  action-hover: "#7FEBB6"
  action-pressed: "#3FCB87"
  on-action: "#04140C"
  # Money (champagne): money figures and review stars (§3.5)
  money: "#E8C98A"
  money-soft: "#F5E6C4"
  # Status
  success: "#4CC38A" # the done dot
  warning: "#F2B95A"
  danger: "#FF8F80"
  info: "#8CC8F0"
  # Lines and focus
  line: "#21362C"
  line-strong: "#2C4A3C"
  line-control: "#6B8B79"
  line-hover: "#8FA79A"
  focus: "#B8F5D3"
  selection: "#3A5647"
  scrim: "rgb(3 10 7 / 0.72)"
  # Game signatures (§3.5): that game's own marks only
  game-mlbb: "#B48CFF"
  game-dota: "#FF7A52"
  game-lol: "#E3BD62"
  game-valorant: "#FF5A68"
  game-wildrift: "#45D3E6"
  game-wow: "#6AA6FF"
  # Rank ramp (§3.5): ladders, rank tiles and progress only
  rank-1: "#6F8FB0"
  rank-2: "#4FB3B0"
  rank-3: "#5BE3A0"
  rank-4: "#C9D36A"
  rank-5: "#E8A26A"
  rank-6: "#E8C98A"

typography:
  display: { fontFamily: Playora Sans, fontSize: "36px (72px from 768)", fontWeight: 560, fontStretch: 118%, lineHeight: 1.02, letterSpacing: -0.045em }
  h1: { fontFamily: Playora Sans, fontSize: "32px → 48px", fontWeight: 560, fontStretch: 112%, lineHeight: 1.08, letterSpacing: -0.03em }
  numeral: { fontFamily: Playora Sans, fontSize: "40px → 56px", fontWeight: 560, lineHeight: 1, fontFeature: tnum }
  h2: { fontFamily: Playora Sans, fontSize: "24px → 32px", fontWeight: 560, fontStretch: 106%, lineHeight: 1.15, letterSpacing: -0.015em }
  title: { fontFamily: Playora Sans, fontSize: 24px, fontWeight: 600, lineHeight: 1.25 }
  h3: { fontFamily: Playora Sans, fontSize: 20px, fontWeight: 600, lineHeight: 1.3 }
  lead: { fontFamily: Playora Sans, fontSize: 18px, fontWeight: 400, lineHeight: 1.6 }
  body: { fontFamily: Playora Sans, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  small: { fontFamily: Playora Sans, fontSize: 14px, fontWeight: 400, lineHeight: 1.45 }
  micro: { fontFamily: Playora Sans, fontSize: 13px, fontWeight: 500, lineHeight: 1.4 }
  money: { fontFamily: Playora Sans, fontSize: 16px, fontWeight: 600, fontFeature: tnum }
  mono: { fontFamily: Geist Mono, fontSize: 14px, fontWeight: 400, lineHeight: 1.45, fontFeature: tnum }

rounded:
  mark-sm: 2px # the 8 px game square only (§5.1)
  mark: 3px # the 10 and 12 px game squares only (§5.1)
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  portal: 28px
  pill: 999px

spacing: { "0-5": 2px, "1": 4px, "2": 8px, "3": 12px, "4": 16px, "5": 20px, "6": 24px, "8": 32px, "10": 40px, "12": 48px, "16": 64px, "20": 80px, "24": 96px, "30": 120px }

motion:
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  duration-fast: 140ms
  duration-base: 220ms
  duration-value: 320ms
  duration-fill: 600ms
  duration-ambient: 24s
---

# PLAYORA design specification — the canvas and the PLAYORA design system

**13 December 2026 · version 3.** This file is the written form of the approved design: the Claude Design canvas **PLAYORA redesign** and the **PLAYORA design-system artifact** (now version 2.2). The owner decided on 13 December 2026 that the canvas wins and that the design-system artifact is the design system (§15.16, `AGENTS.md` DESIGN554). This version replaces Direction C version 2 of 27 November 2026, which stays in Git history (`git show ab38fc79:DESIGN.md`).

**This file authorizes no commit, push, deployment or live test, and no page change.** Pages are rebuilt to the canvas by implementation cards, one area at a time. Until a page is rebuilt, the site shows the old version of that page, and the old rules for it are in the version 2 file above. Section numbers are kept from version 2, because source comments cite them; a section with nothing left to say keeps its number and says what replaced it.

## 0. Status, authority and how to use this file

**The sources.**

| Source | What it holds | Version read for this file |
|---|---|---|
| Canvas **PLAYORA redesign**, <https://claude.ai/artifact/VQYaFaqtKLV4UHpENpEwCN> | Every page and flow: 107 pages, each as a desktop (1440 px), tablet (768 px) and phone (390 px) board, plus the flows map, shared states and the colour-and-motion board. Press Play on a board to use it; dashed "Board state" strips are design-only switches. | `1798128289-1768` |
| Design system **PLAYORA**, <https://claude.ai/artifact/7Tdq4h12Hw8rcxpRHAPYDK> | **The source of tokens and components**: `tokens.json`, the component previews and `components/bundle.css` (the rules the canvas is drawn with, class names on a `.pl` root), the logos, the game art index and its README. | `1798106552-b1af` |

Prices, balances, names, counts and terms on the canvas are placeholders in brackets (`USD [PRICE]`, `[COUNT]`, `[Booster name]`). They are never figures to ship: every amount, count, state and promise comes from application data or is not shown (§13.1).

**Authority, in order:**

1. **The audit's non-negotiable invariants**, [00-audit.md](docs/redesign/00-audit.md) §5, and the rules in `CLAUDE.md`. A visual rule never overrides a behaviour invariant. Where the canvas breaks one, this file names the invariant and the invariant is built (for example §6.9: confirm buttons stay enabled and the consent error is on the checkbox, invariant 16).
2. **The owner's decisions.** The 13 December 2026 decisions (the canvas wins; the identity colours of §3.5) and every earlier owner decision that the canvas does not redraw (§15). An earlier owner decision about a page the canvas draws differently ends when that page is rebuilt to the canvas.
3. **The canvas and the design-system artifact.** Where the two differ, the canvas wins. The interim rules of §15.17 are built even where the canvas differs, until the owner answers.
4. **This file.** It describes 1–3 at implementation level. It introduces no product feature or business rule.

**When the canvas changes.** The two artifacts are always kept up to date (owner, 22 December 2026). If a card needs something they do not have, or a decision makes the product differ from them, the design keeper session updates them first and the code is built after. `CLAUDE.md` §1.6 says what a request contains and when the owner must approve. The design keeper carries each approved or recorded change into this file, with the new version numbers in the table above, through a card; several changes may share one. Build to the current artifacts, except drawings marked **Proposed**; the table shows how far this file has caught up.

**How to use it.** Reference tokens by name (`--action`, `--space-6`). Never copy a hex value into feature code (§3.2). Every visual decision in a change should be traceable to a section here and to the canvas board of the page; if it is not, the design is updated first (`CLAUDE.md` §1.6). Designer reviewers compare the rendered page with its canvas boards at 390, 768 and 1440 px.

**Assets.** Never upload `mlbb-depth-768.jpg` or anything from `frontend/app/home/world-depth/` to either artifact, and no build publishes the MLBB depth map.

---

## 1. Brand personality and visual principles

### 1.1 The idea

The PLAYORA logo's **O is a split portal** between PLAY and ORA. You step into the **World** to choose, and step out into the **Ledger** to pay.

| Register | Where | Feels like | Imagery | Density |
|---|---|---|---|---|
| **World** | Home, games, game hub, boosting, shop, accounts, news, reviews, How it works | Choosing your next rank | The publishers' own game art: graded hub banners, key art and skins in portals and cards, game collages, rank emblems, item renders. One slow drift and one floating game box on the home hero (§10) | Bands alternate `canvas` and `surface-sunken`, 48 / 64 / 96 px padding (§4.2) |
| **Ledger** | Checkout and payment, wallet, orders, messages, selling records, settings, booster (Pro) and admin panels | A calm, exact receipt | Small game marks only: thumbnails, game tags, emblems. Nothing moves near money | Compact: 24–40 px between sections |

Sign-in pages stand on game art (§5.5, §7.4). Staff panels (booster and admin) are always plain Ledger, with no art behind them (invariant 21).

### 1.2 Personality

| PLAYORA is | PLAYORA is not |
|---|---|
| **Precise:** exact prices, exact steps, whose move it is | Hype, countdowns, invented urgency |
| **Fluent in the game:** ranks, emblems, heroes and diamonds shown as the real objects | Generic gamer chrome: HUD frames, glitch, terminal type |
| **Rich where you choose, calm where you pay** | Casino energy, gold glitter, confetti |
| **Honest:** empty is small, unavailable is quiet | Filler sections, fake activity |
| **Nocturnal:** comfortable on a phone at night between matches | Bright paper, glare, grey-on-black |

**Voice.** Plain sentence-case English. Headings name things ("Mobile Legends accounts"). Buttons are a verb and an object ("Build this climb", "Continue to payment"). No uppercase, no letter-spaced kickers, no "Scroll to explore". Missing facts are never invented.

### 1.3 Principles (each is testable)

1. **Task first.** The primary action of home and the game hub is inside the first screen at 390 × 844 and 1440 × 900.
2. **Colour has a job.** Jade means act, selected, done or active, or discounted; champagne means money (and review stars); a game colour means that game. No other use of any of them (§3.5).
3. **The content supplies the colour.** The chrome stays green-black; game art, game signatures, the rank ramp and emblems carry colour.
4. **Tone, not shadow.** Surfaces separate by the surface ladder and hairlines. One shadow exists, `shadow-float`, for floating layers.
5. **Motion explains change.** The authored motions are listed in §10.3. Nothing moves near money. Every loop stops under reduced motion; none carries a Pause button (owner, 25 December 2026, #1125).
6. **One pattern per job.** One ladder, one stepper, one consent, one table, one filter row, one money formatter, one dialog.
7. **Honest emptiness.** Empty and unavailable content takes little space; absent sections are removed, not filled.
8. **Always know who acts next.** Every order, sale and conversation shows whose move it is in a word.

### 1.4 What the reference systems contributed

Version 2 credited Linear, Spotify, Wise, Stripe and Cohere for its principles (`ab38fc79:DESIGN.md` §1.4). Their lessons that survive: a strict dark surface ladder with hairlines, the content supplying the colour, tabular figures for money. Version 3 departs from them where the canvas does: game signature colours (including Mobile Legends' lavender) and a jade status label.

---

## 2. Typography

### 2.1 Families

| Token | Family | Axes / subset | Use |
|---|---|---|---|
| `--font-sans` | **Playora Sans**: a Latin subset of Mona Sans variable (SIL OFL 1.1), renamed because subsetting modifies a font with the Reserved Font Name "Mona" | `wght` 400–600, `wdth` 100–118; `tnum` kept | Everything: display, headings, body, UI, money, plate numerals |
| `--font-mono` | **Geist Mono** (SIL OFL 1.1) | The site's hex-digit subset first, then the full printable-ASCII file when a value needs other characters | Identifiers only: order refs, game IDs, wallet addresses, hashes, OTP digits, recovery codes |
| Fallback | `"Playora Sans Fallback"` (metric-adjusted Arial, Helvetica or Roboto, with a wider size for headings), then `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | — | Limits layout shift while the face loads |

Both families are self-hosted with their licence files (the CSP has no font CDN), `font-display: swap`. The `@font-face` rules live in `ui/tokens.css`.

### 2.2 Scale

The design system's `tokens.json` (`type`) is the source. Fluid sizes are given as min → max; the canvas draws the maxima at 1440 and the minima below 768.

| Token | Size | Line height | Weight | Width | Tracking | Use |
|---|---|---|---|---|---|---|
| `--fs-display` | 36; 72 from 768 | 1.02 | 560 | 118% | −0.045em | Home and game hub h1 only; the home one shrinks where a word would not fit (§12) |
| `--fs-h1` | 32 → 48 | 1.08 | 560 | 112% | −0.03em | Storefront page h1 |
| `--fs-numeral` | 40 → 56 | 1 | 560 | — | 0 | Tile plate numerals only (diamond amounts, skin counts), tabular |
| `--fs-h2` | 24 → 32 | 1.15 | 560 | 106% | −0.015em | Section headings, record titles, buy-panel prices |
| `--fs-title` | 24 | 1.25 | 600 | 100% | 0 | The games-directory row name only |
| `--fs-kpi` | 28 | 1.2 | 600 | 100% | 0 | A key number in a figure tile, tabular (§6.6) |
| `--fs-h3` | 20 | 1.3 | 600 | 100% | 0 | Card titles, panel and dialog headings |
| `--fs-lead` | 18 | 1.6 | 400 | 100% | 0 | Lead paragraphs; reading body on news and policies |
| `--fs-body` | 16 | 1.55 | 400 | 100% | 0 | Default text and inputs; buttons and labels at 500 |
| `--fs-small` | 14 | 1.45 | 400 | 100% | 0 | Help text, table cells, metadata |
| `--fs-micro` | 13 | 1.4 | 500 | 100% | 0 | Status words, pill and badge labels, table headers; never paragraphs |

Buttons and navigation links use 15 px (14 px small buttons and staff menu links, 16 px large buttons); labels 14 px / 500; hints and field errors 13 px. Workspace and staff page h1 use `--fs-h2` weight 560 in the page header row.

Weights: 400 body, 500 labels and buttons, 560 display and headings, 600 emphasis, h3 and money. Nothing at 700 or above, except the count in a badge (§6.6).

### 2.3 Rules

- **Body never below 16 px.** Inputs are always 16 px.
- **Sentence case everywhere.** `text-transform: uppercase` is banned by lint. No letter-spaced kickers.
- **Measure:** reading text at most 68ch; the lead at most 62ch.
- `text-wrap: balance` on h1–h3; `text-wrap: pretty` on paragraphs.
- **Rank names** may hyphenate inside a rank tile ("Grand-master"), as the canvas draws them (owner, 18 December 2026, card #560). Everywhere else they never break inside a word (F-12); two-word names may wrap between their words.
- **Long tokens** (URLs, addresses, user content, KPI values): `overflow-wrap: anywhere` on a shrinkable child. Never `word-break: break-all` on prose.
- **Headings:** exactly one h1 per page, focused on route change; the visible product or record title is the h1; levels never skip.

### 2.4 Numbers, money and dates

- Every money figure, count, timer, table number, KPI value and plate numeral uses `font-variant-numeric: tabular-nums`. Counts stay in the text face; Geist Mono is for identifiers only (#642).
- One locale-aware formatter per kind (`CLAUDE.md` §2.3). Argument-less `toLocale*()` is banned.
- **Money** renders as `USD 24.90` (the currency code, then the amount) in `--money`, weight 600. Screen readers hear "USD 24.90". Crypto amounts name their asset (`USDT [AMOUNT]`).
- **Dates:** one format, "15 Nov, 09:12"; the year only outside the current year; never seconds. Relative time ("2 h ago", absolute in `title`) only in activity feeds and "Waiting [AGE]" queue lines.

```css
.money { color: var(--money); font-weight: 600; font-variant-numeric: tabular-nums; }
.mono  { font-family: var(--font-mono); font-size: 14px; letter-spacing: 0; }
```

---

## 3. Colour

### 3.1 Modes

PLAYORA is **dark only** (`color-scheme: dark`) in all three portals. Two system modes are supported:

- **Forced colours:** controls use system colours; portal rims, game glows and band fills become 1 px `CanvasText` borders or nothing; status words keep their words; focus uses `Highlight`; images keep their colours (`forced-color-adjust: none` on the image only).
- **Print:** policies and receipts print black on white (`--print-ink`, `--print-paper`); header, navigation, art and band fills are hidden.

### 3.2 Primitive tokens (the only place hex values may appear)

`frontend/app/ui/tokens.css` is the only file allowed to contain hex values. The values come from the design system's `tokens.json` (`color`):

```css
@layer tokens {
  :root {
    color-scheme: dark;
    /* Green-black ramp */
    --green-1000: #030a07; --green-950: #06110d; --green-900: #0c1a15;
    --green-850:  #12241d; --green-800: #183026; --green-750: #21362c;
    --green-700:  #2a4237; --green-650: #2c4a3c; --green-600: #3a5647;
    --green-500:  #6b8b79; --green-300: #8fa79a; --green-200: #b3c5ba;
    --green-50:   #eef3ec;
    /* Jade */
    --jade-500: #3fcb87; --jade-400: #5be3a0; --jade-300: #7febb6;
    --jade-100: #b8f5d3; --jade-ink: #04140c;
    /* Champagne */
    --champagne-300: #e8c98a; --champagne-100: #f5e6c4;
    /* Status */
    --green-dot: #4cc38a; --amber-300: #f2b95a; --red-300: #ff8f80; --sky-300: #8cc8f0;
    /* Game signatures and their glows */
    --game-mlbb: #b48cff;     --game-mlbb-glow: rgb(180 140 255 / 0.28);
    --game-dota: #ff7a52;     --game-dota-glow: rgb(255 122 82 / 0.24);
    --game-lol: #e3bd62;      --game-lol-glow: rgb(227 189 98 / 0.24);
    --game-valorant: #ff5a68; --game-valorant-glow: rgb(255 90 104 / 0.24);
    --game-wildrift: #45d3e6; --game-wildrift-glow: rgb(69 211 230 / 0.22);
    --game-wow: #6aa6ff;      --game-wow-glow: rgb(106 166 255 / 0.24);
    /* Rank ramp: step, and the emblem tile behind it */
    --rank-1: #6f8fb0; --rank-tint-1: #16202c;
    --rank-2: #4fb3b0; --rank-tint-2: #152a30;
    --rank-3: #5be3a0; --rank-tint-3: #14322a;
    --rank-4: #c9d36a; --rank-tint-4: #2a2c17;
    --rank-5: #e8a26a; --rank-tint-5: #35231a;
    --rank-6: #e8c98a; --rank-tint-6: #3a2b13;
  }
}
```

**Differences from the shipped `tokens.css`** (version 2), to be made by the first implementation card that needs them: `--green-800` #1a3027 → #183026, `--green-300` #86a094 → #8fa79a, `--green-200` #a9bdb1 → #b3c5ba; `--line` moves from `--green-700` to the new `--green-750`; new `--green-750`, `--green-650` (`--line-strong`), the game signatures and glows, the rank ramp and tints, and the 12% jade tint of §3.3.

Also in the token file, each for one named purpose only: `--print-ink`, `--print-paper`, `--qr-quiet-zone`, `--mask-solid`, and the Google button's own colours (§6.10). The canvas's own-message chat bubble `#163a2b` is the token `--chat-own` (card #568).

### 3.3 Semantic tokens

| Token | → Primitive | Role |
|---|---|---|
| `--canvas` | `--green-950` | Page ground in every portal; World band A |
| `--surface-1` | `--green-900` | Cards and panels on canvas; secondary buttons; hovered rail row |
| `--surface-2` | `--green-850` | Raised cards, dialogs, menus, notices, chips, other people's chat messages, selected rail row, nav hover |
| `--surface-3` | `--green-800` | Toasts, neutral pills, selected segment, avatar discs, switch track, hover in menus |
| `--surface-sunken` | `--green-1000` | World band B, inputs, the segmented track, table headers, panels inside cards, the composer, the protected form, art loading ground |
| `--text` | `--green-50` | Primary text |
| `--text-muted` | `--green-200` | Secondary text, help, inactive tabs and nav |
| `--text-subtle` | `--green-300` | Metadata, placeholders, table headers, the neutral working dot |
| `--action` / `-hover` / `-pressed` | `--jade-400` / `300` / `500` | §3.5 |
| `--action-tint` | jade at 12% | Behind a jade status label or discount badge only |
| `--on-action` | `--jade-ink` | Text and icons on a jade fill |
| `--money` / `--money-soft` | `--champagne-300` / `100` | §3.5 |
| `--success` | `--green-dot` | The done dot |
| `--warning` / `--danger` / `--info` + `-bg` | amber / red / sky, tints 14% / 14% / 12% | Status text, marks, notices and pills |
| `--line` | `--green-750` | Hairlines and dividers |
| `--line-strong` | `--green-650` | Secondary button rings, selected segment ring, dialog and menu edges, the hovered card ring. Never the only edge of an input |
| `--line-control` | `--green-500` | Input, checkbox, switch and step edges (3:1) |
| `--line-hover` | `--green-300` | Control and secondary button edge on hover |
| `--focus` | `--jade-100` | Focus ring: 2 px solid, 2 px offset |
| `--selection` | `--green-600` | Text selection |
| `--scrim` | `rgb(3 10 7 / 0.72)` | Behind dialogs and sheets |
| `--shadow-float` | §5.4 | Menus, popovers, dialogs, toasts; the connection notice while it is stuck (§8.5) |
| `--rim-aperture` | jade 60% + canvas 90% insets | The fine jade rim on game art in a portal (§5.5) |

### 3.4 Measured contrast (WCAG 2.x relative luminance)

Computed from the §3.2 values on 13 December 2026.

| Foreground ↓ / ground → | canvas | surface-1 | surface-2 | surface-3 | sunken | Allowed use |
|---|---|---|---|---|---|---|
| `--text` | 17.07 | 15.90 | 14.41 | 12.53 | 17.77 | Any text |
| `--text-muted` | 10.62 | 9.89 | 8.96 | 7.80 | 11.06 | Any text |
| `--text-subtle` | 7.46 | 6.95 | 6.30 | 5.48 | 7.77 | Metadata, placeholders, ≥ 13 px |
| `--action` | 11.83 | 11.02 | 9.99 | 8.69 | 12.32 | §3.5 |
| `--money` | 12.03 | 11.20 | 10.15 | 8.83 | 12.52 | §3.5 |
| `--success` (dot) | 8.67 | 8.07 | 7.32 | 6.36 | 9.03 | Done dot |
| `--warning` | 10.85 | 10.10 | 9.15 | 7.96 | 11.29 | Status text and icon |
| `--danger` | 8.68 | 8.08 | 7.33 | 6.37 | 9.04 | Error text, danger border |
| `--info` | 10.64 | 9.91 | 8.98 | 7.81 | 11.08 | Notice text |
| `--line-control` | 5.11 | 4.76 | 4.32 | 3.76 | 5.33 | Control boundary (≥ 3:1) |
| `--focus` | 15.58 | 14.51 | 13.15 | 11.44 | 16.22 | Focus ring |
| `--game-mlbb` | 7.44 | 6.93 | 6.28 | 5.46 | 7.75 | Game marks (§3.5) |
| `--game-dota` | 7.46 | 6.95 | 6.30 | 5.48 | 7.77 | Game marks |
| `--game-lol` | 10.72 | 9.98 | 9.05 | 7.87 | 11.16 | Game marks |
| `--game-valorant` | 6.32 | 5.89 | 5.34 | 4.64 | 6.58 | Game marks |
| `--game-wildrift` | 10.71 | 9.98 | 9.04 | 7.86 | 11.15 | Game marks |
| `--game-wow` | 7.78 | 7.25 | 6.57 | 5.71 | 8.10 | Game marks |
| `--rank-1` | 5.70 | 5.31 | 4.81 | 4.18 | 5.93 | The Now ring, ramp start |
| `--line-strong` | 1.97 | 1.83 | 1.66 | 1.44 | 2.05 | Decoration only |
| `--line` | 1.49 | 1.39 | 1.26 | 1.09 | 1.55 | Decoration only |

Other measured pairs: `--on-action` on `--action` **11.65**; `--text` on `--selection` **7.17**; `--text-muted` on a neutral pill (`--surface-3`) **7.80**. Status labels on their own tint: jade on `--action-tint` over canvas / surface-1 / surface-2 **9.42 / 8.54 / 7.57**; warning 8.37 / 7.66 / 6.80; danger 7.02 / 6.45 / 5.76; info 8.59 / 7.79 / 6.91. Each rank step on its own tint: 4.88, 5.98, 8.52, 8.84, 6.97, 8.57.

**Rule:** a new foreground/background pair may ship only if it appears here or is measured and added here.

### 3.5 Colour roles in practice (owner, 13 December 2026)

The owner decided that the canvas's colours win over the earlier identity rules (`AGENTS.md` DESIGN554: "no based on canvas that claude design does it, change claude.md and design.md, add these to the 554 card"). Three rules changed: jade also marks success, active and discounts; each game keeps its own colour, Mobile Legends' violet included; champagne also colours review stars.

**Jade (`--action`, with `--action-tint`)**

| May appear on | Never on |
|---|---|
| Primary buttons (fill), at most one per view | Headings, body text, emphasis |
| Links in running text and standalone links | Section or card backgrounds, and decoration other than the leading icons below |
| Selected states: current tab underline, current side-menu bar, selected filter chip (fill), checked checkbox and on switch (fill), current and done steps, the Goal ring on the ladder, focus-adjacent input edge (§6.3) | A money figure, a price or a balance |
| Count badges (fill, `--on-action` text) and unread dots | Warning, failed or blocked states |
| **Success and active status labels** (`pill act`: jade text on `--action-tint`): "Open now", "Paid", "Delivered", "Done", "Credited", "Verified", and the other done or active words of §3.6. **Also the your-move labels the canvas draws in jade**: "Pay", "Review your proposal", "Your turn" | The logo (the mark stays pale jade `#B4E8CB`, a logo colour, not `--action`) |
| **Discount badges** ("[DISCOUNT] off", jade text on `--action-tint`), beside the struck price and the new champagne price | Any other status that is not done or active (working, waiting on PLAYORA, failed, ended), apart from the three your-move labels above |
| **Leading icons the canvas draws in jade** (§6.10): notification tiles, session device icons, upload panels, the protected sign-in lock, the home step numerals, promise icons and FAQ chevrons | Any other icon |
| The fine rim on game art (`--rim-aperture`), the hovered card's soft glow (§6.7), the end of a progress bar (§6.6) | The steel sign-in wordmark |

**Champagne (`--money`, `--money-soft`)**

| May appear on | Never on |
|---|---|
| Every money figure: prices, balances, totals, fees, earnings, the header wallet button's balance, money columns in tables | Buttons, notices, borders, plates, icons that are not money |
| **Review stars** (the filled star icons of a rating) | Discount badges (they are jade, above), status labels, decoration |

`--rank-3` has the same value as `--action`, and `--rank-6` the same value as `--money`. Each is a step of the rank ramp and appears only where the ramp does (below); a ramp step never marks an action or money, and neither borrows it. For `--rank-6`: it is the last step, the warm goal end of a climb.

**Game signatures (`--game-*`, `--game-*-glow`)**

| May appear on | Never on |
|---|---|
| That game's own marks: the game tag square (`.gtag`), the label square on its collage tile, its rail row marker, its hub accent, its dot in game lists and legends. **Mobile Legends' mark is lavender `#B48CFF`**, the one violet in the system | Any action, link or selected state (jade only) |
| A soft glow in that game's `-glow` colour behind its own art: thumbnails, product and account card pictures, the hero art, the selected rail row and the page glow after a game switch | Money, prices, or anything that shows a price: a glow is never behind a figure or text |
| | Body text, headings, status words |
| | Another game's content, or chrome that is not about one game |
| | Staff panels, apart from a game's tag square in a table or list |

**Rank ramp (`--rank-1` … `--rank-6`, `--rank-tint-*`)**: the ladder track and its span, the Now ring (`--rank-1`), emblem tiles (`--rank-tint-*`) and progress bars (`--rank-1` → `--action`). Ladders and progress only.

**Other rules**
- **Violet and lavender** appear only as Mobile Legends' game signature and inside publishers' art (licensed emblems and medals keep their colours). The chrome never uses them.
- **Gradients** only on content: the rank ramp and progress bars, the shades under words on art (§5.5), game glows, and the skeleton sweep (§6.6). Never on buttons or chrome surfaces.
- **Links** are jade and underlined in running text; plain navigation links are `--text` and turn `--action-hover` on hover.
- Colour never carries meaning alone: every status has a word, every game mark has the game's name beside it or as its accessible name.

### 3.6 Status — "whose move"

Status is a word in sentence case, in a pill or beside an 8 px dot. Pills appear in lists, tables, cards and record headers, one status per row or card. A pill is never a call to action: the action is the row's button or link.

| Meaning | Pill (class) | Words the canvas uses |
|---|---|---|
| Done or active | `act`: jade on `--action-tint` | "Open now", "Paid", "Credited", "Delivered", "Done", "Confirmed", "Verified", "Published", "Active", "Available now", "Accepting bookings", "Sent", "This device", "Current" |
| The reader's move, or caution | `warn`: `--warning` on `--warning-bg` | "Payment due", "Waiting for payment", "Details", "Changes requested", "On hold", "Bookings paused", "Full" |
| PLAYORA or staff working, or information | `info`: `--info` on `--info-bg` | "In progress", "In review", "Quote", "Inspection", "Open" (a conversation), "With our team" |
| Failed or blocked | `bad`: `--danger` on `--danger-bg` | "Failed · funds returned" |
| Ended, waiting in a queue, or neutral fact | neutral: `--text-muted` on `--surface-3` | "Queued", "Completed" (booster), "Closed", "Expired", "Sold", "Not open yet", "Fixed package", "Owner" |

The canvas also puts three your-move words in the jade pill: "Pay" (the account overview), "Review your proposal" (selling) and "Your turn" (booster and staff pay agreements). They stay jade, as drawn (§3.5); other your-move words are `warn`. "Done" is jade on customer orders and neutral in staff turn columns, as drawn. On staff pages "Awaiting review", "Pending moderation" and "Reserved" are `warn`, and "Sold" in the accounts inventory is `info`, as drawn. Status words are sentence case on every portal ("Confirmed", "Active", not "confirmed", "active"); a raw enum value is never shown.

Dots (`ok` `--success`, `warn`, `bad`, `info`, neutral `--text-subtle`) mark state in compact lists. An unread marker is a jade dot (`dot act`, used by the canvas but not defined in its CSS; it is `--action`) with an accessible name ("Unread"). Customers never see staff queue words; staff rows keep staff wording.

---

## 4. Space, grids, containers and breakpoints

### 4.1 Spacing scale (4 px base)

| Token | px | Use | Token | px | Use |
|---|---|---|---|---|---|
| `--space-0-5` | 2 | Hairline gaps | `--space-8` | 32 | Stack between blocks |
| `--space-1` | 4 | Icon to text in tight UI | `--space-10` | 40 | Ledger section gap (upper) |
| `--space-2` | 8 | Inside controls | `--space-12` | 48 | World band padding (phone) |
| `--space-3` | 12 | Gap between controls | `--space-16` | 64 | World band padding (tablet); page gutter at 1440 |
| `--space-4` | 16 | Phone page gutter; compact card padding | `--space-20` | 80 | Large band padding |
| `--space-5` | 20 | Button side padding | `--space-24` | 96 | World band padding (desktop) |
| `--space-6` | 24 | Card padding | `--space-30` | 120 | Largest section spacing |

No other spacing values in feature code. The canvas's inline 6, 10, 14, 18 and 28 px gaps map to the nearest step when built, except where a section names its own spacing.

### 4.2 Register rhythms

**World pages.** Sections alternate full-bleed bands, `--canvas` and `--surface-sunken` (the `.band`: sunken with a 1 px `--line` above and below). Band padding is 48 px below 768, 64 px at 768–1023, 96 px from 1024. A section that is absent is removed and the alternation is recomputed from what renders. Cards on a sunken band stay `--surface-1`.

**Ledger.** Compact: 24–40 px between sections, 16 px between stacked blocks, cards padded 24 px (16 px for `.card.tight`). Staff panels are denser (§7.1).

### 4.3 Breakpoints and grid

The canvas's layout breakpoints are **768, 1024 and 1280 px** (the responsive rules agreed in the canvas review, card #554). Lint allows exactly these media widths, written `min-width` only (`frontend/stylelint.config.mjs`; `max-width` is disallowed, so the canvas's `max-width` rules are built mobile-first):

| Width | Why it is allowed |
|---|---|
| 480 | Dialogs become full-height sheets below it; form buttons full width below it |
| 768 | Tablet layout: tables get a 30% label column, filters and grids widen |
| 1024 | Desktop navigation: the header links, workspace side list and staff side menu appear |
| 1120 | The customer sign-in page only: the stage and the card stand side by side (#1126) |
| 1200 | The configurator's estimate column (BT-03, recorded in the lint file) |
| 1280 | Tables become real tables (below it they are label/value cards, §6.9) |
| 1440 | The discount price-preview table that stays cards until 1440 (`cards-xl`) and the finance tab row, which fits and has no fade; also version 2's ladder pitch (D2) on pages not yet rebuilt |

| Range | Page gutter | Typical grid |
|---|---|---|
| < 768 | 16 px | One column; two-up only where the canvas marks it (`g2m`: tiles, rank tiles) |
| 768–1023 | 32 px | As drawn (two to four columns); rank tiles five across |
| 1024–1279 | 32 px | Desktop shells; tables still cards |
| ≥ 1280 | 32 px inside the 1312 px `.wrap`, which leaves 64 px edges at 1440 | Full desktop |

- The `.wrap` box is at most **1312 px** wide (`box-sizing: border-box`), so content is at most 1248 px between the 32 px gutters; centred, with equal edges.
- Below 768, every multi-column grid collapses to one column unless it is a two-up grid (`g2m`) or a rank group.
- The boosting page's package grid (`.game-packages`) has a **16 px** gap at every width, as the GameBoosting board draws it (`.grid{gap:16px}`, built in card #560). It replaces version 2's gaps there (12, 16, 20 and 24 px by range); card grids on pages not yet rebuilt keep those gaps.
- Components may also adapt with container queries; a card's layout never depends on the viewport alone.
- Viewport heights use `svh`/`dvh`, never `100vh`.

### 4.4 Containers

| Container | Width | Use |
|---|---|---|
| `.wrap` | at most 1312 px, centred, gutters as §4.3 | Every storefront page |
| Workspace content | the `.wrap` beside a 240 px side list from 1024 | Customer pages |
| Staff main | full width beside the staff menu, padded 24–32 px (§7.1) | Admin and booster panels |
| Reading column | 68ch | Articles, policies, How it works |
| Dialog | at most 560 px (`.dlg`) | Dialogs; full-height sheets below 480 |
| Sign-in card | at most 440 px (customer), 480 px (admin, Pro) | Sign-in pages |

### 4.5 Fixed sizes

| Item | Size |
|---|---|
| Buttons | 36 (`sm`), 44 (default), 52 (`lg`) px tall |
| Inputs and selects | 48 px tall |
| Navigation links, menu items | at least 44 (storefront) / 40 (staff, menus) px |
| Tabs | 48 px tall |
| Segmented options | at least 38 px inside a 4 px track |
| Chips | 40 px |
| Status pill | 26 px; taller when a long status wraps (§6.6) |
| Count badge | 20 px |
| Checkbox | 22 px, in a full-width row |
| Switch | 48 × 28 px |
| Step node | 28 px |
| Avatar | 36 px |
| Game thumbnail in a rail row | 64 × 40 px |
| Icons | 16 / 20 / 24 px |

Every touch target outside running text is at least 44 × 44 px; every pointer target at least 24 × 24.

---

## 5. Shape, borders, elevation and surfaces

### 5.1 Radius

| Token | Value | Use |
|---|---|---|
| `--radius-mark-sm` | 2 px | The 8 px game square on a picture label. Nothing else |
| `--radius-mark` | 3 px | The 10 px game square (game tags, the homepage) and the 12 px one at a game heading. Nothing else |
| `--radius-xs` | 4 px | The smallest nested radius |
| `--radius-sm` | 8 px | Buttons, inputs, chips' inner parts, menu items, segment options, rail thumbnails |
| `--radius-md` | 12 px | Large buttons, panels inside cards, notices, tables, toasts, menus, art cards and pictures, the segmented track |
| `--radius-lg` | 16 px | Cards, dialogs, empty states, collage tiles, rank tiles, the composer, status pills and discount badges that may wrap (§6.6) |
| `--radius-xl` | 24 px | Large media cards and game collages |
| `--radius-portal` | 28 px | The home hero portal only |
| `--radius-pill` | 999 px | One-line status pills, chips, count badges, switches, the Google button |

A nested radius is the outer radius minus the padding, never below 4. The one exception is the small game square (owner, 24 December 2026, #930): at 4 px the 8 px square would be a circle. Buttons are never pills.

### 5.2 Borders

Borders are drawn as inset box-shadows so they never change layout.

| Use | Edge |
|---|---|
| Card, table, panel, band edges | 1 px `--line` |
| Secondary button, selected segment, dialog, menu, toast, protected form, hovered card | 1 px `--line-strong` |
| Input, checkbox (2 px), switch, step node | 1 px `--line-control`; hover `--line-hover` |
| Focused input | 2 px `--action` |
| Invalid input | 2 px `--danger` and the error text under it |
| Game art in a portal | `--rim-aperture` (§5.5) |

### 5.3 Surface hierarchy (tone, not shadow)

| Level | Surface | Typical content |
|---|---|---|
| Sunken | `--surface-sunken` | World band B, inputs, segment track, table headers, nested panels, composer, protected form |
| 0 | `--canvas` | Page, header, World band A |
| 1 | `--surface-1` | Cards, secondary buttons, the hovered rail row |
| 2 | `--surface-2` | Raised cards, dialogs, menus, notices, chips, selected rail row |
| 3 | `--surface-3` | Toasts, neutral pills, the selected segment, hover inside menus |

### 5.4 Elevation and z-index

One shadow, for floating layers only (menus, popovers, dialogs, toasts, and the connection notice while it is stuck, §8.5):

```css
--shadow-float: 0 1px 0 rgb(255 255 255 / 0.04) inset,
                0 18px 48px -12px rgb(0 0 0 / 0.65);
```

The canvas adds three effects that are not elevation: the hovered card's jade glow (§6.7), the rank tile's Now and Goal glows (§6.11) and the floating game box's hover shadow (§10.3). Native `<dialog>` and `popover` render in the top layer. The storefront header scrolls with the page (§7.2); headings anchored under a sticky aside or menu carry `scroll-margin-top`.

### 5.5 Pictures, portals and game art

**The publishers' own pictures only** (design system version 2). Each game uses its official art: the graded hub banner (`frontend/app/catalog/banners/*-banner-1920`), cropped at the focal point its `docs/brand/playora/game-art/*/HANDOVER.md` records; small places use the game thumbnails; ranks use the official emblems; shop items use their item renders; account listings use the seller's own screenshots. Generated heroes and generated service scenes are not used on rebuilt pages.

- **A picture per place.** A page never shows the same picture twice: the hero uses the graded banner; the hub's service cards, the "Sell your account" panel and news covers each use a different skin or key art of that game (Mobile Legends: Granger Legend, Lunox, Pharsa, Gusion, Ling, Alucard, Kagura). Wallpapers with a corner logo are cropped below it.
- **Follows the chosen game.** On the home page the hero art, the service cards and "Sell your account" switch with the game chosen in the rail.
- **Game collage** (`.collage`): one picture per game in an even 3 × 2 grid (gap 10, tiles `--radius-lg` with a 1 px `--line`), each with a label plate (`rgb(3 10 7 / 0.78)` pill, 12 px / 600) holding the game's 8 px colour square (`--radius-mark-sm`) and name. Each picture differs from that game's hero. Static. It stays 3 × 2 at every width. Used for "Every game, one wallet" (home), the games page and How it works. **A closed game's tile is desaturated** like every other closed-game picture (the canvas draws them in full colour; the closed-game rule below wins).
- **Portals.** The home hero art, the custom-boost banner, the sell panel, article covers and product media sit in a `.portal`: `--radius-portal` (home hero) or `--radius-xl`, `--surface-sunken` ground, and the fine jade rim `--rim-aperture` drawn above the art. The rim is only on real game art.
- **Game-section hero** (hub, boosting, shop, accounts, news, reviews of one game): the game's art full-bleed, unframed, under `.shade-l` and `.shade`, with the breadcrumbs, the game's colour square, name and "Open now" pill, the page title and the game's tabs over it. Each picture has its own position (`object-position`), so that no figure is cut off: Mobile Legends, League of Legends and Wild Rift `70% 10%`, Dota 2 and VALORANT `70% 35%`, World of Warcraft `50% 50%` (owner, 24 December 2026, #930).
- **Words on art** sit only on a ground shade: `.shade` (`--canvas` from 0% at 35% to 92% at the bottom) and `.shade-l` (96% at the inline start to 0% at 75%); on phones an extra 50% `.m-shade`. Never on raw art.
- **Game glow.** Product, offer and account media stand on `--surface-sunken` with that game's `-glow` as a radial light behind the picture (`radial-gradient(60% 60% at 50% 45%, var(--game-*-glow), transparent 70%)`). The home hero's section carries a large glow in the chosen game's colour. A glow never sits behind a price or text (§3.5).
- **Closed games** show their art desaturated (`filter: saturate(.25) brightness(.6)`) with a neutral "Not open yet" pill, in the rail, rows, tiles and collage alike. A closed game's art appears only where staff marked its art approved. Closed games are greyed, never hidden.
- **Sign-in** stands on each game's battlefield or landscape art, crossfading, under the steel wordmark (§7.4).
- **Item renders** sit contained (`object-fit: contain`) with padding on the glow ground; screenshots and key art cover their box at the recorded focal point.
- **Loading and failure:** a reserved `aspect-ratio` box on `--surface-sunken`; never a broken-image icon; native lazy loading except above-the-fold art; AVIF then WebP with `srcset`.
- **Never published:** the MLBB depth map (`mlbb-depth-768.jpg`) and anything in `frontend/app/home/world-depth/`.

### 5.6 The medallion coins

The canvas draws every rank as a 2D emblem; it does not show the Three.js medallion coins that ship today on the Full tier (OA-2, version 2 §5.6 and §11). The rebuilt home page has none (owner, 14 December 2026, card #559). Whether the other pages keep them is waiting for the owner (§15.17). Until then they stay where they ship, in the same box as the 2D emblem, and the admin and booster bundles contain no 3D code (`CLAUDE.md` §2.2).

---

## 6. Components: anatomy, variants and states

The design system's component previews and `components/bundle.css` are the reference; the canvas pages use the same rules (class names on a `.pl` root). They are the reference for the React components in `frontend/app/ui/`, not a library to import. Components use semantic tokens only, take state from real attributes (`:disabled`, `[aria-invalid="true"]`, `[aria-expanded]`, `[aria-current]`, `[aria-checked]`, `[aria-pressed]`, `[aria-busy]`) and use `class` + `data-*` for variants.

Universal rules: visible focus ring `outline: 2px solid var(--focus); outline-offset: 2px`, never removed, and drawn inside the edge where it would be cut off or cover a neighbour (for example tabs and media cards); hover never the only carrier of information; targets per §4.5; transitions on `--duration-fast` (colour) or `--duration-base` (position) with `--ease-out`.

### 6.1 Button

| | |
|---|---|
| **Variants** | `primary` (`.btn.p`): `--action` fill, `--on-action` text, weight 600; hover `--action-hover`. `secondary` (`.btn.s`): `--surface-1` fill, `--text`, 1 px `--line-strong` ring; hover `--surface-2` and `--line-hover`. `ghost` (`.btn.g`): transparent, `--text-muted`; hover `--surface-2` and `--text`; for toolbars and tertiary actions. `danger` (`.btn.d`): transparent, `--danger` text and 1 px ring; hover a 12% danger tint |
| **Sizes** | `sm` 36 px (padding 12, 14 px text) · default 44 px (padding 18, 15 px) · `lg` 52 px (padding 24, 16 px, `--radius-md`). Icon buttons are square (44 × 44) with an accessible name |
| **States** | hover (`--duration-fast`) · pressed `scale(0.98)`, a primary in `--action-pressed`, the others in their hover fill (the admin's older `.button` primaries outside account settings, and the authenticator setup button, keep their hover fill too, #867) · focus-visible ring · disabled: `--surface-2` fill, `--text-subtle` text, a 1 px `--line` edge on every page, so it still reads as a button on a dialog or panel of the same fill; ghost: no edge, `--text-muted` at 45% opacity with no fill; every variant turns grey, `danger` too (all: owner, 22 December 2026, #739); the reason is visible nearby · busy: the split-portal ring (§6.6) beside the words, `--surface-2` fill with a 1 px `--line-strong` edge, slightly stronger than a disabled button's (owner, 22 December 2026, #739), never jade (a busy ghost has no fill and no edge, at full opacity); same width, because the button keeps room for the ring and the busy words from the start, clicks ignored, keyboard focus kept (`aria-busy` and `aria-disabled`, not `disabled`) (#637, #681). A text link or a menu row that does the work itself ("Sign out", "Not you? Sign out", "Download") changes its words ("Signing out…", "Preparing…") with no ring, and keeps its width (not built yet in the admin menu: its "Sign out" still shows the ring and keeps its words); "Show earlier messages" in a conversation is a small ghost button in `--action`, so it shows the ring (owner, 23 December 2026, #865). **Into and out of busy or disabled, colours change at once** for every variant; only hover and press keep the `--duration-fast` fade, and a button that comes back under a resting pointer goes straight to its hover colour (owner, 23 December 2026, #867) |
| **Rules** | **One primary per view.** `danger` is for destructive actions on a whole record. Newer questions before leaving (the message windows, the sell form, record pages and the article editor) make the button that stays the primary, and "Discard", "Discard and leave" or "Leave without saving" a `secondary` with its words in `--danger`; where the answer to a request was lost, "Close" or "Open conversation" beside it is quiet (§8.5). The older ones still use `danger` for the leaving button: the staff calendar and the payment policy, as drawn, and ten more places on the site. Whether they change is not decided (card #965). Removing one row is `secondary` `sm` (#636, #695). In the shop's price alerts "Dismiss" and "Sync now" are secondary; "Keep my price" is primary in the list, unless the fixed price is below what the supplier charges (then it is secondary and "Change fixed price" comes first; that link should be primary, but on the site it has no variant yet), and secondary on the product page, where "Save" is the main action (#865). Labels follow §8.4. `<a>` for navigation, `<button>` for actions. There is no money variant: the header wallet button is a secondary button whose balance is champagne |

**Not-yet-valid primary** (invariant 16): where the form can explain what is missing (a consent box not ticked, a field not filled, a climb not valid), the button stays enabled; pressing it shows the error at the field and moves focus there. A button is disabled only when the action is truly impossible (short balance, paused checkout, frozen wallet), with the reason shown beside it.

### 6.2 Links and navigation links

- **Link** (`.link`): `--action`, underlined with a 3 px offset; hover `--action-hover`. Standalone and in running text. Plain links (navigation, breadcrumbs, footer) are `--text` or `--text-muted` and turn `--action-hover` on hover.
- **Navigation link** (`.navl`): at least 44 px tall (40 in staff menus), 15 px, `--text-muted`, `--radius-sm`; hover `--surface-2` + `--text`; current `--surface-2` + `--text` + weight 500 + `aria-current`. In a side list the current link also carries a 3 px `--action` bar at its inline start.
- **Breadcrumbs** (`.crumbs`): 14 px `--text-subtle`, links `--text-muted` and not underlined, separated by "/", wrap; on record pages and editors. Staff pages reached from the side menu have none; a staff record reads Admin / Module / Record, and phones show only "← Parent" (#573). On the staff article page that link is the only way back below 768; "Back to articles" stands beside the title from 768 (owner, 24 December 2026, #962).
- All links go through the portal-aware wrapper (`portal-router.tsx`, invariant 13). External links say they open a new tab.

### 6.3 Field family

```
Label                         ← 14 px / 500, above the control
[ control                  ]  ← 48 px, --surface-sunken, 1 px --line-control, --radius-sm, 16 px text
Hint                          ← 13 px --text-subtle, in aria-describedby
Error                         ← 13 px --danger, under the control, in aria-describedby; aria-invalid="true" on the control
```

| Control | Spec |
|---|---|
| **Input / Textarea / Select** | 48 px (textarea at least 112 px, vertical resize); hover edge `--line-hover`; focus edge 2 px `--action` plus the focus ring from the keyboard; invalid edge 2 px `--danger`; placeholder `--text-subtle` and only an example. Correct `type`, `inputmode`, `autocomplete` always. Verification codes and email addresses read left to right on right-to-left pages too, and start at the left of the field |
| **Locked field** (disabled itself or in a disabled `fieldset`) | No ground, a 1 px `--line-strong` edge, the value in `--text-muted`, a select's arrow in `--text-subtle`; no hover edge or resize handle. Example text is hidden, so an empty field looks empty. Date and time parts take the same colour and are named in the CSS, or Safari greys them itself. File inputs with their "Choose File" button, the message box and the OTP field take this look too; it also wins over autofill. A checkbox or radio fades its box to 45% and its words take `--text-muted`. Label, hint and size stay. In forced colours: the system's grey text and edge, at once. **It shows only after the lock has lasted 400 ms**, also when the page opens, and goes at once; nothing fades and every part changes together. The wait is not motion, so it also holds under reduced motion (§10). Choice cards, rank tiles, switches, segmented controls and chips keep their own dimmed look, with the same wait; a single choice that becomes unavailable changes at once, rank tiles too when someone picks a rank, and one that already was stays dimmed. A lock that outlasts its request says why in one sentence near the fields (owner, 23 December 2026, #764) |
| **Checkbox** (`.chk`) | A full-width row button with `role="checkbox"` and `aria-checked`: a 22 px box (`--radius-sm` 6 px, 2 px `--line-control` ring) and a 15 px label. Checked: `--action` fill with an `--on-action` tick |
| **One choice of a few** (`.opt`), in the configurator and order forms (`DynamicForm`) | A native radio group drawn as outlined cards; the chosen card has a 2 px `--action` edge and a check, no radio dot (#643). Other forms, staff editors included, keep the standard radio |
| **Switch** (`.sw`) | 48 × 28, `role="switch"`, `--surface-3` track with a `--line-control` ring and a `--text-muted` knob; on: `--action` track, `--on-action` knob moved 20 px. Only for settings that apply at once |
| **Chip** (`.chip`) | 40 px pill, `--surface-2`, 1 px `--line`, 14 px `--text-muted`; hover `--surface-3`; selected (`aria-pressed`): `--action` fill, `--on-action`, 600. Filters only |
| **Segmented control** (`.seg`) | A `--surface-sunken` track (`--radius-md`, 1 px `--line`, 4 px padding) of options at least 38 px tall, 15 px `--text-muted`; selected `--surface-3`, `--text`, 600, 1 px `--line-strong`. Switches a mode or view at once. **It wraps onto more rows instead of hiding options** (agreed responsive rule) |
| **OTP** | One input, `autocomplete="one-time-code"`, `inputmode="numeric"`, mono; never six boxes; paste never blocked |
| **Wallet address** | Mono, `spellcheck="false"`; must match `^0x[0-9a-fA-F]{40}$` and not be zero (invariant 9) |
| **Money amount** | `inputmode="decimal"`, "USD" visible, tabular |
| **Number stepper / stars** | `[−] value [+]` with direct entry, bounds from the catalog, 44 px buttons, the range in the label |

### 6.4 Overlays

| Component | Spec |
|---|---|
| **Dialog** (`.dlg`) | Native `<dialog>`, at most 560 px, `--surface-2`, `--radius-lg`, `--shadow-float` + 1 px `--line-strong`, padding 28, gap 18; backdrop `--scrim`. Header (h2/h3 + close), body, actions at the end (stacked full width on phones). Below 480 a full-height sheet. Opens on the first field, or the safe action for confirmations; focus returns to the trigger. Enters by rising 8 px (§10.3), except a dialog that shows an amount, which appears without motion (§10.2) |
| **Menu / popover** (`.menu`) | At least 240 px, `--surface-2`, `--radius-md`, `--shadow-float` + `--line-strong`, padding 6; items 40 px, 15 px, hover `--surface-3`; destructive items separated, in `--danger` |
| **Toast** (`.toast`) | Bottom end, `--surface-3`, `--radius-md`, `--shadow-float` + `--line-strong`, 15 px. Background actions only: **field errors and payment outcomes never use toasts** |
| **Tooltip** | Text only, never the only home of information |

### 6.5 Navigation-type components

- **Tabs** (`.tabs`, `.tab`): switch sections of one record or page; each is a link with a URL. 48 px, 15 px `--text-muted`; hover `--text`; current `--text`, 600, a 2 px `--action` underline. A 1 px `--line` under the row. **Tab rows never wrap**: one scrolling row (no scrollbar). Each edge with hidden tabs fades, 40 px wide (36 px below 768). A fade starts when a tab's words are hidden, not its empty space, and is full after 10 px; an edge with nothing hidden has no fade. A selected tab, and one reached by keyboard, stops clear of both (owner, 22 December 2026, #814). **The selected tab is scrolled into view on load**, only as far as that needs. Where the full row fits (finance tabs from 1440) there is no fade.
- **Side list** (`.side`): the workspace and staff navigation (§7.3): group headings 13 px `--text-subtle`, navigation links as §6.2.
- **Section picker** (`.ws-pick`, `.fin-pick`): below 1024 the side list (or a sub-navigation row such as the finance tabs) becomes one native select or menu button that names the current section.
- **Steps** (`.steps`): Choose → Details → Review → Pay. 28 px numbered nodes (`--line-control` ring); current: `--action` fill, `--on-action` number, label 600; done: `--action` ring and number, label `--text-muted`; joined by 32 px `--line-strong` separators (12 px below 768). Below 768 the row scrolls and only the current step shows its label; a vertical variant (`.steps.vert`) for narrow panels. `aria-current="step"`.
- **Pagination:** "Load more" on public grids, but the accounts market goes page by page with "First accounts" and "More accounts"; "Previous" / "Next" on staff tables, each with its arrow, which turns around in right-to-left languages (the review queue says "More reviews" for "Next"); "Older submissions" under the customer's account sales; on histories, "Newest" and "Older" with the thing listed, such as "Newest activity" and "Older activity" in the wallet (#569). Count lines are truthful.
- **FAQ rows** (`.faq`): whole-row buttons at least 64 px tall with `aria-expanded`; the question turns `--action-hover` on hover. Terms the user consents to are never hidden in a disclosure.

### 6.6 Status marks, badges and feedback

| Component | Spec |
|---|---|
| **Pill** (`.pill`) | 26 px, `--radius-pill`, 13 px / 500, padding 2 10; variants `act`, `warn`, `bad`, `info` and neutral (§3.6). Top-aligned in cards. **A status that does not fit on one line wraps** to a second line, or a third on the narrowest phones: at least 26 px high, `--radius-lg` corners, centred, lines of even length. In a list row it first drops below the text beside it. This holds on the site and in the staff panels: cards, page headers, and lists on phones and tablets. Tables on wide screens (from 1280 px) keep one line (owner, 22 December 2026, cards #564 and #673). Built so far in the order record header and, on phones, in the staff finance payout rows (there not yet centred or with even lines), "Your requests" on the customer's privacy page and the admin privacy requests (#564) |
| **Dot** (`.dot`) | 8 px circle: `ok` `--success`, `warn`, `bad`, `info`, neutral `--text-subtle`; always beside a word |
| **Count badge** (`.badge`) | 20 px pill, `--action` fill, `--on-action`, 12 px / 700; unread counts in navigation |
| **Discount badge** | A jade label (§3.5), "[DISCOUNT] off", with the struck old price and the new champagne price (invariant 6). On a picture it has a solid ground, `--action-tint` over `--surface-sunken`, stands 12 px from the picture's top and start edges, and wraps to stay 12 px from its end edge (#1044) |
| **Game tag** (`.gtag`) | A 10 px square (`--radius-mark`) in the game's colour, then the game name in 14 px `--text-muted` |
| **Notice** (`.note`) | `--surface-2` (or a status tint), `--radius-md`, 15 px; a status-coloured icon; one sentence and the one action that resolves it. A `bad` notice is announced at once (`role="alert"`); so is an amber one that says an action was stopped (§8.5, "Someone else signed in") or asks before unsaved work is lost. Other notices that appear or change are `role="status"`; a standing note is `role="note"` |
| **Progress bar** (`.bar`) | 8 px `--surface-3` track; the fill runs `--rank-1` → `--action` and fills once over `--duration-fill` |
| **KPI** (`.kpi`) | Value 28 px / 600 tabular, label 14 px `--text-subtle`; money values champagne |
| **Empty** (`.empty`) | Centred on `--surface-1`, `--radius-lg`, padding 48 / 24: a 56 px `--surface-2` icon disc, one line saying what will appear, and the one way to start |
| **Skeleton** (`.sk`) | Blocks at the final size; a slow `--surface-2` → `--surface-3` sweep (1.4 s) that runs three times (about 4 s), then rests; still under reduced motion. They hold the layout while data loads: a loading card has the picture and the text rows of the real card, and as many lines as the real one takes at that width. The shop and the accounts list use it too, not bars of their own (owner, 24 December 2026, #963) |
| **Loader** | The split-portal ring from the logo turns once per 1.2 s, only after a press and for waits over 400 ms, and stops after 5 s; also the busy state of a button, where it shows at once. Still in payment, wallet and payout panels (§10.2) |
| **Route-change bar** | Kept from version 2 (§15.13): a 2 px `--action` bar along the top while the next page loads |

### 6.7 Cards and tiles

- **Card** (`.card`): `--surface-1`, `--radius-lg`, 1 px `--line`, padding 24 (`.tight` 16), gap 16. Raised (`.raised`) on `--surface-2`. A panel inside a card (`.panel`) is `--surface-sunken`, `--radius-md`, 1 px `--line`, padding 16. No card inside a card otherwise.
- **Linked card hover** (`.lift`, World pages): the card rises 4 px with a soft jade glow (`0 22px 44px -24px` jade at 50%) and a `--line-strong` ring, over `--duration-base` (§10.3). The whole card is one link. Ledger rows, staff panels, disabled cards and **cards that show a price** do not lift: on them hover changes only the ring and glow colour (§10.2).
- **Service cards** (home "What PLAYORA does", the game hub): a picture of that service in that game's art, name, one line, a link ("Browse boosts", "Open the shop", "Browse accounts", "Read the news").
- **Offer and product cards** (featured offers, shop, packages, accounts): the item picture or render on a `--surface-sunken` ground with the game's glow behind it, then the kind and game line, the title, the price in champagne, and "[COUNT] remaining" where the data has it. A discount shows its jade badge on the picture's corner and the struck price in `--text-subtle` with the new one. On an offer staff have picked, "Shop highlights" on the shop page included (not the packages and shop products shown when none are picked), the price keeps the card's last line, so prices line up across a row. The old price stands beside it, or directly above it where both do not fit, and is read after it. The stock and the end date stand at the end of the price's line where they fit, otherwise on their own line above the prices, at the start; they may wrap, amounts never do. Gaps: 2 px between the stock's line and the prices, none between stacked prices or between a stacked stock and end date; side by side, 8 px between the two prices, 12 px to the stock and between stock and end date (#1038). While an ended sale's price is read again, "Updating price…" in `--text-subtle` takes the price's place, without badge, old price or end date (#1044).
- **Account cards:** the listing's own screenshot, its rank emblem, key facts and the price including the buyer fee.
- **News cards:** the cover, title and date; words over a cover only with the shade (§5.5).
- **Review cards** (`article`, no heading): champagne stars with "5 out of 5" as text, the quote, "Verified buyer · [service]", the date, and PLAYORA's response when there is one.
- **List rows** (Ledger): the whole row is the link; title, a second line with kind · game · mono ref, the status pill, the amount at the end in champagne.

### 6.8 Money, counts and prices

| Case | Rendering |
|---|---|
| Single price | `USD 24.90`: `--money`, 600, tabular |
| Range | `USD 4.20 – 96.00`; never "From" (invariant 6) |
| Every amount | An amount and its currency never break. What moves when a row is too narrow is set per component; for picked offers see §6.7 (#1038) |
| Discount | struck old price in `--text-subtle` with hidden "was" · jade discount badge · new price in `--money` (invariant 6) |
| Account price | Base + 5% buyer fee as the main figure; breakdown Base · PLAYORA fee (5%) · Total on detail and review (invariant 8) |
| Accepted account terms (order page, receipt window, staff order page and listing preview) | Base, PLAYORA fee and Total are one row each, 8 px apart: the label at the start, the amount at the end, a line above Total. An amount and its currency never break; where a row is too narrow, the whole amount goes below its label. Rank, region, heroes and skins stand in pairs in two equal columns; where a word in the rank or region is too long for its half, the two stand under each other, and only a word longer than a whole row breaks. A discounted base price stands under its struck old price, both at the end of the row. Picture and price stand side by side only where the terms themselves are at least 900 px wide, whatever the screen; there the large total is `min(48px, 4.8cqi)`. Narrower, as in the receipt window, the price follows the picture and the large total is `min(--fs-h1, 12cqi)`, so an everyday amount fits a 320 px phone, and enlarged text on a wider one. In the receipt window the label of the note starts 24 px below the agreement box (owner, 24 December 2026, #976) |
| Estimate | Labelled "Estimate", from the API, with "Not reserved. Price and availability are confirmed when you continue." |
| Wallet button | The cash balance in champagne on a secondary button in the header |
| Count | `N+` only when N ≥ 10, hidden text "At least N"; loading, failed or stale render nothing; never counts of games, regions or service types (invariant 7) |

**Money never moves.** No count-up, slide or fade on a figure; a changed figure updates in place; nothing around a figure lifts or floats. Confirmation is a check that draws once, apart from the figures (§10.2).

### 6.9 Commerce, identity and record patterns

| Pattern | Anatomy |
|---|---|
| **Consent checkbox** (invariants 1, 16) | A checkbox row (§6.3) whose label states exactly what is accepted, with the amount in champagne where there is one ("I agree to the payment terms and to pay USD [PRICE] this way."), and a link to the terms, or the full terms in a box above the tick. Never pre-ticked; bound to the exact price, coupon, discount token and terms version, so any change unticks it and says so politely. **The confirm button stays enabled.** Pressing it while the box is unticked shows "Tick this box to continue." directly under the box (13 px `--danger`, `role="alert"`), sets `aria-invalid="true"` on the box, names the message with `aria-describedby`, and moves focus to the box. A real block (short balance, paused checkout, frozen wallet, top-ups or withdrawals paused, deletion unavailable) still disables the button and shows its reason in a notice above it. The same pattern serves every acknowledgement on every portal: sign-in terms, top-up funding terms, payment, recovery codes saved, account ownership when selling, review policy, booster pay acceptance, and the 25 staff acknowledgements before quotes, assignments, payouts, credits, publishing and privacy actions. **Terms on a page in another language** (agreements to sell or buy an account, before and after they are accepted): under each term's name "Translation" and the translated text, then 12 px lower, in a block of its own, "Original wording" and the English text, marked as English and starting on the left, in Arabic too. 24 px stand between two such terms, also where two share one name; on an English page the space stays as it is. The account page itself shows only the translation, and "Payout timing" has no original. A term without a translation stays in English with no label (owner, 24 December 2026, #960) |
| **Tables become cards** (agreed responsive rule) | `table.t` (§8.2) at 1280 and wider. **Below 1280 every table becomes a list of label/value cards**: the header row is hidden; each row is a card separated by a 1 px `--line`; **the first field is the card's title** (600, no label), so every table's first column must be a meaningful title (a ref, a name, an item), never a status or a timestamp; each other cell shows its column label from `data-label` (13 px `--text-subtle`). **From 768 to 1279 the label sits in a 30% column** with the value beside it, start-aligned. Below 768 the label sits at the start and the value at the end. Action cells keep an empty label. From 1280 to 1439 table cells tighten to 10 px; the discount price-preview table (`cards-xl`), which sits in a two-thirds column, stays cards up to 1439 |
| **Record header** | Breadcrumbs or a back link · the 72 px game thumbnail (game glow behind it) · h1 = the item's title · mono ref with "Copy" · the game tag · the one status pill · the key figure at the end ("Total", champagne) · the step track (Ordered / Paid / In progress / Done) in a tight card · the record's tabs (Overview, Messages with its count badge, Progress & sessions, Delivery, Payment, Help on an order). Every tab has a URL and every section stays mounted (invariant 15) |
| **Payment panel** (order Payment tab, checkout) | "Price details" card (line items, coupon as a negative amount, a rule, Amount due at `--fs-kpi`) beside a raised "Pay from your wallet" card (Available cash, Spending credit), side by side from 1024 and stacked below. Then the full payment terms in a scrolling box of at most 240 px, which takes keyboard focus and is named after the terms, with "This box is the complete agreement." under it; then the consent tick and "Pay USD [PRICE]" (`lg` primary), and the hint "Credit is used first, then cash. No card or crypto at this step." No separate link to the terms stands in this panel (#1045). Short balance: a warning notice "You need USD [AMOUNT] more." with "Top up". Paused checkout: an info notice that the order is saved. Busy: a still split-portal ring and "Recording your payment…" (§10.2). Done: a page state, never a toast: the success check, "Payment recorded", the receipt table (mono receipt ref, paid from cash, paid from credit, total) and the next links |
| **Chat** (`.msgs`, `.composer`) | System lines centred and muted; others' messages at the start on `--surface-1`; own messages at the end on `--chat-own` (the canvas's `#163a2b`, §3.2; built in card #568); staff named "PLAYORA". Staff internal notes are labelled "Internal · staff only". Composer: a growing textarea, attach, "Send", and under it "Never send passwords in messages." on every customer and booster composer. Shared chat and private support are a segmented control on the order. Connection lost: a warning notice with "Reconnect"; the draft is kept (invariant 15), on booster and staff pages until the page closes. It is the only connection notice on the page (§8.5) |
| **Protected sign-in form** (invariant 12, `CLAUDE.md` §2.2) | In the order chat a locked block (`.msg-lock`, lock icon): "Protected sign-in form" and who can open it, with "Send sign-in securely", which opens a dialog (note "Only your assigned booster can open this. It is never shown in chat.", game account email or ID, password field, "Send securely"). The booster's "Game access" block reveals the value only after a recent authenticator or email code ("Confirm it's you"), in mono, and hides it after 30 s or when the page loses focus; access is audited. Game credentials appear nowhere else |
| **Verify dialog** (invariant 10) | "Confirm it's you": names the protected action, one six-digit code field (mono, one input), "Use an email code instead", Cancel / Confirm; on success the action retries once. The server decides which actions need it (`403 recent_auth_required`); a page opens it whenever the server asks, including on actions the canvas draws without it (withdrawals, booster pay, seller credit, completed transfers, discounts) |
| **Authenticator setup and recovery codes** | Setup dialog: numbered steps (customer) or one sentence (staff and boosters), the server's QR (240 px, centred), "Can't scan? Show setup key" (mono panel), "Setup expires after 10 minutes.", code field, then a full-width "Verify authenticator" with Cancel under it; the button is dimmed until six digits are typed, but can be pressed (#564). Recovery codes: replace → verify → the codes in a two-column mono panel with Copy and Download, a warning "Save these somewhere safe. They are shown once.", and the consent box "I saved my recovery codes" before "Done" |
| **Sign-in page** | §7.4 |
| **Uploads** | A sunken panel at least 180 px tall per named slot, an icon, "Choose file" (drag never required), then per file its picture or video with "Uploading [N]%" and "Pause" and "Cancel", and when it is done "Ready ✓" with "Replace" and "Remove". While files upload, one bar under them says "Uploading [N] of [N]". During requested changes required files show Replace, never Remove (invariant 17) |
| **Sell an account** | A full page with four steps (Game / Account details / Uploads / Review), not a dialog. Closed games are greyed, disabled cards with "Not yet" and never lift. The review step shows the 10% seller commission and the ownership consent before "Submit for review" |
| **Filters** | A tight card with labelled fields in one wrapping row (search first, then selects), and "Clear filters" in the empty result. Staff lists add saved views as a segmented control and "More filters" (`aria-expanded`) opening a second row. No live search results; a count line only where it is true |

### 6.10 Iconography and real marks

- **Icons:** 20 px stroke icons at 1.8 px, `currentColor`, from the design system's icon set (one same-origin SVG sprite, only the icons used). Decorative icons are `aria-hidden="true"`; a lone icon button has an accessible name. Icons take the colour of their text; in notices they take the notice's status colour. Jade icons appear inside actions, links and selected items, and where the canvas draws them as the leading mark of a list or panel: notification tiles, session device icons, upload panels, the protected sign-in lock, the home step numerals, promise icons and the FAQ chevrons (§3.5). Other icons are never jade.
- **Logo:** the PLAYORA wordmark from the design-system logo set (24 px tall in headers, 20 px below 1024), never recoloured, stretched or set on art except the sign-in stage. Staff shells add a neutral pill ("Admin", "Pro") beside it.
- **Real marks:** rank emblems, Google, USDT, BNB Smart Chain and NOWPayments as the real marks with a text label; Google's button keeps Google's own dark style. No emoji as icons and no drawn imitations of real logos.
- **Social links** in the footer (Discord, WhatsApp, Instagram) are 40 px tiles with accessible names.

### 6.11 The rank ladder

One component (`catalog/rank-ladder.tsx`) on the home climb band, the configurator's Goal step and anywhere a climb is chosen. Version 2's horizontal emblem track, the 84 px pitch and the home "focal pair" (RANK251, §15.10) end when those pages are rebuilt to the canvas.

- **Editing switch:** a segmented control **Now / Goal** with a live hint under it ("Choose your current rank", then "Choose your goal"). It starts on Now and moves to Goal after Now is chosen, and says so politely.
- **Tiles** (`.rk`): one tile per rank of the game, in one row at 1024 and wider, **5 columns from 768 to 1023, 2 columns below 768** (where a tile becomes a row: emblem at the start, name and tag beside it; on the home page one column with enlarged text, §12). Each tile: the rank's emblem (smaller below 1024), its name (14 px / 500), on its tier's `--rank-tint-*`, `--radius-lg`. Built as a native radio group per endpoint; keyboard arrows move within it.
- **Marks:** the Now tile has a 2 px `--rank-1` ring and a "Now" tag in `--rank-1`; the Goal tile a 2 px `--action` ring and a jade "Goal" tag; tiles between them a 1 px `--line-strong` ring. Above the tiles (from 1024) a ramp line at 25% and a span bar from `--rank-1` to `--action` light the climb. A rank below Now is disabled as a goal (38% opacity). The Now tile stays at full strength. It can be the goal only on the order form, where it still has a higher division or stars to climb; never on the home page.
- **Hover:** an enabled tile rises 3 px and its ring draws over 200 ms (§10.3). Nothing moves under reduced motion.
- **Summary card** ("Your climb"): From, To (jade), "Estimate" in champagne; on the home page "Priced in the next step" (owner, 14 December 2026, card #559; open point in §15.17), "Not reserved. Price and availability are confirmed when you continue.", and "Build this climb". It never moves (§10.2).
- **Names** may hyphenate inside a tile (§2.3).
- **Closed game:** every tile disabled, with the hint "[Game] is not open yet."
- **Medallions:** §5.6.

---

## 7. Navigation and page layout conventions

### 7.1 Shells

| Shell | Structure | Register |
|---|---|---|
| **Storefront** | Skip link · header (§7.2) · `<main id="main" data-register>` · footer | World or Ledger per page |
| **Customer workspace** | Storefront header · a 240 px side list "Your account" at 1024 and wider (sticky at 24 px from the top), with the main column beside it (flex basis 640) · **below 1024 the side list becomes a labelled select "Account section"** (at most 360 px) on its own row above the page | Ledger |
| **Pro (booster) and admin** | A **sticky side menu** 248 px wide, full height, on `--surface-sunken` with a `--line` edge at the inline end: logo + "Pro" or "Admin" pill, then the grouped list, which **scrolls inside the menu with a 56 px fade at its bottom**. Beside it a 64 px top bar (on admin pages "Find a module", up to 520 px; booster pages have no search; Notifications, the avatar and name) and `main` (padding 28 / 32 / 64; 24 / 24 / 48 at 768–1023; 20 / 16 / 48 below 768; sections 24 apart) | Ledger, plain (invariant 21) |
| **Record** | §6.9 record header inside a workspace or staff shell | Ledger |
| **Sign-in** | §7.4 | — |

### 7.2 Storefront header

```
[logo] [Games] [Boosting] [Shop] [Accounts] [News]            [EN] [Sign in]
[logo] [Games] [Boosting] [Shop] [Accounts] [News]   [USD balance] [bell 2] [Messages] [Account]
```

- 72 px, `--canvas` at 86% with a 1 px `--line` under it, no blur; it scrolls with the page. Navigation links are `.navl`, the current one marked with `aria-current`. On the home page the service links show only while the selected game is open.
- Signed out: the language button and "Sign in" (secondary). Signed in: the wallet button (secondary, the cash balance in champagne), the bell with its jade count badge ("Account activity, 2 unread"), Messages and Account icon buttons.
- **Below 1024:** the links, language, Messages and Account give way to one "Open menu" button that opens a sheet with the same destinations (the canvas draws the button, not the sheet); the logo is 20 px. **Below 768** the wallet button drops its icon.
- No header search until its corpus is defined (§15.17).

### 7.3 Footer, side lists and staff menus

- **Footer** (a sunken band with hairlines): logo, a one-line description, "Support answers 24/7" (owner, 13 December 2026), social tiles, the language button, and four link columns: Games, Buy and sell, Help, Policies. Help sits in the same place on every page (WCAG 3.2.6).
- **Customer side list:** Overview, Orders, Messages, Wallet, Selling; "More": Saved items, Reviews, Availability alerts, Notifications, Settings, Your data & privacy. The current item: `--surface-2`, a 3 px jade bar at the inline start, `aria-current="page"`. A detail page marks its parent (an order marks Orders; Security, Sessions, Recovery codes and Preferences mark Settings). No bottom bar and no top workspace tabs: version 2's phone bottom bar (§7.5) ends with the rebuild.
- **Settings group:** one tab row on both portals, Profile · Security · Sessions · Recovery codes · Preferences (link tabs, §6.5).
- **Pro menu:** Today, Assigned work, Calendar, Earnings, Wallet, Activity; "Account": Profile, Security.
- **Admin menu:** Work (Overview, Orders, Messages, Calendar, Activity) · People (Customers, Boosters, Staff) · Money (Finance, Refunds) · Catalog & shop (Catalog editor, Coupons, Discounts, Shop products, Shop deliveries, Suppliers, Accounts inventory, Wanted accounts, Submissions) · Content (News, Site content, Media, Reviews) · System (Reports, Jobs, Alerts, Privacy). No count badges in the menu.
- **Owner-only modules are left out for everyone else, never shown disabled** (the canvas's own words on Wallet settings: "Only the owner sees this view; other roles never see it, not even disabled"). This covers the Staff and Privacy items, the "Wallet settings" finance tab and picker entry, the Overview audit tab, owner report types and owner content kinds. In an owner session, owner pages show a neutral "Owner" pill in their header.
- **Staff menus below 1024:** the menu is hidden and "Open navigation" in the top bar opens the same grouped list as a modal sheet from the inline start (the canvas draws the button, not the sheet). The avatar opens a menu with Account settings and Sign out (the canvas draws only the avatar).
- **Finance** (admin): ten link tabs (Order payments, Withdrawals, Deposits, Wallet activity, Refunds, Seller earnings, Booster earnings, Wallet settings, Payment policy, Reconciliation) under the one h1 "Finance"; below 1024 a labelled select "Finance section" (at most 360 px). From 1440 the row fits and has no fade.

### 7.4 Page templates

Each page is drawn on the canvas at 1440, 768 and 390; build it from its boards. The templates below name the structure and the rules the boards share.

| Template | Structure |
|---|---|
| **Home** | Hero: the **game rail** (272 px: six games, each a 64 × 40 thumbnail, name and state; the current game carries a 4 × 28 marker in its colour and `aria-current`) beside the **hero portal** (`--radius-portal`, at least 580 px tall): the selected game's art with its slow drift, the shades, and over the shade the game's square and state, the display line "Boosts, in-game items and accounts for [game].", a lead, and "Build a climb" (primary) + "Open the shop" (secondary). The section's glow takes the selected game's colour. A closed game replaces the actions with a notice ("[Game] is not open yet. Mobile Legends is open now."). Then the bands: "See a climb before you build it" (the ladder and "Your climb"), "What PLAYORA does" (four service cards), Featured offers, "Every game, one wallet" (game tags and the collage), How buying works (four steps), Our promises, the sell banner, questions, footer. Below 1024 the rail becomes a sideways row of 200 px items above the art, and the art is at least 560 px tall |
| **Games** | A band with h1 and the collage, then "Live games" and "Not open yet" as full-width rows (220 px 16:9 art, name with the game square, state pill, service chips, "Open"). A closed game's row has no "Open" action and its art is greyed (§5.5) |
| **Game section** (hub, boosting, shop, accounts, news, reviews of one game) | The full-bleed game hero (§5.5) with the game's tabs: Overview, Boosting, Shop, Accounts, News, Reviews. The hub: "Choose a service" (2 × 2 cards with art at 42%), Featured offers with a segmented filter, questions. A paused game shows its warning notice and disables ordering on its cards with the reason |
| **Boosting** | The custom-boost portal banner ("Build a custom boost" opens a picker dialog of three choices) and the packages (segmented by kind; three across, two at 768, one below) |
| **Configurator** | Steps Goal / Details / Review / Pay. Main column: the ladder, stars in the current rank, where you play, options. A raised aside, sticky at 1024 and wider: the estimate in champagne (22 px), "This estimate expires [TIME]", and the step's primary. Below 1024 the aside follows the main column |
| **Product, package, shop item, account** | The media or emblem pair (a portal, 16:9 below 1024) with the details beside a sticky raised buy panel (price in champagne 32 px, variant, "Continue", "Save"). Below 1024 the buy panel moves to the top. Shop items: Options / Delivery / Review steps, the review table and the consent. The shop's delivery filter has no "Code" option and no code or voucher item is shown: the canvas offers "Code", but voucher and code purchases stay disabled (`CLAUDE.md` §2.2). Accounts: the seller's gallery and the purchase panel with the 5% buyer fee |
| **Reading** (news article, terms, How it works) | At most 860 px for articles; policies add a sticky contents aside that becomes a wrapped row below 1024 |
| **Workspace page** | h1 (`.h2` size) and a lead, then cards. Account overview: "Needs you", "In progress", "Recent messages" beside the Wallet card, Next session, Selling and help (side by side at 1440, stacked below 1024) |
| **Pro Today** | "Needs you" and assigned orders (three fifths) beside next session and pay (two fifths) |
| **Admin overview** | Eight queue tiles in a 4-column grid (label, count, one line; withdrawal tiles add the held amount and the oldest age), then the oldest requests and next sessions |
| **Admin editors** | Form and preview (about two thirds and one third), in-card tabs (Write / Preview / Publication / History), a private preview of the saved revision, an acknowledgement before publishing, the verify dialog, a leave guard |
| **Sign-in** (all three portals) | Customer: a 900 px stage of six game pictures crossfading (each about 7 s, 42 s in all), the logo assembling once on a steel plate that leans toward the pointer (at most 8° / 5°), and the raised card (`--surface-2` at 92%; the canvas's 14 px backdrop blur waits for the owner, because lint bans it, and meanwhile none is built, §15.17): h1, Google, "or", email, the terms consent, "Continue with email", then the code step and, where on, the authenticator. **The way back** (customer only; owner, 25 December 2026, #1126): a secondary button in the top start corner with an arrow (mirrored in Arabic) and "Back to PLAYORA", 24 px from the corner, 16 px below 768, at least 44 px tall, first in the keyboard order. It scrolls with the page, very large text wraps inside it, and the wordmark starts at least 16 px under it. It goes back to the PLAYORA page the visitor came from, skipping pages that need sign-in, or else to the homepage in their language; "Change email" stays the way to go back one step. The wordmark stands above the card below 1120 px and beside it from there. Admin and Pro: no art, a centred column with the logo and portal pill, a 480 px card with the steps Email / Code / Authenticator, and "Resend code in [TIME]" with "Change email" beside it. The terms consent stands above "Continue with email" here too. The foot of every card holds the way back in and the language select: "Can't sign in?" (customer, booster) or "Request account recovery" (admin) opens the **"Recover your account"** dialog (its own spacing, not §6.4's: 512 px wide with 32 px padding, full screen with 20 px padding on phones, 28 px between lines, 16 px between the fields and the button in step 1, 24 px between the main button and the controls under it, 14 px text, "Check your inbox" 20 px): both email addresses, then the email code, then a sentence that an owner reviews the request and no access has been granted yet (#564). Its code step follows the page: the example 123456 in the code font, "Code expires in [TIME]." small and quiet, then one row under the main button with "Resend code in [TIME]", or "Resend code" when the time is up, and "Change email address", which wraps to its own line when it does not fit. The timers use equal-width digits, so the row does not jump. After the code expires, "This code has expired. Request a new code below." replaces the expiry line in the normal text colour, and the main button is disabled. After a resend, "New code requested. Use the newest email." stands above "Not there? Check spam." (owner, 23 December 2026, #866) |
| **States** | One pattern per state on every page: §8.5 |

Every page: a skip link, one h1 focused on route change, landmarks (`header`, labelled `nav`s, one `main`, `footer`).

### 7.5 Phone bottom bar

Version 2's 64 px phone bottom bar on the configurator and purchase steps is not on the canvas. It stays on pages that ship it until they are rebuilt; rebuilt pages have none (no element is fixed to the bottom of the screen).

---

## 8. Forms, buttons, cards, tables, dialogs and feedback — behaviour rules

### 8.1 Forms

- Labels always visible above the field; placeholders are examples only; hints and errors under the field in `aria-describedby`.
- Validate on blur and on submit, never per keystroke. On a failed submit, focus the first wrong field; each field shows its own message (13 px `--danger`, `aria-invalid="true"`). Where the canvas's staff forms draw no field errors, they use the field pattern of §6.3.
- Buttons stay enabled and explain what is missing (§6.1, §6.9); a disabled button always has its reason in view.
- MLBB ID and Zone ID stay required on MLBB orders (invariant 18); details from the last order are prefilled and editable.
- Drafts survive polling, navigation and verification; leaving unsaved work asks once: "Leave without saving these changes?" with "Stay" / "Leave without saving"; in the article editor "Leave this article?" with "Keep editing" / "Discard and leave". A typed message asks too (§8.5, "Closing a message window").

### 8.2 Tables

`table.t`: `--radius-md` with a 1 px `--line` ring, 15 px; header cells 13 px / 500 `--text-subtle` on `--surface-sunken`, padding 12 / 16; cells 14 / 16; a faint row hover. The identifier comes first (a mono ref link, a name with a second line, or a 64 × 40 thumbnail and name), then status, game tag, dates (`--text-subtle`, tabular), money (end-aligned, champagne, `white-space: nowrap`, "USD [AMOUNT]"), and the action last (one small button or link with a full accessible name; no overflow menus). Mono for refs, IDs, hashes, slugs and keys. Pagination is two small secondary buttons (the first disabled on the first page), no page numbers. People are shown by name, never by ID prefix. Below 1280 every table becomes cards (§6.9); at 768–1279 money values align to the start with their label.

### 8.3 Dialogs

A dialog for short tasks (confirm, verify, top-up, withdraw, send a form, report a problem); a full page for long ones (selling). Head: h2/h3 and Close. Actions at the end: Cancel (ghost), then the primary or the danger button. Confirmations name the effect and the amount ("Pay [Booster] USD [AMOUNT]?" "This can't be undone."). A dialog that shows an amount opens without motion (§10.2). Irreversible staff money actions keep a confirm step; the staff reason fields (at least 10 characters) are fields of that step.

### 8.4 Action vocabulary (one label per step)

| Step | Button |
|---|---|
| Home hero | "Build a climb" (primary), "Open the shop" (secondary) |
| Home climb band, configurator summary | "Build this climb" |
| Boosting | "Build a custom boost" |
| Choose → Details | "Continue" |
| Details → Review | "Review order" |
| Review | "Continue to payment" |
| Custom boost that needs review | "Request a quote" |
| Payment | "Pay USD [PRICE]"; short balance "Top up" |
| Top-up | "Continue to NOWPayments" |
| Withdrawal | "Review request", then "Withdraw USD [AMOUNT]" |
| Sale proposal | "Accept proposal" / "Decline" |
| Booster pay | "Accept this pay" / "Decline" |
| Selling | "Sell an account", "Submit for review" |
| Sign-in | "Continue with email", "Continue with Google", "Verify" |
| Protected sign-in | "Send sign-in securely", then "Send securely" |
| Staff money | "Claim for manual transfer", "Record completed transfer", "Confirm completed transfer", "Fail and release hold", "Approve the reviewed refund", "Grant spending credit", "Pay USD [AMOUNT]" then "Pay now", "Credit seller wallet" |

Rank recaps use "Epic II ★1 → Mythic ★1"; plurals come from the locale (`Intl.PluralRules`), never "1 stars".

### 8.5 State catalogue

| State | Treatment (the canvas "States" board) |
|---|---|
| Loading a page | Server-rendered first; client regions show skeletons at the final size. No spinners for page loads. Staff panels may use a one-line "Loading …" panel. A fixed line under a staff page's title comes together with the title, on the server too; it never holds names, counts, states or anything that depends on the person (owner, 24 December 2026, #939) |
| Waiting on an action | Only after a press: the split-portal ring and a stable label ("Recording your payment…"); double submit blocked. Near money the ring is still (§10.2) |
| Empty, first time | `.empty`: say what will appear and give one way forward ("No orders yet" · "Explore games"). Inside a card a one-line muted panel is enough |
| Empty, filtered | Always offer "Clear filters". The staff submission and review queues name the empty view instead ("No submissions in this view" · "Choose another view to see other account sales.", "Nothing waiting for moderation"). An empty state never promises what the reader can't do there: below 768 staff news says only "No articles match these filters.", and staff shop products only "No products yet" (owner, 24 December 2026, #930) |
| Could not load | The page keeps its title. One `bad` notice (`role="alert"`) has the page's own sentence ("This request didn't load."), a secondary small "Try again" and, where there is one, a mono reference (#654) |
| Game section could not load | Every section of a game page. One `bad` notice: "This section didn't load", "Opening this page did not create an order or payment.", a secondary small "Try again" (busy "Loading…", at the same width) and beside it the quiet link "Back to game services". An option that is gone gets a plain notice with only that link: "This option is unavailable", "It may have changed or been removed. This game's other services are still available." Where the page has no other main heading, the notice's title is the h1 (owner, 24 December 2026, #923) |
| Staff editor on a phone | Below 768 the forms are hidden and a neutral notice with a warning-coloured icon, under the record's own title, says "Editing needs a larger screen. Open this page on a computer to make changes." On a page that stays readable, such as a submission or a review, it stands in the card whose form it replaces. Lists, search and history stay (R-088, #655) |
| Paused by PLAYORA | An info notice ("Payments are paused. Your order is saved…"); never implies a payment went through; never simulated |
| Needs your action | A warning notice with one action named for what it does ("You need USD [AMOUNT] more." · "Top up") |
| Verify to continue | The verify dialog (§6.9) |
| Saved | Inline confirmation in `--success` ("Profile saved."); a toast only for background actions; a toast never confirms a payment or moves money |
| Not open yet | Greyed art and the neutral "Not open yet" pill; closed games are greyed, never hidden |
| Connection lost | A repeated session check gets no answer, or a server error: the page, its typed text and an open dialog stay. One amber notice with one secondary `sm` button stands directly under the page title. An open dialog has its own copy, under the dialog's title. **Lost:** "Connection lost. This page may be out of date." with "Reconnect". **Trying, after a press:** the same words, busy "Trying…". **That try failed:** "Still no connection. This page may be out of date." **Back:** calm (`--surface-2`, in a dialog or the sign-in card `--surface-3`), a tick, "Connected again. Details may have changed." with "Dismiss"; it stays until it is dismissed, the page is left or the dialog closes. On signed-in booster and admin pages the amber words end with "Reconnect by [TIME], or this page closes and unsent text is lost." in place of "This page may be out of date." [TIME] is in the person's own time zone. On the sign-in page only the first sentence of each stands. A silent try changes nothing until it succeeds. "Dismiss" never uses the word for "Close", in any language. Buttons on the page keep working and give their own answers; a red money notice keeps its place above the buttons. A page or part with its own connection notice shows only that one: chat, the customer, booster and staff order pages, the submission page, the staff account listing page, and the news, shop and content editors. Where such a page hides its details, its own section is the notice, and its own retry button also checks the connection. On booster and staff pages the words with the closing time stand there in place of the promise that drafts stay; a customer page keeps its own sentence, because it has no closing time. The three order pages hide their quiet line, such as "We couldn't refresh this order just now.", while the connection notice shows. Customer chat keeps "Connection lost. Your draft is safe."; staff chat uses the words with the closing time, because its draft goes with the page. In every chat "Reconnect" also shows "Trying…". While the closing time shows, "Confirm it’s you" says only "Never share a code with support.", without its sentence about the draft. The phone menu sheet and the picture viewer have no title, so no notice (owner, 23 December 2026, #907) |
| Connection lost, how the notice behaves | It stays in view, 12 px from the top of the window, on a long page and in a long dialog. This is the one pinned notice (§10.2 rule 2): it does not move with the scroll. It has an opaque fill, a 1 px `--line-strong` edge and the 12 px gap above it filled with the page's or dialog's own surface; `--shadow-float` only while it is stuck, and a browser that cannot tell keeps the edge and the filled gap. On the sign-in page it is not pinned and has no edge. It is one button element with one width through all states, and the notice keeps its height, so nothing below moves. The button is 36 px tall with a 44 px touch area, and 44 px tall below 768 px. It stands beside the words while they keep a readable width (12rem on a page, 13rem in a dialog), otherwise under them. It appears and changes without motion, never while a pointer or key is down. While it is stuck, a record's sticky section tabs, with their status line where they have one, stick directly under it. Focused controls keep room for it: `scroll-padding-top` is its measured height + 24 px. Only its words are announced, by a hidden `role="status"` region that is there before the notice. After a pressed try that fails, they are announced again, also when they are the same; a silent try that fails announces nothing. It never takes the focus; after "Dismiss" the focus goes back, without scrolling, to the control used before, or else to the title of the dialog or page (owner, 23 December 2026, #907) |
| Details hidden, cannot refresh | The staff order, submission, account listing, shop product, article and site content pages, the booster's order, and the customer's own order. The title stays ("Order details" on the customer's order) with one `bad` notice under it: the page's own sentence, or on booster and staff pages the words with the closing time while one is set, and a secondary small "Try again", the same words on every one of them. Nothing else of the record stays: no refresh or save button, revision line, customer or game. Links to other pages stay. On a phone "Editing needs a larger screen" goes too, so there is only one notice (owner, 24 December 2026, #919) |
| Page replaced, no connection | One `bad` notice under the page title, with a title, one sentence and one secondary button, and no other action on the page. Nobody is known to be signed in then, so there is no signed-in menu, balance or account link: the title and the panel stand in a column of at most 544 px, on the storefront under the signed-out header. **No answer, on the first load, right after signing in, or after a sign-out that was confirmed, in this tab or another** (a sign-out without an answer: next row)**:** "Connection unavailable", "We couldn’t reach PLAYORA. Check your connection and try again.", "Retry connection". **An answer without a session, at any time:** "We couldn’t check your sign-in", "Something went wrong at PLAYORA. Try again.", "Check sign-in again". A server error on the first load belongs here; on a repeated check it keeps the page ("Connection lost"). Too many attempts keeps its own title, "Please wait before trying again". **Closed after the limit:** "This page was closed", "We couldn’t reach PLAYORA, so we closed this page to protect your account. If you were sending something, check whether it went through before you send it again.", "Retry connection". While it tries, the button says "Trying…". It stands at the top of the panel beside the words, or under them on a phone. The limit is 29 minutes after the last confirmed check for boosters and staff (the server allows 30) and 30 days for customers; it does not apply to the sign-in page, where a typed email stays. Open dialogs and typed text go with the page. One exception: recovery codes that were just created stay above the panel, with their own button, until the person confirms them, because they are shown only once. "Sign out" drops them, also when its answer is lost and the page closes (#920). If "Sign out this device", "Sign out everywhere" or ending another session gets no answer, they are hidden, and come back when the same person is confirmed (owner, 24 December 2026, #920). If the focused control is gone, the panel takes the focus, not its button. No connection message says that typed text is still there (owner, 23 December 2026, #907) |
| Signed out, no answer | "Sign out" is pressed and PLAYORA can't be reached, before or after the request is sent. The page asks once more; without an answer it closes at once, with everything typed on it, on every private page of the three portals. It takes the look of "Page replaced, no connection", and the notice's title takes the focus: "We couldn't confirm that you're signed out", "We couldn't reach PLAYORA, so we closed this page. You may still be signed in. Check your connection and try again. If this page opens again, sign out again.", "Retry connection". That button never signs out by itself: it opens the sign-in page, or the page again if the person is still signed in. Other actions that can end a session keep the general words, "Connection unavailable" (owner, 24 December 2026, #920) |
| Access removed | A `bad` notice and no record data |
| Money request refused | The dialog says plainly that nothing was recorded: "Your withdrawal was not requested. Check the amount and the address, then try again." · "Your top-up was not started. Check the amount, then try again." · "This credit was not added. Check the details and make sure the customer's account is active, then try again." For a withdrawal or top-up it is a `bad` notice directly above the buttons; the credit grant keeps its error mark and red text. "Edit request" stands in Cancel's place on the customer's withdrawal review (owner, 23 December 2026, #859) |
| Money request, something changed | "Something changed since you opened this form. Close it and check your wallet activity before you start again." On a withdrawal or top-up it is a `bad` notice directly above the buttons; the main button is disabled, "Edit request" or "Cancel" goes and "Close" is left. On a credit grant, with its error mark and red text and its button still enabled: "Something changed since you opened this form. Check this customer's wallet activity before you send another credit." It never says whether an earlier request was recorded (owner, 23 December 2026, #859) |
| Money request, result unknown | "We couldn't confirm whether this went through. Check your wallet activity, or check this same request again." On a withdrawal or top-up: a `bad` notice directly above the buttons, and the main button becomes "Check same withdrawal" or "Check same top-up". On a top-up "Close" takes Cancel's place; while the request can still be sent, "Cancel" stays. On a withdrawal a customer gets "Close" in place of "Edit request"; a booster's "Edit request" stays, disabled, with their own "Close" in the row below (owner, 23 December 2026, #859) |
| Money request, form blocked | The wallet is paused, or its terms change, while a withdrawal or top-up is open. A `bad` notice stands above the form's content: "Withdrawals are paused while our team reviews your wallet.", "Withdrawals are unavailable. Try again later." (no way to pay out is set up) or "PLAYORA updated the wallet terms. Close this form and start again to see the current terms." The fields and the main button are disabled, and "Close" stands alone in the row below in place of "Cancel" or the customer's "Edit request"; on the review step a booster's "Edit request" stays, disabled. A pause stops withdrawals only. If the connection drops, the open form and its notice stay (owner, 23 December 2026, #859) |
| Someone else signed in | An action is stopped when a different person has signed in since the page loaded. An amber notice, announced at once (`role="alert"`), with no title and no button: "You're now signed in as someone else, so this was not sent. Check who is signed in before you continue." Staff add "An earlier attempt may have gone through. Check the history first." only where a click there can credit a wallet, refund, pay out or release money: a person's wallet, withdrawals, seller earnings, one booster's earnings, an order's Payment & cases, a shop order's Work section and a submission's Payout. It stands directly under the page title, after any open dialog has closed; in the shop, above the steps; in the account reservation dialog, which stays open, above the buttons; on the boost form, directly above "Review order", or at the end of the summary card where that button is in the bottom bar (§7.5; only on pages not rebuilt yet). Private details are emptied. Focus stays on the pressed button; if that is gone, the notice takes it. It goes at the first action sent after the person clicks again, or on another page or a reload; what a page sends by itself does not remove it (owner, 23 December 2026, #862) |
| Saved request, shop checkout | After an interrupted confirmation, a card stands in place of the steps and form, under the name and price. Its heading takes the focus; it is "Resume your request" in every state except Saved. **Checking:** "Checking whether your request was saved…". **Saved:** "Your request was saved", "Your order keeps its original choices. Open it to see its status.", with "View your saved order" and "Start a separate new request". **Not found:** "We haven't found a saved order yet. If another tab is still sending it, check again first. Otherwise, choose your options again below.", with the steps and form under the card. **Signed out:** "Sign in to recover a saved order. Delivery details and your acceptance were not saved.", with "Sign in to recover your request". **Check failed:** "We couldn't check whether your request was saved. Check again before you order.", in red. All but Saved and the first check offer "Check saved request", which stays in place while busy. Buttons stack at full width below 480 px. The words never claim the order's state. A different person in the same tab gets the plain form without the card; after a refusal with no saved order, the form shows only the refusal's own message. How one request keeps its reference: #858 (owner, 23 December 2026, #858) |
| Shop order, result unknown | On the review step, when the answer to an order is lost: one `bad` notice directly above the buttons, "We don't know yet whether your reservation went through. Your selection is locked until we find out, and retrying won't create a second order." No message says that the order failed. "Retry reservation" (primary, `lg`) and "Check my orders" (secondary, `lg`) replace "Back" and "Continue to payment", stacked at full width below 480 px; the consent stays ticked and locked. While it is tried again only the busy "Placing order…" shows: the same button element, at the same width, which keeps the focus. If the product changes meanwhile, the page is back on the first step, and the same notice and buttons stand above that step; the line "This product changed while you were ordering…" waits until the choices are open again (owner, 24 December 2026, #917). A refused order keeps its own reason. The supplier form keeps its own "Check your saved order" (owner, 23 December 2026, #901) |
| Account reservation, result unknown | In "Reserve this exact account", when the answer is lost: the shop order's `bad` notice directly above the buttons, with the same words, and "Retry reservation" (primary, `lg`) and "Check my orders" (secondary, `lg`) in place of "Back" and "Continue to payment". The consent stays ticked and locked. While it is tried again, only the busy "Placing order…" shows, on the same button element. Closing the window asks once, inside it: "We don't know yet if this account is reserved", "Your reservation may already be saved. Go back to retry it safely. Closing doesn't cancel it.", with "Go back" (primary) and "Close" (quiet). After closing, the notice and both buttons stand in the buy card in place of "Continue". A refused reservation keeps its own reason (24 December 2026, #562) |
| Boosting order, result unknown | In "Review your order", as soon as the answer to a second press is lost, while PLAYORA looks for a saved order and also if that check fails: a `bad` notice above the buttons, "We don't know yet whether your order went through. Trying again won't create a second order." A quote says "your request" and "a second request". The ticked box, "Back" and the main button stay; a refused order keeps its own reason. Behind this window, the box "Resume your request" shows "We couldn't check whether your request was saved. Check again before you order." in a `bad` notice when its own check fails, with "Check saved request" below (owner, 24 December 2026, #916) |
| Reserved account | The buy card of a reserved account, whoever reserved it: "This account is reserved right now. It returns to the list if it isn't paid for." with "See other accounts". It never speaks of another buyer (owner, 24 December 2026, #929) |
| Closing a message window | "Start a conversation" and "Ask about this account" ask once when something is typed: "Discard your message?", "What you typed will be lost.", "Discard" and "Keep writing" (primary). An empty message closes at once. **The window is locked because an answer was lost, also the answer about opening the conversation, before the message went out:** "We don't know yet if your message was sent", "Your message may already be sent. Go back to retry it safely. Closing doesn't cancel it.", a quiet button and "Go back" (primary). The quiet button says "Open conversation" and opens it when the conversation already exists, else "Close". The window behind keeps its locked fields and its notice. Both open on the primary, Escape means the same, and the cursor returns to where it was. Title and text are both read out (owner, 24 December 2026, #936) |
| Earlier proposals | The seller's submission page and the staff submission page. A proposal that still waits for the seller's answer closes by itself when PLAYORA requests information, when PLAYORA rejects the submission, or when the seller withdraws it: "USD [AMOUNT] · Closed" and "Sent [DATE]", in the look of the other entries, without an end date and without "Withdraw proposal", and never "On hold". One that had already expired stays "Expired". A closed proposal does not come back when the submission is approved later; staff send a new one. For a closed proposal, "Agreement decision history" under "Read full terms" has one more line in the look of the others, "Offer closed · Staff · [DATE]", or "· Seller ·" after a withdrawal, with one sentence: "PLAYORA asked for more information, so this offer closed.", "PLAYORA rejected the submission, so this offer closed." or "The seller withdrew the submission, so this offer closed." "Withdraw proposal" stays only on a proposal that waits for the seller's answer (owner, 24 December 2026, #934) |
| Changed under you | A warning notice ("This request changed. Review the current status before acting.") with the refresh action; consent resets. If that refresh fails while a customer withdraws a review, a `bad` notice takes its place in the window: "This review changed, and we couldn't refresh it. Refresh it before you continue." with a small "Try again" (busy "Refreshing review…"). Every failed try is read out again, it is one button element throughout, and "Withdraw my review" stays disabled until the review is refreshed (owner, 24 December 2026, #933) |
| Customer deletion request | While the retention policy loads, "Loading retention policy…" stands in the space the notice will take, so nothing below it moves (owner, 22 December 2026, #564) |
| Staff refresh | "Refresh [thing]" (secondary, with the two-arrow refresh icon) in staff headers or beside a list's filters; busy "Refreshing…" (§6.1). No refresh buttons on customer pages |

---

## 9. Accessibility and contrast rules (WCAG 2.2 AA — acceptance criteria)

| Criterion | Rule in this system |
|---|---|
| 1.1.1 | `alt=""` on decorative art (hero, collage, banners beside a visible title); descriptive alt on seller screenshots and item renders that carry information |
| 1.3.1 | Real headings, lists, tables, fieldsets; status in text; table cards keep their labels (`data-label`) |
| 1.4.1 | A word with every status, selection, error and game colour |
| 1.4.3 / 1.4.11 | Only pairs from §3.4; control boundaries use `--line-control` |
| 1.4.4 / 1.4.10 | Usable at 200% zoom and 320 px with no page-level horizontal scroll (tab rows, step rows and rails scroll inside themselves) |
| 1.4.12 | No fixed-height text containers |
| 2.1.1 / 2.1.2 | Everything by keyboard, including the rank tiles and the rail; dialogs trap and release focus |
| 2.2.2 | **Not met on the home hero (drift and float) and the sign-in crossfade:** they move for longer than 5 s with no Pause on the page, by the owner's decision (25 December 2026, #1125). Reduced motion and the account's **Reduce motion** stop them all; so does a saved "Animated scenes: Off", but no page shows that control now (#221) |
| 2.3.3 | Pointer-following light and tilt are off under reduced motion |
| 2.4.1 / 2.4.3 | Skip link to the single `<main>`; DOM order = visual order; route change focuses the h1 |
| 2.4.7 / 2.4.11 | Focus ring never removed; sticky headers, sticky menus and edge fades never cover the focused item; a focused tab scrolls into view |
| 2.5.7 / 2.5.8 | No drag-only actions; targets per §4.5 |
| 3.2.6 | Help in the same place on every page |
| 3.3.1 / 3.3.3 | Specific inline errors under the field with the fix; the consent error under its box (§6.9) |
| 3.3.4 | A review step before every payment and withdrawal; confirmations name the amount |
| 3.3.8 | Passwordless; OTP paste and autofill allowed; Google option |
| 4.1.2 / 4.1.3 | Checkbox rows `role="checkbox"` + `aria-checked`; switches `role="switch"`; status messages in a polite region |

Seven languages including Arabic right to left: use logical properties (inline-start and inline-end; the canvas's `left`/`right`, `padding-right` fades and `margin-left: auto` are built with their logical forms), mirror edge fades and the side-menu bar, and keep components working with text about 40% longer and mixed scripts. Publisher art never mirrors.

Not covered by the canvas review (13 December 2026): Arabic and RTL, Safari, real devices, screen readers. Each implementation card checks them for its pages.

---

## 10. Motion

### 10.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | The one curve for every authored motion |
| `--duration-fast` | 140 ms | Colour and border changes, checkbox fill |
| `--duration-base` | 220 ms | Hover lift, tab underline, switch knob, rail background |
| `--duration-value` | 320 ms | A value change: the ladder span, dialog entrance |
| `--duration-fill` | 600 ms | A progress bar filling once |
| `--duration-ambient` | 24 s | The home hero's drift, one way, alternating |
| Crossfade | 450 ms | The home hero's art when the game changes |
| Spinner turn | 1.2 s, linear | The split-portal ring |

Version 2's duration names (`--dur-*`) stay until their consumers migrate.

### 10.2 Rules

1. Animate **`transform` and `opacity`** (colour and border transitions are allowed for hover and state). No layout shift: CLS 0 on cold loads.
2. **Motion explains a change or makes a place feel alive, and every loop stops under reduced motion.** The canvas's motions are the list in §10.3; nothing else moves. No scroll-reveal, scroll-linked or pinned content (the one exception: the "Connection lost" notice stays in view, without motion, §8.5), motion of text, auto-advancing carousels, confetti or flashing.
3. **No Pause or Play button on moving pictures** (owner, 25 December 2026, #1125; `CLAUDE.md` §2.4): the home hero and the sign-in crossfade run until one of the settings in rule 4 stops them. No new loop is added beyond §10.3. A skeleton sweep stops after about 4 s and a waiting ring after 5 s, and both stay still with their label. Video players keep their own controls.
4. **Reduced motion: one mechanism.** `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduce"]` (the SSR default until hydration, and the account's **Reduce motion** setting) remove every transition and animation; final states show at once and nothing stays hidden. The locked field's 400 ms wait stays: it moves nothing (§6.3). Pointer tilt and the moving light stop too. "Animated scenes: Off" stops the drift, the float, the sign-in crossfade and the coins.
5. Interruptible: a new state cancels the old animation and sets the final state; correctness never depends on `animationend`.
6. **Nothing moves near money** (`CLAUDE.md` §2.4). Exactly:
   - A money figure never counts, slides, fades or changes size; a changed figure updates in place.
   - A card or row that shows a price or an amount does not lift, tilt or float; its hover changes only its ring and glow colour (§6.7). This covers featured offers, packages, shop and account cards, and the climb summary.
   - A dialog or panel that shows an amount the reader is about to pay, receive, move or approve (top-up, withdrawal, payment, payout, refund, credit grant, pay agreement, sale proposal) appears without an entrance; other dialogs rise (§10.3).
   - In a payment, wallet or payout panel the waiting ring is still (the canvas "States" board: "only after a press. Still near money"). The canvas draws it still there too (#821).
   - Allowed there: colour transitions on controls, the focus ring, a button's press feedback, and the success check that draws once (300 ms) after a payment is recorded (the canvas's "Money stays still" rule), placed apart from the figures.
7. **Played once:** a first-view motion plays once per page load, only while its region is visible; a reload shows the final state.

### 10.3 Standard interactions

| Interaction | Behaviour |
|---|---|
| Button hover / press | Background to the hover colour over `--duration-fast` / `scale(0.98)` while pressed. Into and out of busy or disabled, colours change at once (§6.1) |
| Linked card hover (`.lift`, World pages) | Rises 4 px with a soft jade glow and a `--line-strong` ring, `--duration-base`, `--ease-out`; pressing scales to 98%. Not on Ledger rows, staff panels, disabled cards or cards that show a price (§10.2) |
| Rank tile hover and choice | Rises 3 px; the chosen ring draws over 200 ms; the span bar slides over `--duration-value` |
| Tab, segment, chip, switch, checkbox | Colour over `--duration-fast`; tab underline and switch knob over `--duration-base` |
| Dialog entrance (`.rise`) | From opacity 0 and 8 px down, over `--duration-value`, `--ease-out`; none for dialogs that show an amount (§10.2) |
| Progress bar | Fills once over `--duration-fill` |
| Home hero drift | The art moves slowly between `scale(1.04)` and a small offset over 24 s, alternating |
| Home hero float | The portal bobs 3 px down to 5 px up over 7 s and leans toward a mouse over it (at most 5° / 4°, perspective 2600 px) with a soft moving light; touch does nothing |
| Home game switch | The hero art crossfades over 450 ms; the section glow takes the game's colour; the rail marker moves to the new row |
| Sign-in stage | Six pictures crossfade, each about 7 s (42 s cycle), slowly scaling to 1.1. The logo assembles once (letters 700 ms, mark parts 480 ms, arcs 900 ms) when the card first appears, never again between steps; the steel plate leans toward the pointer (at most 8° / 5°) |
| Waiting ring | Turns once per 1.2 s, only for waits over 400 ms (in a button at once), only after a press; still near money; stops after 5 s |
| Skeleton | A `--surface-2` → `--surface-3` sweep (1.4 s) at the final size; three times (about 4 s), then rests; none under reduced motion |
| Payment recorded | The `--success` check draws once over 300 ms; the receipt figures never move |
| Route change | Version 2's 2 px route bar (§15.13) |
| Page navigation | None |

Version 2's per-game homepage hero motions (§15.15, cards #456–#465) and the floating plate (§15.12) stay on the shipped home page until it is rebuilt to the canvas, which draws one hero for all games. So does #548's decision (RANK261): in a greyed tool, the VALORANT badges and the League of Legends phone readout show the ladder's lowest and highest rank, still, as decoration, not a chosen climb.

---

## 11. 3D visual principles and performance constraints

The canvas has no 3D. The Mobile Legends medallion coins that ship today stay where they are, but not on the rebuilt home page (#559), until the owner decides whether the other rebuilt pages keep them (§5.6, §15.17). Whatever the decision, these hold: the coins are the only 3D; they never appear near money; the admin and booster builds contain no 3D scene code (`CLAUDE.md` §2.2), checked by `check-scene-budget.mjs --boundary`; reduced motion, the account's Reduce motion and "Animated scenes: Off" show the 2D emblems; the depth map is never published.

### 11.1 Principles

Version 2 §11.1 (`ab38fc79:DESIGN.md`) stands for the coins on the pages that ship them: 3D only where it is the product; the coin shows the state the HTML states and never holds a price, decision or order state; still is the finished state; progressive tiers (Static, Light, Full) with coins on Full only, one renderer per document and demand rendering.

### 11.2 The moments

Version 2 §11.2 stands on the pages that ship it until they are rebuilt: the ladder endpoints on the configurator and package page, and the rank-up block on a completed boost's order page (the goal emblem in a ringed box, the target rank as data, "Your order is finished.", the coin turning once on the first view at Full tier, everything still by 600 ms, no amount in the card). The canvas draws the rank-up as the order's step track and rank emblems with a progress bar; a card that rebuilds the order page carries the moment across or asks the owner.

### 11.3 Budgets and performance rules

These hold on every page, rebuilt or not; the home game tool row ends with the home rebuild, when the files it limits are retired (the portal plate row went with its files, card #602). The byte limits are enforced by the scripts; every limit is frozen; raising one needs an owner decision (OA-3).

| Item | Limit |
|---|---|
| Three.js code for the coins | ≤ 130 KB gz, lazily loaded, never before LCP |
| Emblem faces | ≤ 60 KB each, ≤ 600 KB total; first view ≤ 130 KB (D10) |
| Home route JS / home CSS / root CSS | 12 KiB gz / 8 KiB gz / 9 KiB gz (D7) |
| Home game tools (card #456) | Each `tool-<slug>-*.js` 4 KiB gz, each `tool-*.css` 2 KiB gz, with per-file overrides in `check-home-budget.mjs`; the shared sheet takes nothing |
| Phone LCP | Within build 26 + 10% on every measured route (measured, not script-enforced) |
| Web vitals | LCP ≤ 2.5 s on a mid-range phone, CLS 0 target and < 0.1 limit, INP ≤ 200 ms (targets, measured, not script-enforced) |

Checks: `check-home-budget.mjs`, `check-experience-budget.mjs`, `check-scene-budget.mjs --boundary`, `check-scene-lifecycle.mjs` and `check-scene-money.mjs` (no motion on any price or amount). Localhost and emulated figures are never presented as phone or field performance. A rebuilt page that needs more than a frozen limit asks the owner; it does not raise the limit.

CSP: no inline styles in SSR (dynamic values through CSSOM `setProperty` after hydration or generated classes), no font, script or style CDNs, scripts by nonce only; no workers, WASM or blob URLs for 3D.

---

## 12. Responsive adaptations

Breakpoints: **768, 1024 and 1280** carry the agreed rules; 480, 1120, 1200 and 1440 are the narrower uses listed in §4.3. All are `min-width` in code; the "below" rules here are the base styles that the `min-width` rules override.

**Small phones and enlarged text** (what §9 asks for at 320 px and 200% text; owner, 22 December 2026, card #810). The boards show 390, 768 and 1440 px at normal text size. The home display line keeps its size (36; 72 from 768) while its longest word fits, and otherwise takes the largest size that fits, never below `--fs-h3`; in Japanese this also gives 70 instead of 72 at 1024 px. Separately, when the portal is narrower than 18rem (21.1rem in Russian; rem, so enlarged text counts), the copy moves from 40 to 20 px from the portal's edges. With enlarged text on a phone the home page's rank ladder may show one rank a row; at normal text size it keeps two columns. With enlarged text the featured offer cards and "Shop highlights" take fewer columns at every width, four, then two, then one, as soon as a whole amount no longer fits in a card; at normal text size their columns stay as drawn. If one amount is still wider than a full-width card, it breaks between the currency and the number, never inside the number, rather than being cut off (#1038). Larger text never makes the headline smaller.

| Area | Below 768 | 768–1023 | 1024–1279 | 1280 and wider |
|---|---|---|---|---|
| Page edges | 16 px gutters | 32 px gutters; `.wrap` up to 1312 px, content up to 1248 px | | |
| Headings | Display 36 px, h1 32, h2 24 | Full scale | | |
| Storefront header | Logo 20 px, "Open menu", wallet balance without icon | Logo 20 px, "Open menu" | Full navigation | |
| Customer workspace | "Account section" select above the page | Same | 240 px sticky side list | |
| Staff shell | "Open navigation" sheet; main padding 20 / 16 / 48 | Same; padding 24 / 24 / 48 | Sticky 248 px menu, list scrolling inside with a bottom fade | |
| Finance sections | "Finance section" select | Same | Tab row with edge fades (§6.5) | No fade from 1440 |
| **Tables** | Cards: label at the start, value at the end | Cards: **30% label column**, values start-aligned | Cards | Tables; cells 10 px at 1280–1439 (`cards-xl` stays cards to 1439) |
| **Tab rows** | One row, scrolls, 36 px fade at each edge with hidden tabs, selected tab scrolled into view on load | One row, 40 px fades, same | Same | Same |
| **Segmented controls** | Wrap onto more rows; never hide options | Wrap | Wrap | Wrap |
| Steps | One scrolling row, only the current step's label, 12 px separators | Full | | |
| **Consent confirm** | Always enabled; error under the box (§6.9) | Same | Same | Same |
| Page grids (two to four columns) | One column (featured offers keep two; one with enlarged text) | As drawn: the canvas keeps two, three and four columns at 768 | Same | Same |
| Rank ladder | 2 columns, tiles as rows | 5 columns, no ramp line | One row | |
| Home hero | Rail as a sideways row of 200 px items above the art; art at least 560 px | Same | Rail beside the portal | |
| Buy panel, contents aside | Above the content, not sticky | Same | Sticky aside | |
| Collage | Stays 3 × 2 | Same | Same | Same |
| Dialogs | A full-height sheet below 480; actions stacked full width | Centred, at most 560 px | | |

The rules in bold are the responsive rules the designer reviewers agreed on #554 (13 December 2026, `AGENTS.md` DESIGN554). Every width keeps targets at 44 px or more, the focus ring visible and nothing hidden under a sticky element (§9).

---

## 13. Anti-patterns and prohibited inconsistencies

### 13.1 Never

- Generated heroes, generated service scenes, fantasy paintings or characters that are not the publishers' own art (owner-supplied pictures already approved in §15 stay where they are until their page is rebuilt); the same picture twice on one page; words on raw art without a shade; art behind staff panels; the "P" logo as a card stand-in.
- Recolouring the logo in `--action` or `--money`, stretching it, or setting the wordmark on game art other than the sign-in stage.
- Jade or champagne outside the places §3.5 lists; a game colour on an action, a money figure, body text or another game's content; violet or lavender anywhere but Mobile Legends' own marks and publisher art; neon, HUD, terminal or glitch styling.
- Glass panels and `backdrop-filter` blur (the canvas's sign-in card blur waits for the owner, §15.17); gradients on buttons or chrome surfaces.
- Uppercase letter-spaced kickers or labels; `text-transform: uppercase`; rank names hyphenated outside a rank tile.
- Motion near money: no count-up, slide, fade, float or glow on a price, balance or total, and no floating card that shows a price.
- A Pause or Play button on moving pictures (§10.2); motion that ignores reduced motion; scroll-linked or pinned content, except the "Connection lost" notice (§8.5); scroll-reveal; motion of text; auto-advancing carousels; confetti; flashing.
- Any 3D other than the medallion coins (§5.6); any 3D in the admin or booster apps.
- More than one shadow value for elevation; a card inside a card (use a sunken panel).
- Pill-shaped buttons.
- "From" before a price range; a count below 10; counts of games, regions or service types; invented figures, reviews, guarantees or delivery promises; any amount, state or promise not taken from application data.
- A consent checkbox that is pre-ticked, hidden in a disclosure, or survives a price or terms change; a confirm button disabled only because consent is missing (§6.9).
- Field errors in toasts; payment success only as a toast; refresh buttons on customer pages.
- Six-box OTP inputs; blocked paste; placeholder-as-label; validation on every keystroke.
- Colour as the only signal; hover as the only signal; drag-only actions; removed focus outlines.
- Wrapping tab rows; segmented controls that hide options; tables that scroll sideways on phones (they become cards, §6.9).
- Fixed-height text containers; `100vh`; horizontal page scroll.
- Emoji as icons; drawn imitations of real logos.
- Supplier names, sourcing or markup in customer views.

### 13.2 Enforced by lint (stylelint + ESLint)

| Rule | Where |
|---|---|
| `color-no-hex`, `color-named: never` | Everywhere except `ui/tokens.css` |
| `declaration-no-important` | Everywhere except `overrides` and `forced-colors` blocks |
| Allowed values only for `font-size`, `border-radius`, `z-index`, `transition-duration`; media widths 480 / 768 / 1024 / 1120 / 1200 / 1280 / 1440, `min-width` only (§4.3) | Tokens only |
| `selector-max-specificity: 0,3,0`; no element selectors outside `base` | All layers |
| Ban `text-transform: uppercase` and `backdrop-filter: blur()` | All layers |
| Ban `style={{…}}`, raw `showModal()`, raw `<details>`, argument-less `toLocale*()` | TSX |
| `react-router` imports only in `portal-router.tsx` | TSX |

The canvas is drawn with inline styles and `!important` overrides; the build uses classes and tokens (invariant 14: no SSR inline styles; `CLAUDE.md` §2.2: `style-src 'self'`).

### 13.3 Consistency checks for the design gate

- The page matches its canvas boards at 390, 768 and 1440, except where this file names an invariant or a §15.17 interim rule.
- Every money figure is champagne and tabular; champagne appears elsewhere only as review stars; no money moves.
- Every jade element is one of the uses §3.5 lists: an action, a link, a selection, a success, active or drawn your-move label, a discount badge, a count badge, an unread dot, the leading icons §6.10 names, the rim on art, the hovered card's glow or the end of a progress bar.
- Every game colour sits on that game's own mark or glow.
- One primary button per view; labels match §8.4.
- Statuses follow §3.6: a word in a pill or beside a dot.
- Spacing comes from §4.1; World pages alternate bands (§4.2).
- Tab rows scroll in one row, fade at each edge with hidden tabs, and show the selected tab; segmented controls wrap; tables become cards below 1280.
- Loops carry no Pause button and stop under reduced motion.
- Cold loads measure CLS 0 at 390 and 1440 on the changed routes.

---

## 14. Implementation notes

```css
@layer reset, tokens, base, legacy, primitives, patterns, features, overrides;
```

| Layer | Contents |
|---|---|
| `reset` | Modern reset, no colours |
| `tokens` | Primitives, semantic tokens, register and density themes, motion, the reduced-motion mechanism: the only place for hex |
| `base` | Element selectors: `html`, `body`, headings, links, `:focus-visible`, selection, `forced-colors` |
| `legacy` | Pre-redesign CSS still in use, below every redesign layer |
| `primitives` | One file per primitive |
| `patterns` | One file per pattern |
| `features` | Feature CSS, semantic tokens only |
| `overrides` | Utilities (`.visually-hidden`, `.wrap`); the only `!important` |

- **Mapping the canvas to code.** The canvas's `.pl` classes (`btn`, `card`, `pill`, `tabs`, `seg`, `t`, …) name the components of §6; build them as React components in `frontend/app/ui/` with the token names of §3.3, not by copying `bundle.css`. The canvas's short variable names map to tokens: `--s1`/`--s2`/`--s3` → `--surface-1/2/3`, `--sunken` → `--surface-sunken`, `--muted` → `--text-muted`, `--subtle` → `--text-subtle`.
- **Template placeholders.** `{{ … }}` and bracketed values on the canvas are data slots; build them from application data (§13.1).
- **Board-state strips** (dashed, "Board state") are design-only switches and are not built.
- Shared CSS is at its byte limit (9,210 of 9,216 bytes on 13 December 2026): new rules go in feature stylesheets.
- Markup hooks: `<main data-register="world|ledger">`, `<body data-portal="customer|booster|admin">`, `data-density="compact|comfortable"`, `html[data-motion="reduce"]`.
- Key files: `ui/tokens.css`, `ui/type-scale.css`, `catalog/rank-ladder.tsx`/`.css`, `catalog/game-shell.tsx`/`.css`, `ui/reduced-motion.ts`.

---

## 15. Design decisions

Decisions keep their numbers because source comments cite them. The full text of §15.1–§15.15 is in version 2 (`git show ab38fc79:DESIGN.md`). Each stands for the pages that ship it until that page is rebuilt to a canvas that draws it differently (`CLAUDE.md` §2.4); the column "On rebuilt pages" says what replaces it.

| § | Decision (date) | On rebuilt pages |
|---|---|---|
| 15.1 | Approved by the owner (12 November 2026): featured offers with champagne only on the price; the solid jade climb stroke; natural section heights; Geist Mono subsets; dark only | Champagne on the price, natural heights, Geist Mono and dark only stand. The stroke becomes the ladder's span bar (§6.11) |
| 15.2 | Still open: header search (7), placeholder game pages indexing (8), final copy (9) | Carried into §15.17 |
| 15.3 | The design decides (12 November 2026, REDESIGN238) | Replaced by §15.16: the canvas decides. Consent terms are never in a closed disclosure (stands) |
| 15.4 | The Three.js experience (13 November 2026), superseded by the coins only | The coins await the owner (§5.6, §15.17); "no words on art without a shade" and "no motion near money" stand; "no violet" is replaced by §3.5; "no card tilt" stands except the home hero portal (§10.3); "no glass" against the canvas's sign-in card blur waits for the owner (§15.17) |
| 15.5 | Independent design review (14 November 2026): Playora Sans 400–600 / 100–118, the selection colour, failed pictures without a mark | Stand (§2.1, §3.3, §5.5) |
| 15.6 | Unslop review (14 November 2026): the stepper, skeletons and the ring loader, **no card lift** | Stepper and loaders stand (§6.5, §6.6). **Card lift returns on World pages** as the canvas draws it, never on a card that shows a price (§6.7, §10.2) |
| 15.7 | One build (15 November 2026); the depth map never published | Stand |
| 15.8 | The 15–27 November review (D1–D17, F-12, OA-1 to OA-3, P-1 to P-6) | D2, D3, D14–D16 and P-1/P-4 describe the version 2 ladder and home portal and end with the rebuild (§6.11). F-12 (rank names never split) stands outside rank tiles (§2.3). D5 (no price line in the hero but the visitor's own estimate), D8/D9 (still checks except the payment check, §10.3), D10 and OA-1 to OA-3 (3D limits) stand |
| 15.9 | The split sign-in page (4 December 2026) | The canvas draws the customer sign-in on game art with a crossfade (§7.4); admin and Pro sign-in stay plain |
| 15.10 | The home hero picture and pair (4 December 2026) | Ends with the home rebuild: the canvas draws a game rail and one hero portal of the selected game's art |
| 15.11 | The steel sign-in logo (5 December 2026, STEEL255) | The steel plate with pointer light stands on the customer sign-in stage (§10.3) |
| 15.12 | The floating portal plate (5 December 2026) | Ends with the home rebuild; the canvas's hero portal floats and leans (§10.3) |
| 15.13 | The route-change bar (6 December 2026) | Stands (§6.6) |
| 15.14 | Per-game homepage heroes (8 December 2026, card #456) | End with the home rebuild; the rank data per game (O11) and publisher rank art stand |
| 15.15 | Each game hero's art and motion (11 December 2026) | The main image per game and the publisher rank images stand (§5.5); the per-game hero motions end with the home rebuild (§10.3) |

### 15.16 Owner decisions: the canvas wins (13 December 2026, card #554)

- **Authority.** "the canva design wich claude design did this will win, we should update the design.md to match it, the design system is playora artifact design system". The canvas and the PLAYORA design-system artifact are the approved design; this file is their written form (§0).
- **Identity colours.** "no based on canvas that claude design does it, change claude.md and design.md, add these to the 554 card". Jade also marks success and active status labels and discount badges; each game keeps its own colour, the violet Mobile Legends dot and the glows behind game art included; champagne also colours review stars. §3.5 says exactly where. The other identity rules stand: deep green-black ground, dark only, no motion near money, staff panels plain.
- **Responsive rules** agreed by the designer reviewers on the canvas (ui-ux-pro-max and design-taste-frontend, PASS in round 5): tables become label/value cards below 1280 with the first field as the title and a 30% label column from 768; tab rows never wrap (one scrolling row, end fade, selected tab in view on load; a fade at both edges since the owner's decision of 22 December 2026, #814); segmented controls wrap; consent confirms stay enabled with the error under the box; the staff side menu is sticky with its list scrolling inside and a bottom fade; breakpoints 768, 1024, 1280 (§4.3, §6.9, §12).
- Where the canvas breaks an audit invariant or a `CLAUDE.md` rule, this file says so in place and the invariant is built: the consent pattern (§6.9), the verify dialog wherever the server asks (§6.9), motion near money (§10.2), the focus ring on inputs (§6.3), no inline styles (§13.2), closed games greyed and not orderable (§5.5, §7.4), no code purchases in the shop filter (§7.4, `CLAUDE.md` §2.2), owner modules left out (§7.3).

### 15.17 Waiting for the owner

The one list of open owner decisions (it replaces version 2's §15.2, the open items of §15.8, §15.10 and §15.12, and FLOAT256's "Left open" in `docs/progress.md`). The rule applied meanwhile is not an approved decision; it stays the default, and is built even where the canvas differs, until the owner answers. Numbers are not reused; answered: 6 (the home rebuild, card #559), 7 (the design system's README, card #821) and 9 (hyphens in rank tiles, card #560, §2.3).

| # | Question | Since | Rule applied meanwhile |
|---|---|---|---|
| 1 | Do rebuilt pages keep the Mobile Legends 3D medallion coins? The canvas draws 2D emblems | 13 December 2026 | The coins stay where they ship; a card that rebuilds a page with coins asks the owner first. Answered for the home page: none (14 December 2026, card #559) |
| 2 | Header search (version 2 item 7) | 12 November 2026 | No header search |
| 3 | Placeholder game pages indexing (item 8) | 12 November 2026 | Published and indexed, as now |
| 4 | Final copy review (item 9) | 12 November 2026 | Working copy as shipped; amounts, states and promises always from real data. Answered for the support line: "Support answers 24/7" on the contact page and in the footer (22 December 2026, card #821). Both have it (card #838); the contact page shows the published hours only when they aren't 24/7 |
| 5 | The rank-up layout shift on slow networks (§15.8) | 27 November 2026 | As shipped |
| 8 | The canvas's sign-in card uses a 14 px backdrop blur; version 2's "no glass" and the lint ban on `backdrop-filter: blur()` (§13.2) forbid it | 13 December 2026 | No blur: the card is `--surface-2` at 92% |
| 10 | May the home page's "Your climb" card show an amount? The owner's answer on #559 is "Priced in the next step" instead of a price; the merged page shows the estimate when the ranks alone price the climb, and D5 (§15.8) allows the visitor's own estimate | 22 December 2026 | As merged: the estimate when there is one, otherwise the words |

---

## Appendix — sources

- The canvas **PLAYORA redesign**, version `1798128289-1768`, and the **PLAYORA design-system artifact**, version `1798106552-b1af` (§0).
- Version 2 of this file, Direction C (27 November 2026): `git show ab38fc79:DESIGN.md`. Version 1: [review-2026-11-15/retired/DESIGN-2026-11-15.md](docs/redesign/review-2026-11-15/retired/DESIGN-2026-11-15.md).
- Invariants: [00-audit.md](docs/redesign/00-audit.md) §5. Process: [DESIGN_CHANGE_GATE.md](docs/redesign/DESIGN_CHANGE_GATE.md); owner decisions and releases in [AGENTS.md](AGENTS.md); the card for this version: #554.
- Owner and review records of version 2: [owner-answers.md](docs/redesign/review-2026-11-15/owner-answers.md), [owner-decisions.md](docs/redesign/review-2026-11-15/owner-decisions.md), [register.md](docs/redesign/review-2026-11-15/register.md).
- Brought up to date with the merged pages up to `main` 71e60253 and the owner's answers up to 23 December 2026 (card #821), then with the accounts, selling and review pages (#562, #571, #572) and the owner's answers of 24 December 2026 (card #954). The rules marked #916 to #939, #960, #962, #963, #976 and #934 were approved that day; their own cards build them.
- Contrast values in §3.4 come from the design-system token hex values with the WCAG 2.x relative-luminance formula (13 December 2026).
