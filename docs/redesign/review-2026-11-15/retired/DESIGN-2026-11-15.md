---
version: 1.0
name: PLAYORA — Direction C "Portal"
description: "A dark green-black storefront for competitive-game services with two registers under one brand. The World (discovery pages) shows full-colour game art only through portals — rounded 2D apertures with a fine jade rim, or the PLAYORA O built as a 3D portal on bounded Three.js stages (docs/redesign/threejs-experience-spec.md). The Ledger (purchase, wallet, orders, workspaces, admin) has no art at all: exact text, tabular figures and calm controls on the same ground. Jade #5BE3A0 means 'you can act'. Champagne #E8C98A means 'money'. Neither is ever decoration. Surfaces separate by tone, not shadow. Type is Playora Sans, a Latin subset of Mona Sans (one variable family, width axis for display) with a Geist Mono subset for identifiers."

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
  # Action (jade)
  action: "#5BE3A0"
  action-hover: "#7FEBB6"
  action-pressed: "#3FCB87"
  on-action: "#04140C"
  # Money (champagne)
  money: "#E8C98A"
  money-soft: "#F5E6C4"
  # Status
  warning: "#F2B95A"
  danger: "#FF8F80"
  info: "#8CC8F0"
  success: "#5BE3A0"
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
  h2:
    fontFamily: Playora Sans
    fontSize: "clamp(1.5rem, 1.25rem + 1vw, 2rem)"
    fontWeight: 560
    fontStretch: 106%
    lineHeight: 1.15
    letterSpacing: -0.015em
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
    letterSpacing: 0
  body:
    fontFamily: Playora Sans
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
  small:
    fontFamily: Playora Sans
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  micro:
    fontFamily: Playora Sans
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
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
  sm: 8px
  md: 12px
  aperture-thumb: 12px
  aperture-card: 20px
  aperture: 28px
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
    rounded: "{rounded.sm}"
    height: 44px
    padding: 0 20px
  button-secondary:
    backgroundColor: transparent
    textColor: "{colors.text}"
    border: "1px solid {colors.line-control}"
    rounded: "{rounded.sm}"
    height: 44px
  button-quiet:
    backgroundColor: transparent
    textColor: "{colors.action}"
    rounded: "{rounded.sm}"
    height: 44px
  button-danger:
    backgroundColor: transparent
    textColor: "{colors.danger}"
    border: "1px solid {colors.danger}"
    rounded: "{rounded.sm}"
    height: 44px
  input:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    border: "1px solid {colors.line-control}"
    rounded: "{rounded.sm}"
    height: 44px
    typography: "{typography.body}"
  card-ledger:
    backgroundColor: "{colors.surface-1}"
    border: "1px solid {colors.line}"
    rounded: "{rounded.md}"
    padding: 16px
  aperture:
    rounded: "{rounded.aperture}"
    rim: "inset 0 0 0 1px rgb(91 227 160 / .6), inset 0 0 0 3px rgb(6 17 13 / .9)"
  status-pill:
    height: 28px
    rounded: "{rounded.pill}"
    typography: "{typography.micro}"
  dialog:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.md}"
    shadow: "0 1px 0 rgb(255 255 255 / 0.04) inset, 0 18px 48px -12px rgb(0 0 0 / 0.65)"
---

# PLAYORA design specification — Direction C, "Portal"

12 November 2026 · Implementation-ready consolidation of the approved redesign. **No implementation or deployment is authorized by this document.** The next deliverable is a rendered preview (home, game hub, custom boost, purchase review at 390, 768 and 1440 px) under the senior design gate.

## 0. Status, authority and how to use this file

**Authority, in order:**

1. The owner's approval of **Direction C, "Portal"** and decisions **D1–D10** (12 November 2026), recorded in `AGENTS.md` and [docs/redesign/01-visual-directions.md](docs/redesign/01-visual-directions.md) §4 and §6.1.
2. The audit's **non-negotiable invariants**, [docs/redesign/00-audit.md](docs/redesign/00-audit.md) §5. A visual rule never overrides a behaviour invariant.
3. The approved specifications: [02-design-system.md](docs/redesign/02-design-system.md) (tokens and components), [03-ux-architecture.md](docs/redesign/03-ux-architecture.md) (structure, URLs, journeys, states) and [04-page-specifications.md](docs/redesign/04-page-specifications.md) (pages).
4. This file. It consolidates 01–04 into one place, adds the measured contrast matrix, concrete CSS, component anatomy and anti-patterns. It introduces **no new product feature, business rule or owner-decision release**.
5. **3D, scenes and scene motion:** [docs/redesign/threejs-experience-spec.md](docs/redesign/threejs-experience-spec.md) (owner instruction of 13 November 2026, §15.4). It governs every Three.js stage, scene, scene transition, ambient motion and confirmation moment; §5.6, §10 and §11 here summarize it. On any 3D or scene-motion point it prevails over this file and 01–04; on everything else this file prevails.

Where 01–04 disagree with each other, §15 lists the conflict and its resolution. Items in §15.1 were approved by the owner on 12 November 2026 and supersede the conflicting lines in 01–04. Items in §15.2 are still open; this file applies a **provisional rule** for each (always the one that keeps the Direction C principles in 01 §4 and the WCAG rules). Older design documents in `docs/redesign/` (`DESIGN_SYSTEM.md`, `DESIGN_DIRECTION.md`, the DI-stage files) and `docs/ux/` are historical; where they conflict with Direction C, Direction C wins.

**How to use it.** Reference tokens by name (`--action`, `--fs-h2`, `--space-6`). Never copy a hex value into feature code. Every visual decision in a change should be traceable to a section here; if it is not, it needs the design gate ([docs/redesign/DESIGN_CHANGE_GATE.md](docs/redesign/DESIGN_CHANGE_GATE.md)).

---

## 1. Brand personality and visual principles

### 1.1 The idea

The PLAYORA logo's **O is a segmented portal** that separates PLAY from ORA. The system makes that portal its one signature shape, and splits every screen into one of two registers:

| Register | Where | Feels like | Art | Density |
|---|---|---|---|---|
| **World** | Home, games, game hub, product lists and product media, news, sign-in (left half) | Looking through a portal into the game | Full-colour game art, **only through a portal**: a 2D aperture, or the opening of the 3D portal on a stage (§5.6) | Generous: 64–120 px between sections |
| **Ledger** | Purchase review, payment, wallet, orders, messages, selling, settings, booster portal, admin | A calm, exact receipt | **None.** No apertures, no decorative imagery — except the post-confirmation moment regions (§11.2) | Compact: 24–40 px between sections |

Between them is the **passage**: a game card's aperture expands into the hub header (View Transition), and stepping into review leaves the art behind. You step into the world to choose; you step out of it to pay. On the homepage this passage is told in 3D: the story steps back out through the portal, which flattens into the O, before the payment explanation (§11).

### 1.2 Personality

| PLAYORA is | PLAYORA is not |
|---|---|
| **Precise** — exact prices, exact steps, whose move it is | Hype, countdown pressure, invented urgency |
| **Fluent in the game** — ranks, heroes, diamonds shown as the real objects | Generic "gamer" chrome: HUD frames, neon, glitch, terminal type |
| **Calm about money** — figures rest, nothing moves near a payment | Casino energy, gold glitter, confetti |
| **Honest** — empty is small, unavailable is quiet, counts start at 10 | Filler sections, fake activity, unpublished claims |
| **Nocturnal** — comfortable on a phone at night between matches | Bright paper, glare, low-contrast grey-on-black |

Voice: plain sentence-case English. Headings name things ("Mobile Legends accounts"). Buttons are a verb and an object ("Continue to payment"). No uppercase tracked kickers, no "Scroll to explore".

### 1.3 Principles (each is testable)

1. **Task first, atmosphere second.** The primary action of home and the game hub is inside the first screen at 390 × 844 and 1440 × 900.
2. **Jade means "you can act"; champagne means "money".** No other use of either colour. Not for headlines, not for decoration.
3. **Game art is seen only through a portal.** One 2D aperture style; on stages, the 3D portal's opening (§5.6). No art behind text, no art on Ledger pages except the confirmation moments (§11.2). The NewsCard overlay (D5) remains the one words-over-art exception.
4. **Tone, not shadow.** Surfaces separate by the surface ladder. Exactly one shadow exists, for floating layers.
5. **Motion explains change.** No scroll-reveal of content, no text motion, no full-page ambient drift. Scene motion follows the spec: one live renderer per document, ambient only inside hero/hub stages with a Pause control, every scene settles to a still (§10.2, §11).
6. **One pattern per job.** One stepper, one consent, one filter bar, one pager, one money formatter, one dialog.
7. **Honest emptiness.** Empty and unavailable content takes the least space possible; absent sections are removed, not filled.
8. **Always know who acts next.** Every order, sale and conversation shows whose move it is in words and an icon.

### 1.4 What the reference systems contributed

The Awesome Design MD library was studied for principles, not looks. Nothing below changes the approved direction.

| Reference | Borrowed principle | Explicitly not borrowed |
|---|---|---|
| **Linear** | A strict 4-step dark surface ladder with hairline borders carrying hierarchy instead of shadows; one scarce accent (brand, primary CTA, focus, links only); aggressive negative tracking on display that relaxes to 0 at body | Lavender accent (violet is banned here); eyebrow labels with positive tracking; near-black blue canvas |
| **Spotify** | "The UI is achromatic; the content supplies the colour" — here the game art in apertures supplies colour, the chrome stays green-black; accent is functional, never decorative | Pill buttons, uppercase letter-spaced button labels, heavy shadows on cards |
| **Wise** | Green as the colour of trustworthy money movement; surface contrast as the main elevation cue; friendly generous radius on media | Weight-900 display, lime on light sage canvas, pill buttons |
| **Stripe** | Tabular figures (`tnum`) on every cell that holds money or a count — the quiet "financial" signal | Mesh gradients, light canvas, indigo |
| **Cohere** | Deep green-black product bands as a credible, sober ground for a technical product | Monospace-feeling display headlines |

---

## 2. Typography

### 2.1 Families

| Token | Family | Axes / subset | File | Use |
|---|---|---|---|---|
| `--font-sans` | **Playora Sans**: a Latin subset of Mona Sans variable (SIL OFL), renamed because subsetting modifies a font with the Reserved Font Name "Mona" | `wght` 400–600, `wdth` 100–118 (every weight and width this system uses); `tnum` kept | `playora-sans-latin.woff2` (preloaded); no italic file | Everything: display, headings, body, UI, money |
| `--font-mono` | **Geist Mono** (SIL OFL) | Default: 0–9, A–F, a–f, x, `- _ : . / #`. Full printable ASCII on demand (§15.1 item 4) | `geist-mono-subset.woff2` (< 10 KB, default); `geist-mono-ascii.woff2` loaded only on pages that reveal protected values or recovery codes | Order IDs, MLBB ID and Zone ID, wallet addresses, transaction hashes, OTP digits, recovery codes |
| Fallback | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | — | — | With a metric-adjusted `@font-face` fallback (`size-adjust`, `ascent-override`) to limit layout shift |

Both families are **self-hosted** (CSP has no font CDN), `font-display: swap`, licence files shipped beside the fonts. The width axis gives the display voice without a second family. Elsewhere in this file "Mona Sans" names the source design; the shipped family is Playora Sans (owner decision, 14 November 2026, `docs/redesign/07-design-review.md` §6).

```css
@layer tokens {
  @font-face {
    font-family: "Playora Sans";
    src: url("./fonts/playora-sans-latin.woff2") format("woff2-variations");
    font-weight: 400 600;
    font-stretch: 100% 118%;
    font-display: swap;
  }
  :root {
    --font-sans: "Playora Sans", "Playora Sans Fallback", ui-sans-serif, system-ui, sans-serif;
    --font-mono: "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace;
  }
}
```

### 2.2 Scale — exactly eight sizes

| Token | Size (min → max) | Line height | Weight | Width (`font-stretch`) | Tracking | Use |
|---|---|---|---|---|---|---|
| `--fs-display` | `clamp(2.75rem, 1.6rem + 4.6vw, 5.5rem)` 44 → 88 px | 1.02 | 560 | 118% | −0.045em | Home and game hub h1 only |
| `--fs-h1` | `clamp(2rem, 1.4rem + 2.4vw, 3rem)` 32 → 48 | 1.08 | 560 | 112% | −0.03em | Page h1 everywhere else |
| `--fs-h2` | `clamp(1.5rem, 1.25rem + 1vw, 2rem)` 24 → 32 | 1.15 | 560 | 106% | −0.015em | Section headings |
| `--fs-h3` | 1.25rem / 20 | 1.3 | 600 | 100% | 0 | Card titles, panel and dialog section headings |
| `--fs-lead` | 1.125rem / 18 | 1.6 | 400 | 100% | 0 | Lead paragraphs; reading body on news, policies, how-it-works |
| `--fs-body` | 1rem / 16 | 1.55 | 400 | 100% | 0 | Default text, inputs, buttons (500) |
| `--fs-small` | 0.875rem / 14 | 1.45 | 400 / 500 | 100% | 0 | Help text, table cells, metadata |
| `--fs-micro` | 0.8125rem / 13 | 1.4 | 500 | 100% | 0 | Badge and status-pill labels only — never paragraphs |

Weights in use: 400 (body), 500 (labels, buttons, pills), 560 (display and headings), 600 (emphasis, h3, money). No 700+.

### 2.3 Rules

- **Body never below 16 px.** Inputs are always 16 px (prevents iOS zoom on focus).
- **Sentence case everywhere.** `text-transform: uppercase` is banned by lint. No letter-spaced kickers.
- **Measure:** reading text `max-inline-size: 68ch` (60–72 characters); 35–60 on phones.
- `text-wrap: balance` on h1–h3, `text-wrap: pretty` on paragraphs.
- **Long tokens** (URLs, addresses, user content): `overflow-wrap: anywhere` on a shrinkable child. Never `word-break: break-all` on prose.
- **Headings:** exactly one h1 per page, focused on route change; levels never skip; card titles in a list are h3 under the section h2; reviews in a list are `article`s with no heading.

### 2.4 Numbers and money

- Every money figure, count, timer, star value and table number uses `font-variant-numeric: tabular-nums`. If the shipped Mona Sans build lacks `tnum` (verify at R1), money digits use `--font-mono`.
- One SSR-safe formatter per kind (`formatMoney(minor, "USD")`, `formatDate`, `formatCount`), fixed locale `en-US` and a fixed time zone per surface. Argument-less `toLocale*()` is banned.
- Money renders as `USD 24.90` (code, space, two decimals). Screen readers hear "USD 24.90", never a symbol alone.

```css
.money { color: var(--money); font-weight: 600; font-variant-numeric: tabular-nums; }
.mono  { font-family: var(--font-mono); font-variant-numeric: tabular-nums; letter-spacing: 0; }
```

---

## 3. Colour

### 3.1 Modes

PLAYORA is **dark only** (`color-scheme: dark`) across all three portals; the owner confirmed no light theme on 12 November 2026 (§15.1 item 6). A light theme is not part of Direction C (it was the rejected Direction B's main weakness for night-time phone use). Two system modes are supported instead:

- **Forced colours** (`@media (forced-colors: active)`): controls use system colours (`ButtonText`, `Highlight`, `CanvasText`); aperture rims become 1 px `CanvasText` borders; status pills keep icons and words; focus uses `Highlight` outlines.
- **Print** (`@media print`): policies and order receipts print black on white; apertures, header, game bar and navigation are hidden; link URLs follow links in policies.

### 3.2 Primitive tokens (the only place hex values may appear)

```css
@layer tokens {
  :root {
    color-scheme: dark;

    /* Green-black ramp */
    --green-1000: #030A07;  --green-950: #06110D;  --green-900: #0C1A15;
    --green-850:  #12241D;  --green-800: #1A3027;  --green-700: #2A4237;
    --green-600:  #3A5647;  --green-500: #6B8B79;  --green-300: #86A094;
    --green-200:  #A9BDB1;  --green-50:  #EEF3EC;

    /* Jade — action */
    --jade-400: #5BE3A0;  --jade-300: #7FEBB6;  --jade-500: #3FCB87;
    --jade-100: #B8F5D3;  --jade-ink: #04140C;

    /* Champagne — money */
    --champagne-300: #E8C98A;  --champagne-100: #F5E6C4;

    /* Status */
    --amber-300: #F2B95A;  --red-300: #FF8F80;  --sky-300: #8CC8F0;

    /* Status tints (backgrounds only) */
    --jade-tint:  rgb(91 227 160 / 0.12);
    --amber-tint: rgb(242 185 90 / 0.14);
    --red-tint:   rgb(255 143 128 / 0.14);
    --sky-tint:   rgb(140 200 240 / 0.12);
  }
}
```

### 3.3 Semantic tokens

| Token | → Primitive | Role |
|---|---|---|
| `--canvas` | `--green-950` | Page ground, every portal (D6 replaces `#071611`) |
| `--surface-1` | `--green-900` | Cards, header, sidebar, rail |
| `--surface-2` | `--green-850` | Inputs, raised panels, dialogs, skeleton blocks |
| `--surface-3` | `--green-800` | Hover, selected row, pressed card, own chat bubble |
| `--surface-sunken` | `--green-1000` | Protected fields, code, chat composer well |
| `--text` | `--green-50` | Primary text, headlines |
| `--text-muted` | `--green-200` | Secondary text, help |
| `--text-subtle` | `--green-300` | Metadata only (timestamps, counts, struck price) |
| `--action` / `-hover` / `-pressed` | `--jade-400` / `300` / `500` | Primary fill, links, selected indicators, aperture rim |
| `--on-action` | `--jade-ink` | Text and icons on `--action` |
| `--money` | `--champagne-300` | Every money figure |
| `--success` + `--success-bg` | `--jade-400` + `--jade-tint` | Always with icon + word |
| `--warning` + `--warning-bg` | `--amber-300` + `--amber-tint` | |
| `--danger` + `--danger-bg` | `--red-300` + `--red-tint` | |
| `--info` + `--info-bg` | `--sky-300` + `--sky-tint` | |
| `--line` | `--green-700` | Decorative dividers only (never the only boundary of a control) |
| `--line-control` | `--green-500` | Boundaries that identify a control (inputs, checkboxes, secondary buttons) |
| `--line-hover` | `--green-300` | Input hover border |
| `--focus` | `--jade-100` | Focus ring |
| `--selection` | `--green-600` | Text selection background only (never jade or champagne) |
| `--scrim` | `rgb(3 10 7 / 0.72)` | Behind dialogs and sheets only |

### 3.4 Measured contrast (WCAG 2.x relative luminance, computed for this file)

| Foreground ↓ / ground → | canvas | surface-1 | surface-2 | surface-3 | sunken | Allowed use |
|---|---|---|---|---|---|---|
| `--text` | 17.07 | 15.90 | 14.41 | 12.48 | 17.77 | Any text |
| `--text-muted` | 9.69 | 9.03 | 8.18 | 7.09 | 10.09 | Any text |
| `--text-subtle` | 6.83 | 6.36 | 5.76 | 4.99 | 7.11 | Metadata ≥ 13 px only |
| `--action` | 11.83 | 11.02 | 9.99 | 8.65 | 12.32 | Links, icons, borders of selected state |
| `--money` | 12.03 | 11.20 | 10.15 | 8.79 | 12.52 | Money figures |
| `--warning` | 10.85 | 10.10 | 9.15 | 7.93 | 11.29 | Status text |
| `--danger` | 8.68 | 8.08 | 7.33 | 6.35 | 9.04 | Error text, danger border |
| `--info` | 10.64 | 9.91 | 8.98 | 7.78 | 11.08 | Status text |
| `--line-control` | 5.11 | 4.76 | 4.32 | 3.74 | 5.33 | Control boundary (≥ 3:1, WCAG 1.4.11) |
| `--focus` | 15.58 | 14.51 | 13.15 | 11.39 | 16.22 | Focus ring (≥ 3:1) |
| `--line` | 1.77 | 1.65 | 1.49 | 1.29 | 1.84 | Decoration only, by design |

Other measured pairs: `--on-action` on `--action` **11.65:1** (hover 13.02, pressed 9.10). Status colours on their own tint over canvas: success 9.42, warning 8.37, danger 7.02, info 8.59; `--text` on any tint ≥ 13.18. Aperture rim (jade 60% over canvas) 4.84:1 — the rim is decorative, the card's link has its own focus ring. Selection: `--text` on `--selection` **7.17:1** (`--text-muted` 4.07:1, so selected text is set to `--text`); `--selection` against canvas 2.38:1 and surface-2 2.01:1, visible on every surface of the ladder.

**Rule:** a new foreground/background pair may ship only if it appears in this matrix or is measured and added here. Text on art is never measured against "typical" art — it sits on a solid box (§5.5).

### 3.5 Colour roles in practice

- **Jade** is used for: primary button fill, inline and standalone links, selected indicators (radio card border, tab underline, current nav underline), checkbox fill, aperture rim, success status. Never for headings, body emphasis, backgrounds of sections or illustrations.
- **Champagne** is used for: prices, balances, totals, fee lines, struck-price context, discount badge text, the wallet chip figures, the "Money settles" animation. Never for buttons, icons that are not money, borders or decoration.
- **Violet/lavender is banned** everywhere in PLAYORA's own UI (the old "PLAYORA's move" violet becomes sky).
- **No gradients on UI.** The only gradients: inside game art, the NewsCard overlay (D5), and lighting, fog and shading inside 3D stages (spec §5.2). Scene materials use token primitives only; jade appears in scenes only on the portal's inner edge, selections and the lit climb path; champagne never appears in a scene.
- Colour never carries meaning alone: every status has an icon and a word.

### 3.6 Status pills — "whose move"

| Meaning | Colours | Icon (Phosphor) | Customer wording |
|---|---|---|---|
| Your move | `--warning` on `--warning-bg` | `hand-pointing` | "Waiting for you" |
| PLAYORA's move | `--info` on `--info-bg` | `hourglass-medium` | "With support" / "In progress" |
| Done | `--success` on `--success-bg` | `check-circle` | "Resolved" / "Completed" |
| Ended | `--text-muted` on `--surface-3` | `minus-circle` | "Cancelled" |
| Failed | `--danger` on `--danger-bg` | `warning-octagon` | "Failed" |

Customers never see staff queue words; admin rows keep staff wording.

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

No other spacing values. Arbitrary values (`13px`, `1.1rem`) are rejected by lint.

### 4.2 Register rhythms

| Token | World | Ledger | Compact (admin tables) |
|---|---|---|---|
| `--space-section` | `clamp(64px, 8vw, 120px)` | `clamp(24px, 3vw, 40px)` | 24 |
| `--space-stack` (blocks in a section) | 32 | 16 | 12 |
| `--space-inline` (related controls) | 12 | 8 | 8 |
| Card padding | 24 (20 below 768) | 16 | 12 |

```css
@layer tokens {
  [data-register="world"]  { --space-section: clamp(64px, 8vw, 120px); --space-stack: 32px; --space-inline: 12px; }
  [data-register="ledger"] { --space-section: clamp(24px, 3vw, 40px);  --space-stack: 16px; --space-inline: 8px; }
  [data-density="compact"] { --space-stack: 12px; --row-h: 40px; }
  [data-density="comfortable"] { --row-h: 52px; }
}
```

Features read `--space-section`, never the register-specific value directly.

### 4.3 Breakpoints and grid (five, `min-width` only)

| Name | Range | Columns | Margin | Gutter |
|---|---|---|---|---|
| `xs` | 320–479 | 4 | 16 | 12 |
| `sm` | 480–767 | 4 | 24 | 16 |
| `md` | 768–1023 | 8 | 32 | 20 |
| `lg` | 1024–1279 | 12 | 48 | 24 |
| `xl` | ≥ 1280 | 12 | auto (centred) | 24 |

- The only media-query values are **480, 768, 1024, 1280**.
- **Components adapt with container queries** (`container-type: inline-size` on grids, rails, dialogs, buy panels). A card's layout never depends on the viewport.
- Viewport heights use `svh`/`dvh`, never `100vh`.

### 4.4 Containers

| Container | Width | Use |
|---|---|---|
| `.wrap` | `min(100% - 2 × margin, 1312px)`, centred | Every page; left and right edges equal |
| Reading column | `68ch` | Articles, policies, how-it-works |
| Purchase dialog | 760 px | Review step at ≥ 768 |
| Admin full | 100% at `xl` | Data tables only |

### 4.5 Fixed sizes

| Token | Value | Use |
|---|---|---|
| `--control-h-sm` | 36 (44 hit area) | Admin dense tables only |
| `--control-h-md` | 44 | Default buttons, inputs, selects |
| `--control-h-lg` | 52 | Primary purchase actions, mobile action bar, purchase-form inputs |
| `--icon-sm/md/lg` | 16 / 20 / 24 | |
| `--header-h` | 64 (56 below 768) | Global header |
| `--gamebar-h` | 56 | Game bar on game sub-pages |
| `--actionbar-h` | `72px + env(safe-area-inset-bottom)` | Mobile purchase bar |
| Rail width | 240 (customer/booster), 64 collapsed (admin) | Workspace navigation |

Every pointer target ≥ 24 × 24 CSS px (WCAG 2.5.8); every touch target outside running text ≥ 44 × 44 with ≥ 8 px to the next.

---

## 5. Shape, borders, elevation and surfaces

### 5.1 Radius

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4 px | Badges, tags |
| `--radius-sm` | 8 px | Buttons, inputs, menu items, segmented options |
| `--radius-md` | 12 px | Ledger cards, panels, dialogs, sheets (top corners), toasts |
| `--radius-aperture` | 28 px at `lg+`, 20 px below | Hero and header apertures |
| `--radius-aperture-card` | 20 px | Card apertures |
| `--radius-aperture-thumb` | 12 px | 32–96 px aperture thumbnails (game bar, rows) |
| `--radius-pill` | 999 px | Filter chips and status pills **only** |

Buttons are never pills. Apertures are the only element with radius above 12 px.

### 5.2 Borders

| Use | Border |
|---|---|
| Card, panel, header-after-scroll, table row divider | 1 px `--line` |
| Input, checkbox, radio, secondary button, linked card on hover | 1 px `--line-control` (checkbox/radio 2 px) |
| Selected radio card, current tab | 2 px `--action` + a check icon / text weight change |
| Invalid control | 1 px `--danger` + error text |
| Read-only input | 1 px dashed `--line-control`, `--surface-1` background |
| Featured offer | Standard jade aperture rim + neutral "Featured" Badge; champagne only on the price (§15.1 item 1) |

### 5.3 Surface hierarchy (tone, not shadow)

| Level | Surface | Border | Typical content |
|---|---|---|---|
| 0 | `--canvas` | none | Page, header (before scroll), Ledger page body |
| Sunken | `--surface-sunken` | none | Protected values, chat composer well, code |
| 1 | `--surface-1` | 1 px `--line` | Cards, sidebar, rail, record header, table |
| 2 | `--surface-2` | 1 px `--line-control` for inputs | Inputs, raised panels, dialogs, popovers |
| 3 | `--surface-3` | — | Hover, selected row, pressed card, own chat messages |
| Float | `--surface-2` + `--shadow-float` | — | Menus, popovers, dialogs, sheets, toasts |

Do not skip levels (a surface-3 panel directly on canvas) and do not nest more than two lifted levels.

### 5.4 Elevation and z-index

One shadow exists:

```css
--shadow-float: 0 1px 0 rgb(255 255 255 / 0.04) inset,
                0 18px 48px -12px rgb(0 0 0 / 0.65);
```

| Token | Value | Layer |
|---|---|---|
| `--z-base` | 0 | Content |
| `--z-raised` | 10 | Sticky table headers, image overlays |
| `--z-sticky` | 20 | Game bar, mobile action bar |
| `--z-header` | 30 | Global header |
| `--z-popover` | 40 | Non-top-layer popover fallbacks |
| `--z-toast` | 50 | Toast region |

Native `<dialog>` and `popover` render in the top layer. **Focus not obscured (2.4.11):**

```css
html {
  scroll-padding-top: calc(var(--header-h) + var(--gamebar-h, 0px) + 8px);
  scroll-padding-bottom: var(--actionbar-h, 0px);
}
```

### 5.5 The aperture (the signature shape)

```html
<figure class="aperture" data-size="hero|card|thumb" data-focus="center|left|right|top">
  <picture>
    <source type="image/avif" srcset="… 480w, … 768w, … 1200w, … 1680w" sizes="…">
    <img src="….webp" width="1680" height="945" alt="" loading="lazy" decoding="async">
  </picture>
</figure>
```

```css
@layer primitives {
  .aperture {
    position: relative;
    overflow: clip;
    border-radius: var(--radius-aperture);
    background: var(--surface-2);              /* loading + failure ground */
    aspect-ratio: var(--aperture-ratio, 16 / 9);
  }
  .aperture::after {                           /* the rim sits above the art */
    content: "";
    position: absolute; inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgb(91 227 160 / .6),
                inset 0 0 0 3px rgb(6 17 13 / .9);
    pointer-events: none;
  }
  .aperture[data-size="card"]  { border-radius: var(--radius-aperture-card); }
  .aperture[data-size="thumb"] { border-radius: var(--radius-aperture-thumb); }
  .aperture img { inline-size: 100%; block-size: 100%; object-fit: cover; }
}
```

- **One style.** No overlays on the rim, no glass, no blur, no second rim colour (§15.1 item 1).
- **Focus position** comes from generated classes (`catalog/artwork-framing.css`), never inline styles.
- **Loading:** `--surface-2` with the ratio reserved; the image fades in over `--dur-base` once decoded.
- **Failure / no art:** `--surface-2` with the PLAYORA symbol (the "P" monogram tile from the logo, `ui/primitives/playora-symbol.svg`) at 30% opacity; no "Artwork unavailable" text. The parent card keeps its title. Error pages show the same symbol at 90% as their subject.
- **Words on art** sit in a solid `--canvas` box with the aperture radius on the calm side of the picture — never on a scrim. Exception: NewsCard (D5).
- **Alt:** descriptive for content art (an account screenshot); `alt=""` for decorative key art next to a visible title.
- **Ledger pages contain no apertures.** Order-row and review-line thumbnails (32–48 px) are plain `--radius-xs` images, not apertures.

### 5.6 The stage (3D surfaces)

A **stage** is the only place a Three.js scene renders ([threejs-experience-spec.md](docs/redesign/threejs-experience-spec.md) §4). It is a bounded layout region with reserved dimensions and an SSR **poster** (the scene's rest frame) that is the complete static experience. It has no frame and no rim: the scene fogs into `--canvas`, so the stage reads as depth in the page. Inside it, the PLAYORA O stands as a 3D portal and game art is visible only through its opening; original procedural objects (plinths, rank tokens, the climb path, item illustrations) may stand on its terrace.

- **Where:** home hero and story chapters, game hub header, boosting list Climb preview (≥ 1024), configurator (Goal and Details steps, never sticky), package detail media, shop item media for shared-art diamond items only, and the confirmation moment regions. Nowhere else.
- **Layout is chosen by width in CSS, never by tier**, so a tier change never shifts layout.
- **One renderer per document, one live stage at a time**; other stages show their posters.
- **No text on a stage.** The only overlaid element is one stage control (Pause / Skip) on a solid `--surface-1` button, a sibling of the canvas and poster; `aria-hidden` goes on the canvas and poster only.
- **Tiers:** Static (posters, CSS RankStage), Light, Full — chosen by capability and preference (spec §4.2).
- The 2D aperture (§5.5) stays the treatment for cards, thumbnails, the game bar, sign-in and product media without a stage.

---

## 6. Components: anatomy, variants and states

All components live in `frontend/app/ui/primitives/` or `ui/patterns/`, use semantic or component tokens only, take state from real attributes (`:disabled`, `[aria-invalid="true"]`, `[aria-expanded]`, `[aria-current]`, `[aria-selected]`, `[aria-busy]` — no `.is-active` classes), and use `class` + `data-*` for variants:

```html
<button class="btn" data-variant="primary" data-size="lg" aria-busy="false">Continue to payment</button>
```

Universal rules: visible focus ring `outline: 2px solid var(--focus); outline-offset: 2px` (3 px on art), never removed; hover only under `@media (hover: hover)` and never the only carrier of information; target sizes per §4.5.

### 6.1 Button

| | |
|---|---|
| **Anatomy** | Container · optional leading icon (20) · label · optional trailing icon · busy spinner (16) |
| **Variants** | `primary` jade fill + `--on-action` · `secondary` transparent + 1 px `--line-control` + `--text` · `quiet` no border + `--action` text · `danger` transparent + 1 px `--danger` + `--danger` text (filled only inside a confirm dialog) |
| **Sizes** | `sm` 36 (admin, 44 hit area) · `md` 44 · `lg` 52 |
| **States** | default · hover (bg → hover token, `--dur-fast`) · pressed (`scale(.98)`, `--dur-instant`) · focus-visible · disabled (real `disabled`, `opacity .45`, reason visible nearby) · busy (`aria-busy="true"`, stable label "Confirming…", width held, clicks ignored by ref guard) |
| **Rules** | One primary per view region. Labels follow §8.4. Full width below 480 px in forms and the action bar. `<a>` for navigation, `<button>` for actions. There is **no "money" variant**. |

```css
@layer primitives {
  .btn {
    --btn-bg: transparent; --btn-fg: var(--text); --btn-border: transparent;
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-block-size: var(--control-h-md); padding-inline: var(--space-5);
    border: 1px solid var(--btn-border); border-radius: var(--radius-sm);
    background: var(--btn-bg); color: var(--btn-fg);
    font: 500 var(--fs-body)/1 var(--font-sans);
    transition: background-color var(--dur-fast) var(--ease-standard),
                border-color var(--dur-fast) var(--ease-standard),
                transform var(--dur-instant) var(--ease-standard);
  }
  .btn[data-variant="primary"]   { --btn-bg: var(--action); --btn-fg: var(--on-action); }
  .btn[data-variant="secondary"] { --btn-border: var(--line-control); }
  .btn[data-variant="quiet"]     { --btn-fg: var(--action); padding-inline: var(--space-3); }
  .btn[data-variant="danger"]    { --btn-fg: var(--danger); --btn-border: var(--danger); }
  .btn[data-size="lg"] { min-block-size: var(--control-h-lg); }
  @media (hover: hover) {
    .btn[data-variant="primary"]:hover:not(:disabled) { --btn-bg: var(--action-hover); }
    .btn[data-variant="secondary"]:hover:not(:disabled) { --btn-bg: var(--surface-3); }
  }
  .btn:active:not(:disabled) { transform: scale(.98); }
  .btn[data-variant="primary"]:active:not(:disabled) { --btn-bg: var(--action-pressed); }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
}
```

### 6.2 IconButton, Link

- **IconButton:** 44 × 44 (36 visual in admin with a 44 hit area). Requires `aria-label`; toggles carry `aria-pressed` or `aria-expanded`. Tooltip with the same name after 500 ms on hover, immediately on focus.
- **Link:** only the portal-aware wrapper from `portal-router.tsx` (lint bans direct `react-router` imports). Inline links: `--action`, 1 px underline at 0.2em offset, always underlined in running text. Standalone links ("All games →") drop the underline and draw it on hover (`background-size` 0 → 100%, `--dur-fast`). External links carry `arrow-square-out` and hidden "(opens in a new tab)" when they open one.

### 6.3 Field family

```
Label  *                     ← visible, above control; "*" + hidden "required", or "(optional)" — one convention per form
[ control                 ]
Help text                    ← persistent, --text-muted, --fs-small, aria-describedby
⚠ Error text                 ← --danger + warning-circle icon, --fs-small, added to aria-describedby; control gets aria-invalid="true"
```

| Control | Spec |
|---|---|
| **Input / Textarea** | 44 (52 in purchase forms), `--surface-2`, 1 px `--line-control`, `--radius-sm`, 16 px text. Hover border `--line-hover`; focus border `--action` + ring; invalid border `--danger`; read-only dashed border on `--surface-1`; disabled `opacity .45`. Correct `type`, `inputmode`, `autocomplete` always. |
| **OTP** | One input, `autocomplete="one-time-code"`, `inputmode="numeric"`, `--font-mono`, spacing by font features — never six boxes. Paste never blocked. |
| **Wallet address** | `--font-mono`, `spellcheck="false"`, validated against `^0x[0-9a-fA-F]{40}$` (non-zero) 600 ms after typing stops; error says exactly what is wrong. |
| **Money amount** | `inputmode="decimal"`, visible "USD" suffix inside the field, tabular figures. |
| **Number stepper** | `[−] value [+]` with direct entry, bounds from the catalog, 44 px buttons; error inline ("Mythic has 0 to 24 stars"). |
| **Select** | Native `<select>` with `appearance: base-select` where supported, else native + custom chevron. Up to ~12 options. |
| **Combobox** | ARIA 1.2 combobox, listbox in a popover, `aria-activedescendant`, type-ahead, Escape closes. Multi-select values as removable chips below. |
| **Checkbox / Radio** | 20 px box, 2 px `--line-control`, checked fill `--action` with `--on-action` mark, 44 px row hit area, grouped in `fieldset`/`legend`. |
| **Switch** | Only for settings that apply immediately. `role="switch"`, `aria-checked`. Never inside a form submitted later. |
| **Radio card** | Visually hidden radio inside a card label (`--surface-1`, 1 px `--line`). Selected: 2 px `--action` border **and** a check icon. Disabled cards show the reason in text. |
| **SegmentedControl** | 2–4 options that change a view or filter immediately; radio group styled as joined buttons; selected = `--surface-3` + `--text`. Not navigation. |

### 6.4 Overlays

| Component | Anatomy and behaviour |
|---|---|
| **Dialog** | Native `<dialog>`; `showModal()` only inside this component. Header (h2, optional description, close IconButton) · scrolling body · footer (actions right-aligned on desktop, stacked full width on phones). Sizes `sm` 420, `md` 560, `lg` 760; below 480 every dialog is a full-height sheet. Opens on the first field, or on the safe action for confirmations. Escape closes unless a draft would be lost (then confirm). Focus returns to the trigger; background inert; body scroll locked. Kinds: `form`, `confirm` (title states the effect, button names it: "Withdraw USD 40.00"), `verify`. Surface `--surface-2`, `--radius-md`, `--shadow-float`, backdrop `--scrim`. |
| **Sheet** | Same behaviour; anchored bottom (phones) or right (desktop filters, admin previews). Decorative drag handle; closing always possible by button. |
| **Popover / Menu** | HTML `popover` + CSS anchor positioning (JS fallback for position only). Menu: `role="menu"`, arrow keys, Home/End, type-ahead, Escape returns focus; destructive items separated and in `--danger`. |
| **Tooltip** | Text only, never interactive; hover 500 ms, focus immediate, Escape hides; never the only home of information. |

### 6.5 Navigation-type components

- **Tabs:** in-page panels only (product Overview/Terms). Arrow keys with automatic activation; panel crossfade `--dur-base`; selected = 2 px `--action` underline + `--text`; others `--text-muted`. Record sections are **links with URLs**, styled like tabs.
- **Disclosure:** `<button aria-expanded>` + region (replaces raw `<details>`). Chevron rotates 180°. Used for FAQ, "What's included", optional groups and long non-consent terms. **Terms the user consents to are never hidden in a disclosure.**
- **Breadcrumbs:** depth ≥ 3; last item `aria-current="page"`, not a link; phones show only "← Parent".
- **Stepper (purchase):** Choose → Details → Review → Pay. Ordered list; `aria-current="step"`; completed steps link back with drafts kept. Phones: "Step 2 of 4 · Details" + thin progress bar. One stepper for shop, boosting, packages and accounts. The homepage's "How buying works" draws the same four steps in the stepper's node style: 24 px numbered nodes (1 px `--line-control` ring, `--fs-micro`, tabular) joined by one 1 px `--line-control` hairline, vertical at every width, step title `--fs-h3` beside its node, one muted sentence below — never oversized numerals (§15.6 item 29).
- **Pagination:** "Load more" for public grids (keeps scroll place, focuses first new item); numbered Previous/Next for admin tables. Count line is truthful ("Showing 50 of 212").

### 6.6 Badges, pills, feedback

| Component | Spec |
|---|---|
| **Badge** | `--fs-micro`, `--radius-xs`, padding 2 × 8. Kinds: `neutral` (`--text-muted` on `--surface-3`), `discount` (`−20%`, `--money` on `--surface-3`), `new`. |
| **StatusPill** | 28 px, `--radius-pill`, icon (16) + word, colours from §3.6. Never colour alone. |
| **Toast region** | One polite `role="status"` and one assertive `role="alert"` region in the root layout. Bottom-right (desktop) or above the action bar (phones); auto-dismiss 5 s, paused on hover/focus; close button; never takes focus; undo keeps it open. **Field errors and payment outcomes never use toasts.** |
| **Skeleton** | Static `--surface-2` blocks shaped like final content for loads > 300 ms. **No shimmer.** Exact space reserved (CLS < 0.1). |
| **Spinner** | 16/20/24, `--ease-linear`, inside buttons and small inline loads only. No full-page spinners. |
| **Page loader** | Where the final layout is known, a Skeleton (above), never a loader. Where it is not (checkout preparation, access checks, a region whose shape depends on the answer): the PLAYORA symbol inside one rotating `--action` ring, `role="status"` with a visually hidden label, shown only for loads over 300 ms; compact variant inline. One loop only — no pulsing bars, dots or trails; the ring stops under reduced motion (§15.6 item 31). |
| **PanelState** | Empty (24 px `--text-subtle` icon, one sentence, one real next action, small) · Error (`warning-circle`, plain words, "Try again", support link on repeat) · Offline ("You're offline. We'll refresh when you're back.", auto-retry) · Stale (quiet "Updated 3 min ago" only where timing matters). |

### 6.7 Cards

Shared: the whole card is one link (an `<a>` on the title with a `::after` click area), so there is one tab stop and text stays selectable. Hover (pointer only): **no lift** — the border goes to `--line-control` (framed cards) or the card's link draws its underline (product cards on the page ground), `--dur-fast`; art inside its aperture `scale(1.03)`, `--dur-slow` (§15.6 item 32).

| Card | Register | Content order | Notes |
|---|---|---|---|
| **GameCard** | World | Aperture (key art) · name (h3) · up to four service labels ("Boosting · Shop · Accounts · News") | Live first. Unavailable: smaller, art 40% greyscale, "Coming later", **not a link** |
| **ServiceCard** | World | Aperture (service scene) · name (h3) · one-line description · count only if ≥ 10 ("120+ items") | Phone: 96 px row with thumb aperture left |
| **PackageCard** | World + Ledger price | Rank emblem pair from → to · name · what's included (2 lines) · time estimate · price block | Real rank pair makes packages distinct |
| **ShopItemCard** | World + Ledger price | Square item art · name · region flag + region name · price (`--money`, 600) | No "From". Shared-art items show the **amount** at `--fs-h1` + "Diamonds" on `--surface-2` instead (set in data) |
| **ListingCard** | World + Ledger price | Cover aperture · Video chip if video · rank + region labelled · ≤ 3 attributes as label/value · price incl. 5% fee | |
| **NewsCard** | World | Art fills card · title + date over a bottom gradient | The **only** words-over-gradient-art in the system (D5); 4.5:1 measured per card against the darkest stop |
| **ReviewCard** | Either | Stars (icon + "5 out of 5") · quote · "Verified buyer" · date · staff-response disclosure | `article`, no heading |
| **Ledger card** | Ledger | Optional h3 · content · optional quiet action | `--surface-1`, 1 px `--line`, `--radius-md`, 16 padding |

### 6.8 Money, counts and prices

| Case | Rendering |
|---|---|
| Single price | `USD 24.90` — `--money`, 600, tabular |
| Range | `USD 4.20 – 96.00` — never "From" |
| Discount | `<s>` old price in `--text-subtle` with hidden "was" · Badge `−20%` · new price in `--money` |
| Account price | Total incl. 5% fee as the main figure; breakdown on detail and review: Base · PLAYORA fee (5%) · Total — label and rate from data |
| Estimate | Labelled "Estimate" + "Staff confirm the final price."; changes use "Money settles" |
| Credit | Customers always see `USD 0.00 credit`; boosters only when non-zero |
| Count | `N+` only when N ≥ 10, hidden text "At least N"; loading/failed/stale render nothing; never counts of games, regions or service types |

### 6.9 Commerce, identity and record patterns

| Pattern | Anatomy |
|---|---|
| **ConsentCheckbox** | Scrollable terms box (max 240 px, `--surface-1`, 1 px `--line`) directly above · checkbox whose label includes terms version and date · "Open full terms in a new tab". Never pre-ticked. Bound to `{price, coupon, discountToken, termsVersion}`; any change resets it and announces "Price changed. Please review and accept again." The confirm button **stays enabled**; pressing without consent shows the error on the checkbox and moves focus there. Has a `name`. |
| **ListFilters** | Search field + "Search" · "Filters" (Sheet on phones, Popover on desktop, grouped controls, "Apply") · applied chips (`--radius-pill`) with remove · "Clear all" · polite result count. State in the URL. |
| **DataTable** | Sticky header, `aria-sort`, row = one link + actions Menu, density toggle (52 / 40 px rows), column visibility, selection only with bulk actions; < 768 rows become stacked label/value cards. |
| **Record shell** | Breadcrumbs · header: h1 · ID (mono + copy) · StatusPill · key figure (`--money`) · **next-step banner** (one sentence + one action; hidden when nobody needs to act) · section links with URLs · all sections stay mounted. |
| **ChatThread / Composer** | Grouped by sender and day; own messages right on `--surface-3`, others left on `--surface-1`; staff labelled "PLAYORA" + O mark; system events centred muted From → To. Composer grows to 6 lines; Enter = newline, Ctrl/⌘+Enter sends (stated); drafts kept per thread across polling and navigation; "3 new messages" button instead of forced scroll. In-chat forms: a card with "Fill in" → form Dialog. |
| **ProtectedField** | `••••••••` on `--surface-sunken` + lock icon · "Reveal" (existing flow) shows value in `--font-mono` with a visible countdown ring, hides on visibility change · "Copy". Never in logs, titles or notifications. |
| **Uploader** | Drop zone + "Choose files" (drag never required). Per file: thumbnail, name, size, progress bar with % text, Remove/Replace. Named required slots. During requested changes required files show **Replace**, never Remove. Errors name file and problem. |
| **MediaGallery / Viewer** | Thumbnail grid → full-screen viewer dialog: prev/next buttons and arrow keys, zoom buttons and pinch, native video controls with captions when supplied, "3 of 5". No auto-advance. |
| **Wallet chip** | One button: wallet icon + `USD 120.00 cash · USD 5.00 credit` in `--money` → popover breakdown with "Top up". Compact (total only) below 1024. |
| **Sign-in panel** | Portal mark + name · "Continue with Google" (official asset) · "or" divider · Email + "Send code" · consent sentence below · OTP step in the same panel with "Resend code (available in 0:42)" and "Use a different email" · staff: authenticator step · "Lost access to your email" → Dialog. |
| **Verify dialog** | Opened by `403 recent_auth_required`. Title "Confirm it's you"; body names the protected action ("to withdraw USD 40.00"); SegmentedControl Authenticator / Email code (only methods the identity has); one OTP input; on success the action retries once while its button stays busy behind the dialog. |
| **MFA enrollment** | Scan-first modal with backend QR, "Can't scan? Show setup key" disclosure + copy, code input. Recovery codes in a separate modal: mono codes, Copy, Download .txt, acknowledgement checkbox before "Done". |
| **RankStage** | §11.2. |

### 6.10 Iconography and real marks

- **Phosphor Icons, Regular**, one same-origin SVG sprite (`/icons.svg`, only used icons, < 25 KB), `<svg><use href="/icons.svg#name"/></svg>`, `currentColor`, sizes `--icon-*`. Decorative icons `aria-hidden="true"`; lone icons get an accessible name.
- Admin modules each get a distinct icon (list in 03 §2.5).
- **No emoji as icons. No drawn imitations of real logos.** Real marks only, full colour from official kits, each with a text label: Google, USDT, BNB Smart Chain, NOWPayments, and game logos where rights are confirmed (otherwise the game name in type).

---

## 7. Navigation and page layout conventions

### 7.1 Shells

| Shell | Structure | Register |
|---|---|---|
| **Storefront** | Skip link · Header (sticky) · Game bar (game sub-pages only) · `<main id="main" data-register>` · Footer · Mobile action bar (product/purchase/configurator < 1024) · Toast region | World or Ledger per page |
| **Workspace** (customer, booster) | Header (portal mark, wallet chip, bell, avatar menu) · Rail 240 px at `lg+` / top tabs at `md` / bottom bar (5 items, labels always shown) below 768 · `<main data-register="ledger">` | Ledger |
| **Admin** | Header (Admin mark, module search Ctrl/⌘+K, environment label if not production, avatar) · grouped sidebar collapsible to 64 px · breadcrumbs · page header (h1 + primary action) | Ledger, `data-density="compact"` default |
| **Record** | §6.9 Record shell inside a workspace or admin shell | Ledger |
| **Sign-in** | Still gate-art aperture 6 cols (≥ 1024 only) · Ledger panel 4 cols | World + Ledger |

### 7.2 Storefront header

```
[logo] [Games ▾] [Boosting] [Shop] [Accounts] [News]          [Help] [Sign in | Wallet chip · Avatar ▾]
```

- 64 px, solid `--canvas`; a 1 px `--line` bottom border appears after 8 px of scroll. **No transparency, no blur.** Sticky.
- **Games** opens a mega-menu popover: live games as large rows with aperture thumbnails and service links, then "More games coming" as a plain list.
- **Service links** go straight to the live game's section while one game is live; with two or more they open "Shop for which game?" (03 §2.2). Inside a game they point to that game. A service off for every live game is hidden.
- **Help** → `/contact`, in the same position on every page (WCAG 3.2.6).
- Current section: `aria-current="page"` + 2 px `--action` underline.
- Below 1024: logo, compact wallet chip, **Menu** button → full-screen sheet with the same destinations as large rows.
- Global search is not shown until its corpus is defined (§15.2 item 7).

### 7.3 Game bar, footer, workspace navigation

- **Game bar** (56 px, sticky under header) on `/games/:slug/*` except the hub: 32 px thumb aperture + game name, then Boosting · Shop · Accounts · News · Reviews as tab-looking links with `aria-current`. Phones: horizontal scroll with edge fade hints and the current link scrolled into view. Replaces the full-height hero on sub-pages.
- **Footer:** four columns at `lg` (Services, Help, Policies, PLAYORA); one column of disclosures on phones. Contact channels from the CMS. Payment marks (NOWPayments, USDT, BNB Smart Chain) with text. "PLAYORA team" operator label. No social-proof numbers.
- **Customer primary nav:** Overview · Orders (waiting-for-you count) · Messages (unread) · Wallet · Selling. Secondary items in the avatar menu and rail foot.
- **Booster primary nav:** Home · Orders · Calendar · Earnings · Wallet.
- **Admin groups:** Workspace, People, Catalog, Commerce, Money, Content, Operations (03 §2.5). Owner-only modules are hidden, not disabled. Finance views are sub-routes.

### 7.4 Page templates

| Template | Layout at 1440 (12 cols) | At 390 |
|---|---|---|
| **Home hero** | Text box 6 cols (h1 display, fact line, actions, four service rows) · hero stage 6 cols (§15.2 item 12; spec §6.5) | Stage poster 46svh · h1 · fact · 2 × 2 service tiles (88 px) · "Sell your account" |
| **Home story** (≥ 1024) | Chapter text 6 cols · sticky story stage 6 cols (spec §6.3) | Chapter posters inline; Climb chapter live |
| **Game hub header** | Stage 7 cols · text box 5 cols, ≈ 40% of first screen | Stage poster 40svh · h1 · services as 96 px rows |
| **Product list** | h1 · ListFilters · grid (container queries: 3–4 cols) · Load more | 1 col (accounts, packages) or 2 (shop, games) |
| **Product detail** | Media 7 cols · sticky buy panel 5 cols | Single column + mobile action bar |
| **Purchase review** | Dialog 760 px | Full-page step |
| **Reading** | 68ch body; policies add 3-col sticky contents | 68ch; "Contents" disclosure |
| **Workspace page** | Rail + h1 + Ledger sections | Bottom bar + h1 + stacked sections |
| **Admin A–E** | Queue list · Record workspace · Editor (form 8 + preview 4) · Ledger view · Settings form (04 §14.1) | Read-only below 768 |

Every page: skip link, one h1 focused on route change, landmarks (`header`, labelled `nav`s, one `main`, `footer`).

### 7.5 Mobile action bar

On product detail, purchase steps and the configurator below 1024: fixed bar with the price or estimate (`--money`) and the step's primary button (`lg`). Height `--actionbar-h`; the page reserves it in `padding-bottom` and `scroll-padding-bottom`; sits above `env(safe-area-inset-bottom)`; hides while the on-screen keyboard is open (`visualViewport` check).

---

## 8. Forms, buttons, cards, tables, dialogs and feedback — behaviour rules

Anatomy is in §6; this section fixes behaviour so every flow feels the same.

### 8.1 Forms

- Validate **on blur and on submit**, never per keystroke (format masks such as the wallet address validate 600 ms after typing stops).
- Failed submit with **several** errors → focus the error summary at the top (links to each field). With **one** error → focus that field.
- Errors say what happened and how to fix it ("That code has expired. Send a new one.").
- Group with `fieldset`/`legend`; labels always visible; placeholders are examples only.
- Redundant entry (3.3.7): MLBB ID, Zone ID, recipient and contact details are prefilled from the last order and stay editable.
- Drafts survive polling, navigation and step-up verification. Leave guards are one Dialog, not an inline alert.
- Prefer **enabled buttons that explain errors**. Disable only when the action is truly impossible (paused checkout), with the reason shown.

### 8.2 Tables

Rows are links; numeric columns right-aligned and tabular; money in `--money` with sign and word ("Credit" / "Debit"); empty, loading and error states from PanelState; tables wider than the screen scroll inside a labelled region (the only allowed horizontal scroll).

### 8.3 Dialogs

Use a Dialog for short, focused tasks (review, confirm, verify, in-chat form, top-up, withdraw). Use a **full page** for multi-minute tasks with uploads or long input (selling flow `/sell/new`). Confirmations name the effect and the amount.

### 8.4 Purchase vocabulary (one label per step)

| Step | Button |
|---|---|
| Choose → Details | "Continue" |
| Details → Review | "Review order" |
| Review (all products) | "Continue to payment" |
| Custom boost review | "Request a quote" |
| Payment | "Pay USD 24.90" or "Top up USD 4.90" |
| Quote / Sale offer | "Accept quote" / "Accept offer" |
| Top-up / Withdraw | "Continue to NOWPayments" / "Withdraw USD 40.00" |

### 8.5 State catalogue

| State | Treatment |
|---|---|
| Loading (page) | SSR first; client regions show Skeletons; nothing under 300 ms |
| Loading (action) | Button busy with stable label; double submit blocked by ref |
| Empty | Small PanelState; homepage hides empty sections entirely |
| Error (region / form / page) | PanelState + Try again / inline + summary / error page with one next action |
| Success | Inline confirmation in place (icon + sentence); toast only for background actions; **payment success is a page state** |
| Unavailable | Muted card, "Coming later", not a link |
| Paused | Calm notice with what still works ("Top-ups are paused. Your balance is safe and orders already paid continue.") — never simulated |
| Changed underneath | Inline notice + consent reset, announced politely |
| Waiting on someone | StatusPill + one-line next step |

---

## 9. Accessibility and contrast rules (WCAG 2.2 AA — acceptance criteria)

| Criterion | Rule in this system |
|---|---|
| 1.1.1 | Aperture alt rules (§5.5); icon naming (§6.10) |
| 1.3.1 | Real headings, lists, tables, fieldsets; status in text |
| 1.4.1 | Icon + word with every status, selection and error |
| 1.4.3 / 1.4.11 | Only pairs from §3.4; control boundaries use `--line-control` (≥ 3.74:1) |
| 1.4.4 / 1.4.10 | Usable at 200% zoom and 320 px with no horizontal scroll (tables excepted) |
| 1.4.12 | **No fixed-height text containers** anywhere (use `min-block-size`) |
| 1.4.13 | Tooltips dismissible, hoverable, persistent |
| 2.1.1 / 2.1.2 | Everything by keyboard; dialogs trap and release |
| 2.2.2 | Anything moving > 5 s has a visible Pause control, stops off-screen and when the tab is hidden (D3) |
| 2.4.1 | Skip link to the single layout-owned `<main id="main">` |
| 2.4.3 | DOM order = visual order; route change focuses the h1 |
| 2.4.7 / 2.4.11 | Focus ring never removed; scroll padding clears header, game bar and action bar |
| 2.5.7 | No drag-only actions (uploader, galleries, steppers have buttons) |
| 2.5.8 | Targets per §4.5 |
| 3.2.6 | Help in the same header and footer position everywhere |
| 3.3.1 / 3.3.3 | Specific inline errors with the fix |
| 3.3.4 | Review step before every payment and withdrawal; confirmations name the amount |
| 3.3.7 | Prefill from last order |
| 3.3.8 | Passwordless; OTP paste and autofill allowed; Google option |
| 4.1.3 | One polite + one assertive region; `announce()` helper; complete phrases ("Order 4F2A: PLAYORA sent a message") |

Testing at R10: axe in every e2e spec, keyboard-only per journey, VoiceOver (Safari/iOS) and NVDA (Firefox), 200% zoom, forced colours, reduced motion, real devices including WebKit.

---

## 10. Motion

### 10.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 90 ms | Press feedback, checkbox tick |
| `--dur-fast` | 140 ms | Hover, colour and border changes, tooltip |
| `--dur-base` | 200 ms | Menus, popovers, disclosure, tab crossfade, image fade-in |
| `--dur-slow` | 280 ms | Dialog and sheet entry; art zoom on hover |
| `--dur-world` | 420 ms | Portal passage, hero entrance, rank-stage move |
| `--ease-standard` | `cubic-bezier(.2, 0, 0, 1)` | Most transitions |
| `--ease-enter` | `cubic-bezier(.05, .7, .1, 1)` | Arrivals (decelerate) |
| `--ease-exit` | `cubic-bezier(.3, 0, .8, .15)` | Departures; exit duration = 65% of entry |
| `--ease-linear` | `linear` | Progress and spinners only |

Ledger feedback stays within 90–200 ms; World transitions use 240–420 ms.

### 10.2 Rules

1. Animate **`transform` and `opacity` only** (colour/border transitions allowed for hover). No layout shift.
2. **Motion explains a change.** No attention pulses, shimmer, scroll-reveal of content, parallax or motion of text, or tilt of cards and UI. Idle loops and ambient drift are banned **outside stages**; inside the hero and hub stages, the spec's bounded ambient (§12.3: Full tier only, stops after 20 s idle, visible Pause) is the only allowed idle motion.
3. Interruptible: a new state cancels the old animation and sets the final state explicitly; correctness never depends on `animationend`.
4. **Reduced motion — one mechanism** in the `tokens` layer: `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduce"]` (SSR default until hydration) set every duration to `0.01ms`, disable view transitions and scroll-driven animation, and show final states. Nothing stays hidden. The same signal selects the Static scene tier (posters) unless the visitor sets "Animated scenes: On" in the footer (spec §4.4).
5. Lists stagger 30 ms per item, maximum 8 items.
6. **Scenes:** one live renderer per document and one live stage at a time (spec §4.3). Scroll may drive a scene's camera only on the home story, through native scrolling (spec §6.4); it never drives text or content. Portal passage is navigation.
7. No motion near money except "Money settles" and button feedback. No stage in review, consent, payment, wallet or any price figure's region.

```css
@layer tokens {
  :root {
    --dur-instant: 90ms; --dur-fast: 140ms; --dur-base: 200ms; --dur-slow: 280ms; --dur-world: 420ms;
    --ease-standard: cubic-bezier(.2, 0, 0, 1);
    --ease-enter: cubic-bezier(.05, .7, .1, 1);
    --ease-exit: cubic-bezier(.3, 0, .8, .15);
  }
  @media (prefers-reduced-motion: reduce) {
    :root { --dur-instant: .01ms; --dur-fast: .01ms; --dur-base: .01ms; --dur-slow: .01ms; --dur-world: .01ms; }
  }
  html[data-motion="reduce"] { --dur-instant: .01ms; --dur-fast: .01ms; --dur-base: .01ms; --dur-slow: .01ms; --dur-world: .01ms; }
}
```

### 10.3 Standard interactions

| Interaction | Behaviour |
|---|---|
| Button hover / press | Background to hover token (`--dur-fast`) / `scale(.98)` (`--dur-instant`) |
| Linked card hover | Border `--line-control` or link underline, `--dur-fast`; no lift (§15.6 item 32) |
| Art in aperture hover | `scale(1.03)` inside the clip, `--dur-slow` |
| Text link hover | Underline draws 0 → 100%, `--dur-fast` |
| Dialog / sheet entry | `@starting-style` from `opacity: 0; translate: 0 12px` / `translate: 0 100%`, `--dur-slow`, `--ease-enter` |
| Popover / menu entry | From `opacity: 0; scale: .97` at the anchor, `--dur-base` |
| Tab switch | Crossfade, `--dur-base` |
| Disclosure | Height via `interpolate-size: allow-keywords` where supported, else instant |
| Page navigation | None in the same register; aperture morph between World pages with a shared aperture |
| Home hero entry (once) | Text box rises 12 px + fades (`--dur-world`); on a live stage the portal's arcs turn into place, 900 ms, once per session (spec §6.5). Without a stage poster yet, the aperture opens (clip inset 8% → 0) as before |
| Money settles | Changed figure counts to its value in 300 ms in `--money`, then rests; instant under reduced motion |

---

## 11. 3D visual principles and performance constraints

The complete design is [docs/redesign/threejs-experience-spec.md](docs/redesign/threejs-experience-spec.md) ("Through the Portal", owner instruction of 13 November 2026, §15.4). This section summarizes it; the spec prevails on any 3D point.

### 11.1 Principles

- **The O is a portal you look through, step through and return through.** One world and one object family (portal, terrace, plinths, rank tokens, climb path, item illustrations) across every scene; no unrelated floating objects, particles or generic effects.
- **The scene shows the state the HTML states.** Scenes illustrate the page's text and real form state; they never hold prices, decisions or order state.
- **World to choose, Ledger to pay.** Stages only on the surfaces in §5.6. Review, consent, payment, wallet, workspaces, booster and admin stay art-free, except the confirmation moments (§11.2).
- **Still is a finished state.** Every stage has an SSR poster that is the complete static experience; scenes settle and stop rendering.
- **Progressive enhancement:** Static, Light and Full tiers (spec §4.2); one renderer per document; demand rendering; posters on any failure.
- **Input:** bounded camera look on hero and hub stages (fine pointer, Full tier), inspect rotation with button and key equivalents on product stages, plinth selection on the configurator through the same handlers as the HTML controls. No tilt of cards or UI.

### 11.2 The moments

| Moment | Where | Spec |
|---|---|---|
| **Portal stage** | Home hero, game hub header | §6.5, §7: the 3D O with the game's world through its opening; service rows and cards change the view (420 ms dissolve); bounded ambient with Pause in Full |
| **Home story** | Home, Paths → Climb → How buying works | §6: one sticky stage (≥ 1024) driven by native scroll; posters below 1024; ends by stepping out of the portal and flattening it into the O. Chapters `min-block-size: 60svh`, text centred, chapter switch at 60% of the viewport (owner, 14 November 2026). Climb chapter: below 1024 the stairway poster sits above its selects; at ≥ 1024 on the Static and Light tiers the sticky stage shows the stairway and the text column shows only the compact current → target emblem pair that follows the selects (never a second stairway picture) |
| **Rank Ascent** | Custom boost (Goal, Details) | §8: ten plinths with division notches, tokens with star pips, a solid jade path one segment per rank level crossed (§15.1 item 2), a loadout tray for chosen options; derived from the real form state; the CSS RankStage is the static tier |
| **Climb preview / package stage** | Boosting list (≥ 1024); package detail | §9.1–9.2: published endpoints only; the list preview follows the hovered or focused package; the package stage frames once and stays still |
| **Item stage** | Shop item, shared-art diamond items only | §9.3: crystal cluster sized by a tier of the amount the card already displays; inspect with buttons and arrow keys; amount, region and price stay HTML |
| **Confirmation moments** | Request confirmation, payment success block, completion block | §10: request received (portal drawn, closed), payment confirmed (portal opens; MLBB lobby-entry variant; camera still; nothing played yet), completed (shop; boost only with a customer-visible refund indicator). Gated on server state — payment: `settled` **and** still `queued`, no assignment, no shop delivery or refund — first observation only, the most advanced state only, removed if the state moves on, fail closed without storage, Skip, text first, no sound, no replay |
| **Portal passage** | GameCard → hub; ListingCard → listing | View Transitions, unchanged |

### 11.3 Budgets and performance rules

Targets until measured (spec §15). The 60–90 KB World depth allowance and the "home under 1 MiB" figure are superseded by these categories.

| Item | Target |
|---|---|
| Home route JS (incl. scene gate ≤ 2 KiB) | 12 KiB gz (unchanged) |
| Home CSS / root CSS | 8 KiB gz / 9 KiB gz (unchanged, D7) |
| Hero poster | ≤ 110 KB AVIF at 1680 w; ≤ 45 KB at 768 w |
| Shared runtime (`three` + scene host) | ≤ 150 KB gz, counted once per session |
| World family; each scene module | ≤ 25 KB gz; ≤ 20 KB gz |
| Automatic deferred code per route | Home Full and Light ≥ 1024 ≤ 235 KB gz; home 768–1023 ≤ 215 KB gz; home phone, configurator, hub, package, item, moment ≤ 195 KB gz |
| Automatic deferred bytes (code + textures + posters) over each route's measured baseline | Home: Full ≥ 1024 ≤ 635 KB; Light ≥ 1024 ≤ 585 KB; Light 768–1023 ≤ 490 KB; phone ≤ 440 KB; Static ≤ 360 KB (≥ 1024) / 180 KB (< 1024). Configurator and shop item ≤ 220 KB; package ≤ 265 KB; hub ≤ 300 KB; moment ≤ 325 KB (spec §15.1 table, from real file sizes) |
| Frames | During continuous animation: Full CPU+GPU p95 ≤ 12 ms and rAF p95 ≤ 16.7 ms (desktop reference); Light rAF p95 ≤ 33 ms (phone reference) |
| Fonts, icons, images | As before: Mona Sans ~45–60 KB; Geist Mono subset < 10 KB; icon sprite < 25 KB; AVIF → WebP → JPEG |
| Web vitals | LCP ≤ 2.5 s (mid-range phone), CLS < 0.1, INP ≤ 200 ms |

Deferred bytes are reported separately and never hidden in shared chunks; localhost desktop figures are never presented as phone performance; a missed target follows the spec's simplification order (§15.4) and, if still missed, becomes an owner decision. Booster and admin builds contain no 3D code.

CSP: no inline styles in SSR (dynamic values through CSSOM `setProperty` after hydration or generated classes), no font/script/style CDNs, scripts by nonce only; the 3D release uses no workers, WASM or blob URLs.

---

## 12. Responsive adaptations

| Element | xs–sm (< 768) | md (768–1023) | lg–xl (≥ 1024) |
|---|---|---|---|
| Header | Logo · compact wallet chip · Menu sheet | Same + Help | Full links |
| Home hero | Stage poster 46svh (static), text below, 2 × 2 service tiles | Live stage (Light) 50% beside text | Text 6 cols · stage 6 cols (Full) |
| Game hub header | Aperture 40svh, services as rows | Aperture 50% beside text | Aperture 7 · text 5, ≈ 40% screen |
| Game bar | Scrollable links | All visible | All visible |
| Grids | 1 col (accounts, packages) / 2 (shop, games) | 2–3 | 3–4 (container queries decide) |
| Product detail | Single column + action bar | Single column, wider media | Media 7 · sticky buy panel 5 |
| Purchase review | Full page | Dialog 760 | Dialog 760 |
| Filters | Bottom sheet | Right sheet | Popover |
| Workspace nav | Bottom bar (5) | Top tabs | Left rail |
| Admin | Read-only views; editors say "Use a larger screen for editing" | Collapsed sidebar | Full sidebar |
| Tables | Stacked cards | Scrolling region | Full table |
| Dialogs | Full-height sheets (< 480) | Centred | Centred |
| Aperture radius | 20 | 20 | 28 |
| Home sections | Hero per template; others natural height; story chapters show posters, Climb live | As phones, two-column where it fits | Hero `min-block-size: 100svh`; story chapters `min-block-size: 50–60svh` beside the sticky stage (spec §6.3); others natural height (§15.1 item 3) |

Also: landscape phones cap aperture heights at 60svh; `touch-action: manipulation` on controls; hover never carries information; the action bar hides with the keyboard.

---

## 13. Anti-patterns and prohibited inconsistencies

### 13.1 Never

- Glass panels, `backdrop-filter` blur, translucent overlays over art, scrims behind hero text.
- Mint/jade headline text; champagne buttons, borders or decoration; violet or lavender anywhere; neon, HUD, terminal or glitch styling.
- Uppercase letter-spaced kickers or labels; `text-transform: uppercase`.
- Art on Ledger pages (confirmation moment regions excepted, spec §10); game art outside a portal (2D aperture or 3D portal opening; NewsCard excepted); more than one 2D aperture style; ambient full-page backgrounds; a stage on any surface not listed in §5.6.
- In scenes: particles, fireflies, sparkles, bokeh, volumetric beams, bloom or other full-screen post-processing, gold or brass materials, champagne, violet, text, spinning objects, idle bobbing, forced camera travel outside the moments, scroll interception, more than one live renderer.
- Carousels (reviews, games, offers), auto-advancing galleries, captions under pictures, tilt of cards or UI, parallax or any motion of text, scroll-fade-in cards, shimmer skeletons, attention pulses, confetti, flashing.
- Gradients on UI surfaces or buttons.
- More than one shadow value; shadows on cards.
- Pill-shaped buttons; radius above 12 px outside apertures.
- "From" before a price range; a count below 10; counts of games, regions or service types; invented figures, reviews, guarantees or delivery promises.
- A consent checkbox that is pre-ticked, hidden in a disclosure, or survives a price/terms change; a disabled confirm button used to signal missing consent.
- Field errors in toasts; payment success shown only as a toast; full-page spinners.
- Six-box OTP inputs; blocked paste; placeholder-as-label; validation on every keystroke.
- Colour as the only signal; hover as the only signal; drag-only actions; removed focus outlines.
- Fixed-height text containers; `100vh`; horizontal page scroll (except table regions).
- Emoji as icons; drawn imitations of real logos.
- Supplier names, sourcing or markup in customer views.

### 13.2 Enforced by lint (stylelint + ESLint)

| Rule | Where |
|---|---|
| `color-no-hex`, `color-named: never` | Everywhere except `tokens/` |
| `declaration-no-important` | Everywhere except `overrides` and `forced-colors` blocks |
| Allowed values only for `font-size`, `border-radius`, `z-index`, `transition-duration`, media-query widths | Tokens only; media widths 480/768/1024/1280 |
| `selector-max-specificity: 0,3,0`; no `html`-prefixed or element-qualified selectors outside `base` | All layers |
| Ban `text-transform: uppercase` | All layers |
| Ban `style={{…}}`, raw `showModal()`, raw `<details>`, argument-less `toLocale*()` | TSX |
| `react-router` imports only in `portal-router.tsx` | TSX |

### 13.3 Consistency checks for the design gate

- Every money figure is champagne + tabular; nothing else is champagne.
- Every jade element is actionable or a selection/status indicator.
- One primary button per region; labels match §8.4.
- Status shown with icon + word + colour from §3.6.
- Spacing values come from §4.1; section gaps from the register rhythm.
- **"Today, tidied up" check:** a screen that keeps glass, mint headlines, kickers, full-page ambient drift or a full-height hero on a sub-page fails review (01 §4.10).

---

## 14. Implementation notes (for R1–R3, not authorized yet)

```css
@layer reset, tokens, base, primitives, patterns, features, overrides;
```

| Layer | Contents |
|---|---|
| `reset` | Modern reset, no colours |
| `tokens` | Primitives, semantic tokens, register/portal/density themes, motion, reduced-motion mechanism — the only place for hex |
| `base` | Element selectors: `html`, `body`, headings, links, `:focus-visible`, selection, `forced-colors` |
| `primitives` | One file per primitive (`ui/primitives/`) |
| `patterns` | One file per pattern (`ui/patterns/`) |
| `features` | Feature CSS, semantic/component tokens only |
| `overrides` | Utilities (`.visually-hidden`, `.wrap`), the only `!important` |

Markup hooks: `<main data-register="world|ledger">`, `<body data-portal="customer|booster|admin">` (portal identity is shown by name and symbol, never colour), `data-density="compact|comfortable"` on admin tables.

Before implementation (R1): confirm `tnum` in the shipped Mona Sans build; licence files; `appearance: base-select` and anchor-positioning support with the specified fallbacks; measure `--scrim` against real backgrounds; measure NewsCard text per card; measure the 3D experience against spec §15 (S1 slice first).

---

## 15. Design decisions

These came from conflicts between the approved documents or from inputs they leave open.

### 15.1 Approved by the owner (12 November 2026)

The owner replied "Accept them" to accepting the provisional rules for items 1–4 and 6. These rules are now part of the specification and **supersede** the conflicting lines in 04 §2.1, §2.3 and §5.2 and 02 §3.1.

| # | Decision | Conflict it resolved | Approved rule |
|---|---|---|---|
| 1 | **Featured offer treatment** | 04 §2.3 gave featured cards "a 1 px champagne rim on the aperture"; 01 §4.2 and 02 §2.2 say champagne is for money only, and §5.5 allows one aperture style. | Standard jade aperture rim; a neutral "Featured" Badge; champagne only on the price; "N remaining" and "Ends in 2 days" as `--text-muted` metadata. "Champagne = money" stays absolute. |
| 2 | **Rank-stage path stroke** | 04 §5.2 specified "a jade gradient stroke"; 01 §4.2 says no gradients on UI. | Solid `--action` stroke; "lit" progress shown by segmented dashes, one per rank step (opacity steps, never a gradient). |
| 3 | **Homepage sections at ≥ 1024** | 04 §2.1 set `height: 100svh` per section; §9 forbids fixed-height text containers (WCAG 1.4.12 / 1.4.10), and short sections would leave empty screens. | Hero only: `min-block-size: 100svh` (never `height`). All other home sections take their natural height with `--space-section` (World) between them. |
| 4 | **Geist Mono glyph coverage** | 02 §3.1 subsets Geist Mono to hex digits and a few symbols, but ProtectedField values (arbitrary characters) and recovery codes also use mono. | The < 10 KB hex/digit subset stays the default. ProtectedField reveals and recovery codes use a full printable-ASCII Geist Mono file loaded **on demand**, only on pages that reveal them; its size is measured at R1. |
| 6 | **Light mode** | The brief asked for light/dark "if appropriate". | Dark only, plus forced-colours and print. No light theme. |

### 15.2 Still open

Each has a **provisional rule** this file applies until the owner answers.

| # | Decision | Gap | Provisional rule | Recommendation |
|---|---|---|---|---|
| 5 | **World depth source asset** | D4 approves the WebGL hero effect, but it needs a depth map for the MLBB key art; who produces it and its rights review are not specified. | Hero ships with the static image; the effect is added only when a reviewed depth map exists. | Decide the source (generated in-house vs commissioned) under the existing rights review. **Answered 13 Nov 2026 for the preview:** use the existing in-house map for the local implementation and preview only; the key art's publication-rights check stays open (spec §20.1 D-3D-1). |
| 7 | **Header search** | 02 §6.2 shows "[search?]" in the header; 04 §3 says no search until the API searches all games; no corpus is defined. | No header search. | Decide the corpus (games only, or products and news) before adding it. |
| 8 | **Placeholder game pages indexing** | 04 §4 leaves open whether placeholder game hubs stay indexed. | Unchanged from today (published, indexed). | Decide index / noindex. |
| 12 | **Home hero proportions at ≥ 1024** | §7.4 sets text 5 cols · aperture 7 and 04 §2.2 orders actions before the four service rows. At `--fs-display` the 5-col h1 wraps to 5–6 lines, pushing the service rows (the page's primary action, §1.3 principle 1) below the first screen at 1024×768 and 1280×800; §2.2 allows no ninth size to shrink it. | Text 6 cols · aperture 6 from 1024; the four service rows come before "Sell your account"; one-line service descriptions from 1280 (working copy short enough never to be cut). Measured last-row bottom: 638/707/753 px (one live game) and 702/793/814 px (two) at 1024×768/1280×800/1440×900. | Accept 6/6, or keep 5/7 and allow the service rows below the first screen at 1024–1280. |
| 9 | **Final copy** | 04 §16: headlines and labels are working text. | Working text from 03 §8 and 04. | Owner copy review before the rendered preview is accepted. **13 Nov 2026:** working copy for the 3D preview, reviewed by the owner on screen; amounts, states and promises always from real data (spec §20.1 D-3D-3). |

### 15.3 Owner instruction: the design decides (12 November 2026)

The owner replied: "do exactly whatever the design saying, dont care about my earlier talks, i want to let the design complete as it decides then at the end i decide all". For the redesign this file now prevails over earlier owner design instructions that conflict with it (recorded in `AGENTS.md`, REDESIGN238 design authority). The audit §5 invariants and the business, financial, security and privacy rules still apply. Conflicts this settles:

| # | Earlier instruction | Rule now in force |
|---|---|---|
| 10 | CHECKOUT178 and ACCOUNTS166 put consented terms in closed disclosures. | §6.9 ConsentCheckbox: a scrollable terms box directly above the checkbox, "Open full terms in a new tab"; never inside a disclosure (§6.5). |
| 11 | The 12 November multi-game homepage (generic h1, every-game card section). | 04 §2: h1 names the live game ("…for Mobile Legends", "…and more" with several live games); aperture shows the first live game's key art; one "More games coming" line [D9]. |
| — | Confirmed: after a preview with a second live game (Dota 2), the owner replied "Its ok, continue with the design spec". | Item 11 stands; the homepage stays built around the first live game. |

### 15.4 Owner instruction: the Three.js experience (13 November 2026)

The owner asked for a much richer Three.js experience — interactive 3D hero, product and service visualizations, dimensional environments, scroll-driven storytelling, input-responsive objects, custom materials and shaders, sophisticated transitions and subtle background depth — and explicitly authorized revising the earlier visual restrictions that prevent it, keeping the recognizable Direction C identity. The permission covers presentation and interaction only; business, financial, security, privacy, authentication and API rules and the audit §5 invariants are unchanged (`AGENTS.md`, THREEJS239). The design is [threejs-experience-spec.md](docs/redesign/threejs-experience-spec.md). Approval of the specification does not authorize implementation; the owner sends the aligned prompt for that.

| # | Earlier rule | Rule now in force |
|---|---|---|
| 13 | WebGL only for the one-shot home World depth effect (D4; old §11.2) | Three.js on the stage surfaces of §5.6, one shared renderer, Static/Light/Full tiers (spec §4) |
| 14 | Rank stage is CSS 3D only (old §11.2; 04 §5.2) | Rank Ascent scene (spec §8); the CSS RankStage is the static tier and fallback |
| 15 | One dealt effect per page (old §10.2 rule 6, §11.1) | One live renderer per document, one live stage at a time (spec §4.3) |
| 16 | No pointer tilt or pointer-driven objects (old §11.1) | Bounded camera look, inspect and plinth selection with HTML equivalents; no tilt of cards or UI (spec §12.2) |
| 17 | No idle loops, no ambient drift anywhere (old §1.3 rule 5, §10.2 rule 2) | Ambient only in hero and hub stages, Full tier, stops after 20 s idle, visible Pause (spec §12.3); still banned outside stages |
| 18 | No scroll-driven animation for 3D (old §10.2; 06 §2 item 6) | Native-scroll-driven scene camera on the home story only; text and content never scroll-driven (spec §6.4) |
| 19 | Art only inside apertures (old §1.3 rule 3, §5.5) | Game art only through a portal: 2D aperture or the 3D portal opening; procedural objects may stand on the stage terrace (§5.6) |
| 20 | No art on Ledger pages | Unchanged except the confirmation moment regions, gated on server-confirmed state (spec §10) |
| 21 | World depth budget 60–90 KB gz; home under 1 MiB (old §11.3, D4) | Budget categories of §11.3 (spec §15), targets until measured |
| 22 | Home hero art in an aperture | Hero and hub become portal stages with SSR posters; the aperture stays until posters exist (spec §6.5, §16.3) |

**Owner decisions on the specification (13 November 2026, spec §20.1):** the existing in-house depth map may be used for the local implementation and preview only (publication rights still open); featured offers stay after the story; working copy for the preview, with every amount, state, queue and notification statement taken from real data; the boost completion moment only where existing data reliably establishes eligibility including refunds, with no backend or API change; posters, the emblem atlas and the baseline measurement proceed as specified; emulation is reported separately from physical-device results. The owner then instructed that these decisions be recorded only — **implementation has not started.**

**Revision (13 November 2026, owner's revised creative brief):** the dominant portal composition (ring, opening, terrace) is replaced by "Your next rank, made tangible": the game's key art as a layered 2.5D valley the camera moves through, services as places along its path, rank markers as basalt monoliths rising toward the citadel, and moments as an arrival in the valley. Spec §R records the superseded rules; the storyboard is `docs/redesign/threejs-storyboard-2026-11-13.md`. Identity, colour semantics, motion limits and every non-visual rule are unchanged. Local preview only; nothing is committed, published or deployed. The owner then replaced the MLBB key art and the frame objects with seven chosen Pinterest pictures (unlicensed; preview only) and ranks laid onto the paths those pictures paint (spec §R, "Owner art selection"). On 13–14 November the ui-ux-pro-max, design-taste-frontend and Three.js skills set the direction (layered dioramas in hard-edged apertures, one continuous camera flight, current/target emblems only, bounded effects, no live WebGL in the phone story), and the Pinterest pictures were replaced by original generated images, which the owner approved for publication on 14 November (they ship with the 3D experience; its release is still open) (spec §R, "Skill decisions and generated pictures").

**Retained** (spec §2.2): dark only; token palette; jade = action/selection, champagne = money and never in scenes; no violet; no glass, scrims or words on art (D5 excepted); no carousels, card tilt, text motion, scroll-reveal, shimmer, confetti or flashing; no full-page ambient backgrounds; no motion near money; staff panels plain and free of 3D code (invariant 21); natural-height sections other than the hero and the home story's scroll-distance minimums.

Verification items (not owner decisions; resolved by measurement at R1): Mona Sans `tnum`; root CSS within 6 KiB or measured need for D7's 9 KiB; scrim contrast; NewsCard per-card contrast; the 3D budget categories of §11.3 (spec §15); browser support for `base-select`, anchor positioning, `interpolate-size` and View Transitions with the specified fallbacks.


### 15.5 Approved after the independent design review (14 November 2026)

From [07-design-review.md](docs/redesign/07-design-review.md) §6. The owner replied "Yes, use 50–60svh" and then "Accept all four DESIGN.md changes, fix remainings".

| # | Decision | Rule now in force |
|---|---|---|
| 23 | Home story chapter height | Chapters at ≥ 1024 take `min-block-size: 60svh` with centred text; the chapter switch line is 60% of the viewport. Replaces the one-screen chapters of the 13 November skill decisions (§11.2, §12). |
| 24 | Font name and axes | The shipped family is Playora Sans, a renamed Latin subset of Mona Sans, `wght` 400–600, `wdth` 100–118 (§2.1). |
| 25 | Selection colour | `--selection` → `--green-600`, `--text` on it 7.17:1 (§3.3, §3.4). |
| 26 | Failure mark | Missing or failed art shows the PLAYORA "P" symbol at 30% (§5.5). |
| 27 | Climb text column at ≥ 1024 without a live scene | Compact emblem pair only; the stairway stays on the sticky stage (§11.2). |
| 28 | Rank stage composition | The unused part of the 10-step track is split on both sides, so the current → target pair and its lit path sit centred in the stage (transform only). Refines §15.1 item 2, which is otherwise unchanged. |

### 15.6 Approved after the unslop review (14 November 2026)

From [08-unslop-review.md](docs/redesign/08-unslop-review.md) §6. The owner replied "Apply all four".

| # | Decision | Rule now in force |
|---|---|---|
| 29 | "How buying works" | Drawn as the purchase stepper's node track, not oversized numerals (§6.5). |
| 30 | Home story close | When no featured offer is active, nothing follows the story but the next home section: the "Where to next" fallback (four service links already linked by the header, hero rows and story) is removed under §1.3 rule 7. Supersedes the 13 November ui-ux skill decision that the story falls back to the service links (`docs/redesign/reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md`). "Skip the story" still lands on `#story-end`. |
| 31 | Page loader | Skeletons where the final layout is known; the single-ring loader elsewhere, one loop only (§6.6). |
| 32 | Card hover | No lift on any card; border or link underline, with the art zoom kept inside the aperture (§6.7, §10.3). |

### 15.7 Owner decision: one build with the 3D experience (15 November 2026)

During the release-readiness review ([10-release-readiness.md](docs/redesign/10-release-readiness.md)) the owner said "I want the final 3d version that has new images, not different builds and versions" and chose "Yes, make 3D the only build".

| # | Decision | Rule now in force |
|---|---|---|
| 33 | 3D release and the preview switch | Every storefront build serves the 3D experience with the generated pictures (`preview-public/`) and the posters rendered from it. The `VITE_3D_PREVIEW` build flag and the `?3d=preview` switch no longer gate it. The tier still decides what runs: reduced motion, Save-Data, forced colours, low memory, no WebGL 2 or "Animated scenes: Off" keep the Static posters (§10.2 rule 4). Supersedes the "preview only / release still open" lines in §15.4, and resolves the THREEJS240–241 open decisions on releasing the layout, adopting the rendered hero poster and shipping the posters. |
| 34 | MLBB depth map | Still preview-only (D-3D-1). The released scenes do not use it, and no build publishes it (`vite.config.ts`, `check-home-budget.mjs`). |

---

## Appendix — sources

- Approved: [01-visual-directions.md](docs/redesign/01-visual-directions.md) §4 (Direction C), §6.1 (D1–D10); [02-design-system.md](docs/redesign/02-design-system.md); [03-ux-architecture.md](docs/redesign/03-ux-architecture.md); [04-page-specifications.md](docs/redesign/04-page-specifications.md); invariants in [00-audit.md](docs/redesign/00-audit.md) §5.
- Process: [docs/redesign/DESIGN_CHANGE_GATE.md](docs/redesign/DESIGN_CHANGE_GATE.md); repository rules in [AGENTS.md](AGENTS.md).
- Reference systems studied (Awesome Design MD library, MIT): Linear, Spotify, Wise, Stripe, Cohere — principles only, see §1.4.
- Contrast values in §3.4 were computed from the token hex values with the WCAG 2.x relative-luminance formula on 12 November 2026.
