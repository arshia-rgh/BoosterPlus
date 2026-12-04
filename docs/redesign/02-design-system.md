# PLAYORA redesign — 02. Design system

12 November 2026 · Specification for review. Written against **Direction C, "Portal"** in [01-visual-directions.md](01-visual-directions.md). The owner approved Direction C on 12 November 2026; decisions D1–D10 were accepted as recommended the same day. No application code is changed by this document.

If the owner chooses another direction, §2 (token values) and the visual treatment lines of §6 change. The architecture (§1), scales (§3–§5), behaviour, states and accessibility rules stay.

---

## 1. Architecture

### 1.1 Layers

All CSS lives in cascade layers, declared once in the root stylesheet:

```css
@layer reset, tokens, base, primitives, patterns, features, overrides;
```

| Layer | Contents | Rules |
|---|---|---|
| `reset` | Modern reset (box-sizing, margins, media defaults) | No colours |
| `tokens` | `:root` primitive and semantic custom properties; portal and register themes | The only place hex values may appear |
| `base` | `html`, `body`, headings, links, `:focus-visible`, selection, `forced-colors` | Element selectors allowed here only |
| `primitives` | One file per primitive in `ui/primitives/` | Class selectors only; no element-qualified or `html`-prefixed selectors |
| `patterns` | One file per pattern in `ui/patterns/` | May compose primitives; no feature knowledge |
| `features` | Feature CSS | Uses semantic and component tokens only |
| `overrides` | Utilities (`.visually-hidden`, `.wrap`) | The only layer allowed `!important`, together with `forced-colors` blocks |

This removes the audit's cascade fights (§9.1): 41 `!important`, `html`-prefixed selectors, and two competing `:root` blocks.

### 1.2 Token tiers

1. **Primitive**: raw scales (`--green-950`, `--space-6`). Never used by components.
2. **Semantic**: meaning (`--canvas`, `--text`, `--action`, `--money`). Used by patterns and features.
3. **Component**: a component's knobs (`--btn-bg`, `--field-border`). Set from semantic tokens, overridable per variant.

### 1.3 Naming and markup conventions

- Components use a short class and data attributes for variants and states: `<button class="btn" data-variant="primary" data-size="md" aria-busy="true">`. This keeps selectors flat and avoids class soup.
- State always comes from the real attribute when one exists: `:disabled`, `[aria-invalid="true"]`, `[aria-expanded="true"]`, `[aria-current="page"]`, `[aria-selected="true"]`, `[aria-busy="true"]`. There are no `.is-active` classes.
- **CSP.** No `style=""` in SSR output. Dynamic values go through CSSOM (`el.style.setProperty`) after hydration or through generated classes (as `catalog/artwork-framing.css` does today). Lint bans the `style={{…}}` prop.

### 1.4 Lint enforcement

- stylelint: `color-no-hex` and `color-named: never` outside `tokens/`; `declaration-no-important` outside `overrides`; a list of allowed `font-size`, `border-radius`, `z-index` and `transition-duration` values (tokens only); `selector-max-specificity: 0,3,0`.
- ESLint: `no-restricted-imports` for `react-router` outside `portal-router.tsx`; ban raw `showModal()`, raw `<details>`, argument-less `toLocale*()`, and `style` props.

---

## 2. Colour

### 2.1 Primitives

```css
@layer tokens {
  :root {
    /* Green-black ramp (ground and surfaces) */
    --green-1000: #030A07;
    --green-950: #06110D;
    --green-900: #0C1A15;
    --green-850: #12241D;
    --green-800: #1A3027;
    --green-700: #2A4237;
    --green-600: #3A5647;
    --green-500: #6B8B79;
    --green-300: #86A094;
    --green-200: #A9BDB1;
    --green-50:  #EEF3EC;

    /* Jade (action) */
    --jade-400: #5BE3A0;
    --jade-300: #7FEBB6;   /* hover */
    --jade-500: #3FCB87;   /* pressed */
    --jade-100: #B8F5D3;   /* focus ring */
    --jade-ink: #04140C;   /* text on jade */

    /* Champagne (money) */
    --champagne-300: #E8C98A;
    --champagne-100: #F5E6C4;

    /* Status */
    --amber-300: #F2B95A;
    --red-300:   #FF8F80;
    --sky-300:   #8CC8F0;

    /* Tints for status backgrounds (on --green-950, 12–16% alpha) */
    --jade-tint:  rgb(91 227 160 / 0.12);
    --amber-tint: rgb(242 185 90 / 0.14);
    --red-tint:   rgb(255 143 128 / 0.14);
    --sky-tint:   rgb(140 200 240 / 0.12);
  }
}
```

### 2.2 Semantic roles

| Token | Value | Use | Measured contrast |
|---|---|---|---|
| `--canvas` | `--green-950` | Page ground, all portals | — |
| `--surface-1` | `--green-900` | Cards, header, sidebar | — |
| `--surface-2` | `--green-850` | Inputs, raised panels, dialogs | — |
| `--surface-3` | `--green-800` | Hover, selected row, pressed card | — |
| `--surface-sunken` | `--green-1000` | Code blocks, protected fields, chat composer well | — |
| `--text` | `--green-50` | Primary text | ≥ 12.5:1 on all surfaces |
| `--text-muted` | `--green-200` | Secondary text, labels' help | ≥ 7.1:1 |
| `--text-subtle` | `--green-300` | Metadata only (timestamps, counts) | ≥ 5.0:1 |
| `--action` | `--jade-400` | Primary button fill, links, selected indicators | ≥ 8.7:1 |
| `--action-hover` | `--jade-300` | | |
| `--action-pressed` | `--jade-500` | | |
| `--on-action` | `--jade-ink` | Text on `--action` | 11.7:1 |
| `--money` | `--champagne-300` | Every money figure | ≥ 8.8:1 |
| `--warning` / `--warning-bg` | `--amber-300` / `--amber-tint` | | ≥ 7.9:1 |
| `--danger` / `--danger-bg` | `--red-300` / `--red-tint` | | ≥ 6.4:1 |
| `--success` / `--success-bg` | `--jade-400` / `--jade-tint` | Always with an icon and words | ≥ 8.7:1 |
| `--info` / `--info-bg` | `--sky-300` / `--sky-tint` | | ≥ 7.8:1 |
| `--line` | `--green-700` | Decorative dividers only | below 3:1 by design |
| `--line-control` | `--green-500` | Input, checkbox and card boundaries that identify a control | ≥ 3.7:1 (WCAG 1.4.11) |
| `--focus` | `--jade-100` | Focus ring | ≥ 11.4:1 |
| `--scrim` | `rgb(3 10 7 / 0.72)` | Behind dialogs and sheets only | Measured against real backgrounds at R1 |

Rules:
- **Colour never carries meaning alone.** Every status has an icon and a word.
- **Jade is for action, champagne for money.** Neither is used for headlines or decoration.
- Status tints are backgrounds only; text on them uses the matching status colour or `--text`.

### 2.3 Status pills (order and conversation state)

LISTS232 coloured status by "whose move it is". The meanings are kept and mapped to the new tokens:

| Meaning | Token pair | Icon (Phosphor) | Customer wording |
|---|---|---|---|
| Your move | `--warning` on `--warning-bg` | `hand-pointing` | "Waiting for you" |
| PLAYORA's move | `--info` on `--info-bg` | `hourglass-medium` | "With support" / "In progress" |
| Done | `--success` on `--success-bg` | `check-circle` | "Resolved" / "Completed" |
| Ended | `--text-muted` on `--surface-3` | `minus-circle` | "Cancelled" |
| Failed | `--danger` on `--danger-bg` | `warning-octagon` | "Failed" |

The previous scheme used violet for PLAYORA's move. Violet is removed (Direction C rule). Sky replaces it.

### 2.4 Registers and portals

```css
@layer tokens {
  [data-register="world"]  { --space-section: var(--space-world-section); }
  [data-register="ledger"] { --space-section: var(--space-ledger-section); }
  [data-portal="customer"] { --portal-mark: "Customer"; }
  [data-portal="booster"]  { --portal-mark: "PLAYORA Pro"; }
  [data-portal="admin"]    { --portal-mark: "Admin"; }
}
```

- **World** register: public discovery pages. Game art is allowed through a portal: inside apertures, or inside the 3D portal of a stage (DESIGN §5.6; [threejs-experience-spec.md](threejs-experience-spec.md), revised 13 November 2026).
- **Ledger** register: purchase steps, wallet, workspaces, settings, admin. **No art, no aperture**, no decorative imagery — except the post-confirmation moment regions on the customer order record ([threejs-experience-spec.md](threejs-experience-spec.md) §10). Staff portals have no exception. This also satisfies the plain-panel decision (PANEL224).
- **Portal identity** is shown by the portal name and symbol in the header, never by colour alone. All three portals share the same palette.

### 2.5 Forced colours and print

- `@media (forced-colors: active)`: controls use system colours (`ButtonText`, `Highlight`, `CanvasText`). Aperture rims become `CanvasText` 1 px borders. Status pills keep their icons and words. Focus uses `Highlight` outlines.
- `@media print`: policies and order receipts print on white with black text; apertures, headers and navigation are hidden; URLs follow links in policies.

---

## 3. Typography

### 3.1 Families

| Token | Family | Files | Notes |
|---|---|---|---|
| `--font-sans` | Mona Sans variable (wght 200–900, wdth 75–125) | `mona-sans-latin.woff2` (~50 KB), `mona-sans-latin-italic.woff2` (loaded on demand) | Self-hosted, `font-display: swap`. Preload the upright file only. |
| `--font-mono` | Geist Mono, subset (0–9, A–F, a–f, x, -, _, :, ., /, #) | `geist-mono-subset.woff2` (<10 KB) | For IDs, addresses, hashes and OTP digits only |
| Fallback | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | — | `size-adjust` and `ascent-override` set on an `@font-face` fallback to limit layout shift |

Mona Sans and Geist Mono are SIL Open Font License. Confirm licence files are shipped with the fonts at R1. Confirm tabular-figure support (`tnum`) in the shipped Mona Sans build; if absent, money figures use `--font-mono` digits.

### 3.2 Scale (8 sizes)

| Token | Size | Line height | Weight | Width | Use |
|---|---|---|---|---|---|
| `--fs-display` | `clamp(2.75rem, 1.6rem + 4.6vw, 5.5rem)` (44→88 px) | 1.02 | 560 | 118 | Home and game hub h1 only |
| `--fs-h1` | `clamp(2rem, 1.4rem + 2.4vw, 3rem)` (32→48) | 1.08 | 560 | 112 | Page h1 on all other pages |
| `--fs-h2` | `clamp(1.5rem, 1.25rem + 1vw, 2rem)` (24→32) | 1.15 | 560 | 106 | Section headings |
| `--fs-h3` | `1.25rem` (20) | 1.3 | 600 | 100 | Card titles, panel headings |
| `--fs-lead` | `1.125rem` (18) | 1.6 | 400 | 100 | Lead paragraphs, reading body on news and policies |
| `--fs-body` | `1rem` (16) | 1.55 | 400 | 100 | Default text, inputs, buttons |
| `--fs-small` | `0.875rem` (14) | 1.45 | 400/500 | 100 | Help text, table cells, meta |
| `--fs-micro` | `0.8125rem` (13) | 1.4 | 500 | 100 | Badges and pill labels only. Never paragraphs |

Rules:
- Body text never below 16 px. Inputs are always 16 px, which prevents iOS zoom on focus.
- Sentence case everywhere. **No uppercase with letter-spacing.** The `text-transform: uppercase` property is banned by lint.
- Headline tracking: −0.045em at display size, −0.03em at h1, −0.015em at h2; body 0.
- Line length: 60–72 characters for reading text (`max-inline-size: 68ch`), 35–60 on phones.
- `text-wrap: balance` on h1–h3; `text-wrap: pretty` on paragraphs (progressive).
- Long tokens (URLs, addresses, user content): `overflow-wrap: anywhere` on a shrinkable child; never `word-break: break-all` on prose.
- Number formatting comes from one SSR-safe formatter (fixed locale `en-US`, fixed time zone per surface). Money figures use `font-variant-numeric: tabular-nums`.

### 3.3 Heading outline

Every page has exactly one h1, focused on route change (`account/route-focus.tsx` keeps this). Headings go one level at a time. Card titles in a list are h3 under the section's h2. A review in a list is an `article` with no heading; the reviewer label is a paragraph (the audit found every review rendered as an h2).

---

## 4. Space, size and layout

### 4.1 Spacing scale (4 px base)

| Token | px | | Token | px |
|---|---|---|---|---|
| `--space-0-5` | 2 | | `--space-8` | 32 |
| `--space-1` | 4 | | `--space-10` | 40 |
| `--space-2` | 8 | | `--space-12` | 48 |
| `--space-3` | 12 | | `--space-16` | 64 |
| `--space-4` | 16 | | `--space-20` | 80 |
| `--space-5` | 20 | | `--space-24` | 96 |
| `--space-6` | 24 | | `--space-30` | 120 |

Register rhythms:

| Token | World | Ledger |
|---|---|---|
| `--space-section` (between sections) | `clamp(64px, 8vw, 120px)` | `clamp(24px, 3vw, 40px)` |
| `--space-stack` (between blocks in a section) | 32 | 16 |
| `--space-inline` (between related controls) | 12 | 8 |

### 4.2 Breakpoints (5)

| Name | Range | Columns | Margin | Gutter |
|---|---|---|---|---|
| `xs` | 320–479 | 4 | 16 | 12 |
| `sm` | 480–767 | 4 | 24 | 16 |
| `md` | 768–1023 | 8 | 32 | 20 |
| `lg` | 1024–1279 | 12 | 48 | 24 |
| `xl` | 1280+ | 12 | auto (centred) | 24 |

- Content max width: 1312 px plus margins. Reading pages: 68ch column. Admin tables may go full width at `xl`.
- Media queries use `min-width` only: 480, 768, 1024, 1280. No other breakpoint values are allowed (the audit found 107).
- Components adapt with **container queries** (`container-type: inline-size` on grids, sidebars, dialogs). A card's layout never depends on the viewport.
- `.wrap` gives the grid's margins and max width. Every block aligns to its edges. Left and right edges are equal.
- Mobile viewport heights use `svh`/`dvh` units, never `100vh`.

### 4.3 Sizes

| Token | Value | Use |
|---|---|---|
| `--control-h-sm` | 36 px (with a 44 px hit area through padding or `::before`) | Dense admin tables only |
| `--control-h-md` | 44 px | Default buttons, inputs, selects |
| `--control-h-lg` | 52 px | Primary purchase actions, mobile action bar |
| `--icon-sm` / `--icon-md` / `--icon-lg` | 16 / 20 / 24 px | |
| `--header-h` | 64 px (56 below 768) | Global header |
| `--gamebar-h` | 56 px | Sticky game bar on game sub-pages |
| `--actionbar-h` | 72 px + `env(safe-area-inset-bottom)` | Mobile sticky purchase bar |

Every pointer target is at least 24 × 24 CSS px (WCAG 2.5.8). Every touch target outside running text is at least 44 × 44 with at least 8 px to the next target.

### 4.4 Radius

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4 px | Badges, tags, focus ring offset corners |
| `--radius-sm` | 8 px | Inputs, buttons, menu items |
| `--radius-md` | 12 px | Ledger cards, panels, dialogs |
| `--radius-aperture` | 28 px (`lg+`), 20 px (below) | Art apertures only |
| `--radius-pill` | 999 px | Filter chips and status pills only |

### 4.5 Elevation and z-index

There is **one** shadow. Surfaces otherwise separate by tone.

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
| `--z-popover` | 40 | Menus, tooltips (popover API puts them in the top layer; this value applies to non-top-layer fallbacks) |
| `--z-toast` | 50 | Toast region |

Native `<dialog>` and `popover` render in the top layer, so most z-index fights disappear.

**Focus not obscured (WCAG 2.4.11).** `html { scroll-padding-top: calc(var(--header-h) + var(--gamebar-h) + 8px); scroll-padding-bottom: var(--actionbar-h); }` keeps a focused control clear of the sticky header, game bar and action bar.

---

## 5. Motion

### 5.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 90 ms | Press feedback, checkbox tick |
| `--dur-fast` | 140 ms | Hover, colour and border changes, tooltips |
| `--dur-base` | 200 ms | Menus, popovers, disclosure, tab panel crossfade |
| `--dur-slow` | 280 ms | Dialogs and sheets entering |
| `--dur-world` | 420 ms | Portal passage (view transition), hero entrance |
| `--ease-standard` | `cubic-bezier(.2, 0, 0, 1)` | Most transitions |
| `--ease-enter` | `cubic-bezier(.05, .7, .1, 1)` | Arrivals (decelerate) |
| `--ease-exit` | `cubic-bezier(.3, 0, .8, .15)` | Departures (accelerate); exits use 65% of the enter duration |
| `--ease-linear` | `linear` | Progress and spinners only |

### 5.2 Rules

1. Animate `transform` and `opacity` only. Colour and border-colour transitions are allowed for hover states.
2. Every animation shows cause and effect. No attention pulses; no idle loops or ambient drift outside stages. Inside hero and hub stages only, bounded ambient motion is allowed in the Full tier ([threejs-experience-spec.md](threejs-experience-spec.md) §12.3; revised 13 November 2026).
3. Animations are interruptible. A new state cancels the old animation and sets the final state explicitly. Correctness never depends on an `animationend` event.
4. **Reduced motion**: `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduce"]` (the SSR default until hydration, from `ui/motion.ts`) set all durations to `0.01ms`, disable view transitions and scroll-driven animations, and show final states. One mechanism, in the `tokens` layer, covers everything. The audit found two competing mechanisms (§8, item 2).
5. **Pause control.** Any motion that plays longer than 5 seconds (stage ambient, video) has a visible Pause button, stops when off-screen, and stops when the tab is hidden. Confirmation moments have a Skip button. (D3, as revised 13 November 2026.)
6. Stagger lists by 30 ms per item, maximum 8 items; the rest appear together.
7. **Scenes.** One live renderer per document, demand rendering, scene camera driven by native scroll on the home story only, never text; see [threejs-experience-spec.md](threejs-experience-spec.md) §4, §6.4 and §12.

### 5.3 Standard interactions

| Interaction | Behaviour |
|---|---|
| Button hover | Background to the hover token, `--dur-fast` |
| Button press | `transform: scale(.98)`, `--dur-instant`; restores on release |
| Linked card hover | `translateY(-2px)` and border to `--line-control`, `--dur-fast` |
| Art inside an aperture on hover | `scale(1.03)` inside the clipped frame, `--dur-slow` |
| Text link hover | Underline draws from 0 to 100% width, `--dur-fast` (`background-size` on a 1 px gradient underline) |
| Dialog and sheet entry | `@starting-style` from `opacity: 0; translate: 0 12px` (dialog) or `translate: 0 100%` (sheet), `--dur-slow`, `--ease-enter` |
| Popover and menu entry | From `opacity: 0; scale: .97` anchored to the trigger, `--dur-base` |
| Tab panel switch | Crossfade, `--dur-base` |
| Disclosure | Height via `interpolate-size: allow-keywords` where supported, else instant |
| Page navigation (same register) | No animation |
| Page navigation (World → World with a shared aperture) | View transition: the aperture morphs, `--dur-world` |

---

## 6. Components

Each component lists anatomy, variants, states and accessibility. All of them:
- show a visible focus ring: `outline: 2px solid var(--focus); outline-offset: 2px` (3 px offset on art), never removed;
- have a hover state on pointer devices only (`@media (hover: hover)`), and never rely on hover for information;
- meet the target sizes in §4.3;
- are in `ui/primitives` or `ui/patterns`.

### 6.1 Primitives

#### Button

| | |
|---|---|
| Anatomy | Container, optional leading icon, label, optional trailing icon, busy indicator |
| Variants | `primary` (jade fill, `--on-action` text), `secondary` (transparent, 1 px `--line-control` border, `--text`), `quiet` (no border, `--action` text), `danger` (transparent, 1 px `--danger` border, `--danger` text; filled only inside a confirmation dialog), `money` is **not** a variant (colour is not used for buttons beyond these) |
| Sizes | `sm` 36 (admin only, with a 44 px hit area), `md` 44, `lg` 52 |
| States | default, hover, pressed, focus-visible, disabled (`opacity: .45`, `cursor: not-allowed`, real `disabled` attribute), busy (`aria-busy="true"`, label replaced by a stable busy label such as "Confirming…" with a 16 px spinner; width held so the layout does not shift; clicks ignored by a ref guard as today) |
| Rules | One primary button per view region. Labels are a verb and an object ("Confirm and pay", "Send code"). Full width below 480 px in forms and the action bar. |
| A11y | Native `<button>` or `<a>` (navigation). Icon-only use is the IconButton primitive. |

#### IconButton

Square 44 × 44 (36 visual in admin with a 44 hit area). Requires an accessible name (`aria-label`) and, for toggles, `aria-pressed` or `aria-expanded`. A tooltip shows the same name on hover and focus after 500 ms.

#### Link

- `Link` is **only** the portal-aware wrapper (`portal-router.tsx`). Lint enforces this.
- Inline links: `--action` text, underline 1 px at 0.2em offset, always underlined in running text. Standalone links ("All games →") may drop the underline and use the drawn underline on hover.
- External links (NOWPayments, policies on other hosts) carry an `arrow-square-out` icon and visually hidden "(opens in a new tab)" if they open one.

#### Field family: Field, Label, Help, ErrorMessage

```
Label (required marker "*" + visually hidden "required")
[ control ]
Help text (persistent, --text-muted, --fs-small)
Error text (--danger, icon warning-circle, --fs-small), aria-live via the form's summary
```

- Label always visible, above the control. Placeholders are examples only, never labels.
- Help is connected with `aria-describedby`. Error is added to `aria-describedby` and the control gets `aria-invalid="true"`.
- Validation runs on blur and on submit, never on each keystroke (except format masks such as the wallet address, which validate after 600 ms idle).
- On failed submit with several errors, focus moves to the **error summary** at the top of the form, with links to each field (today's `FieldValidation` behaviour is kept). With one error, focus moves to the field.
- Optional fields say "(optional)" in the label; required fields have the asterisk. A form uses one convention per form: whichever is fewer.

#### Input, Textarea

Height 44 (lg 52 in purchase forms). Background `--surface-2`, border 1 px `--line-control`, radius `--radius-sm`, 16 px text. Hover border `--green-300`. Focus: border `--action` plus the focus ring. Invalid: border `--danger`. Read-only: background `--surface-1`, dashed border, text `--text` (distinct from disabled). Disabled: `opacity .45`.

Correct `type`, `inputmode` and `autocomplete` on every field (`email`, `one-time-code`, `inputmode="numeric"` for MLBB ID and Zone ID). Paste is never blocked, including OTP fields (WCAG 3.3.8).

Specialised inputs:
- **OTP**: one input with `autocomplete="one-time-code"`, `inputmode="numeric"`, `--font-mono`, letter-spaced visually by font features, not by six separate boxes (separate boxes break paste and password managers).
- **Wallet address**: `--font-mono`, `spellcheck="false"`, inline format check against `^0x[0-9a-fA-F]{40}$`, non-zero; the error says exactly what is wrong ("An address starts with 0x and has 40 characters after it").
- **Money amount**: `inputmode="decimal"`, "USD" as a visible suffix inside the field, tabular figures.

#### Select

Native `<select>` styled with `appearance: base-select` where supported, otherwise native appearance with a custom chevron. Used for up to about 12 options. Beyond that, use Combobox.

#### Combobox

For long option lists (heroes, regions, catalog search in admin). ARIA 1.2 combobox pattern: `role="combobox"`, listbox in a popover, `aria-activedescendant`, type-ahead filter, Escape closes, Enter selects. Selected values with multiple choice render as removable chips under the input.

#### Checkbox, Radio, Switch

- Checkbox and Radio: 20 px box inside a 44 px row hit area; border 2 px `--line-control`; checked fill `--action` with a `--on-action` mark; label clickable; group in `fieldset`/`legend`.
- Switch: only for settings that apply immediately (preferences, notification toggles). `role="switch"`, `aria-checked`. Never inside a form that is submitted later; use a checkbox there.
- **Radio cards** (rank, package variant, delivery speed): a radio input visually hidden inside a card label; the card shows the selected state with a 2 px `--action` border plus a check icon (not colour alone).

#### SegmentedControl

2–4 mutually exclusive options that change a view or a filter immediately (Grid/List, Cash/Credit history). A radio group in appearance of joined buttons. Not for navigation (use Tabs).

#### Dialog

Native `<dialog>` with `showModal()` called **only** inside this component (lint bans other uses).

| | |
|---|---|
| Anatomy | Header (h2 title, optional description, close IconButton), body (scrolls), footer (actions, right-aligned on desktop, stacked full-width on phones) |
| Sizes | `sm` 420, `md` 560, `lg` 760 px max width; below 480 px every dialog becomes a full-height sheet |
| Behaviour | Opens with focus on the first field or, for confirmations, on the safe action. Escape and the close button close it, unless a draft would be lost (then a confirmation appears, as `sheet-dismiss-confirm`). Focus returns to the trigger (keep `detail-dialog.tsx` logic). Background is inert. Scroll lock on the body. |
| Motion | §5.3 |
| Kinds | `form` (purchase review, sell steps, in-chat forms), `confirm` (destructive or financial: title states the effect; buttons "Cancel" and the specific action, e.g. "Withdraw USD 40.00"), `verify` (step-up: §6.3) |

#### Sheet

A dialog anchored to the bottom (phones) or the right side (desktop filters, admin record previews). Same behaviour as Dialog. A drag handle is decorative; closing is always possible by button.

#### Popover, Menu, Tooltip

- Built on the HTML `popover` attribute and CSS anchor positioning, with a JS fallback for position only.
- **Menu**: `role="menu"` with `menuitem`s; arrow keys move, Home/End jump, type-ahead, Escape closes and returns focus. Destructive items are separated by a divider and use `--danger`.
- **Tooltip**: text only, never interactive content; shows on hover after 500 ms and on focus immediately; hides on Escape; never holds information that is not available elsewhere.
- **Wallet chip breakdown** (header) uses a popover anchored to the chip (cash, credit, "Top up" link).

#### Tabs

ARIA tabs for **in-page** panel switching only (product detail: Overview / Terms; order sections are links, not tabs, so they can be deep-linked). Arrow keys move between tabs with automatic activation; the panel crossfades. The selected tab has a 2 px `--action` underline and `--text` label; others `--text-muted`.

#### Disclosure

Replaces the 174 raw `<details>`. It renders a `<button aria-expanded>` and a region. Chevron rotates 180°. Used for FAQ answers, "What's included", optional form groups and long terms. **Terms that the user consents to are never hidden in a disclosure** (see ConsentCheckbox).

#### Badge and StatusPill

- Badge: `--fs-micro`, radius `--radius-xs`, padding 2 × 8. Kinds: `neutral`, `discount` (`−20%`, `--money` text on `--surface-3`), `new`.
- StatusPill: radius pill, 28 px tall, icon + word, colours from §2.3. Never colour alone.

#### Toast region

One `role="status"` region (polite) for success and info; one `role="alert"` region only for urgent failures that are not tied to a field. Toasts stack bottom-right (desktop) or above the action bar (phones), auto-dismiss after 5 s, pause on hover and focus, have a close button, and never take focus. An undo action keeps the toast until used or dismissed. **Field errors never use toasts.** All 324 hand-written `role="status"` regions are replaced by this region and by PanelState.

#### Skeleton and Spinner

- Skeleton for content loads expected to take over 300 ms: blocks shaped like the final content in `--surface-2`, no shimmer animation (a static block avoids motion; under 1 s a skeleton is enough).
- Spinner (16/20/24 px, `--ease-linear`) only inside buttons and small inline loads. Never a full-page spinner.
- Reserve exact space for loaded content (`aspect-ratio` or fixed heights) so nothing jumps (CLS < 0.1).

### 6.2 Patterns

#### Header (storefront)

```
[logo] [Games ▾] [Boosting] [Shop] [Accounts] [News]   [search?] [Help] [Sign in | Wallet chip · Avatar menu]
```

- 64 px high, solid `--canvas` with a 1 px `--line` bottom border that appears once the page scrolls past 8 px. No transparency and no blur. Sticky.
- **Games** opens a mega-menu popover: live games as large rows with their aperture thumbnail and service links; then "More games coming" as a plain list. Today one live game means one row.
- **Boosting, Shop, Accounts, News** go to the live game's section when only one game is live; when several are live they open a small game picker popover. (Logic in 03 §2.)
- **Help** goes to `/contact`, which offers both public contact and signed-in chat (audit §7.2 "wrong destinations").
- Signed out: "Sign in" (secondary button). Signed in: the **Wallet chip** (wallet icon, `USD 120.00 cash · USD 5.00 credit` in `--money`, as LISTS232) and the avatar menu (Overview, Orders, Messages with unread count, Wallet, Selling, Settings, Sign out separated).
- Below 1024 px: logo, wallet chip (compact: total only), and a Menu button that opens a full-screen sheet with the same destinations as large rows. Search moves into the sheet.
- Current section: `aria-current="page"` with a 2 px `--action` underline.

#### Game bar (game sub-pages)

56 px sticky bar under the header on `/games/:slug/*` except the hub itself: game thumbnail (32 px aperture) and name, then section links as tabs-looking links (Boosting, Shop, Accounts, News, Reviews), with `aria-current`. On phones the links scroll horizontally inside the bar with edge fade hints and the current link scrolled into view. This replaces the full-height hero on every sub-page.

#### Footer

Four columns at `lg` (Services, Help, Policies, PLAYORA), one column with disclosures on phones. Contact channels from the CMS (one source, replacing the duplicate `contact-config.ts`). Payment marks: the real NOWPayments mark (top-ups, which use its hosted page) and the USDT and BNB Smart Chain marks (withdrawals), from their official brand kits, full colour, each with a text label. The "PLAYORA team" operator label. No social proof numbers.

#### Aperture

```html
<figure class="aperture" data-size="hero|card|thumb" data-focus="center|left|right|top">
  <img … loading="lazy|eager" decoding="async" fetchpriority="high|auto" width height alt>
</figure>
```

- Radius `--radius-aperture` (card 20, thumb 12). `overflow: clip`. Rim: `box-shadow: inset 0 0 0 1px rgb(91 227 160 / .6), inset 0 0 0 3px rgb(6 17 13 / .9)`.
- Art focus position comes from generated classes (keep `artwork-framing.css`), not inline styles.
- Loading: `--surface-2` with the aspect ratio reserved; the image fades in over `--dur-base` once decoded. Failure: `--surface-2` with the PLAYORA O symbol at 30% opacity and no visible "Artwork unavailable" text (fixes audit a11y item 9); the parent card keeps its title, so nothing is lost.
- `alt`: descriptive for content art (an account's screenshot); `alt=""` for decorative key art beside a visible title.

#### Cards

All cards share: `--surface-1`, radius `--radius-md` (ledger) or an aperture (world), 1 px `--line` border, hover per §5.3, and the whole card as one link (one `<a>` wrapping title; the rest of the card is a pseudo-element click area so text stays selectable and only one tab stop exists).

| Card | Content (in order) | Notes |
|---|---|---|
| **GameCard** | Aperture with key art; name (h3); service availability as up to four small labels ("Boosting · Shop · Accounts · News") | Live games first (GAMES185). Unavailable: no aperture art in colour (art at 40% opacity, greyscale), label "Coming later", **not a link**, smaller size |
| **ServiceCard** | Aperture with service scene; service name (h3); one-line plain description; per-service count only when ≥ 10 ("120+ items") | Count rules from STATS234 |
| **PackageCard** (fixed boost) | Rank emblem pair (from → to) instead of identical art; name; what's included (2 lines); time estimate; price block | Solves the audit's "near-identical emblem art" (§7.1, item 6) by showing the actual ranks |
| **ShopItemCard** | Item art (the supplier/item art, cropped square); item name; region flag + region name; price in `--money` bold | Region flag stays (SHOP182). Price: no "From" |
| **ListingCard** (account) | Gallery cover in aperture; Video chip if a video exists; rank and region labelled; up to three selected attributes (hero count, skin total, win rate) as label/value; price incl. 5% fee | |
| **NewsCard** | **Overlay treatment kept** (owner decision): art fills the card, title and date over a bottom gradient; the only gradient-over-art in the system | Words meet 4.5:1 against the darkest gradient stop; measured per card at R1 |
| **ReviewCard** | Stars (icon + "5 out of 5" text), short quote, buyer label ("Verified buyer"), date, staff response disclosure | No heading per review |

#### Price display

One `MoneyAmount` component and one formatter (`formatMoney(minor, "USD")`, fixed `en-US`).

| Case | Rendering |
|---|---|
| Single price | `USD 24.90` in `--money`, weight 600, tabular |
| Range | `USD 4.20 – 96.00` (no "From") |
| Discounted | struck old price in `--text-subtle` (`<s>` with visually hidden "was"), Badge `−20%`, new price in `--money` |
| Account price | Total incl. 5% fee as the main figure; on detail and review, a breakdown: Base, PLAYORA fee (5%), Total |
| Estimate (custom boost) | Labelled "Estimate", with a note that staff confirm the final price; changes animate per "Money settles" |
| Zero credit | Customers always see `USD 0.00 credit`; boosters only when non-zero (LISTS232) |

Screen readers hear "USD 24.90", never "USD24.90" or symbols alone.

#### Count display

`FigureCount` renders `N+` only when N ≥ 10, with visually hidden "At least N". Loading, failed and stale states render nothing (no message, no button), as STATS234.

#### Stepper

One stepper for every purchase: **Choose → Details → Review → Pay**. An ordered list; the current step has `aria-current="step"`; completed steps are links back (drafts are kept). At phones: "Step 2 of 4 · Details" with a thin progress bar instead of the full list. Shop, boosting, packages and accounts all use it (replaces three steppers and `shop-steps` with raw keys).

#### ConsentCheckbox

```
[ ] I accept the order terms (version 12, 11 Nov 2026)   ← label includes version
    Terms are shown in a scrollable box (max-height 240 px) directly above, with "Open full terms in a new tab".
    Error: "Tick to accept the order terms before you continue."
```

- **Never pre-ticked.** Bound to a key of `{price, coupon, discountToken, termsVersion}`; any change resets it and announces "Price changed. Please review and accept again." in the polite region (invariant 1).
- **The confirm button stays enabled.** Pressing it without consent shows the error on the checkbox and moves focus there. This resolves the shop/supplier inconsistency (audit §7.2) in favour of the accessible pattern.
- Has a `name` so it joins the form's first-error focus (fixes audit a11y item 5).

#### ListFilters

One pattern for every list: a search field with a "Search" button; a "Filters" button that opens a Sheet (phones) or a Popover (desktop) with grouped controls and "Apply"; applied filters as removable chips under the bar; "Clear all". Result count line ("24 results") in a polite live region, updated once per apply. Filters live in the URL query so Back restores them.

#### Pagination

One pattern: "Load more" button for public grids (keeps the scroll place, appends, moves focus to the first new item); numbered pages with Previous/Next for admin tables. The count line states the scope truthfully ("Showing 50 of 212").

#### DataTable (admin, booster lists)

Sticky header, `aria-sort` on sortable columns, row as a link to the record (one tab stop per row plus row actions in a Menu), density toggle (Comfortable 52 px / Compact 40 px rows), column visibility menu, selection checkboxes only where bulk actions exist. Below 768 px rows become stacked cards with label/value pairs. Empty, loading and error states from PanelState.

#### PanelState (Empty, Error, Loading for regions)

| State | Content |
|---|---|
| Empty | Icon (24 px, `--text-subtle`), one sentence saying what will appear here, one action if there is a real next step ("Browse shop"). Small; never a full section |
| Error | `warning-circle` icon, what failed in plain words, "Try again" button, support link for repeated failure |
| Offline | "You're offline. We'll refresh when you're back." Retries automatically on `online` |
| Stale | No banner; data shows with a quiet "Updated 3 min ago" line only where timing matters (wallet, orders) |

#### Error page

Kept from today (`ui/error-page.tsx` has good status, offline and retry handling) with the new type and an aperture showing the logo O. 404, 403, 500, 503 variants with one clear next action each.

#### Wallet chip

Described under Header. The chip is one button opening the breakdown popover; its accessible name stays as today.

#### ChatThread and Composer

- Messages grouped by sender and by day; own messages aligned right on `--surface-3`, others left on `--surface-1`; staff marked with a "PLAYORA" label and the logo O; system events (status changes) centred as a single muted line with From → To (FLOW230 `orderClarity`).
- Density uses tokens, never `zoom`.
- Composer: textarea that grows to 6 lines, attach button, send button (IconButton with label "Send message"); Enter adds a new line, Ctrl/⌘+Enter sends (stated in help text). **Drafts are kept per thread** and survive polling and navigation (invariant 15).
- New messages while scrolled up: a "3 new messages" button, not a forced scroll. Announced once in the polite region.
- **In-chat forms** render as a card in the thread with a "Fill in" button opening a form Dialog. **Protected fields** use ProtectedField.

#### ProtectedField

Shows `••••••••` in `--surface-sunken` with a lock icon. "Reveal" requires the existing reveal flow, shows the value in `--font-mono` for the configured timeout with a visible countdown ring, hides on tab visibility change, and offers "Copy" (copies without revealing when possible). Never rendered in logs, titles or notifications (invariant 12).

#### Uploader

Drop zone plus a "Choose files" button (drag is never required, WCAG 2.5.7). Each file shows a thumbnail, name, size, progress bar with percentage text, and Remove/Replace. Required slots (Profile screenshot, Elite+ skins video) are named slots, not a generic list. During requested changes, required files show **Replace**, never Remove (invariant 17). Errors name the file and the problem ("skins.mov is 2.1 GB. The limit is 2 GB.").

#### MediaGallery and Viewer

Grid of thumbnails; opening shows a full-screen viewer dialog with previous/next buttons (and arrow keys), zoom (buttons and pinch), video with native controls and captions track when available, and the image count "3 of 5". No auto-advance.

#### RankStage (custom boost)

See 04 §5.2 for the full spec. Two radio-card groups (current, target) with rank emblems; a stage showing both emblems in depth with the path between; star or point inputs as steppers (− / value / +) with direct number entry, bounds from the catalog. The stage's live tiers render the Three.js **Rank Ascent** ([threejs-experience-spec.md](threejs-experience-spec.md) §8) from the same form state; this CSS stage is its static tier and fallback.

#### Breadcrumbs

On every page at depth 3 or more (admin details, order detail, article). The last item is the current page (`aria-current="page"`), not a link. On phones only the parent is shown as "← Orders".

### 6.3 Identity and security patterns

#### Sign-in panel

One panel per portal: portal name and symbol at top; "Continue with Google" (official Google button asset, as today); divider "or"; email field; "Send code"; then the OTP step in the same panel with "Use a different email" and "Resend code (available in 0:42)" countdown. Consent text sits **below** "Send verification code" (UX159). Staff portals then require the authenticator step. "Lost access to your email" opens a Dialog (UX163). The animated gate scene is replaced by a still aperture of the gate art (no lightning loop).

#### Step-up verification (Verify dialog)

Opened automatically on `403 recent_auth_required`. Title: "Confirm it's you". Body names the action being protected ("to withdraw USD 40.00"). Two methods as SegmentedControl: Authenticator code / Email code (only methods the identity has). One OTP input. On success the dialog closes and the original action retries once (invariant 10), with its busy state kept visible on the original button.

#### MFA enrollment and recovery codes

Scan-first modal: backend QR image, "Can't scan? Show setup key" disclosure with copy button, code input. Recovery codes in a separate modal: codes in `--font-mono`, Copy, Download .txt, and an acknowledgement checkbox before "Done" (MFA195).

---

## 7. Iconography and imagery

### 7.1 Icons

- **Phosphor Icons, Regular weight**, as one self-hosted SVG sprite (`/icons.svg`, same origin, so CSP-safe) referenced with `<svg><use href="/icons.svg#name"/></svg>`. Only the icons used are in the sprite (estimated 60–80 icons, under 25 KB, cached).
- Sizes from `--icon-*`. Colour `currentColor`.
- Decorative icons next to text: `aria-hidden="true"`. Meaningful icons alone: an accessible name.
- Admin navigation gets distinct icons per module (the audit found `◎` and `▣` repeated five times each). See 03 §2.5 for the list.
- **No emoji as icons.** No drawn imitations of real logos.

### 7.2 Real brand marks

Full-colour official marks only, from official brand kits, with text labels next to them: Google (sign-in button), USDT (Tether), BNB Smart Chain, NOWPayments (on the payment step, as the provider), and game logos where publication rights are confirmed (existing rights review). If rights are not confirmed, the game name is set in type.

### 7.3 Art and images

- Formats: AVIF with WebP fallback via `<picture>`; JPEG only as the last fallback. No PNG for photographic art (the audit found a 261 KB PNG).
- Sizes: 480, 768, 1200, 1680 widths with `srcset`/`sizes`. The home hero's largest file under 180 KB AVIF.
- `width`/`height` or `aspect-ratio` always set.
- The first-screen image only gets `fetchpriority="high"` and `loading="eager"`; everything else is lazy.
- Art rights: generated character art is not presented as official; keep the existing publication-rights review.

---

## 8. Accessibility requirements (WCAG 2.2 AA)

These are acceptance criteria for every component and page.

| Criterion | Requirement in this system |
|---|---|
| 1.1.1 Non-text content | Alt rules in §6.2 Aperture; icons per §7.1 |
| 1.3.1 Info and relationships | Real headings, lists, tables, fieldsets; status in text |
| 1.4.1 Use of colour | Icons and words with every status, selected state and error |
| 1.4.3 / 1.4.11 Contrast | Token pairs in §2.2; control borders use `--line-control` |
| 1.4.4 / 1.4.10 Resize and reflow | Usable at 200% zoom and at 320 CSS px wide with no horizontal scroll (tables excepted, which scroll in their own region with a visible label) |
| 1.4.12 Text spacing | No fixed-height text containers; layouts tested with increased spacing |
| 1.4.13 Content on hover or focus | Tooltips dismissible with Escape, hoverable, persistent |
| 2.1.1 / 2.1.2 Keyboard | Every function by keyboard; no traps (dialogs trap intentionally and release on close) |
| 2.2.2 Pause, stop, hide | §5.2 rule 5 (D3, revised 13 November 2026); stage ambient Pause and moment Skip ([threejs-experience-spec.md](threejs-experience-spec.md) §13) |
| 2.4.1 Bypass blocks | Skip link to a single `<main id="main">` owned by the layout, not by pages (fixes audit a11y item 6) |
| 2.4.3 Focus order | DOM order matches visual order; route change moves focus to the h1 |
| 2.4.7 / 2.4.11 Focus visible, not obscured | §6 ring; §4.5 scroll padding |
| 2.5.7 Dragging | No drag-only actions (uploader, sliders have buttons) |
| 2.5.8 Target size | §4.3 |
| 3.2.6 Consistent help | Help link in the same header position and the same footer position on every page |
| 3.3.1 / 3.3.3 Errors | Specific inline errors with how to fix |
| 3.3.4 Error prevention (financial) | Review step before every payment and withdrawal; confirmations name the amount |
| 3.3.7 Redundant entry | MLBB ID and Zone ID, recipient and contact details prefilled from the last order (with the user's ability to change them) |
| 3.3.8 Accessible authentication | Passwordless; OTP paste and autofill allowed; Google option |
| 4.1.3 Status messages | One polite and one assertive region; count and price changes announced as complete phrases |

Testing at R10: axe in every e2e spec (as today), keyboard-only passes per journey, VoiceOver (Safari, iOS) and NVDA (Firefox), 200% zoom, forced colours, reduced motion, real devices including WebKit.
