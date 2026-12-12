---
version: 2.0
name: PLAYORA — Direction C "Portal" (as shipped, build 30)
description: "A dark green-black storefront for competitive-game services with two registers under one brand. The World (discovery pages) is led by product material: the rank ladder, rank emblems, typographic tile plates and real figures. Game art appears in exactly two places, both through a portal with a fine jade rim: one static portal on the homepage and a 21:9 banner on an approved game hub. The Ledger (purchase, wallet, orders, workspaces, admin) has no art: exact text, tabular figures and calm controls on the same ground. Jade #5BE3A0 means 'you can act or you selected this'. Champagne #E8C98A means 'money'. Neither is ever decoration. Surfaces separate by tone, not shadow; World sections alternate canvas and sunken bands. Three.js survives only as the rank medallion coins on the Full tier. Type is Playora Sans, a Latin subset of Mona Sans, with a Geist Mono subset for identifiers."

colors:
  # Ground and surfaces (green-black ladder)
  canvas: "#06110D"
  surface-1: "#0C1A15"
  surface-2: "#12241D"
  surface-3: "#1A3027"
  surface-sunken: "#030A07"
  # Text
  text: "#EEF3EC"
  text-muted: "#A9BDB1"
  text-subtle: "#86A094"
  # Action (jade): actions and selection only
  action: "#5BE3A0"
  action-hover: "#7FEBB6"
  action-pressed: "#3FCB87"
  on-action: "#04140C"
  # Money (champagne)
  money: "#E8C98A"
  money-soft: "#F5E6C4"
  # Status
  success: "#4CC38A" # done dot only; never a fill, pill, text colour or button
  warning: "#F2B95A"
  danger: "#FF8F80"
  info: "#8CC8F0"
  # Lines and focus
  line: "#2A4237"
  line-control: "#6B8B79"
  line-hover: "#86A094"
  focus: "#B8F5D3"
  selection: "#3A5647"
  scrim: "rgb(3 10 7 / 0.72)"

typography:
  display:
    fontFamily: Playora Sans
    fontSize: "clamp(2.75rem, 1.6rem + 4.6vw, 5.5rem)"
    fontWeight: 560
    fontStretch: 118%
    lineHeight: 1.02
    letterSpacing: -0.045em
  h1:
    fontFamily: Playora Sans
    fontSize: "clamp(2rem, 1.4rem + 2.4vw, 3rem)"
    fontWeight: 560
    fontStretch: 112%
    lineHeight: 1.08
    letterSpacing: -0.03em
  numeral:
    fontFamily: Playora Sans
    fontSize: "clamp(2.5rem, 2rem + 2vw, 3.5rem)"
    fontWeight: 560
    fontStretch: 118%
    fontFeature: tnum
  h2:
    fontFamily: Playora Sans
    fontSize: "clamp(1.5rem, 1.25rem + 1vw, 2rem)"
    fontWeight: 560
    fontStretch: 106%
    lineHeight: 1.15
    letterSpacing: -0.015em
  title:
    fontFamily: Playora Sans
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.25
  h3:
    fontFamily: Playora Sans
    fontSize: 1.25rem
    fontWeight: 600
    fontStretch: 100%
    lineHeight: 1.3
    letterSpacing: 0
  lead:
    fontFamily: Playora Sans
    fontSize: 1.125rem
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: Playora Sans
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: Playora Sans
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.45
  micro:
    fontFamily: Playora Sans
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.4
  money:
    fontFamily: Playora Sans
    fontWeight: 600
    fontFeature: tnum
  mono:
    fontFamily: Geist Mono
    fontWeight: 400
    fontFeature: tnum

rounded:
  xs: 4px
  control: 8px
  card: 12px
  panel: 16px
  aperture: 12px
  portal: 28px
  pill: 999px

spacing:
  "0-5": 2px
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
  "8": 32px
  "10": 40px
  "12": 48px
  "16": 64px
  "20": 80px
  "24": 96px
  "30": 120px

components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.body}"
    fontWeight: 500
    rounded: "{rounded.control}"
    height: 44px
    padding: 0 20px
  button-secondary:
    backgroundColor: transparent
    textColor: "{colors.text}"
    border: "1px solid {colors.line-control}"
    rounded: "{rounded.control}"
    height: 44px
  button-quiet:
    backgroundColor: transparent
    textColor: "{colors.action}"
    rounded: "{rounded.control}"
    height: 44px
  button-danger:
    backgroundColor: transparent
    textColor: "{colors.danger}"
    border: "1px solid {colors.danger}"
    rounded: "{rounded.control}"
    height: 44px
  input:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    border: "1px solid {colors.line-control}"
    rounded: "{rounded.control}"
    height: 44px
    typography: "{typography.body}"
  card-ledger:
    backgroundColor: "{colors.surface-1}"
    border: "1px solid {colors.line}"
    rounded: "{rounded.card}"
    padding: 16px
  tile-plate:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.card}"
    aspectRatio: "4 / 3"
    padding: 16px
  portal:
    rounded: "{rounded.portal}"
    rim: "inset 0 0 0 1px rgb(91 227 160 / .6), inset 0 0 0 3px rgb(6 17 13 / .9)"
  status-dot:
    size: 8px
    rounded: "{rounded.pill}"
  status-pill:
    height: 28px
    rounded: "{rounded.pill}"
    typography: "{typography.micro}"
  dialog:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.panel}"
    shadow: "0 1px 0 rgb(255 255 255 / 0.04) inset, 0 18px 48px -12px rgb(0 0 0 / 0.65)"
---

# PLAYORA design specification — Direction C, "Portal"

**27 November 2026 · version 2, as shipped.** This file describes the redesign as it is built in build 30, which all seven independent reviewers and both implementers agreed in round 27 of the review loop (`docs/redesign/review-2026-11-15/implementation/final-report.md`). It replaces the 12 November specification, whose 3D story, portal stages and painted scenery were retired during that review. The owner decided on 26 November that it be rewritten this way ("Yes, rewrite it"). The previous text is kept in [review-2026-11-15/retired/DESIGN-2026-11-15.md](docs/redesign/review-2026-11-15/retired/DESIGN-2026-11-15.md).

**This file authorizes no commit, push, deployment or live test.** Section numbers are kept from version 1, because source comments cite them; a retired subsection keeps its number and says what replaced it.

## 0. Status, authority and how to use this file

**Authority, in order:**

1. **The owner's decisions.** These are Direction C and D1–D10 of 12 November (`AGENTS.md`, [01-visual-directions.md](docs/redesign/01-visual-directions.md) §6.1), and the review's decisions D1–D17 and OA-1/OA-2 ([owner-answers.md](docs/redesign/review-2026-11-15/owner-answers.md)). They also include the art director's adopted proposals P-1 to P-6, the F-12 and D16 rulings and the asset approvals ([owner-decisions.md](docs/redesign/review-2026-11-15/owner-decisions.md)). §15 lists them.
2. **The audit's non-negotiable invariants**, [00-audit.md](docs/redesign/00-audit.md) §5. A visual rule never overrides a behaviour invariant.
3. **The review's agreed rules:** the final specs R-001 to R-096 in [register.md](docs/redesign/review-2026-11-15/register.md) §5, as amended by [art-director/proposals-spec.md](docs/redesign/review-2026-11-15/art-director/proposals-spec.md). Where an item says "see decisions", the owner's answer applies.
4. **This file.** It is the consolidated, implementation-level description of those rules and the tokens in `frontend/app/ui/tokens.css`. It introduces no product feature or business rule.

[02-design-system.md](docs/redesign/02-design-system.md), [03-ux-architecture.md](docs/redesign/03-ux-architecture.md) and [04-page-specifications.md](docs/redesign/04-page-specifications.md) still hold structure, URLs and journeys where nothing later changed them. [threejs-experience-spec.md](docs/redesign/threejs-experience-spec.md) is **historical**: its story, portal, item and moment scenes were retired by R-018. Only the medallion coins of §5.6 and §11 remain.

**How to use it.** Reference tokens by name (`--action`, `--fs-h2`, `--space-6`). Never copy a hex value into feature code. Every visual decision in a change should be traceable to a section here; if it is not, it needs the design gate ([DESIGN_CHANGE_GATE.md](docs/redesign/DESIGN_CHANGE_GATE.md)).

---

## 1. Brand personality and visual principles

### 1.1 The idea

The PLAYORA logo's **O is a segmented portal** that separates PLAY from ORA. The redesign keeps two registers under it:

| Register | Where | Feels like | Imagery | Density |
|---|---|---|---|---|
| **World** | Home, games directory, game hub, product lists and product pages, news, How it works | Choosing your next rank | **Product material:** the rank ladder, rank emblems and medallion coins, typographic tile plates, item renders on shop item pages, seller screenshots in the account gallery, news covers, and the approved Accounts service picture. **Game art only through a portal:** the homepage portal (P-4) and the approved hub banner (P-5) | Alternating full-bleed bands, 48 / 64 / 96 px padding (§4.2) |
| **Ledger** | Sign-in, purchase review, payment, wallet, orders, messages, selling, settings, booster portal, admin | A calm, exact receipt | **None**, except the rank emblem and the rank-up moment on a completed boost (§11.2) | Compact: 24–40 px between sections |

You step into the world to choose and step out of it to pay. Sign-in carries no art in any portal (R-010), with one exception the owner decided on 4 December 2026. From 1024 px, half of the sign-in page shows the PLAYORA wordmark on the sunken ground as a steel plate (§15.11): it assembles once in 1.16 s, then answers the pointer with a moving light and is still when the pointer is elsewhere. It is the brand mark only: no game art, characters, scenes or WebGL.

### 1.2 Personality

| PLAYORA is | PLAYORA is not |
|---|---|
| **Precise:** exact prices, exact steps, whose move it is | Hype, countdown pressure, invented urgency |
| **Fluent in the game:** ranks, emblems and diamonds shown as the real objects | Generic "gamer" chrome: HUD frames, neon, glitch, terminal type; fantasy paintings |
| **Calm about money:** figures rest, nothing moves near a payment | Casino energy, gold glitter, confetti |
| **Honest:** empty is small, unavailable is quiet, counts start at 10 | Filler sections, fake activity, unpublished claims |
| **Nocturnal:** comfortable on a phone at night between matches | Bright paper, glare, low-contrast grey-on-black |

Voice: plain sentence-case English. Headings name things ("Mobile Legends accounts"). Buttons are a verb and an object ("Build this climb", "Continue to payment"). No uppercase tracked kickers, no "Scroll to explore".

### 1.3 Principles (each is testable)

1. **Task first.** The primary action of home and the game hub is inside the first screen at 390 × 844 and 1440 × 900 (P-1, P-5).
2. **Jade means "you can act" or "you selected this"; champagne means "money".** No other use of either colour. Jade is never a status colour (R-004).
3. **The product is the picture.** No generated scenery, characters or backdrops anywhere (R-001), with one exception: the homepage portal's owner-supplied picture (§15.10). Game art appears only through a portal, and only in the two places of §1.1. Words never sit on art, with one exception: the NewsCard overlay for articles with a cover (D5).
4. **Tone, not shadow.** Surfaces separate by the surface ladder and the World bands. Exactly one shadow exists, for floating layers. The homepage plate's own ground shadow and lights are the one exception (§15.12).
5. **Motion explains change.** No ambient loops, no scroll-reveal, no text motion, no entrance on hero text (R-033). The authored motions are listed in §10.3. Nothing moves near money. The homepage plate leans toward a mouse pointer that is over it (§15.12).
6. **One pattern per job.** One ladder, one stepper, one consent, one filter bar, one pager, one money formatter, one date formatter, one dialog, one tile language. On `/` each game's hero tool is its own (§7.4, §15.14); the one ladder holds for the configurator.
7. **Honest emptiness.** Empty and unavailable content takes the least space possible; absent sections are removed, not filled. The one exception is the homepage hero tool of a game whose boosting is paused or off: it stays, greyed (§6.1's disabled .45 plus grayscale, in a disabled fieldset described by the state line), with nothing selected and no price (§7.4, §15.14). §6.7's 40% rule is not extended to it.
8. **Always know who acts next.** Every order, sale and conversation shows whose move it is in a word with a status mark.

### 1.4 What the reference systems contributed

The Awesome Design MD library was studied for principles, not looks.

| Reference | Borrowed principle | Explicitly not borrowed |
|---|---|---|
| **Linear** | A strict dark surface ladder with hairline borders carrying hierarchy instead of shadows; one scarce accent; negative tracking on display that relaxes to 0 at body | Lavender accent (violet is banned here); eyebrow labels with positive tracking |
| **Spotify** | "The UI is achromatic; the content supplies the colour": here the rank emblems and the two portals supply colour, the chrome stays green-black | Pill buttons, uppercase letter-spaced labels, heavy card shadows |
| **Wise** | Green as the colour of trustworthy money movement; surface contrast as the main elevation cue | Weight-900 display, lime on light canvas, pill buttons |
| **Stripe** | Tabular figures on every cell that holds money or a count | Mesh gradients, light canvas, indigo |
| **Cohere** | Deep green-black bands as a sober ground for a technical product | Monospace-feeling display headlines |

---

## 2. Typography

### 2.1 Families

| Token | Family | Axes / subset | File | Use |
|---|---|---|---|---|
| `--font-sans` | **Playora Sans**: a Latin subset of Mona Sans variable (SIL OFL), renamed because subsetting modifies a font with the Reserved Font Name "Mona" | `wght` 400–600, `wdth` 100–118; `tnum` kept | `playora-sans-latin.woff2` (preloaded); no italic | Everything: display, headings, body, UI, money, plate numerals |
| `--font-mono` | **Geist Mono** (SIL OFL) | Default: 0–9, A–F, a–f, x, `- _ : . / #` and space. Full printable ASCII on demand (§15.1 item 4) | `geist-mono-subset.woff2` (default); `geist-mono-ascii.woff2` downloads only when a protected value or recovery code needs other characters | Order and assignment refs, MLBB ID and Zone ID, wallet addresses, transaction hashes, OTP digits, recovery codes, news dates |
| Fallback | `"Playora Sans Fallback"` (metric-adjusted Arial/Helvetica: `size-adjust: 104%`, `ascent-override: 93%`, `descent-override: 24%`), then the system stack | — | — | Limits layout shift while the face loads |

Both families are self-hosted (the CSP has no font CDN), `font-display: swap`, with their licence files shipped beside them. The `@font-face` rules live in `ui/tokens.css`; the ASCII face is declared before the subset so the browser tries the small file first.

### 2.2 Scale — ten sizes, plus the face

| Token | Size (min → max) | Line height | Weight | Width | Tracking | Use |
|---|---|---|---|---|---|---|
| `--fs-display` | `clamp(2.75rem, 1.6rem + 4.6vw, 5.5rem)` 44 → 88 px | 1.02 | 560 | 118% | −0.045em | Home and game hub h1 only (`h1.display`) |
| `--fs-h1` | `clamp(2rem, 1.4rem + 2.4vw, 3rem)` 32 → 48 | 1.08 | 560 | 112% | −0.03em | Storefront page h1 everywhere else; the rank in the rank-up block at ≥ 1024 |
| `--fs-numeral` | `clamp(2.5rem, 2rem + 2vw, 3.5rem)` 40 → 56 | 1 | 560 | 118% | 0 | Tile plate numerals only (diamond amounts, skin counts; P-2), tabular |
| `--fs-h2` | `clamp(1.5rem, 1.25rem + 1vw, 2rem)` 24 → 32 | 1.15 | 560 | 106% | −0.015em | Section headings; record titles (`h1.record-title`); prices in a buy panel; plate names for passes and bundles |
| `--fs-title` | 1.5rem / 24 (line 30) | 1.25 | 600 | 100% | 0 | The games-directory row name only (R-037) |
| `--fs-h3` | 1.25rem / 20 | 1.3 | 600 | 100% | 0 | Card titles, panel and dialog headings |
| `--fs-lead` | 1.125rem / 18 | 1.6 | 400 | 100% | 0 | Lead paragraphs; reading body on news, policies, How it works |
| `--fs-body` | 1rem / 16 | 1.55 | 400 | 100% | 0 | Default text, inputs, buttons (500), field labels (500) |
| `--fs-small` | 0.875rem / 14 | 1.45 | 400 / 500 | 100% | 0 | Help text, table cells, metadata, rank-sheet names |
| `--fs-micro` | 0.8125rem / 13 | 1.4 | 500 | 100% | 0 | Status words, badge labels, phone rank-sheet names below a 490 px grid (~520 px sheet); never paragraphs |
| `--fs-face-short` / `-medium` / `-long` | 18 / 12 / 8 cqi of the aperture, at most 86 / 58 / 38 (their size in a 480 px box) | 1 | 560 | 118% | −0.045em | The typographic face only (§5.5; card #456): a game's name in an aperture without approved art, by name length; `aria-hidden`, never body text. Defined in `home/home.css` |

**Workspace and admin h1** (R-014): 32 px, weight 600, line height 1.15, in a 64 px page-header row with the h1 at the start, the primary action at the end and a 1 px `--line` rule under it.

Weights in use: 400 (body), 500 (labels, buttons, status words), 560 (display, headings, numerals), 600 (emphasis, h3, money). No 700 or above.

### 2.3 Rules

- **Body never below 16 px.** Inputs are always 16 px (prevents iOS zoom on focus).
- **Sentence case everywhere.** `text-transform: uppercase` is banned by lint. No letter-spaced kickers.
- **Measure:** reading text `max-inline-size: 68ch`; 35–60 characters on phones.
- `text-wrap: balance` on h1–h3 and plate names; `text-wrap: pretty` on paragraphs.
- **Rank names never break inside a word** (F-12): no soft hyphen, no `hyphens: auto`. "Grandmaster" shows whole on one line; where its cell is narrow the name steps down one size (`--fs-small` → `--fs-micro`), never truncates. Two-word names ("Mythical Glory") may wrap between their words.
- **Long tokens** (URLs, addresses, user content): `overflow-wrap: anywhere` on a shrinkable child. Never `word-break: break-all` on prose.
- **Headings:** exactly one h1 per page, focused on route change; the visible product or record title is the h1; levels never skip; a panel never repeats the page title (R-015); reviews in a list are `article`s with no heading.

### 2.4 Numbers, money and dates

- Every money figure, count, timer, star value, plate numeral and table number uses `font-variant-numeric: tabular-nums`.
- One SSR-safe formatter per kind (`formatMoney`, `formatDate`, `formatCount`), fixed locale `en-US`. Argument-less `toLocale*()` is banned.
- **Money** renders as `USD 24.90`. Screen readers hear "USD 24.90", never a symbol alone.
- **Dates** (R-006): one format, "15 Nov, 09:12"; the year only outside the current year; never seconds; ranges "15–17 Nov"; the time zone only when it differs from the viewer's; a weekday only on session and schedule times ("Sat 15 Nov, 19:00"). Relative time ("2 h ago", absolute time in `title` and `aria-label`) only in activity and notification feeds and the "Latest update" line; absolute everywhere else, including receipts, schedules and money.

```css
.money { color: var(--money); font-weight: 600; font-variant-numeric: tabular-nums; }
.mono  { font-family: var(--font-mono); font-variant-numeric: tabular-nums; letter-spacing: 0; }
```

---

## 3. Colour

### 3.1 Modes

PLAYORA is **dark only** (`color-scheme: dark`) in all three portals (§15.1 item 6). Two system modes are supported:

- **Forced colours** (`@media (forced-colors: active)`): controls use system colours; the portal and banner rims, plates and World bands become 1 px `CanvasText` borders; status words keep their marks; focus uses `Highlight` outlines; images inside the portal keep their colours (`forced-color-adjust: none` on the image only).
- **Print** (`@media print`): policies and order receipts print black on white (`--print-ink`, `--print-paper`); header, navigation, the portal, the banner and band fills are hidden.

### 3.2 Primitive tokens (the only place hex values may appear)

`frontend/app/ui/tokens.css` is the only file allowed to contain hex values.

```css
@layer tokens {
  :root {
    color-scheme: dark;
    /* Green-black ramp */
    --green-1000: #030a07; --green-950: #06110d; --green-900: #0c1a15;
    --green-850:  #12241d; --green-800: #1a3027; --green-700: #2a4237;
    --green-600:  #3a5647; --green-500: #6b8b79; --green-300: #86a094;
    --green-200:  #a9bdb1; --green-50:  #eef3ec;
    /* Jade: action and selection */
    --jade-400: #5be3a0; --jade-300: #7febb6; --jade-500: #3fcb87;
    --jade-100: #b8f5d3; --jade-ink: #04140c;
    /* Champagne: money */
    --champagne-300: #e8c98a; --champagne-100: #f5e6c4;
    /* Status (R-004). The done green is a dot colour only. */
    --green-dot: #4cc38a;
    --amber-300: #f2b95a; --red-300: #ff8f80; --sky-300: #8cc8f0;
    --amber-tint: rgb(242 185 90 / 0.14);
    --red-tint:   rgb(255 143 128 / 0.14);
    --sky-tint:   rgb(140 200 240 / 0.12);
  }
}
```

There is no jade tint: jade never fills a status.

Also in the token file, each for one named purpose only: `--print-ink` and `--print-paper` (print), `--google-surface` (Google's sign-in button, which its brand rules keep white), `--qr-quiet-zone` (the white margin a QR code needs to scan) and `--mask-solid` (masks).

### 3.3 Semantic tokens

| Token | → Primitive | Role |
|---|---|---|
| `--canvas` | `--green-950` | Page ground in every portal; World band A |
| `--surface-1` | `--green-900` | Cards, header, sidebar, rail |
| `--surface-2` | `--green-850` | Inputs, raised panels, dialogs, skeleton blocks, **tile plates**, image loading ground |
| `--surface-3` | `--green-800` | Hover, selected row, pressed card, own chat bubble |
| `--surface-sunken` | `--green-1000` | Protected fields, code, chat composer well; **World band B** (P-6) |
| `--text` | `--green-50` | Primary text, headlines, plate text |
| `--text-muted` | `--green-200` | Secondary text, help |
| `--text-subtle` | `--green-300` | Metadata only (timestamps, counts, struck price, kind glyphs); the neutral "working" status dot |
| `--action` / `-hover` / `-pressed` | `--jade-400` / `300` / `500` | Primary fill, links, selected indicators, the goal ring and climb stroke, the portal and banner rims, unread dots |
| `--on-action` | `--jade-ink` | Text and icons on `--action` |
| `--money` | `--champagne-300` | Every money figure |
| `--success` / `--status-done` | `--green-dot` | The "done" dot only |
| `--status-working` | `--text-subtle` | The "PLAYORA is working" dot |
| `--warning` + `--warning-bg` | `--amber-300` + `--amber-tint` | "Your move"; the invalid-goal hatch and ring; caution notices |
| `--danger` + `--danger-bg` | `--red-300` + `--red-tint` | Failed or blocked; errors; destructive actions |
| `--info` + `--info-bg` | `--sky-300` + `--sky-tint` | Informational notices only, never an order status |
| `--line` | `--green-700` | Decorative dividers only (never the only boundary of a control) |
| `--line-control` | `--green-500` | Boundaries that identify a control; the neutral "Now" ring |
| `--line-hover` | `--green-300` | Input hover border |
| `--focus` | `--jade-100` | Focus ring |
| `--selection` | `--green-600` | Text selection background only |
| `--scrim` | `rgb(3 10 7 / 0.72)` | Behind dialogs and sheets only |
| `--image-hairline` | `transparent` by default | Set by a `--surface-1` container to draw the picture's 1 px hairline (R-002) |
| `--rim-aperture` | jade 60% + canvas 90% insets | The portal and banner rim only |

### 3.4 Measured contrast (WCAG 2.x relative luminance)

| Foreground ↓ / ground → | canvas | surface-1 | surface-2 | surface-3 | sunken | Allowed use |
|---|---|---|---|---|---|---|
| `--text` | 17.07 | 15.90 | 14.41 | 12.48 | 17.77 | Any text |
| `--text-muted` | 9.69 | 9.03 | 8.18 | 7.09 | 10.09 | Any text |
| `--text-subtle` | 6.83 | 6.36 | 5.76 | 4.99 | 7.11 | Metadata ≥ 13 px only |
| `--action` | 11.83 | 11.02 | 9.99 | 8.65 | 12.32 | Links, icons, selected borders |
| `--money` | 12.03 | 11.20 | 10.15 | 8.79 | 12.52 | Money figures |
| `--success` (dot) | 8.67 | 8.07 | 7.32 | 6.34 | 9.03 | Done dot (non-text, ≥ 3:1) |
| `--warning` | 10.85 | 10.10 | 9.15 | 7.93 | 11.29 | Status text and icon |
| `--danger` | 8.68 | 8.08 | 7.33 | 6.35 | 9.04 | Error text, danger border |
| `--info` | 10.64 | 9.91 | 8.98 | 7.78 | 11.08 | Notice text |
| `--line-control` | 5.11 | 4.76 | 4.32 | 3.74 | 5.33 | Control boundary (≥ 3:1, WCAG 1.4.11) |
| `--focus` | 15.58 | 14.51 | 13.15 | 11.39 | 16.22 | Focus ring |
| `--line` | 1.77 | 1.65 | 1.49 | 1.29 | 1.84 | Decoration only, by design |

Other measured pairs: `--on-action` on `--action` **11.65:1** (hover 13.02, pressed 9.10). Status colours on their own tint over canvas: warning 8.37, danger 7.02, info 8.59; `--text` on any tint ≥ 13.18. Portal rim (jade 60% over canvas) 4.84:1; the rim is decorative. `--text` on `--selection` **7.17:1**. The home pair's rings over the portal picture: Goal `--action` and Now `--text-subtle`, each beside its own `--surface-2` disc.

**Rule:** a new foreground/background pair may ship only if it appears in this matrix or is measured and added here.

### 3.5 Colour roles in practice

- **Jade** is used for: primary button fill, inline and standalone links, selected indicators (radio, checkbox fill, tab underline, current nav underline, the goal ring, the climb stroke, the selected rank cell), unread dots, and the two portal rims. Never for headings, body emphasis, section backgrounds, status words or pills (R-004), or as a "done" tick.
- **Champagne** is used for every money figure: prices, balances, totals, fee lines, booster pay, struck-price context, discount badge text and the wallet chip figure. Never for buttons, notices (the shop region notice is amber, R-069), icons that are not money, borders, plates or decoration. A discount badge is champagne text because it states a price change on a price; the percentage choices in a control (such as the seller-discount chips) are selection controls, so their pressed state is jade and their figures are body text.
- **Violet/lavender is banned** in PLAYORA's own UI. The licensed Mythic and Mythical Immortal emblems keep their violet gems (owner, A-Q4), and Valve's Ancient and Divine medals keep their blue-violet (card #461: the publisher's original rank images the owner asked for, §15.15); no PLAYORA surface echoes either.
- **No gradients on UI.** One gradient exists, over art: the NewsCard overlay (D5). The portal's rim break is a `conic-gradient` *mask*, not a visible gradient.
- **Links** (R-005): every link is jade, or underlined when it sits in body copy.
- Colour never carries meaning alone: every status has a word.

### 3.6 Status — "whose move" (R-004)

Lists show the status as **a word plus one 8 px dot** (`--status-dot`). At most one status per row.

| Meaning | Mark | Icon | Customer wording |
|---|---|---|---|
| Your move | `--warning` dot; word in `--warning` | 14 px `hand-pointing` | "Waiting for you" |
| PLAYORA is working | `--status-working` (neutral) dot | none | "With support" / "In progress" |
| Done | `--success` dot; word in `--text` | none | "Resolved" / "Completed" |
| Failed or blocked | `--danger` dot; word in `--danger` | 14 px `warning-octagon` | "Failed" |
| Ended | no dot; word in `--text-muted` | none | "Cancelled" |

- A **tinted pill** (28 px, `--radius-pill`, tint background) appears only in the order-record header, at most one per record.
- Customers never see staff queue words; admin rows keep staff wording. Admin tables omit the default state.
- A completed checklist step in a case or payment card uses the done mark and the word "Done"; an amount in it follows §3.5 (champagne), never `--action`.

---

## 4. Space, grids, containers and breakpoints

### 4.1 Spacing scale (4 px base)

| Token | px | Token | px | Token | px |
|---|---|---|---|---|---|
| `--space-0-5` | 2 | `--space-5` | 20 | `--space-16` | 64 |
| `--space-1` | 4 | `--space-6` | 24 | `--space-20` | 80 |
| `--space-2` | 8 | `--space-8` | 32 | `--space-24` | 96 |
| `--space-3` | 12 | `--space-10` | 40 | `--space-30` | 120 |
| `--space-4` | 16 | `--space-12` | 48 | | |

No other spacing values. Lint does not enforce this yet; the design gate does (§13.3).

### 4.2 Register rhythms

**World pages** (home, hub, boosting, shop, accounts, news; P-6). Sections after the hero alternate full-bleed bands: **sunken first, then canvas, then sunken**, and so on. On the homepage the section before the footer is always canvas; if the count would end on sunken, the last two share canvas. On pages with a single band (the shop, accounts and news lists, and `/accounts`) the sunken band runs to the footer, and the footer meets it with no gap (AF4). A section that is absent is removed and the alternation is recomputed from what renders (`:nth-child` on rendered sections, never fixed classes). The band is the full viewport width; its content stays in `.wrap`.

| | 390 | 768 | ≥ 1024 |
|---|---|---|---|
| Band `padding-block` (symmetric) | `--space-12` 48 | `--space-16` 64 | `--space-24` 96 |

Inside a band: heading row to content `--space-8`; heading to intro `--space-3`. The last child of a band carries no bottom margin or padding, so the space above and below its content is even. Cards on a sunken band stay `--surface-1`.

**Ledger and compact** (unchanged):

| Token | World (inside bands) | Ledger | Compact (admin tables) |
|---|---|---|---|
| `--space-section` | `clamp(64px, 8vw, 120px)` | `clamp(24px, 3vw, 40px)` | 24 |
| `--space-stack` | 32 | 16 | 12 |
| `--space-inline` | 12 | 8 | 8 |
| `--card-pad` | 24 (20 below 768) | 16 | 12 |

Set through `[data-register="world|ledger"]` and `[data-density="compact|comfortable"]` in the tokens layer. Features read `--space-section`, `--space-stack` and `--card-pad`, never a register's value directly.

### 4.3 Breakpoints and grid (`min-width` only)

| Name | Range | Columns | Page gutter (`--wrap-margin`) | Gap |
|---|---|---|---|---|
| `xs` | 320–479 | 4 | 16 | 12 |
| `sm` | 480–767 | 4 | 16 | 16 |
| `md` | 768–1023 | 8 | 24 | 20 |
| `lg` | 1024–1279 | 12 | 32 | 24 |
| `xl` | ≥ 1280 | 12 | 64 | 24 |

- The only media-query values are **480, 768, 1024, 1280**. Container queries may use the widths a component needs (for example the phone rank-sheet grid's 490 px, about a 520 px sheet).
- "12 columns" means `grid-template-columns: repeat(12, 1fr)` inside `.wrap`, gap `--space-6`.
- **Components adapt with container queries** (`container-type: inline-size` on grids, rails, dialogs, sheets, buy panels). A card's layout never depends on the viewport.
- Viewport heights use `svh`/`dvh`, never `100vh`.

### 4.4 Containers

| Container | Width | Use |
|---|---|---|
| `.wrap` | `min(100% - 2 × --wrap-margin, --wrap-max)` (1312 px), centred | Every storefront page; equal left and right edges |
| Workspace column | `--workspace-max` 1120 px | Every customer and booster workspace page (R-075) |
| Reading column | `68ch` | Articles, policies, How it works |
| Purchase dialog | 760 px | Review step at ≥ 768 |
| Sign-in card | about 400 px | All three sign-in portals (R-010, as amended 4 December 2026). From 1024 px the card sits in the inline-end half beside the wordmark stage. |
| Admin full | 100% at `xl` | Data tables only |

### 4.5 Fixed sizes

| Token | Value | Use |
|---|---|---|
| `--control-h-sm` | 36 (44 hit area) | Admin dense tables only |
| `--control-h-md` | 44 | Default buttons, inputs, selects |
| `--control-h-lg` | 52 | Primary purchase actions, purchase-form inputs |
| `--icon-sm/md/lg` | 16 / 20 / 24 | |
| `--icon-status` | 14 | Status icons (amber and rose only) |
| `--status-dot` | 8 | Status dots |
| `--header-h` | 56 below 768, 64 from 768 | Global header |
| `--gamebar-h` | 56 when a game bar renders, else 0 | Game bar on game sub-pages |
| `--actionbar-h` | 64 + `env(safe-area-inset-bottom)` when present, else 0 | Phone estimate and purchase bar (R-061) |
| `--rail-w` | 240 | Customer and booster rail |

Every pointer target ≥ 24 × 24 CSS px (WCAG 2.5.8); every touch target outside running text ≥ 44 × 44 with ≥ 8 px to the next.

---

## 5. Shape, borders, elevation and surfaces

### 5.1 Radius (R-003)

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4 px | Badges, tags; the minimum nested radius |
| `--radius-control` (`--radius-sm`) | 8 px | Buttons, inputs, menu items, segmented options |
| `--radius-card` (`--radius-md`) | 12 px | Cards, tile plates, pictures, the hub banner, toasts |
| `--radius-panel` (`--radius-lg`) | 16 px | Panels, dialogs, sheets (top corners) |
| `--radius-aperture`, `-card`, `-thumb` | 12 px | Kept as aliases of the card radius |
| `--radius-portal` | 28 px | The homepage portal only (P-4) |
| `--radius-pill` | 999 px | Filter chips, the record-header status pill and badge counts **only** |

A nested radius is the outer radius minus the padding, never below 4. Buttons are never pills. **No card inside a card:** use a hairline divider.

### 5.2 Borders

| Use | Border |
|---|---|
| Card, panel, header after scroll, table row divider | 1 px `--line` |
| Input, checkbox, radio, secondary button, linked card on hover | 1 px `--line-control` (checkbox and radio 2 px) |
| Selected radio card, current tab, selected rank cell | 2 px `--action` with a weight or check change |
| Invalid control | 1 px `--danger` + error text |
| Invalid goal on the ladder | Amber 45° hatched stretch + 2 px `--warning` goal ring (R-042) |
| Read-only input | 1 px dashed `--line-control`, `--surface-1` background |
| Picture on `--surface-1` | 1 px hairline via `--image-hairline`; elsewhere none (R-002) |
| Tile plate | None (forced colours: 1 px `CanvasText`) |
| Portal and hub banner | `--rim-aperture`, inset (§5.5) |

### 5.3 Surface hierarchy (tone, not shadow)

| Level | Surface | Border | Typical content |
|---|---|---|---|
| 0 | `--canvas` | none | Page, header before scroll, Ledger page body, World band A |
| Sunken | `--surface-sunken` | none | Protected values, chat composer well, code; **World band B** (P-6) |
| 1 | `--surface-1` | 1 px `--line` | Cards, sidebar, rail, record header, table |
| 2 | `--surface-2` | 1 px `--line-control` for inputs | Inputs, raised panels, dialogs, popovers, tile plates |
| 3 | `--surface-3` | — | Hover, selected row, pressed card, own chat messages |
| Float | `--surface-2` + `--shadow-float` | — | Menus, popovers, dialogs, sheets, toasts |

Do not skip levels and do not nest more than two lifted levels.

### 5.4 Elevation and z-index

One shadow exists, used on every floating layer and nowhere else:

```css
--shadow-float: 0 1px 0 rgb(255 255 255 / 0.04) inset,
                0 18px 48px -12px rgb(0 0 0 / 0.65);
```

| Token | Value | Layer |
|---|---|---|
| `--z-base` | 0 | Content |
| `--z-raised` | 10 | Sticky table headers, the sticky estimate card |
| `--z-sticky` | 20 | Game bar, phone bottom bar |
| `--z-header` | 30 | Global header |
| `--z-popover` | 40 | Non-top-layer popover fallbacks |
| `--z-toast` | 50 | Toast region |

Native `<dialog>` and `popover` render in the top layer. **Focus not obscured (2.4.11):** `scroll-padding-top` clears the header and game bar; `scroll-padding-bottom` clears the phone bar; every anchored heading under sticky chrome has `scroll-margin-top` (R-026).

### 5.5 Pictures and the portal

**Pictures** (R-002, R-030): radius `--radius-card`; no rim; a 1 px hairline only on `--surface-1`; full-bleed images have no frame. Native `loading="lazy"` (except above-the-fold art), `srcset`/`sizes`, AVIF then WebP, a reserved `aspect-ratio`, `decoding="async"`, a `--surface-2` placeholder. Never a broken-image icon and never "Artwork unavailable" text. A failed image keeps its reserved box on `--surface-2` (`[data-failed]`), so nothing shifts.

**Where pictures are allowed** (R-001 as amended): rank emblems and medallions; item renders on the shop item page (beside the amount) and, since 29 November 2026, inside shop card plates behind the amount (§6.7); seller screenshots in the account-detail gallery and the listing's own thumbnail in its account card plate (§6.7); news covers; the owner-approved service-row pictures (asset 7 for Accounts and, since 4 December 2026, its Boosting, Shop and News companions in `docs/brand/playora/service-renders-2026-12-04/`); the share image (asset 8, not shown on pages); the game thumbnail of at most 160 × 90 on `/games` rows and in the header Games menu (asset 3; A-Q5); and the two portals below. Nothing else, and never generated scenery, except the homepage portal's owner-supplied picture (§15.10) and, since 12 December 2026, the owner-generated aperture pictures of Dota 2, League of Legends, VALORANT, Wild Rift and World of Warcraft (card #525; owner: "yes to both, allow the exception and accept the licence"; `docs/game-art-kit.md`).

**The portal** (the signature shape, P-4): one per page at most, only on `/`. Since 5 December 2026 it is the face of the floating plate, at every width (§15.12); the sizes and radius below are those from 1024 (the radius scales with the plate below that).

```css
.home-portal {
  inline-size: 480px; block-size: 480px;       /* 360 × 360 at 1024–1279 */
  border-radius: var(--radius-portal);         /* 28 px */
  overflow: hidden;
  background: var(--surface-2);                /* loading and failure ground */
}
.home-portal::after {                          /* the rim sits above the art */
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  box-shadow: var(--rim-aperture);
  /* one 32 px break at the top-right corner, where the logo's O is cut */
  mask: conic-gradient(/* … */);
  pointer-events: none;
}
```

- It holds the top square of the owner-supplied climb picture (§15.10): misted steps in the lower left and a plain gateway in the upper right. `alt=""`, `loading="eager"`, `fetchpriority="low"`.
- The frame's size, shape and place are the owner's (§15.10). In English the h1 is the largest contentful paint on a cold load (240,845 px² at 1280 and 261,480 at 1440, against the plate's 230,400). Where the headline is shorter (Arabic, Chinese), or once the web font is cached (Latin headline 212,000 at 1280), the picture can be the largest paint, as it could before this change.
- The hero's focal pair (§7.4) stands **inside** it: the Now disc over the steps, the Goal disc over the gateway.
- No scrim and no words. In right-to-left pages the picture, the stroke and the rim gap are mirrored (`scale: -1 1`), so the steps stay under Now.
- Nothing in the picture is animated. The plate it is the face of leans toward a mouse pointer that is over it, and the picture shifts a few pixels behind the glass as it does (§15.12). Under reduced motion it is still.

**Game apertures on `/`** (card #456, §15.14): each game's stage has its own aperture proportion and place, set in `home/stages/<slug>.ts`: Mobile Legends 1:1 (the portal above), Dota 2 4:5, League of Legends 16:9 after the hero, VALORANT a 3:1 band, Wild Rift 9:16, World of Warcraft 21:9. One per page, `aria-hidden`, radius `--radius-aperture`, static unless that game's own motion moves it (§15.15, per game in §10.3). Only owner-approved art (O8) carries `--rim-aperture`. The floating plate (§15.12) is Mobile Legends' only. Without approved art an aperture shows the **typographic face**: the game's name as live text in `--text-muted` on `--surface-2` inside a static 1 px `--line` edge, one line, never mirrored, no rim, at one of three sizes by name length (`--fs-face-short` up to 6 characters, `--fs-face-medium` up to 12, `--fs-face-long` beyond; §2.2). A failed picture keeps the `--surface-2` box, without the edge. Only the tool greys; the aperture never does.

**The hub banner** (P-5): on a game with owner-approved art, one 21:9 aperture (`aspect-ratio: 21 / 9`), radius `--radius-aperture` (12 px), with `--rim-aperture`. A game without approved art shows no banner and no empty box.

The rim is reserved for real art through a portal: the homepage portal and game apertures with approved art, the hub banner and the account-detail gallery. Plates, thumbnails and every other picture have none.

**Words on art:** never, except the NewsCard overlay for articles with a cover (D5).

### 5.6 The medallion coins (the only 3D)

Three.js renders only the **rank medallion coins** (OA-2 "Ship 3D coins"): a procedural coin with a dark plate, a steel rim and the licensed emblem face, lit by `RoomEnvironment`. No glTF and no HDR.

- **Where:** the home hero's focal pair (two coins, each 80% of its disc: 102 and 128 px; P-1); the rank ladder's two endpoints on the configurator and the package page; and one coin in the rank-up block of a completed boost on its first view (P-3). Exactly two coins on any page that shows a ladder or pair, and one on the order record. Nowhere else.
- **When:** Full tier only, loaded lazily (on home after `load` plus idle; on the order record only when the moment will play), never before the largest contentful paint. Never under reduced motion (device or the Reduce motion setting), Save-Data, forced colours, low memory, without WebGL 2, or on the Light and Static tiers. Otherwise the 2D emblem stands in the same box.
- **Layout never depends on the tier:** the coin box is reserved by CSS, and the 2D emblem and the coin occupy the same size.
- **No 3D in the staff apps** (R-019): the admin and booster bundles contain no Three.js or scene code, checked by `scripts/check-scene-budget.mjs --boundary`. A read-only 2D ladder may appear in admin views.

---

## 6. Components: anatomy, variants and states

All components live in `frontend/app/ui/` (primitives and patterns) or beside their feature, use semantic tokens only, take state from real attributes (`:disabled`, `[aria-invalid="true"]`, `[aria-expanded]`, `[aria-current]`, `[aria-checked]`, `[aria-busy]`; no `.is-active` classes), and use `class` + `data-*` for variants.

Universal rules: visible focus ring `outline: 2px solid var(--focus); outline-offset: 2px`, never removed (script-focused headings hide it with `:focus:not(:focus-visible)`, R-009); hover only under `@media (hover: hover)` and never the only carrier of information; target sizes per §4.5.

### 6.1 Button

| | |
|---|---|
| **Anatomy** | Container · optional leading icon (20) · label · optional trailing icon · busy spinner (16) |
| **Variants** | `primary` jade fill + `--on-action` · `secondary` transparent + 1 px `--line-control` + `--text` · `quiet` no border + `--action` text · `danger` transparent + 1 px `--danger` + `--danger` text (filled only inside a confirm dialog) |
| **Sizes** | `sm` 36 (admin, 44 hit area) · `md` 44 · `lg` 52 |
| **States** | default · hover (bg → hover token, `--dur-fast`) · pressed (`scale(.98)`, `--dur-instant`) · focus-visible · disabled (real `disabled`, `opacity .45`, reason visible nearby) · busy (`aria-busy="true"`, stable label, width held, clicks ignored) |
| **Rules** | **One primary per screen region.** Labels follow §8.4. Full width below 480 px in forms. `<a>` for navigation, `<button>` for actions. There is no "money" variant. Secondary text actions under a primary sit in one row (R-072). |

**Not-yet-valid primary** (D1): where the form can explain what is missing (the configurator's Continue), the button is shown dimmed but stays enabled and keyboard-reachable; pressing it moves focus to the first problem and names it. Disable only when the action is truly impossible, with the reason shown.

### 6.2 IconButton, Link

- **IconButton:** 44 × 44 (36 visual in admin with a 44 hit area). Requires `aria-label`; toggles carry `aria-pressed` or `aria-expanded`. Tooltip with the same name after 500 ms on hover, immediately on focus.
- **Link:** only through the portal-aware wrapper (`portal-router.tsx`). Every link is jade, or underlined in running text (R-005). Standalone links ("Browse packages", "All games →") draw their underline on hover. External links carry `arrow-square-out` and hidden "(opens in a new tab)" when they open one.
- **Refresh** (R-013): customer pages have no refresh control and no staleness line; data refreshes on focus, visibility and after actions. Staff queues (admin orders, support, finance) keep one quiet 16 px refresh IconButton with a "Refresh" tooltip and a muted 13 px "Updated 2 min ago" beside it.

### 6.3 Field family

```
Label  *                     ← visible, above control; one required/optional convention per form
[ control                 ]
Help text                    ← persistent, --text-muted, --fs-small, aria-describedby
⚠ Error text                 ← --danger + warning-circle icon, --fs-small, in aria-describedby; aria-invalid="true"
```

| Control | Spec |
|---|---|
| **Input / Textarea** | 44 (52 in purchase forms), `--surface-2`, 1 px `--line-control`, `--radius-control`, 16 px text. Hover `--line-hover`; focus `--action` + ring; invalid `--danger`; read-only dashed on `--surface-1`; disabled `opacity .45`. Correct `type`, `inputmode`, `autocomplete` always. Numeric inputs about 12ch wide (R-081). |
| **OTP** | One input, `autocomplete="one-time-code"`, `inputmode="numeric"`, `--font-mono`; never six boxes; paste never blocked; focused on the step (R-009). |
| **Wallet address** | `--font-mono`, `spellcheck="false"`, validated 600 ms after typing stops; the error says exactly what is wrong. |
| **Money amount** | `inputmode="decimal"`, visible "USD" inside the field, tabular. |
| **Number stepper / stars** | `[−] value [+]` with direct entry, bounds from the catalog, 44 px buttons; the range in the label ("Stars (0–4)"; R-055); default 0; error inline ("Mythic has 0 to 24 stars"); an invalid value is never echoed into the summary. |
| **Select** | Native `<select>` (with `appearance: base-select` where supported). Up to about 12 options. Time zone is a pre-filled searchable select (R-064). |
| **Combobox** | ARIA 1.2 combobox; listbox in a popover; type-ahead; Escape closes. |
| **Checkbox / Radio** | 20 px, 2 px `--line-control`, checked fill `--action` with `--on-action` mark, 44 px row hit area, grouped in `fieldset`/`legend`. |
| **Switch** | Only for settings that apply immediately. `role="switch"`. |
| **Radio card** | Visually hidden radio inside a card label. Selected: 2 px `--action` border **and** a check icon. Disabled cards show the reason once, not on every card (R-053). |
| **SegmentedControl** | 2–4 options that change a view or filter immediately; selected = `--surface-3` + `--text`. Not navigation. |

Accessible names are unique per control ("Current division", "Goal division", "Current stars", "Goal stars"; R-054).

### 6.4 Overlays

| Component | Anatomy and behaviour |
|---|---|
| **Dialog** | Native `<dialog>`; `showModal()` only inside this component. Header (h2, optional description, close IconButton) · scrolling body · footer (actions at the end on desktop, stacked full width on phones). Sizes `sm` 420, `md` 560, `lg` 760; below 480 every dialog is a full-height sheet. Opens on the first field, or on the safe action for confirmations. Escape closes unless a draft would be lost. Focus returns to the trigger; background inert; body scroll locked. Surface `--surface-2`, `--radius-panel`, `--shadow-float`, backdrop `--scrim`. |
| **Sheet** | Same behaviour; anchored bottom (phones) or end (desktop filters, admin previews); top corners `--radius-panel`; padding includes `env(safe-area-inset-bottom)`. |
| **Popover / Menu** | HTML `popover` + anchor positioning (JS fallback). Menus: arrow keys, Home/End, type-ahead, Escape returns focus; destructive items separated and in `--danger`. Destructive confirmations name the effect ("Remove this window? Sessions already confirmed stay."; R-095). |
| **Tooltip** | Text only, never interactive; hover 500 ms, focus immediate, Escape hides; never the only home of information. |

### 6.5 Navigation-type components

- **Tabs:** in-page panels only. Selected = 2 px `--action` underline + `--text`; others `--text-muted`. Record sections are **links with URLs**, styled like tabs, and stay sticky under the record header on staff records (R-092).
- **Game keys** (home, #373, card #456): a labelled `nav` of links with URLs (`/?game=<slug>`; the lead game is `/`), styled like tabs: selected = 2 px `--action` underline + `--text` and `aria-current="true"`; others `--text-muted`, `--text` on hover. Each key names its game (`<bdi>`) and says its state in words under it (its active services, "Paused" with the neutral dot, or "Not open yet"). Open and paused games always show, plus the selected one; games not open yet fill up to eight keys, then "All games". At least 44 px, not sticky, no roving tabindex; the row scrolls sideways at 390, opens with the selected key centred (the lead game stays at the start) and centres a key reached by keyboard, never one a mouse press focuses; the focus ring is drawn inside the key. A press replaces the history entry, keeps the scroll and keeps focus on the key.
- **Disclosure:** `<button aria-expanded>` + region (no raw `<details>`). Used for FAQ, "What's included", optional groups, "How pay works" (R-096) and long non-consent terms. **Terms the user consents to are never hidden in a disclosure.**
- **Breadcrumbs:** depth ≥ 3; last item `aria-current="page"`; phones show only "← Parent".
- **Stepper (purchase):** Choose → Details → Review → Pay. Ordered list; `aria-current="step"`; completed steps link back with drafts kept. One stepper for shop, boosting, packages and accounts. The **Paid** step fills once on payment (§10.3). "How buying works" (home and How it works) draws the same four steps as the stepper's node track: 24 px numbered nodes joined by one 1 px `--line-control` hairline, the step title `--fs-h3` beside its node, one muted sentence under it (§15.6 item 29).
- **Pagination:** "Load more" for public grids (keeps scroll place, focuses the first new item); numbered Previous/Next for admin tables. Count lines are truthful.
- **Admin sidebar** (R-082): six collapsible groups (Work, People, Money, Catalog & shop, Content, System) with 32 px headers; only the current group expanded; 36 px items; "Collapse sidebar" as a 32 px IconButton; a fade at the top or bottom when the list overflows; ⌘K / Ctrl+K module search. Collapsed (icon-only) rail counts read "9+" from 10 up, with the full count in the accessible name.

### 6.6 Status marks, badges and feedback

| Component | Spec |
|---|---|
| **StatusWord** | §3.6: a word + one 8 px dot; 14 px icon only on amber and rose. Lists and tables. |
| **StatusPill** | Order-record header only, at most one per record: 28 px, `--radius-pill`, tint background, word + mark. |
| **Badge** | `--fs-micro`, `--radius-xs`, padding 2 × 8. Kinds: `neutral` (`--text-muted` on `--surface-3`), `discount` (`−20%`, `--money` on `--surface-3`). |
| **Unread** | A 6–8 px jade dot; "Mark all read" once at the top of the list (R-016). |
| **Toast region** | One polite and one assertive region in the root layout. Auto-dismiss 5 s, paused on hover or focus; never takes focus. **Field errors and payment outcomes never use toasts.** |
| **Skeleton** | Static `--surface-2` blocks at the final size for loads over 300 ms. **No shimmer.** Workspaces render their frame (nav, h1, a 32 px account placeholder) from first paint and skeleton only the content; never "Sign in" while the session request is pending (R-007). Target CLS 0. |
| **Spinner** | 16/20/24, inside buttons and small inline loads only. |
| **Page loader** | Where the final layout is known, a Skeleton. Where it is not (checkout preparation, access checks): the PLAYORA symbol in one rotating `--action` ring, `role="status"`, only for loads over 300 ms; it stops under reduced motion (§15.6 item 31). |
| **Route-change bar** (§15.13) | While the next page's data loads the current page stays, and a 2 px `--action` bar grows from the inline-start edge along the top of the window: nothing for the first 300 ms, then toward 90% over 6 s, where it waits. It leaves at once on arrival. `transform` only; under reduced motion it appears at its resting width. Decorative (`aria-hidden`): the h1 focus on arrival is the announcement. All three portals. |
| **PanelState** | Empty: a centred block of about 360 px, a 40 px icon, a one-line title ("No orders yet"), one sentence and one real next action; search and filters hidden until there is a record (R-017). Error: a rose icon, plain words and a secondary "Try again"; a copyable reference only when it is a real request ID. Offline and paused: a calm notice with what still works. |

### 6.7 Cards and tiles

Shared: the whole card is one link (an `<a>` on the title with a `::after` click area), one tab stop, text selectable. Hover (pointer only): **no lift and no zoom on plates**; the title draws its underline, or the border goes to `--line-control` on framed cards, `--dur-fast` (§15.6 item 32).

**One tile language (P-2).** Every product tile is a **plate** on top, then its copy (title, price, meta) under it. The plate box is `aspect-ratio: 4 / 3`, `--surface-2`, `--radius-card`, padding `--space-4`, no rim, no image. An optional region marker (flag or globe, 24 px) sits top-left; a 20 px kind glyph in `--text-subtle` sits top-right.

| Kind | Plate content | Glyph |
|---|---|---|
| **Diamonds** (amount items) | The amount in `--fs-numeral`, tabular, `--text`; "Diamonds" under it in `--fs-small` `--text-muted`. With an asset-2 picture (below) bottom-left, otherwise centred | `coins` |
| **Passes, memberships** | The item name in `--fs-h2`, 560, width 112%, at most two lines, bottom-left | `ticket` / `identification-badge` |
| **Bundles** | Like passes; when the bundle has an amount, the numeral in `--fs-h1` above the name | `package` |
| **Packages** | The 2D emblem pair (64 px each, 48 at 390) with `arrow-right` between, centred; the route ("Epic II → Mythic") under it in `--fs-h3`, width 112% | none |
| **Accounts** | The listing's own thumbnail (its first own screenshot, never the shared game art, R-070) filling the plate edge to edge, `object-fit: cover`, the Video chip as the marker. Without one, or when it fails: the rank emblem at 80 px (64 at 390) at the start and the skin count as a numeral with "skins" at the end, only when the listing publishes one (otherwise the emblem is centred) | none |
| **News without a cover** | The headline in `--fs-h3`, 600, at most four lines, bottom-left; the category word top-left in `--fs-small` `--text-muted` | `newspaper` / `books` |
| **Featured** | The plate of its underlying kind. Packages take their ranks from the offer's `rank_route`, accounts their emblem and skin count from `account_rank` and `skin_count` (AF2, build 31); when the plate cannot be built from the item, it shows the kind word ("In-game item") instead of a name plate. The copy keeps the struck price, "N remaining" and "Ends in …" (mono). No "Featured" badge; the disclaimer once, under the row (R-035) | as its kind |

- **Pictures in plates** (owner, 29 November 2026, replacing P-2's "no image" for these two kinds): a shop item with an asset-2 picture (diamond tier, weekly pass, bundle) shows it as a cut-out on the right of the plate, 62% wide, `object-fit: contain`, decorative (`alt=""`); the amount or name stays bottom-left over its edge with a soft `--surface-2` halo and stays the largest text on the card. Items without a picture keep the type-only plate. Account cards follow the Accounts row above. A failed picture drops to the type-only plate. Unavailable items dim the picture to 40%; forced colours hide it. Featured shop tiles with an amount or a picture use this plate. No rim and no hover zoom on either. Packages, news without a cover and featured accounts keep their type plates.
- **States:** loading is the 4:3 plate plus three text lines in the same grid (no shift). A missing amount falls back to the name plate; a missing emblem to the name plate with the rank name. Unavailable: plate text in `--text-subtle`, an "Unavailable" line, no jade, no hover. No plate text is ever champagne.
- **Grid:** one column at 390, two at 768, `repeat(auto-fit, minmax(17rem, 1fr))` from 1024 (at most four across), gap `--space-6`; a short row shares the width and leaves no dead column.
- **News grid** (owner, 8 December 2026, card #115; an exception to the grid above and to the 4:3 plate): one column at 390, two at 768, then 12 tracks from 1024 with cards three across (span 4), gap `--space-6`. Newest first. On the unfiltered first page the newest article, when it has a cover, is the lead: 8 tracks over two rows beside two stacked cards, its cover filling the card (shown with 3 or 5+ articles; a single article is full width, 16:9). A short last row shares its width (6-track cards), so no column is empty before the end. A cover card is its 16:10 focal crop, then the copy overlapping the cover's bottom 48 px; a card without a cover uses a 16:10 plate so titles in a row start at the same height. No hover zoom.

| Other card | Register | Content | Notes |
|---|---|---|---|
| **Games directory row** (R-037) | World | Full-width 120 px row: the 160 × 90 thumbnail (only with approved art), the name in `--fs-title`, services with counts, an "Open" arrow | Coming games: a plain text list |
| **Service row** (R-034, F-10) | World | The service's approved 4:3 picture on the same 96 × 72 `--surface-2` plate in every row (4 December 2026); a failed picture keeps its empty plate · name · one line (home and the hub share a default; the catalog's own service description replaces it on the hub) · one real figure from catalog data, hidden if absent | Whole-row link; with enlarged text the words wrap under the plate |
| **NewsCard with a cover** | World | Cover fills the card (the lead), or a 16:10 cover box (other news-grid cards); title and mono date over a bottom gradient | Words over art (D5), the only case; 4.5:1 measured per card |
| **ReviewCard** | Either | Stars (icon + "5 out of 5") · quote · "Verified buyer" · date · staff response disclosure | `article`, no heading |
| **List row** (R-016, R-076) | Ledger | The whole row is the link, no underline; title = the order or product title (16/600); second line kind · game · mono ref; status word; amount at the end in champagne mono; time at the end | Rows separated by hairlines inside one panel; hover `--surface-2`; 56 px |
| **Booster order card** (R-093) | Ledger | Title = the service name or the route ("Legend II ★3 → Mythic"); game · play mode · mono ref; status word; progress bar with "%"; next session; pay in champagne with "agreed" | One whole-card link, no inner links |
| **Ledger card** | Ledger | Optional h3 · content · optional quiet action | `--surface-1`, 1 px `--line`, `--radius-card`, 16 padding |

### 6.8 Money, counts and prices

| Case | Rendering |
|---|---|
| Single price | `USD 24.90`: `--money`, 600, tabular |
| Range | `USD 4.20 – 96.00`; never "From" |
| Discount | `<s>` old price in `--text-subtle` with hidden "was" · Badge `−20%` · new price in `--money` |
| Account price | Total incl. the 5% fee as the main figure; breakdown on detail and review: Base · PLAYORA fee (5%) · Total, label and rate from data |
| Payment breakdown (order record, review dialog) | One full-width row per line at every width (label at the start, amount at the end), `--space-2` between lines, then a rule and "Amount due" in `--fs-h3` with the amount in money style (AD1) |
| Estimate | Always the API value, labelled "Estimate"; runs on the Goal step with a 400 ms debounce and a same-height "Updating…" skeleton (R-045); shown only for a valid pair (R-044); invalid values are excluded |
| Wallet chip (R-008) | The cash balance only ("USD 65.61") in `--money`, with a small dot when spending credit is available; the split in the popover and on the wallet page |
| Credit | Customers always see `USD 0.00 credit` on the wallet; boosters only when non-zero |
| Count | `N+` only when N ≥ 10, hidden text "At least N"; loading, failed or stale render nothing; never counts of games, regions or service types |

**Money never moves.** No count-up, no fill, no fade on a figure; a changed figure updates in place. `scripts/check-scene-money.mjs` asserts this.

### 6.9 Commerce, identity and record patterns

| Pattern | Anatomy |
|---|---|
| **Rank Ladder** (R-041; D1–D3, D14–D16) | §6.11. |
| **ConsentCheckbox** | A scrollable terms box (max 240 px, `--surface-1`, 1 px `--line`) directly above · checkbox whose label includes the terms version and date · "Open full terms in a new tab". Never pre-ticked. Bound to `{price, coupon, discountToken, termsVersion}`; any change resets it and announces "Price changed. Please review and accept again." The confirm button stays enabled; pressing without consent shows the error on the checkbox and moves focus there. |
| **ListFilters** | Search + "Search" · "Filters" (sheet on phones, popover on desktop, "Apply") · applied chips (`--radius-pill`) with remove · "Clear all" · polite result count. State in the URL. Admin reports use one 12-column filter bar with the preview directly under it (R-086). |
| **DataTable** | Sticky header, `aria-sort`, row = one link + actions menu, density 52 / 40 px; below 1024, wide admin tables become a card list (title, status, total, updated; R-091); phone admin order rows in three lines (R-089). |
| **Record shell** | Breadcrumbs · header: h1 = the product title · mono ref with copy · one StatusPill · key figure (`--money`) · **next-step banner** (one sentence + one action; hidden when nobody needs to act) · "Latest update" (newest customer-visible event: From → To chips, the reason in 14 px, "By PLAYORA support · 2 h ago"; R-077) · section links with URLs · all sections stay mounted. On a completed boost the status card leads with the rank-up block (§11.2). |
| **ChatThread / Composer** | Grouped by sender and day; own messages at the end on `--surface-3`, others at the start on `--surface-1`; staff labelled "PLAYORA"; system events centred, muted, From → To. Composer grows to six lines; drafts kept per thread; "3 new messages" button instead of forced scroll; "Show earlier messages" is a quiet centred text button (R-080). |
| **ProtectedField** | `••••••••` on `--surface-sunken` + lock icon · "Reveal" shows the value in `--font-mono` with a visible countdown, hides on visibility change · "Copy". Never in logs, titles or notifications. |
| **Uploader** | Drop zone + "Choose files" (drag never required). Per file: thumbnail, name, size, progress with % text, Remove/Replace. Named required slots; during requested changes required files show **Replace**, never Remove. |
| **MediaGallery / Viewer** | Account-detail gallery (the one picture grid with a rim): thumbnails → full-screen viewer dialog with prev/next, arrow keys, zoom buttons and pinch, native video controls, "3 of 5". No auto-advance. |
| **Sign-in page** (R-010, as amended 4 December 2026, owner decision) | Below 1024 px, or at large text or zoom, the page is one card of about 400 px on `--canvas`, as before. From 1024 px (`64rem` of page width, a container query; about 1039 px windows with classic scrollbars) the page splits into halves:<br>• **The inline-start half** is the logo stage: flat `--surface-sunken`, with a 1 px `--line` hairline at the seam. It holds the inline `playora-dark.svg` wordmark, drawn as a brushed steel plate with mint-lacquered P mark and O ring (§15.11), at `clamp(320px, 36vw, 560px)`, sticky and centred below the header, `aria-hidden`. The pointer over this half moves the plate's light and tilts it by at most 8° / 5°; it is still at rest, with reduced motion and in forced colours.<br>• **The inline-end half** is the card, which hides its small mark.<br>• **The motion:** the P and the O ring assemble once when the card first appears (1.16 s, transform and opacity only, literal durations under `prefers-reduced-motion: no-preference`). It never plays during the session-check loader, never replays between steps or when the stage is shown again, and shows the still logo if the session check outlasts the 4 s no-JavaScript reveal. It is still under reduced motion, forced colours and the account's Reduce motion; "Animated scenes: Off" governs the 3D stages only.<br>• **The portals:** identical on customer, admin and pro. No game art, no WebGL and no text beside the logo.<br>The card is centred in its half and top-aligned with `padding-block-start: clamp(48px, 12vh, 120px)`, so an error grows downward. Order: wordmark (the wordmark row is hidden from 1024 px), h1, the portal label for staff, email, the terms checkbox above the primary, the primary, "Lost access to your email?". A single-field form shows its error inline only (R-011). Staff authenticator step: focus on the code input, "Verify" the only primary, "Not you? Sign out" as a link under it (R-009). |
| **Verify dialog** | Opened by `403 recent_auth_required`. "Confirm it's you"; names the protected action; Authenticator / Email code (only methods the identity has); one OTP input; on success the action retries once. |
| **MFA enrollment** (R-012) | Scan-first dialog with the backend QR, "Can't scan? Show setup key", code input; "Enable authenticator" is the full-width 48 px primary, styled disabled until six digits; "Cancel setup" a neutral text button under it. Recovery codes in a separate dialog: mono codes, Copy, Download, acknowledgement before "Done". |
| **Sell flow** (R-081) | A full page at `/sell/new` with a three-step stepper (deep-linkable), not a dialog. |

### 6.10 Iconography and real marks

- **Phosphor Icons, Regular**, one same-origin SVG sprite (`/icons.svg`, only used icons, names in `ui/icon-names.json`), `currentColor`, sizes `--icon-*`. Decorative icons `aria-hidden="true"`; lone icons get an accessible name.
- **Rank emblems** are the licensed Moonton set, exported to spec (asset 1). They are product material, not decoration.
- **No emoji as icons. No drawn imitations of real logos.** Real marks only, each with a text label: Google, USDT, BNB Smart Chain, NOWPayments.

### 6.11 The Rank Ladder (R-041)

One component (`catalog/rank-ladder.tsx`) on the configurator Goal step, reused on the Mobile Legends home tool, the package page and the boosting-list band. It is a complete 2D HTML/SVG ladder on every tier, horizontal at every width, and it **is** the picker: there are no separate rank-card grids.

- **One ladder, rank data per game** (O11, 8 December 2026): every game uses this one ladder. Each game's rank art lives in its own rank set, `catalog/rank-sets/<slug>.ts`, which only that game's card fills; the home tools read the same registry. Ranks group into tiers from the catalog labels with `rankFamilyGroups`: Roman ("Epic V") and numbered ("Gold 3") divisions become one stop with a division stepper.
- **Publisher rank art is product material** (O1(g), subject to O6): a game's own rank images are used the same way as Mobile Legends' licensed set (§6.10), 2D only, as one sheet of at most ten square cells with a byte ceiling per file. Coins (§5.6) stay Mobile Legends only.
- **Typographic stops:** a rank with no licensed art, or whose art fails to load, is its tier name (without the division) in the ladder's type, weight 600, `--text-muted` in a 1 px `--line` ring the emblem's size; never a placeholder glyph. Words break only between words (F-12), words of three letters or fewer stay with a neighbour, at most three lines. Every stop drawn together (a ladder, a sheet, a pair) shares one size, fitted to the longest name. The in-ring name is an `aria-hidden` echo of the visible caption, so it is sized by the ring, not the type scale. On a marked endpoint the mark's ring replaces the stop's own; a chosen From / To row draws it in `--line-control`.
- **Track:** at most ten stations, one per rank (a game that sells more tiers starts its catalog at the lowest tier sold, O10), as native radio groups (`fieldset` per endpoint). Emblems 56 / 72 / 80 px on desktop and 40 / 56 / 64 on tablet (D2), at least 84 px apart.
- **Editing switch** (D3): a visible two-option radiogroup above the track, **Now / Goal**. It starts on Now, switches to Goal automatically after Now is chosen and announces it. The current endpoint is never a target control (R-052).
- **Marks:** the current rank in a neutral `--line-control` ring; the goal in a 2 px `--action` ring; the climbed stretch as a solid 2 px `--action` stroke. Same-family climbs show both rings and one label ("Epic V ★0 → Epic I ★3"; D14). A stars-only Mythic climb shows a small filled bar in proportion to the stars climbed (D15).
- **Invalid goal** (R-042, R-043): the goal is kept and marked (amber 45° hatch, amber goal ring); one inline message under it ("Your goal must be above Epic V") with a one-tap fix; invalid values are excluded from the summary and estimate; Continue never advances and moves focus to the message.
- **Phone** (< 768): From / To rows that open a bottom **rank sheet**, plus a 12 px mini track. The sheet is a 5 × 2 grid with the name under each emblem where it fits; below a 490 px grid (~520 px sheet) it fills `repeat(auto-fill, minmax(5.75rem, 1fr))` with names at `--fs-micro`. As measured on build 30: 3 across through a sheet of about 411 px, 4 across from about 412 px, 5 × 2 from a sheet of about 520 px. Every name sits at least 4 px inside its own cell, except "Mythical Glory" at 0.5 px on a 522–575 px sheet (open, §15.8) (D16 as amended and clarified, F-12).
- **Read-only uses:** the boosting-list band shows all ten ranks with no endpoints selected and no default climb (R-040); the package page shows its published endpoints; the Details step shows a one-line recap ("Epic V ★0 → Mythic ★2 · Edit goal"), not the ladder (R-060).
- **Sticky:** only the estimate summary card, at ≥ 1024, `top: 88px` (R-046). On phones one 64 px bottom bar holds the estimate (champagne, tabular) and Continue from the start, with `scroll-margin-bottom` on the goal card (R-061).
- **Medallions:** on the Full tier the two endpoint stations draw coins (§5.6); otherwise 2D emblems in the same boxes.

---

## 7. Navigation and page layout conventions

### 7.1 Shells

| Shell | Structure | Register |
|---|---|---|
| **Storefront** | Skip link · Header (sticky) · Game bar (game sub-pages) · `<main id="main" data-register>` · Footer · phone bottom bar (configurator and purchase steps) · Toast region | World or Ledger per page |
| **Workspace** (customer, booster) | Header (wallet chip, bell, avatar menu) · rail 240 px at `lg+` / top tabs at `md` / bottom bar (five items, labels always shown) below 768 · `<main data-register="ledger">`, content ≤ 1120 px | Ledger |
| **Admin** | Header (module search, environment label if not production, avatar) · grouped sidebar (§6.5) collapsible to an icon rail · breadcrumbs · page header (h1 + primary action) | Ledger, `data-density="compact"` |
| **Record** | §6.9 Record shell inside a workspace or admin shell | Ledger |
| **Sign-in** | One card, no art (§6.9) | Ledger |

### 7.2 Storefront header

```
[logo] [Games ▾] [Boosting] [Shop] [Accounts] [News]          [Help] [Sign in | Wallet chip · Avatar ▾]
```

- 56 px (64 from 768), solid `--canvas`; a 1 px `--line` bottom border after 8 px of scroll. No transparency, no blur. Sticky.
- **Games** opens a menu: live games as rows with their 64 px art (owner, A-Q5) and service links, then the coming games as a plain list.
- **Service links** go straight to the live game's section while one game is live; with two or more they open "Shop for which game?". A service off for every live game is hidden.
- **On game pages** (R-038) the header keeps the logo, Games, Help and the account; the game bar carries the sections. One underline marks the current place.
- **Help** → `/contact`, in the same position on every page (WCAG 3.2.6).
- Below 1024: logo, compact wallet chip, **Menu** button → sheet with the same destinations.
- No header search until its corpus is defined (§15.2 item 7).

### 7.3 Game bar, footer, workspace navigation

- **Game bar** (56 px, sticky under the header) on `/games/:slug/*` except the hub: game name, then Boosting · Shop · Accounts · News · Reviews as tab-looking links with `aria-current`. Phones: horizontal scroll with the current link in view.
- **Footer:** Services, Help, Policies, PLAYORA; disclosures on phones. Payment marks with text. "PLAYORA team" operator label. "Support answers 24/7" as one 14 px line where the published terms say so (R-036). No social-proof numbers.
- **Customer nav:** Overview · Orders (waiting-for-you count) · Messages (unread) · Wallet · Selling. Secondary items in the avatar menu and rail foot. Display preferences, including the **Motion** setting (Follow device / Reduce motion; R-018), live in the account settings.
- **Booster nav:** Home · Orders · Calendar · Earnings · Wallet.
- **Admin groups:** §6.5. Owner-only modules are hidden, not disabled.

### 7.4 Page templates

| Template | Layout at 1440 (12 columns) | At 390 |
|---|---|---|
| **Home** (R-020, P-6; card #384) | Hero → services → How buying works → prices → sell your account → what buyers say → questions → closing band → footer, the bands alternating sunken and canvas from the first after the hero. **How buying works** holds the four steps (columns 1–6) and one Ledger panel (columns 7–12): the three published promises (full refund, account damage, disputes and appeals), each worded as its terms clause and linked to it, then the payment note. **Prices** shows the selected game's curated offers, or else up to four of its real catalog items: orderable packages while boosting is active and available shop items (spread over the shop's own order) while the shop is, shared two and two when both are open, as featured cards with their exact published prices, the first two only on phones (under 768 px); with none it is removed. **Closing band:** an h2 and the game's first open service ("Browse boosts", else the shop, accounts or news) as the primary with the next as secondary, or "See all games" when nothing is open; always canvas, with a hairline above it when the band before it is canvas too. Every game's state is said by its key in the hero (§6.5); there is no "More games coming" line (card #456). Natural section heights; nothing pinned or scroll-linked | Same order, one column |
| **Home hero** (R-032, P-1, P-4, D4–D6; card #456) | `min-block-size: calc(100svh - var(--header-h))`, **start-aligned** (`align-items: start`, so a game switch never moves the key row or the h1's first line). First the game keys (§6.5), then the selected game's stage. Row 1 is the same for every game: the h1 and the state line in columns 1–7, `max-inline-size: 14ch`. The h1 is the game's authored sentence while every service it names is active, else "{{game}} on PLAYORA."; the state line says a paused or closed state in a word and a sentence, at full contrast, never the staff reason. The tool, its composition and the aperture are the game's own (§5.5; FINAL-r2 §2.2). Mobile Legends, its stage: columns 1–7: h1 ("Rank boosts, diamonds and accounts for Mobile Legends.", `--fs-display`, `max-inline-size: 14ch`), the quiet service-link row, then "Build this climb" (primary) and "Browse packages" (link). Columns 8–12: the 480 × 480 portal (360 × 360 at 1024), centred beside the text, with the **focal pair** inside it. Each end is the ladder's endpoint mark, enlarged: a `--surface-2` disc with a 2 px ring (Now 128 px, lower at the start side, ring `--text-subtle`; Goal 160 px, upper at the end side, ring `--action`, or `--warning` when the goal is not above Now; 96 and 120 px at 1024; each 10% of the frame in from its corner), holding the emblem or coin at 80% of the disc, so it is never drawn above the sprite's own pixels and a rank change downloads nothing. The ends are joined ring to ring by a 2 px `--action` stroke cut into one piece per rank climbed (one dashed `--warning` line when invalid). No labels: the pair has no words and is `aria-hidden` (the track below speaks the state). **Preview:** resting the mouse on a stop for 80 ms, or focusing it, shows that rank in the end being edited without choosing it; the stroke turns `--line-control` and that end's ring clears, because jade means chosen. Leaving (after 120 ms), blur, a mode switch or a choice ends it. Touch has no preview. The track never changes during a preview. Row 2: the interactive ladder. No price line except the visitor's own real estimate (D5). The h1 is visible at first paint | h1 · links · From/To rows · actions, then the plate (§15.12): 144 to 188 px, centred. At 768: h1 (≤ 3 lines) then the track, with a 208 px plate at the end of the actions row |
| **Games directory** | Full-width rows (§6.7) | Same |
| **Game hub header** (P-5, R-039) | Columns 1–5: h1 (`--fs-display`), lead (`max-inline-size: 40ch`), "Save game to favorites". Columns 6–12: the 21:9 banner (about 750 × 321). Then "Choose a service" as whole-card rows; the first service row starts above y = 900 | Banner full width, then the h1 (`--fs-h1`) and lead. Without approved art: no banner, the h1 alone |
| **Boosting list** (R-040) | A full-width "Custom boost" band with the read-only ladder and "Build a custom boost", then package tiles (3 across from 1024, 2 at 768–1023) | One column |
| **Configurator** (R-062) | Goal step: the ladder and every field the estimate needs; sticky estimate card at the end. Details step: the one-line recap, then the remaining fields (one combined "Where you play" question, D13) | Ladder rows + 64 px bottom bar |
| **Product list** | h1 · ListFilters · tile grid (§6.7) · Load more | One column |
| **Product detail** | Media or ladder (7) · sticky buy panel (5). Package: one visual at the top (R-063, R-064). Shop item: the amount, with an item render beside it only where supplied (R-066) | One column |
| **Purchase review** | Dialog 760 px | Full-page step |
| **Reading** | 68ch body; policies add a sticky contents column. How it works opens with the four-step track, then Paying, Safety and Refunds as two-column rows with 1 px rules (R-074) | 68ch; "Contents" disclosure |
| **Workspace page** | Rail + 64 px page header + Ledger sections, ≤ 1120 px. Overview at ≥ 1200: main 8/12 + rail 4/12 with only the blocks that have content (R-075) | Bottom bar + h1 + stacked sections |
| **Booster Today** (R-094) | "Needs you" and assigned work (two thirds) · next session and pay (one third) | Stacked |
| **Admin overview** (R-083) | One row of four whole-tile KPIs with an age line, then the lists | Stacked |
| **Admin editors** (R-088) | Form + preview | **Read-only below 768:** a record summary and a full notice card ("Editing needs a larger screen. Open on a computer."), no edit inputs, "Edit" becomes "View" |

Every page: skip link, one h1 focused on route change, landmarks (`header`, labelled `nav`s, one `main`, `footer`).

### 7.5 Phone bottom bar

On the configurator and purchase steps below 768: one 64 px bar, present from the start, with the estimate or price (`--money`) and the step's primary. Height `--actionbar-h`; the page reserves it in `padding-bottom` and `scroll-padding-bottom`; it sits above `env(safe-area-inset-bottom)` and hides while the on-screen keyboard is open. It is the only sticky element on phones.

---

## 8. Forms, buttons, cards, tables, dialogs and feedback — behaviour rules

### 8.1 Forms

- Validate **on blur and on submit**, never per keystroke (format masks validate 600 ms after typing stops).
- On a failed submit, focus the first wrong field with one message per field; a compact count summary ("4 fields need an answer") appears only with four or more failures (R-081). Single-field forms show the inline error only (R-011).
- Errors say what happened and how to fix it.
- Group with `fieldset`/`legend`; labels always visible; placeholders are examples only.
- Redundant entry (3.3.7): MLBB ID, Zone ID, recipient and contact details are prefilled from the last order and stay editable.
- Drafts survive polling, navigation and step-up verification. Leave guards are one dialog.
- Prefer enabled buttons that explain errors (§6.1).

### 8.2 Tables

Rows are links; numeric columns end-aligned and tabular; money in `--money` with a sign and word ("Credit" / "Debit"); empty, loading and error from PanelState; people shown by display name, never UUID prefixes (R-090); a table wider than the screen scrolls inside a labelled region (the only allowed horizontal scroll) or becomes a card list below 1024.

### 8.3 Dialogs

Use a dialog for short, focused tasks (review, confirm, verify, in-chat form, top-up, withdraw). Use a **full page** for multi-minute tasks with uploads or long input (`/sell/new`). Confirmations name the effect and the amount.

### 8.4 Purchase vocabulary (one label per step)

| Step | Button |
|---|---|
| Home hero | "Build this climb" (Mobile Legends); "Build this boost" (every other game's tool, and its disabled button when nothing of the game is open) |
| Home hero, boosting paused or off | The first active of shop, accounts, news, after the greyed tool: "Open the shop", "Browse accounts" or "Read the news" |
| Choose → Details | "Continue" |
| Details → Review | "Review order" |
| Review (all products) | "Continue to payment" |
| Custom boost review | "Request a quote" |
| Payment | "Pay USD 24.90" or "Top up USD 4.90" |
| Quote / sale offer | "Accept quote" / "Accept offer" |
| Top-up / withdraw | "Continue to NOWPayments" / "Withdraw USD 40.00" |

Star counts in recaps use the rank format "Epic II ★1 → Mythic ★1"; where stars stay in words, plurals use `Intl.PluralRules` (R-065).

### 8.5 State catalogue

| State | Treatment |
|---|---|
| Loading (page) | SSR first; client regions show Skeletons at the final size; nothing under 300 ms |
| Loading (action) | Button busy with a stable label; double submit blocked |
| Empty | Small PanelState; the homepage removes empty sections |
| Error (region / form / page) | PanelState + Try again / inline / error page with one next action |
| Success | Inline confirmation in place; toast only for background actions; **payment success is a page state** |
| Unavailable | Muted tile, "Unavailable" or "Coming later", not a link |
| Paused | A calm notice with what still works; never simulated |
| Changed underneath | Inline notice + consent reset, announced politely |
| Waiting on someone | Status word + one-line next step |

---

## 9. Accessibility and contrast rules (WCAG 2.2 AA — acceptance criteria)

| Criterion | Rule in this system |
|---|---|
| 1.1.1 | `alt=""` on the portal, the banner and plate glyphs next to visible titles; descriptive alt on seller screenshots; icon naming (§6.10) |
| 1.3.1 | Real headings, lists, tables, fieldsets; status in text |
| 1.4.1 | A word with every status, selection and error |
| 1.4.3 / 1.4.11 | Only pairs from §3.4; control boundaries use `--line-control` |
| 1.4.4 / 1.4.10 | Usable at 200% zoom and 320 px with no horizontal scroll (table regions excepted) |
| 1.4.12 | No fixed-height text containers (use `min-block-size`) |
| 1.4.13 | Tooltips dismissible, hoverable, persistent |
| 2.1.1 / 2.1.2 | Everything by keyboard, including the ladder (native radios); dialogs trap and release |
| 2.2.2 | Anything moving longer than 5 s has a visible Pause. Nothing shipped moves that long |
| 2.4.1 | Skip link to the single `<main id="main">` |
| 2.4.3 | DOM order = visual order; route change focuses the h1 |
| 2.4.7 / 2.4.11 | Focus ring never removed; scroll padding and margins clear the header, game bar and bottom bar; the last phone tab's ring is not clipped |
| 2.5.7 | No drag-only actions; the ladder has no drag at all |
| 2.5.8 | Targets per §4.5 |
| 3.2.6 | Help in the same header and footer position everywhere |
| 3.3.1 / 3.3.3 | Specific inline errors with the fix |
| 3.3.4 | Review step before every payment and withdrawal; confirmations name the amount |
| 3.3.7 | Prefill from the last order |
| 3.3.8 | Passwordless; OTP paste and autofill allowed; Google option |
| 4.1.3 | One polite + one assertive region; complete phrases ("Goal: Mythic. Editing switched to Goal.") |

Still to do before launch: VoiceOver (Safari/iOS) and NVDA (Firefox), real devices including WebKit. The review measured headless Chromium and emulation only.

---

## 10. Motion

### 10.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | **The redesign's one curve** (interface I-3): ladder fill, value changes, the stroke redraw, the Paid fill |
| `--dur-hover` | 140 ms | Hover |
| `--dur-value` | 320 ms | A value change: the ladder stroke and marks, the Paid step fill |
| `--dur-fill` | 600 ms | The ladder's one first-view fill; the completed-boost fill |
| `--dur-instant` | 90 ms | Press feedback, checkbox tick |
| `--dur-fast` | 140 ms | Colour and border changes, tooltip |
| `--dur-base` | 200 ms | Menus, popovers, disclosure, image fade-in |
| `--dur-slow` | 280 ms | Dialog and sheet entry |
| `--dur-world` | 420 ms | Kept for existing consumers; no new use |
| `--ease-standard` / `--ease-enter` / `--ease-exit` / `--ease-linear` | as in `tokens.css` | Older consumers; `--ease-linear` for spinners only |

The earlier duration tokens stay until their consumers migrate to the three I-3 durations.

### 10.2 Rules

1. Animate **`transform` and `opacity` only** (colour and border transitions allowed for hover). No layout shift: CLS 0 on cold loads is the target and the review's measure.
2. **Motion explains a change.** No ambient loops anywhere, no attention pulses, shimmer, scroll-reveal, parallax, scroll-linked or pinned content, motion of text, entrance on hero text, or tilt of cards and UI. Two objects tilt: the sign-in logo (§15.11) and the homepage plate (§15.12). Each game hero may also have its own value motion and pointer reaction (§15.15), listed per game in §10.3.
3. Interruptible: a new state cancels the old animation and sets the final state explicitly; correctness never depends on `animationend`.
4. **Reduced motion: one mechanism** in the tokens layer. `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduce"]` (the SSR default until hydration, and the account's **Reduce motion** setting) set every duration to `0.01ms`; final states show at once; nothing stays hidden. The setting can only reduce motion, never add it to a device that asks for less. The same signal keeps the 2D emblems in place of coins.
5. **Played once:** a first-view motion is marked played only after its region has been at least 50% visible for its full duration (R-078); a reload shows the final state.
6. **Nothing moves near money.** No motion in review, consent, payment or wallet, and none on any price figure.
7. **World of Warcraft's pointer reaction** (card #465, §15.15): a mouse or pen resting 80 ms on an unchosen activity card turns the homepage panorama 40% of the way toward that card's stop over `--dur-fill`; leaving for 120 ms returns it. Touch is ignored, the cards themselves never move, and it shares the flight path's limits (§10.3).
8. **League of Legends pointer motion** (§15.15, card #462): with a mouse or pen over the ranked column, the row under the pointer lights its tier emblem; on the Goal side with Now set, a neutral 2 px `--line-control` draft line runs in the stroke gutter from the Now row up to that row and lights every emblem on the way (opacity only, `--dur-hover`, `--ease-out`). No tilt, nothing on touch, nothing in a greyed tool; under reduced motion the states appear without a transition. Its one entrance, the ascent wave (§10.3), is a narrow exception to rule 2 that the owner approved at this card's preview (11 December 2026: "Approve all five as recommended"), as §15.15 requires of each game's motion: opacity and transform only, once per page load and only where the row emblems show (from 1280 px), under 1 s, never on text, nothing under reduced motion or in a greyed tool. The reason: it shows once that the column reads upward from Iron, the direction every climb takes.
9. **VALORANT's band pan** (card #463, §15.15): the homepage band picture pans flat, with no tilt, under a mouse (§10.3).
10. **Wild Rift's thumb climb** (§15.15, card #464; owner, 11 December 2026: the cards "can have motion and mouse reaction, but it can be different", decided by a designer). Two narrow exceptions. (1) **To "no parallax":** when the aperture's picture is taller than its 9:16 window, a mouse or pen over a tier tile moves it to that tier's height over `--dur-fill`, `--ease-out`, and leaving the tiles returns it to the chosen tier, so the visitor sees where a rank would take them before choosing. Only the picture moves, only vertically, and nothing tilts; touch, keyboard focus, a pointer over the aperture and the greyed tool preview nothing. (2) **To rule 1:** this camera animates `object-position`, not `transform`, because a 9:16 picture then fills its window and never moves without any gate, and the server's rest crop (the bottom) is the same as the hydrated one, so nothing jumps; the cost is one repaint of a 310 × 551 picture for 600 ms.

### 10.3 Standard interactions

| Interaction | Behaviour |
|---|---|
| Button hover / press | Background to the hover token (`--dur-fast`) / `scale(.98)` (`--dur-instant`) |
| Card and tile hover | Title underline or `--line-control` border, `--dur-fast`; no lift, no zoom |
| Text link hover | Underline draws, `--dur-fast` |
| Dialog / sheet entry | From `opacity: 0; translate: 0 12px` / `translate: 0 100%`, `--dur-slow`, `--ease-enter` |
| Popover / menu entry | From `opacity: 0; scale: .97`, `--dur-base` |
| Disclosure | Height via `interpolate-size` where supported, else instant |
| **Ladder first view** | The climbed stretch fills once over `--dur-fill`, `--ease-out` |
| **Ladder value change** | Marks and stroke move over `--dur-value`, `--ease-out`. The hero pair changes in the same frame as the track; on a valid climb its stroke redraws from the current end over `--dur-value`, `--ease-out` (P-1, card #460). On a preview or a change the coin turns (Full tier) or the 2D emblem fades in on the same element (opacity 0 to 1, scale 0.92 to 1, `--dur-hover`, `--ease-out`; nothing under reduced motion) |
| **Paid step** (R-079) | The "Paid" segment of the step track fills over 320 ms once, for every order kind; the amount is static; the check appears with no motion of its own (D8) |
| **Completed boost** (R-079, P-3, D9, D17) | §11.2 |
| Shop and account completion | A plain status change with a still check (D9) |
| **Home plate** (§15.12) | Leans toward a mouse over the plate (at most 3° and 2.4° from rest) over `--dur-value`; returns to rest over `--dur-fill`; one 4.2 s breath on load; on a chosen rank a 180 ms nod and, when the climb is valid, one 700 ms band of light. Nothing under reduced motion |
| **Home game tools** (card #456) | A key press swaps the stage instantly: no cross-fade, because aperture shapes differ. Each game's value motion and pointer reaction are listed in its own row below (§15.15). A greyed tool never moves. Nothing under reduced motion |
| **Home game tools: Dota 2** (card #461, §15.15) | "The Ascent": the 4:5 picture is shown at `scale: 1.16` and rests at `translate: 0 -7%`, the foot of the climb; the highest chosen medal (Now or Goal; Herald 0 … Immortal 7) raises it 2% a medal, up to +7%, over `--dur-fill`, `--ease-out`; a mouse or pen resting on a choosable medal previews that height over `--dur-value` after 80 ms, and leaving the board returns it; vertical only, set by CSS `:has()`, no rotation, loop or idle. The star row fades in over `--dur-value` when a medal is chosen; a chosen star's fill grows in over `--dur-value`, 40 ms after the one before (capped at 160 ms), and stars clear at once |
| **Home game tools: World of Warcraft** (card #465, §15.15) | "The flight path": its own 3.5:1 homepage panorama in the 21:9 aperture slides sideways to the chosen card's stop over `--dur-fill`, `--ease-out`, and settles once from scale 1.06 over 1.8 s on load (§10.2 rule 7 for its pointer reaction). That panorama mirrors in RTL, with its direction, because its prompt was written for it (no text, letters, emblems or characters). Only from 1024; still under "Animated scenes: Off" too; no loop, so no Pause. A greyed tool never moves. Nothing under reduced motion |
| **Home game tools: League of Legends** (card #462, §15.15) | Riot's tier emblems sit at the start of each ranked-column row from 1280 px (narrower, the row keeps only its 44 px cells), at .55 until the climb crosses or marks their row. First view, once per page load, from 1280 px: the emblems light in turn from Iron up (opacity 1 and 3 px up at 35%, then back; `--dur-value`, `--ease-out`, 45 ms apart, about 0.73 s). A valid climb: the vertical stroke redraws over `--dur-value`, and each crossed tier's emblem lights with its stroke piece (opacity .55 to 1, scale .9 to 1, `--dur-value`); on a phone the readout's Goal emblem uses the 2D-emblem change above, and a chosen Now emblem carries a 1 px `--line-control` ring (§6.11). Nothing in a greyed tool, nothing under reduced motion. Greyed, the phone readout shows the ladder's lowest and highest tier, still, as decoration, not a chosen climb (card #548) |
| **Home game tools: VALORANT** (card #463, §15.15) | Beside its value motion, the owner's 11 December decision (§15.15) allows this band's pointer and climb motion. Hold: a mouse or pen over the 3:1 band pans its picture sideways, at most ±1% of the band's width, over `--dur-value`, `--ease-out`, and it returns to centre when the pointer leaves; touch does nothing. The picture rests at `scale: 1.03`, so the pan never shows an edge. Step: a newly chosen rank's emblem fades in over `--dur-value` from 8 px toward the inline start; a typographic stop only fades. Close in: a valid climb scales the picture to 1.05 over `--dur-fill`, around its focal point. No motion on load, nothing loops, everything is still within 600 ms of the last input. Nothing in a greyed tool, under reduced motion or in forced colours. Greyed, the badges show the ladder's lowest and highest rank, still, as decoration, not a chosen climb (card #548) |
| **Home game tools: Wild Rift** (card #464, §15.15) | Sideways for the thumb, vertically for the climb; nothing moves at rest. The Now/Goal selection fill slides over `--dur-value`. A tier picked by a press carries its emblem into its segment over `--dur-value`; a key pick swaps it in place. Newly earned marks fill in reading order, 40 ms apart. A picture taller than the 9:16 window pans up with the chosen tier over `--dur-fill` (by `object-position`, §10.2), while the frame and rim stay still; a 9:16 picture never moves. Nothing moves under reduced motion, the account's Reduce motion, a stored "Animated scenes: Off" or in the greyed tool |
| Page navigation | None |

---

## 11. 3D visual principles and performance constraints

### 11.1 Principles

- **3D only where it is the product:** the rank medallion coins (§5.6). No scenes, stages, posters, story, portal stage, item stage, terrain, particles or effects. The retired scene modules stay on disk, unimported, until the owner approves deleting them.
- **The coin shows the state the HTML states.** It mirrors the rank the ladder or the order already shows; it never holds a price, decision or order state.
- **Still is the finished state.** A coin renders, settles and stops. The 2D emblem is the complete experience on every other tier.
- **Progressive enhancement:** Static, Light and Full tiers; coins on Full only; one renderer per document; demand rendering.

### 11.2 The moments

| Moment | Where | Spec |
|---|---|---|
| **Hero pair** (P-1) | Home, ≥ 1024 | Two coins in the focal pair, each 80% of its disc (102 / 128 px; 77 / 96 at 1024); the track's endpoints are then 2D. A coin never waits for a 320 px face: the sheet cell draws at once. No entrance motion |
| **Ladder endpoints** | Configurator, package page | Two coins at the D2 endpoint sizes |
| **Rank-up** (P-3, R-079) | `/orders/:id` of a **completed boost** that passes the moment eligibility and refund gates (D9, D17) | The status card leads with the goal emblem in a 160 px box with a 2 px `--action` ring (120 at 768, 96 at 390), then the target rank as data ("Mythic ★0") in `--fs-h1` width 112% (`--fs-h2` below 1024), "Your order is finished." in `--fs-lead`, the proof line, the ladder and the step track. On the first view at Full tier, the coin turns once from the starting rank's face to the goal's (≤ 360 ms, `--ease-out`, the face swaps at half turn) while the ladder fills over 600 ms; the check appears at 600 ms; everything is still by 600 ms. Every later view, other tiers and reduced motion: the 2D emblem, ladder full. Three.js loads only when the moment will play. The card holds no amount. The block's space is reserved from first paint while the refund and case reads run; an ineligible order removes it (a known small shift on slow networks, §15.8) |

### 11.3 Budgets and performance rules

The byte limits are enforced by the scripts; every limit is frozen; raising one needs an owner decision (OA-3).

| Item | Limit |
|---|---|
| Three.js code for the coins | ≤ 130 KB gz, lazily loaded, never before LCP (R-018) |
| Emblem faces | ≤ 60 KB each, ≤ 600 KB total; first view ≤ 130 KB (D10) |
| Home route JS / home CSS / root CSS | 12 KiB gz / 8 KiB gz / 9 KiB gz (D7) |
| Home game tools (card #456) | Each `tool-<slug>-*.js` 4 KiB gz, each `tool-*.css` 2 KiB gz, with per-file overrides in `check-home-budget.mjs`; the shared sheet takes nothing |
| Portal plate (`mlbb-climb`) | 960² ≤ 180 KB, 480² ≤ 90 KB (the existing hero-artwork ceilings in `check-home-budget.mjs`) |
| Phone LCP | Within build 26 + 10% on every measured route (the review's baseline; measured by the §4 measurement step, not enforced by a script) |
| Web vitals | LCP ≤ 2.5 s (mid-range phone), CLS 0 target and < 0.1 limit, INP ≤ 200 ms (targets, measured, not script-enforced) |

Checks: `check-home-budget.mjs`, `check-experience-budget.mjs`, `check-scene-budget.mjs --boundary` (no 3D in admin or booster), `check-scene-lifecycle.mjs` and `check-scene-money.mjs` (no motion on any price or amount). Localhost and emulated figures are never presented as phone or field performance.

CSP: no inline styles in SSR (dynamic values through CSSOM `setProperty` after hydration or generated classes), no font, script or style CDNs, scripts by nonce only; no workers, WASM or blob URLs for 3D.

---

## 12. Responsive adaptations

| Element | xs–sm (< 768) | md (768–1023) | lg–xl (≥ 1024) |
|---|---|---|---|
| Header | Logo · compact wallet chip · Menu sheet | Same + Help | Full links |
| Home hero | h1 · links · From/To rows · actions · plate | h1 (≤ 3 lines) · links · track · actions with the plate beside them | Text 7 cols · portal + focal pair 5 cols · track in row 2 |
| Game hub header | Banner full width, then h1 | Banner full width, then h1 | h1 5 cols · banner 7 cols |
| Rank Ladder | From/To rows, rank sheet, 12 px mini track | Horizontal track, 40 / 56 / 64 px | Horizontal track, 56 / 72 / 80 px |
| Rank sheet | 3 across through a ~411 px sheet, then 4 across; 5 × 2 from a ~520 px sheet | 5 × 2 | — |
| Sticky elements | The 64 px bottom bar only | None | The estimate card only (`top: 88px`) |
| Game bar | Scrollable links | All visible | All visible |
| Tile grids | 1 column | 2 columns | auto-fit, ≥ 17rem, ≤ 4 across |
| Product detail | Single column + bottom bar | Single column | Media 7 · sticky buy panel 5 |
| Purchase review | Full page | Dialog 760 | Dialog 760 |
| Filters | Bottom sheet | End sheet | Popover |
| Workspace nav | Bottom bar (5) | Top tabs | Rail |
| Admin | Read-only views (R-088); lists in three-line rows | Card lists for wide tables; collapsed rail with "9+" counts | Full sidebar and tables from 1024 |
| Dialogs | Full-height sheets (< 480) | Centred | Centred |
| World bands | 48 px padding | 64 px | 96 px |
| Home sections | Hero `min-block-size` as §7.4; others natural height | Same | Same |

Also: `touch-action: manipulation` on controls; hover never carries information; the bottom bar hides with the keyboard.

---

## 13. Anti-patterns and prohibited inconsistencies

### 13.1 Never

- Generated scenery, fantasy paintings, characters or backdrops (the homepage portal's owner-supplied picture excepted, §15.10); game art outside the homepage portal and the hub banner (thumbnails on `/games` rows and in the Games menu excepted); pictures on tiles other than the two exceptions in §6.7 (owner, 29 November 2026); the "P" logo as a card stand-in (R-066).
- A jade rim on any picture other than the two portals and the account-detail gallery (R-002).
- Glass panels, `backdrop-filter` blur; translucent overlays or scrims over art, except the NewsCard overlay; scrims behind the hero h1.
- Jade headline or status text; jade "done" marks; champagne buttons, notices, borders, plates or decoration; violet or lavender in PLAYORA's own UI; neon, HUD, terminal or glitch styling.
- Uppercase letter-spaced kickers or labels; `text-transform: uppercase`; soft hyphens in rank names.
- Several status pills in one row; a pill outside the order-record header (R-004).
- Ambient loops, scroll-linked or pinned content, scroll-reveal, parallax (a game hero's own motion, §15.15, excepted), motion of text, entrance on hero text, tilt of cards or UI (the sign-in logo, §15.11, and the homepage plate, §15.12, excepted), lift or zoom on hover, carousels, auto-advancing galleries, captions under pictures, shimmer skeletons, attention pulses, confetti, flashing.
- Any 3D other than the medallion coins; any 3D in the admin or booster apps.
- Gradients on UI surfaces or buttons (the NewsCard overlay, the portal scrim and the homepage plate's lights, §15.12, excepted).
- More than one shadow value (the homepage plate's ground and disc shadows excepted, §15.12); shadows on cards; a card inside a card.
- Pill-shaped buttons; a radius above 16 px except the 28 px homepage portal.
- "From" before a price range; a count below 10; counts of games, regions or service types; invented figures, reviews, guarantees or delivery promises; any amount, state or promise not taken from application data.
- Motion on money.
- A consent checkbox that is pre-ticked, hidden in a disclosure, or survives a price or terms change; a disabled confirm button used to signal missing consent.
- Field errors in toasts; payment success only as a toast; full-page spinners; refresh buttons on customer pages.
- Six-box OTP inputs; blocked paste; placeholder-as-label; validation on every keystroke.
- Colour as the only signal; hover as the only signal; drag-only actions; removed focus outlines.
- Fixed-height text containers; `100vh`; horizontal page scroll (except table regions).
- Emoji as icons; drawn imitations of real logos.
- Supplier names, sourcing or markup in customer views.

### 13.2 Enforced by lint (stylelint + ESLint)

| Rule | Where |
|---|---|
| `color-no-hex`, `color-named: never` | Everywhere except `ui/tokens.css` |
| `declaration-no-important` | Everywhere except `overrides` and `forced-colors` blocks |
| Allowed values only for `font-size`, `border-radius`, `z-index`, `transition-duration`, media-query widths | Tokens only; media widths 480/768/1024/1280 |
| `selector-max-specificity: 0,3,0`; no element selectors outside `base` | All layers (older rules carry a reasoned `stylelint-disable` until flattened) |
| Ban `text-transform: uppercase` | All layers |
| Ban `style={{…}}`, raw `showModal()`, raw `<details>`, argument-less `toLocale*()` | TSX |
| `react-router` imports only in `portal-router.tsx` | TSX |

### 13.3 Consistency checks for the design gate

- Every money figure is champagne + tabular; nothing else is champagne; no money moves.
- Every jade element is an action, a link or a selection; no status is jade.
- One primary button per region; labels match §8.4.
- Statuses follow §3.6: a word and one dot, a pill only in the record header.
- Spacing comes from §4.1; World pages alternate bands from §4.2.
- Every tile is a plate (§6.7); no tile carries a picture.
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
| `legacy` | Pre-redesign CSS still in use, below every redesign layer, so a redesign rule always wins without specificity fights |
| `primitives` | One file per primitive |
| `patterns` | One file per pattern |
| `features` | Feature CSS, semantic tokens only |
| `overrides` | Utilities (`.visually-hidden`, `.wrap`); the only `!important` |

Homepage tools (card #456): each game's tool is `home/tools/tool-<slug>.tsx`, found by a lazy `import.meta.glob` in `home/slot.tsx` (no registry to edit), built as its own `tool-<slug>-*` chunk, never `home-*`. The selected tool is filled on the server before rendering; others load when their key is pressed. Per-game data lives in `home/stages/<slug>.ts`. Tools render fields through `home/field-renderer.tsx` (never `DynamicForm`) and hand off `{ service, answers }`, which `catalog/climb-choice.ts` validates against the release.

Markup hooks: `<main data-register="world|ledger">`, `<body data-portal="customer|booster|admin">` (portal identity by name, never colour), `data-density="compact|comfortable"`, `html[data-motion="reduce"]`.

Key files: `ui/tokens.css`, `ui/type-scale.css`, `ui/tile-plate.css`, `catalog/rank-ladder.tsx`/`.css`, `home/tools/tool-mobile-legends.tsx`, `home/portal.tsx`, `catalog/game-shell.tsx`/`.css`, `catalog/medallion-*.ts(x)`, `orders/rank-up.tsx`, `orders/moment-slot.tsx`, `ui/reduced-motion.ts`.

---

## 15. Design decisions

Earlier decisions keep their numbers because source comments cite them. A decision that the review changed says so.

### 15.1 Approved by the owner (12 November 2026)

| # | Decision | Rule now in force |
|---|---|---|
| 1 | Featured offer treatment | Champagne only on the price; "N remaining" and "Ends in …" as metadata. **Changed:** no "Featured" badge and no rim; featured tiles use their kind's plate (R-035, P-2). |
| 2 | Rank path stroke | Solid `--action`, never a gradient. **Changed:** drawn on the 2D Rank Ladder (§6.11), not a rank stage. |
| 3 | Homepage sections | Hero only takes `min-block-size` (now `calc(100svh - var(--header-h))`, P-1); other sections natural height in World bands. |
| 4 | Geist Mono coverage | The hex/digit subset by default; the printable-ASCII file only when a protected value or recovery code needs it. Unchanged. |
| 6 | Light mode | Dark only, plus forced colours and print. Unchanged. |

### 15.2 Still open

| # | Decision | Rule applied until answered |
|---|---|---|
| 5 | World depth source asset | **Closed by retirement:** no depth effect ships. The MLBB depth map stays preview-only (D-3D-1) and no build publishes it. |
| 7 | Header search | No header search until its corpus is defined. |
| 8 | Placeholder game pages indexing | Unchanged (published, indexed). |
| 9 | Final copy | Working copy as shipped; amounts, states and promises always from real data. Owner copy review still due. |
| 12 | Home hero proportions | **Closed by P-1:** text 7 columns, portal and pair 5. |

### 15.3 Owner instruction: the design decides (12 November 2026)

The owner replied: "do exactly whatever the design saying, dont care about my earlier talks, i want to let the design complete as it decides then at the end i decide all". For the redesign this file prevails over earlier owner design instructions that conflict with it (`AGENTS.md`, REDESIGN238). The audit §5 invariants and the business, financial, security and privacy rules still apply.

| # | Earlier instruction | Rule now in force |
|---|---|---|
| 10 | CHECKOUT178 and ACCOUNTS166 put consented terms in closed disclosures | §6.9 ConsentCheckbox: a scrollable terms box above the checkbox; never in a disclosure |
| 11 | The 12 November multi-game homepage | The h1 names the live game; one "More games coming" line from catalog data (D9) |

### 15.4 Owner instruction: the Three.js experience (13 November 2026) — superseded

The 13 November instruction asked for a much richer Three.js experience, and the THREEJS240–242 work built it: a scroll story, portal stages, item and moment scenes, posters and generated pictures. The 15 November review (owner questions 1 and 2, R-018 to R-031) found that the story and paintings carried no product information and hurt speed and clarity. The owner then accepted the review's direction:
- **R-018:** remove the story, portal, item and moment scenes and every poster.
- **R-020:** a ladder-led homepage with natural section heights.
- **Asset requests 4 and 8:** an intro clip and a scroll video, both declined.
- **OA-2:** keep only the medallion coins ("Ship 3D coins").

Items 13–22 of the old table are therefore superseded by §5.6 and §11. Still in force from them: dark only; jade for action and selection, champagne for money and never in 3D; no violet; no glass or words on art (D5 excepted); no carousels, card tilt, text motion, scroll-reveal, shimmer or confetti; no motion near money; staff panels free of 3D code (invariant 21). The full text is in the retired copy of this file.

### 15.5 Approved after the independent design review (14 November 2026)

| # | Decision | Rule now in force |
|---|---|---|
| 23 | Home story chapter height | **Superseded:** the story is removed (R-020). |
| 24 | Font name and axes | Playora Sans, `wght` 400–600, `wdth` 100–118 (§2.1). In force. |
| 25 | Selection colour | `--selection` → `--green-600` (§3.3). In force. |
| 26 | Failure mark | **Changed:** failed pictures keep their `--surface-2` box with no mark (§5.5); tiles never use the "P" logo (R-066). The P symbol remains the subject of error pages and the page loader. |
| 27 | Climb text column | **Superseded** by the Rank Ladder (§6.11). |
| 28 | Rank stage composition | **Superseded** by the Rank Ladder (§6.11). |

### 15.6 Approved after the unslop review (14 November 2026)

| # | Decision | Rule now in force |
|---|---|---|
| 29 | "How buying works" | The purchase stepper's node track (§6.5). In force. |
| 30 | Home story close | **Superseded:** the story is removed; the home order is §7.4. |
| 31 | Page loader | Skeletons where the layout is known; the single-ring loader elsewhere (§6.6). In force. |
| 32 | Card hover | No lift on any card; underline or border. **Changed:** no art zoom either, including on the shop and account plate pictures (§6.7). |

### 15.7 Owner decision: one build (15 November 2026)

| # | Decision | Rule now in force |
|---|---|---|
| 33 | One storefront build | Still one build for every visitor; the tier decides only coin or 2D emblem (§5.6). The scenes and posters it shipped are retired (R-018). |
| 34 | MLBB depth map | Preview-only; no build publishes it. In force. |

### 15.8 The 15–27 November design review

The rebuild under `docs/redesign/review-2026-11-15/implementation-plan.md` ran 27 review rounds with five, later seven, independent reviewers and two implementers, and ended with every one of them agreeing on build 30 (27 November 2026). The owner's decisions in that review:

| # | Decision | Owner's answer | Where it applies |
|---|---|---|---|
| D1 | Continue while the climb isn't valid | Greyed out but works | §6.1 |
| D2 | Emblem sizes on the picker | 56 / 72 / 80 desktop, 40 / 56 / 64 tablet, ≥ 84 px apart | §6.11 |
| D3 | Switch label | Now / Goal | §6.11 |
| D4 | Service links in the home hero | A quiet text row; kept at ≥ 1024 (design-pro P-2, "Keep the links") | §7.4 |
| D5 | Price fallback in the home hero | No price line; only the visitor's own estimate | §7.4 |
| D6 | Homepage headline | "Rank boosts, diamonds and accounts for Mobile Legends." | §7.4 |
| D7 | Commissioned product pictures | Allowed, each approved by the owner | §5.5 |
| D8 | Check mark after a step fill | Just appears | §10.3 |
| D9 | Shop and account completion | Plain status change with a still check; only boosts get the completion moment | §10.3, §11.2 |
| D10 | 3D emblem limits | 60 KB each, 600 KB total, first view ≤ 130 KB | §11.3 |
| D13 | "Where you play" | One combined question, servers grouped by region, plus "Other / not listed" | §7.4 |
| D14 | Same-family climb | Two rings plus one line | §6.11 |
| D15 | Stars-only Mythic climb | A small filled bar | §6.11 |
| D16 | Phone rank sheet | 5 × 2 grid; **amended 27 November** "3 across on phones" below a ~490 px sheet; **clarified** "4 across is fine there" on larger phones | §6.11, §12 |
| D17 | One-rank completion fill | Keep as is | §11.2 |
| F-12 | Rank names | "No split": no soft hyphen; "Grandmaster" whole, smaller where needed | §2.3 |
| OA-1 | Check scripts | Retargeted to the shipped design; every numeric limit unchanged | §11.3 |
| OA-2 | 3D medallions | "Ship 3D coins": procedural coins, Full tier only | §5.6 |
| OA-3 | Budget increases | Not granted; any increase needs a new owner decision | §11.3 |
| Assets | 1 emblems (licensed, re-exported) · 3 game thumbnail and 3b emblem-free plate · 7 Accounts service picture · 8 share image: approved. 2 item pictures: approved, narrowed to item pages by P-2 ("Yes, text plates"), then returned to shop card plates (owner, 29 November 2026). 4 intro clip, 5 glTF coins, 6 HDR, 8-video: declined or not needed. A-Q5: keep 64 px art in the Games menu | §5.5 |
| P-1 to P-6 | The art director's proposals: the ladder as the hero; one typographic tile language; the rank-up moment; one portal on the homepage; a 21:9 hub banner; section rhythm. Adopted 26 November | §4.2, §5.5, §6.7, §7.4, §11.2 |
| Rewrite | design-pro P-1: rewrite this file to the shipped system after agreement ("Yes, rewrite it") | This file |

**Open after the review** (not blocking; recorded in the final report):
- **Rank-up shift on slow networks:** on a refunded or disputed completed boost, the space reserved for the rank-up block is removed after the clearance reads land. On slow networks that is likely after first paint, so the page shifts once (about 0.087 at 390). Closing it needs a layout ruling: an overlay, or a reserved area that never empties.
- **Admin rail counts:** the "9+" cap on the collapsed admin rail is a product call.
- **Backend item:** done in build 31: featured offers carry optional `rank_route`, `account_rank` and `skin_count`. Shop amounts are still read from the title, because no structured amount exists (a catalog decision).
- **Not built yet:** the 80 px ladder object on package pages (F-04); the portal's no-climb variant (P-4).
- **Rank sheet fit:** uneven wrapping of the "Mythical" names at 320; "Mythical Glory" 0.5 px from its border on a 522–575 px sheet.
- **Not tested:** no physical device, Safari or screen-reader pass.

### 15.9 Owner decision: the split sign-in page (4 December 2026)

The owner asked: "for the sign-in page i want to make it better, current sign in modal is ok, but i want those kinds of sign in pages that in the half of the page is very nice logo with some small motions and the other half is the sign in modal, please use the redesign sessions and let them decide about more beatiful sign-in page as i told you and then implement and then deploy".

This releases R-010 for the brand wordmark on the sign-in page only (§1.1, §4.5, §6.9). Game art, characters, scenes and WebGL stay off every sign-in portal. The art director's final specification is [signin-2026-12-04/SPEC.md](docs/redesign/review-2026-11-15/signin-2026-12-04/SPEC.md), with the brief beside it.

### 15.10 Owner decision: the home hero picture and pair (4 December 2026)

The owner said of the home hero's portal: "i dont like this image and also the rank images for first time click not load properly and have delay", asked that two designers (ui-ux-pro-max and design-taste-frontend) "decide about the image and how align with that interactive rank picker", said "the rank picker interactive is good so keep it", accepted a hover preview ("the hover interactive idea is accdeptable"), and said "for new images just give me the prompt and i will bring you the image". The owner then supplied the picture (`docs/brand/playora/battleground-2026-12-04/battleground-v3-1920x2400.png`, made by their own generator from the designers' prompt). Both designers passed a 4:5 build in review round 2. The owner then said of that build: "i dont like the new image position and size and X:X i want the position and size of like the old one". The frame is therefore the old one: 480 × 480 (360 at 1024), centred beside the text. Both designers then passed the pair inside the square frame (round 3).

What this changes, for the homepage portal and pair only (§1.3, §5.5, §5.6, §7.4, §10.3, §11, §13):

- **The picture.** The asset-3b battleground plate is replaced by the top square of the owner-supplied climb picture: misted steps under Now, a plain gateway behind Goal. It is the one exception to "no generated scenery" (R-001). Asset 3b is no longer shown anywhere. On export the picture is graded to the page's green, as both designers asked: hue −35°, then each channel's excess above 72 is halved (mean hue 169°; the jade Goal ring keeps at least 3:1 against what is behind it).
- **The frame.** Unchanged from before: 480 × 480 (360 at 1024), centred beside the text. With it comes the old limit: the picture can be the largest contentful paint where the headline is shorter or the web font is cached (§5.5). The designers' 4:5 frame, which kept the h1 the largest paint in all seven languages, was not adopted.
- **The pair.** Each end is the ladder's endpoint mark, enlarged (disc and ring), inside the frame; no labels, no scrim, no words on the picture. The stroke is cut into one piece per rank climbed.
- **Preview.** Hovering or focusing a stop previews that rank in the pair without choosing it (§7.4).
- **The first-click delay.** It was the coin waiting about 800 ms for a 320 px face file. The pair's emblem is now never drawn above the sprite sheet's own pixels, so at device pixel ratio 2 or less a rank change downloads nothing; a coin that does need a face draws the sheet cell at once; the other faces warm at idle.

Awaiting the owner's word: the coins turning on a hover preview (§10 allows motion only on a user action; a hover is treated as one here); and the pair without rank names. Unchanged by this work: at 1280 × 800 and 1440 × 900 the ladder's lower labels fall below the first screen.

Not covered: Safari, Firefox, real devices, screen readers; the six other languages were measured in the English development page with the headline, `lang`, `dir` and the locale sheet set by hand.

### 15.11 Owner decision: the steel sign-in logo (5 December 2026)

The owner asked to "transform the Playora sign-in logo into a premium interactive metallic experience": the logo should "feel like a premium, physically crafted metallic object rather than a regular flat image", with a white light that follows the pointer, in the spirit of the card on pinkcard.cc without copying it. The split layout and every sign-in function stay as they are (§15.9).

What this changes, for the sign-in logo stage only (§1.1, §6.9, §10, §13):

- **The material.** The wordmark is one brushed steel plate with a polished chamfer and a dark side wall. The letters are neutral steel; the P mark and the O ring keep the brand mint as a lacquer. No gold, champagne, violet, jade, glow or floor shadow. The ground and the seam are unchanged. The silhouette is `playora-dark.svg` exactly.
- **The light.** An SVG lighting filter inside the inline SVG: a key light at the upper left at rest, a rim on the chamfers facing it and a fixed cool fill. No canvas, WebGL or scene code, no image, no dependency; complete in the server HTML without JavaScript.
- **The pointer.** Over the logo half only, the key light follows the pointer, the reflection slides and the plate tilts by at most 8° / 5°. It eases back on leave and nothing runs at rest. A tap or drag aims it on touch. This is the one exception to "no shimmer" and, with the homepage plate (§15.12), one of the two exceptions to "no tilt" (§10, §13): the stage is `aria-hidden` decoration, not UI or text. Cards and UI still never tilt, and nothing loops.
- **The entrance.** The 1.16 s assembly is unchanged; one light pass crosses the plate with it, once.
- **Motion off.** Under OS reduced motion, the account's Reduce motion or forced colours: the lit plate at rest (a flat system-colour logo in forced colours), with no pass, tracking or tilt.
- **Size.** `clamp(320px, 36vw, 560px)`, so the chamfer reads as an edge.

The design agent's proposal and its three review rounds are in [signin-metal-2026-12-05/](docs/redesign/review-2026-11-15/signin-metal-2026-12-05/PROPOSAL.md). Live since 5 December 2026 as `ef2a462c` (STEEL255, `docs/signin-steel-release-2026-12-05.md`).

Not covered: Firefox, real Safari, real touch devices, screen readers; the motion was measured from sampled values, not watched.

### 15.12 Owner instruction: the floating portal plate (5 December 2026)

The owner asked to "Redesign the Homepage Rank Picker Visual into a Premium Interactive Floating Experience", meaning "the IMAGE / VISUAL PART of the rank picker" only ("I do not want to redesign or replace the rank picker functionality"), with the sample card on pinkcard.cc as a reference for the feel ("Do not simply copy the Visa card"). A design agent proposed four directions and chose the portal plate; the proposal and both review rounds are in [rank-float-2026-12-05/](docs/redesign/review-2026-11-15/rank-float-2026-12-05/) (round 1 FAIL with twelve changes, round 2 PASS with one). It is on the branch `feature/interactive-floating-rank-picker`, not merged.

What this changes, for the homepage portal and pair only (§1.3, §5.5, §7.4, §10.2, §10.3, §12, §13):

- **The object.** The portal is the face of a thin plate of dark glass that floats in front of the page: an edge behind it, a ground shadow and a pool of light under it, the picture a little behind the glass, the two discs and the climb stroke in front of it. All of it is CSS (`perspective`, `preserve-3d`); no library and no new WebGL. The footprint is the old frame and is never transformed.
- **Rest.** The plate stands turned a little toward the headline (3° about Y, 1.6° about X) in plain CSS, so the first paint, and a page without JavaScript, is already the finished object. The first build stood at 8° and 4°; the owner said "why it is not strait? it is Crooked", then "ok it can be crooked but a little not too much" (5 December 2026).
- **Pointer.** Only a mouse or pen over the plate itself moves it, and gently: the plate leans toward the pointer by at most 3° about Y and 2.4° about X from its resting pose, the picture shifts against the lean and the sheen moves a little. Leaving the plate returns it to rest. The first build turned the plate up to 10° and 8° toward a pointer anywhere in the hero; the owner said "the reaction to hover is too much and also make it that hover on it do the reaction, currently wherever the mouse is that will reaction" (5 December 2026). With the sign-in logo (§15.11) it is one of the two exceptions to "no tilt", and it is the one exception to "no parallax". The pair still takes no pointer events and holds nothing focusable.
- **A chosen rank.** The changed end nods toward the viewer (180 ms) and, when the climb is valid, one band of light climbs from Now to Goal (700 ms). A preview gives neither.
- **Idle.** One 4.2 s breath (6 px) after load, then still. No loop.
- **Touch.** A touch never tilts the plate (it scrolls the page); choosing a rank gives the nod and the band.
- **Below 1024.** The plate now shows: 208 px at the end of the actions row at 768, and 144 to 188 px (43vw) centred under the actions below that. This reverses "No portal, no pair" below 1024 (§7.4) and costs phones the 480 px picture (about 12.5 KB as AVIF). In English the h1 stays the largest contentful paint at 390 and 430 px wide; a shorter headline (Japanese, Chinese, Arabic) was not measured and the picture may be the larger paint there, as it already can be on desktop (§5.5).
- **Reduced motion, forced colours, print.** Reduced motion keeps the resting plate and removes every movement. Forced colours and print remove the tilt and the light layers and keep the old flat pair.
- **Unchanged.** The ladder, its preview, the mode switch, the message line, "Build this climb", the discs' sizes and places at rest (within 5%), the coins and the 4 December no-download fix.

The owner has seen the plate and asked for the pointer and rest changes above. Awaiting the owner's word: the plate showing below 1024; and the two items of §15.10. The design agent has not reviewed the gentler pointer response or the smaller resting tilt.

Not covered: Safari and Firefox (Safari can drop rounded clipping on transformed children in a 3D context); real touch devices; screen readers; the six other languages (the development server does not serve them); the browser journeys in `tests/e2e`; a paint or frame-time recording. Layout shift was measured on the development server only, where it equals `main` at 768 and 1440 and is 0.09 against 0.07 at 390 (the web font's swap moves the picker, and now the plate with it).

---

## Appendix — sources

### 15.13 Owner decision: the route-change bar (6 December 2026)

The owner reported that a click "get stuck and nothing happens and suddenly that page will open", with "no browser loading and link change", and replied "yes do all then deploy" to the proposal that named "a thin progress bar at the top while a navigation is pending".

- A page change inside the site keeps the old page and address until the next page's data has arrived, and the browser shows no loading for it. The route-change bar (§6.6) is the sign that the click was taken.
- It is the one page-level loading mark besides Skeletons and the page loader (§15.6 item 31). It is not a status mark: `--action`, 2 px, no text, no shimmer.
- Its sheet loads after hydration, outside the shared sheet, which stays at 9,210 of 9,216 bytes.
- No designer has reviewed it.

### 15.14 Owner decision: per-game homepage heroes (8 December 2026)

The owner approved every recommendation of the homepage per-game plan (O1–O12; the record is on card #456). Card #456 applies O1 (a)–(f): the per-game hero tools and the start-aligned hero (§1.3 rule 6, §7.4), the game apertures and the typographic face (§5.5), the greyed tool as the one exception to "absent sections are removed" (§1.3 rule 7), the tools' value motions (§10.3), the new labels (§8.4), the game keys (§6.5) and the `tool-*` chunks and budgets (§11.3, §14). For Mobile Legends the start alignment is the only change. O1 (g) and §6.11 belong to card #457. No game gets its own accent colour, typeface or heading position.

### 15.15 Owner instruction: each game hero's art and motion (11 December 2026)

The owner: "Each card should use the current image of those games ( for each we have one image that should be main image of that game in header and hub both), for each game you each card should find the original images of the ranks (exaactly like mlbb that has image of each rank), they can have motion and mouse reaction, but it can be different, let a creative ui/ux designer with right skill for this decide for these
the homepage picture for each card also is based on how them interaction will be (like mlbb that main image and homepage picture are different), each can ask me with prompt(complete full detailed) and i will bring him the image they want for the homepage"

This applies to every game hero on `/`, each through its own card:

- **Main image.** Each game has one main image, its current publisher art, used by both the header game bar and the hub, sourced and recorded through the game art kit.
- **Rank images.** Each game shows the publisher's original rank images, as Mobile Legends does, with the source, download date and sha256 recorded. A game whose publisher offers none keeps its typographic ranks until the owner names a source.
- **Motion.** Each game hero may have its own value motion and pointer reaction, different from the other games, decided by a designer agent with a motion skill. This is the exception to "static" apertures (§5.5) and to the "no parallax" lines (§10.2, §13.1) for that game only, as listed per game in §10.3. The rules still hold: nothing moves near money; OS reduced motion and the account's Reduce motion keep every hero still; a greyed tool never moves; anything longer than 5 seconds has a visible Pause; publisher art never mirrors; an owner-supplied homepage picture may mirror in RTL only when its prompt was written for it (no text, letters, emblems or characters), and that game's §10.3 row says so. "Animated scenes: Off" has no switch on the site today (card #221).
- **Homepage picture.** Each game's homepage picture is separate from its main image and fits its motion. The card writes a complete prompt, and the owner supplies the picture.
- A game's own §10.2 rule or §10.3 row may name a narrow exception to rule 1 (transform and opacity only) or to "no parallax", with its reason; reviewers check it. Nothing tilts, and the hard rules above still apply.
- Each game's motion awaits the owner's approval at its card's preview.

- Owner and review records: [owner-answers.md](docs/redesign/review-2026-11-15/owner-answers.md), [owner-decisions.md](docs/redesign/review-2026-11-15/owner-decisions.md), [register.md](docs/redesign/review-2026-11-15/register.md) §5, [art-director/proposals-spec.md](docs/redesign/review-2026-11-15/art-director/proposals-spec.md), [implementation/final-report.md](docs/redesign/review-2026-11-15/implementation/final-report.md).
- Approved base: [01-visual-directions.md](docs/redesign/01-visual-directions.md) §4, §6.1; [02-design-system.md](docs/redesign/02-design-system.md); [03-ux-architecture.md](docs/redesign/03-ux-architecture.md); [04-page-specifications.md](docs/redesign/04-page-specifications.md); invariants in [00-audit.md](docs/redesign/00-audit.md) §5.
- Process: [DESIGN_CHANGE_GATE.md](docs/redesign/DESIGN_CHANGE_GATE.md); repository rules in [AGENTS.md](AGENTS.md).
- Version 1 of this file (12 November 2026, with §15.1–§15.7 in full): [review-2026-11-15/retired/DESIGN-2026-11-15.md](docs/redesign/review-2026-11-15/retired/DESIGN-2026-11-15.md).
- Contrast values in §3.4 come from the token hex values with the WCAG 2.x relative-luminance formula; the `--success` row was computed on 27 November 2026.
