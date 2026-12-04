**FAIL**

# Split sign-in · impeccable · round 1 (build 1)

4 December 2026. Reviewed against SPEC.md and BRIEF.md with the impeccable skill.

**Inputs:**
- the `build-1/` captures and NOTES.md;
- `git diff -- frontend/app/identity DESIGN.md frontend/tests`, plus `frontend/tests/e2e/sign-in-split.spec.ts`;
- my own renders of an already-running build of this change (`127.0.0.1:4391`, `data-layout="split"`), read-only: every non-GET request aborted, nothing started or stopped, nothing written to `frontend/build`.

The scripts and logs are in the scratchpad (`probe*.mjs`).

**Counts:** P0 0, P1 0, P2 1, P3 3.

## What works

**Faithful to the spec:**
- The split is a `64rem` container query, so it falls back to today's card at 1023 and below, at 200% text and at 200% zoom.
- The stage is the second DOM child, `aria-hidden`, holding a `focusable="false"` SVG with no landmark.
- The card's small mark is hidden only while the split shows. No new strings.
- Admin and pro match the customer portal, with no scene code.

**Geometry, measured on all three portals:**
- **1440, 1280 and 1024:** the stage runs from x 0 to exactly half the viewport, with no sideways scroll. The logo is 432, 384 and 307 px wide, centred in its half and in the visible area below the header (within ±1 px).
- **The card** stays at 400 px, centred in its half, top 173 (186 on admin).
- **1023, 768 and 390:** the stage is `display: none` and the mark shows. The card sits at x 312, 184 and 32, matching the single-card layout.

**Colour:**
- The stage is `rgb(3, 10, 7)` (`--surface-sunken`) against the `rgb(6, 17, 13)` canvas, with a `--line` hairline at the seam.
- The wordmark uses the asset's mint and ivory, with no jade and no champagne.
- Arabic puts the stage on the right with the wordmark unmirrored (`customer-ar-1440.png`).

**Motion:**
- Only the four mint parts move, on `transform` and `opacity`, and it settles at about 1.16 s.
- The letters are painted at once, so there is no text motion (filmstrip).
- It plays once and never replays across steps; the authenticator capture shows it still.

**Focus:** the tab order is skip link, home, Games, Help, Language, Sign in, then the card. Nothing in the stage takes focus.

**Composition:** it reads as the owner asked. It is one quiet half that holds only the mark, on a ground one step darker, against a card that hasn't changed. There's no glow, gradient, shadow or game art, so the brand earns its half by restraint, which is right for a sign-in page.

## Findings

### P2 · A slow session check makes the logo vanish and rebuild

**Where:** `sign-in-gate.css`, the `[data-brand="wait"]` rule (`animation: brand-reveal 0s 4s forwards`), together with the `ready` effect in `sign-in-layout.tsx`.

**What happens:** if the session check takes longer than 4 s, the no-JavaScript reveal shows the complete still logo beside the loader. When the card then arrives, the effect still chooses `play`, and the four mint parts drop to opacity 0 and reassemble. Measured at 1440 with the session response held 5 s:

| Time | `data-brand` | SVG opacity | Card |
|---|---|---|---|
| 539 ms | `wait` | 0 | "Loading your workspace" |
| 4,564 ms | `wait` | **1**, the whole logo | still loading |
| 5,571 ms | **`play`** | 1 | the brand-p animation has restarted from opacity 0 |

SPEC §3.2 names this as the trap ("would make the parts vanish and rebuild"). The reveal was meant for a page whose JavaScript never arrives, but it also fires when JavaScript is present and the API is merely slow. A slow API is plausible on first load, under load, or on a long network path.

**Fix (one line):** if the reveal has already run, settle on `still`. For example, in the effect: `const play = !brandPlayed && !motionReduced() && performance.now() < 4000;`. Or scope the reveal to the pre-hydration document, which hydration already marks.

Add a browser case: delay the session 5 s, then assert `data-brand` becomes `still` and the brand-p element has no running animation.

### P3 · New phantom vertical scroll on all three portals at ≥ 1024

**Where:** `sign-in-gate.css`, `.sign-in-split { min-block-size: calc(100svh - var(--header-h)) }`.

**What happens:** the split's minimum height subtracts `--header-h` (64 px), but the headers are taller:
- **Customer and pro:** 65 px, the bar plus its 1 px border.
- **Admin:** 78 px.

So a page whose card fits still scrolls: `scrollHeight − innerHeight` is **1 px** on customer and pro and **14 px** on admin, at 1440 × 900, 1280 × 800 and 1024 × 768. At 1023, below the split, it is 0, so this is new. On Windows and Linux it shows a scrollbar for nothing, and a trackpad nudges the whole page.

**Fix:** subtract the real header height. Admin already needs its own value for the frame (deviation 6), so give the split the same per-portal height. Better, set one custom property for each portal's header, such as `--sign-in-top`, and use it in both the split and the frame.

### P3 · Admin's 78 px is a copied magic number

**Where:** `.admin-app .sign-in-brand-frame { block-size: calc(100svh - 78px) }`.

**What happens:** it duplicates `admin.css`'s `min-height: 78px` by hand. If the admin bar ever grows, for example a wider language select or a second row in a longer language, the frame and the logo's centring drift with nothing to catch it.

**Fix:** the same `--sign-in-top`-style property as above, set beside the admin bar's own height. Accepting the deviation itself is below.

### P3 (observation; the spec allows it) · The logo sits below the card's mass on the customer page

**Where:** customer at 1440 (`customer-1440.png`).

**What happens:** the logo is centred in the viewport below the header (y 483), but the short customer card is top-aligned at 12vh, so its centre is at y 389. The mark sits about 94 px below the card's optical centre, and the pair reads slightly off-axis. On admin and pro the longer cards close most of that gap (54 px and 38 px).

**Option:** this follows SPEC §1.2 and needs no change for round 1. If the art director wants the two halves to read as one composition, place the logo on the card's top band, for example `place-items: start center` with a top padding equal to the card's margin plus about 0.4 of its height. That keeps the sticky behaviour.

## The NOTES.md deviations

| # | Deviation | Verdict |
|---|---|---|
| 1 | "Animated scenes: Off" not read | **Accept.** It was the coordinator's option 3, and the reasoning holds: a 1.16 s settle of the brand mark isn't a scene, the key can't be set on the admin and pro origins, and reading it breaks the scene-boundary check (invariant 21). OS reduced motion, forced colours and the account's Reduce motion still stop it (checked: under emulated reduced motion `data-brand` goes `wait` → `still` with 0 animations). BRIEF.md does list the scenes setting, so tell the owner this one setting no longer stops the logo. |
| 2 | The `wait` hiding applies at every motion setting | **Accept.** Gating it would have shown the logo, hidden it at hydration, then played it, which is worse. The one cost is that under motion off the stage is empty during the loader and the still logo appears with the card: a change of state, not motion. The P2 above is separate: it comes from the 4 s reveal, which the spec also had. |
| 3 | The `play` rules gated on `html:not([data-motion="reduce"])` | **Accept.** `play` is only set after hydration, so the gate is settled by then. Checked: the animations run under no-preference (brand-p has 1 animation, opacity ramping). |
| 4 | Longhand animation properties | **Accept.** The minifier really does reduce a nameless shorthand to `none`, and longhands avoid it. The filmstrip and my timing samples show the durations, easing and fill mode survive the build. |
| 5 | Full bleed by moving the page padding into `.sign-in-split` | **Accept.** Measured: at 1440, 1280 and 1024 the stage starts at x 0. At 1023, 768 and 390 the card's x and width match the single-card layout (312, 184, 32; 400, 400, 326), with no sideways scroll on any portal. |
| 6 | Admin frame `calc(100svh - 78px)`, sticky at 0 | **Accept the behaviour, fix the number.** The behaviour is right: the logo is centred below the scrolling admin bar (y 489, exactly the visible centre) and stays in view when scrolled. The hard-coded 78 px is the second P3, and the split's own minimum height missed the same offset (the first P3). |
| 7 | Overlay tolerance of 10/255 alpha on about 125 edge pixels | **Accept.** The path data is byte-identical to `playora-dark.svg`. The difference is anti-aliasing where separate paths meet, invisible at 1×, and the test still fails a real drawing change. |

## Not checked

- **The e2e suite.** I didn't rerun it: it needs the build served on 4173, and I don't start servers. I relied on A's 46/46 and my own probes.
- **The full RTL and 200% captures in my own renders.** I used A's captures for those.
- Safari, real devices and screen readers.
- The DESIGN.md wording beyond a read of the diff.
