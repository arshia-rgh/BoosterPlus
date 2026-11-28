# BT-01 · A part: motion tokens (I-3)

Implementer A, 15 November 2026. A specifies the tokens and B writes them into `app/ui/tokens.css` (B's file, §2.4). B applied them in BT-01 (handoff H-BT01-2), and A has checked the source against this spec (§5). A's only BT-01 file change is H-BT01-1 (`app/scenes/stage.css`). Source: `register.md` §4.7 (motion identity), `implementation-plan.md` §2.5 I-3, P-4 and P-7.

## R items

BT-01 has no motion R item of its own. These tokens serve the motion lines of:
- §4.7 identity: one curve `cubic-bezier(0.16,1,0.3,1)`; hover 120–160 ms; value changes 320 ms; the ladder's one first-view fill 600 ms; nothing scroll-linked, no loops, no text entrances; instant under reduced motion;
- P-4 (confirmed by all five): every hover, including R-034's border and 1.03 art scale, uses `--dur-hover` with `--ease-out`;
- R-041 / R-042 fills (BT-03), R-079 order moments (BT-08), R-018 motion setting (BT-10a), which consume them later.

## 1. The tokens

Add inside the existing `@layer tokens` `:root` block, in the "Motion" group, after the existing `--dur-*` / `--ease-*` lines. Do not remove the existing tokens: they stay until their consumers migrate (I-3).

```css
    /* Motion identity (register §4.7, I-3): one curve, three durations. */
    --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
    --dur-hover: 140ms;
    --dur-value: 320ms;
    --dur-fill: 600ms;
```

Add the same three durations to **both** existing reduced-motion blocks (`@media (prefers-reduced-motion: reduce) :root` and `html[data-motion="reduce"]`), beside the existing ones:

```css
      --dur-hover: 0.01ms;
      --dur-value: 0.01ms;
      --dur-fill: 0.01ms;
```

`--ease-out` is not changed under reduced motion (a curve over 0.01 ms is irrelevant).

### Why 0.01 ms and not 0

The plan says the durations go to "zero" under reduced motion. The existing mechanism uses `0.01ms`, and the new tokens follow it, for one reason that matters to BT-03 and BT-08: a transition with a `0s` duration does not run at all, so it fires no `transitionend`; a 0.01 ms one is visually instant but still fires `transitionend` / `animationend`. D8 ("the check mark just appears when the step fill finishes") and the R-078 played flag are sequenced on those events, so the same code path then works with and without reduced motion. Perceptually it is instant, which is what the plan and §4.7 require. If a reviewer wants literal `0s`, A's motion CSS would need a second, event-free path; A recommends keeping 0.01 ms.

### Names and the lint rule

`scripts/stylelint-design-rules.mjs` accepts `transition-duration` / `animation-duration` only as `var(--dur-[a-z]+)`, `0s`, `0ms` or `inherit`, and rejects literal times inside `transition` / `animation` shorthands. `--dur-hover`, `--dur-value` and `--dur-fill` match `--dur-[a-z]+`, so no lint change is needed. Easing values are not linted; the convention is that new CSS uses only `var(--ease-out)`.

## 2. How reduced motion reaches every consumer

One mechanism, no per-component overrides:
- the device setting: the `prefers-reduced-motion: reduce` block in the tokens layer;
- the Preferences setting (BT-10a, I-4, P-7 "Follow device" / "Reduce motion"): `MotionRoot` sets the same `html[data-motion="reduce"]` attribute, so the tokens cover it with no extra CSS. It can only reduce, never override a device reduce request;
- before hydration: `root.tsx` renders `<html data-motion="reduce">` and `MotionRoot` removes it after hydration when the device allows motion, so nothing animates in the first paint.

Consequence for every stylesheet (B's and A's): **use the tokens and write no reduced-motion rule of your own** for durations. The selector rule also forbids `html[...]`-qualified selectors outside the base, reset and tokens layers, so component CSS cannot and need not target `html[data-motion]`. A component that must change something other than duration under reduced motion (for example, dropping a transform entirely) uses `@media (prefers-reduced-motion: reduce)` plus a component-level attribute set from `useMotionSetting()` in BT-10a; A specifies those cases with the batch that needs them.

## 3. Rules for B's hover and focus transitions (§2.2)

- Duration `var(--dur-hover)`, easing `var(--ease-out)`. Nothing else for hover or focus.
- Properties: `color`, `background-color`, `border-color`, `outline-color`, `opacity`, and `transform` for the R-034 / P-4 art scale (1.03) only. Never `transition: all`, never layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`), never `box-shadow` (no card shadows per the unslop review), never `filter` on pictures.
- Never on, or on an ancestor of, a money element (§3 "Money … never animates"; the OA-1 money check in BT-05 asserts `getAnimations()` is empty on the money element and its ancestors up to the card). If a card that contains a price needs a hover, put the transition on the border or the picture, not on the card's own `transform`.
- Focus rings appear instantly: no transition on `outline` / `outline-offset` width.
- No `animation` in B's CSS (authored moments are A's `*.motion.css`, §2.1), except the existing loading skeleton, which keeps its own rule.

Example (R-034 service card):

```css
.service-row {
  transition: border-color var(--dur-hover) var(--ease-out);
}
.service-row .service-row-art {
  transition: transform var(--dur-hover) var(--ease-out);
}
.service-row:hover .service-row-art {
  transform: scale(1.03);
}
```

## 4. Migration map for existing consumers (informational)

| Existing token | Value | Consumers (CSS) | Becomes, when the consumer is rebuilt |
|---|---|---|---|
| `--dur-fast` | 140 ms | 35 | `--dur-hover` where it is a hover or focus transition |
| `--dur-instant` | 90 ms | 10 | `--dur-hover`. Most uses are button and chip press `transform`s (`controls.css`, `primitives.css`, `styles.css`, `balance.css`); §4.7 gives no press timing, so A proposes `--dur-hover` for press feedback too, since 90 ms is below the agreed 120–160 ms. Reviewers to confirm when controls are rebuilt |
| `--dur-base` | 200 ms | 13 | `--dur-hover` for hover (P-4 supersedes 200 ms); `--dur-value` for value changes |
| `--dur-slow` | 280 ms | 16 | `--dur-value` |
| `--dur-world` | 420 ms | 9 | none: every consumer is removed with its surface (home entrance animations in `home.css`, R-033, BT-05; `primitives/aperture.css`, R-002, BT-01; `rank-stage.css`, retired in BT-03) |
| `--ease-standard` / `--ease-enter` | — | 58 / 13 | `--ease-out` |
| `--ease-exit` | — | 0 | unused |

Counts are `var(--…)` occurrences in `app/`, `admin-app/` and `booster-app/` CSS at `427ba50f`. Nothing has to migrate in BT-01; the map is for B when a batch rebuilds a component.

## 5. Acceptance (A reviews B's tokens against this)

Checked in the built storefront (B's preview), `getComputedStyle(document.documentElement)`:
1. Default (no reduce): `--ease-out` = `cubic-bezier(0.16, 1, 0.3, 1)`, `--dur-hover` = `140ms`, `--dur-value` = `320ms`, `--dur-fill` = `600ms`.
2. Device reduce (Playwright `reducedMotion: "reduce"`): all three durations `0.01ms`.
3. `document.documentElement.dataset.motion = "reduce"` with the device at no-preference: all three `0.01ms`.
4. First server HTML (before hydration): the `<html>` element carries `data-motion="reduce"`.
5. Root CSS stays within its 9 KiB gz budget (`budget:home`); the addition is about 10 declarations.
6. `npm --prefix frontend run lint:css` passes.

## 6. Note for B outside I-3

`stylelint.config.mjs` allows media widths 480, 768, 1024 and 1280 px only. Several agreed specs use a 1200 px breakpoint (R-046, R-075, R-094, PR-1). That allow-list is B's file; flagged here so it is decided in the batch that first needs 1200, not discovered by lint.

## 7. Handoffs

- **H-BT01-1 (B → A), applied.** `app/scenes/stage.css`: the stage `::after` frame's `box-shadow: inset 0 0 0 1px var(--rim-outer), inset 0 0 0 3px var(--rim-inner);` becomes `box-shadow: inset 0 0 0 1px var(--image-hairline);` (R-002). A grep of `app/`, `admin-app/` and `booster-app/` (CSS, TS, TSX) found no other reader of `--rim-outer` / `--rim-inner`, and B has since deleted both tokens.
- **H-BT01-2 (B, for A to review), confirmed.** The `tokens.css` source matches §1: `--ease-out` and the three durations are in the root block (lines 219–222 when checked), and `0.01ms` is in both reduce blocks (lines 279–281 and 290–292). The legacy `--dur-*` and `--ease-*` tokens are kept.

## Files changed by A

- `frontend/app/scenes/stage.css`: one declaration plus a two-line comment (H-BT01-1).

## Checks run (A's own, §4)

| Check | Command (from `frontend/`) | Result |
|---|---|---|
| Stylelint on the touched CSS | `npx stylelint app/ui/tokens.css app/scenes/stage.css` | exit 0, no warnings (with B's token edits in the working tree) |
| Typecheck, ESLint, Vitest | — | not run: A changed no TS/TSX and no test in BT-01 |

## Evidence

- Source check: §7.
- **§5 items 1–4: PASS.** Probe `BT-01-A/motion-tokens-probe.mjs`, output `BT-01-A/motion-tokens-probe.json`. It ran against B's BT-01 build (preview `http://impla.localhost:5401`, started 16:41 local on the 16:36 build), on `/terms`, in plain headless Chromium; computed styles need no GPU.

  | Case | `--ease-out` | `--dur-hover` / `--dur-value` / `--dur-fill` |
  |---|---|---|
  | Device no-preference, hydrated (`data-motion` removed) | `cubic-bezier(.16, 1, .3, 1)` | `.14s` / `.32s` / `.6s` (140 / 320 / 600 ms) |
  | Device reduce (`data-motion="reduce"` kept) | same | `.01ms` ×3 |
  | No-preference with `data-motion="reduce"` set by hand | same | `.01ms` ×3 |
  | Server HTML of `/terms` | `<html … data-motion="reduce">` | — |

  The minifier rewrites the values (`140ms` becomes `.14s`), so the probe compares them numerically. Its first run reported FAIL only because it compared the strings; that output was replaced by the corrected rerun.
- **Items 5–6** (`budget:home` within its limit, `lint:css` exit 0) are in B's §4 record (`BT-01-B/07-budget-home.log`, `03-lint.log`).

## Script diffs

None in BT-01.
