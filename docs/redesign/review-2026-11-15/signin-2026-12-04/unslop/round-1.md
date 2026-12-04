**PASS** · unslop · split sign-in · round 1 · build 1

P0: 0 · P1: 0 · P2: 0 · P3: 4 (notes, none blocking)

## What I checked

- **Captures:** every `build-1/` capture. Customer, admin and pro at 1440, 1024, 900 and 390; Arabic at 1440; 200% text; the admin authenticator step; the filmstrip at 0, 300, 600, 900 and 1,200 ms.
- **Code:** `git diff -- frontend/app/identity DESIGN.md frontend/tests`, plus the reduced-motion rules it meets: `styles.css`, `tokens.css` and `admin.css`.
- **Not done:** no rendering of my own, because the captures and the code answered every question. In particular, I didn't run a no-JavaScript load (see P3-3).

## Unslop read

The page gets the main thing right: **one bright element, quiet chrome.**

- **The bright element:** the mint P and O ring are the only colour on the stage, and the stage is flat `--surface-sunken`. It has no gradient, glow, grain or vignette, and its only edge is a 1 px `--line` hairline at the seam.
- **The card:** unchanged, on `--surface-1`. Jade appears only on the primary and the links; there's no champagne or violet.
- **The idea:** it's the product's own signature, the O as a segmented portal (DESIGN §1). The stage shows nothing that isn't the brand.
- **Motion:**
  - It plays once, with no loop, and only `transform` and `opacity` change. One easing curve covers every part (`cubic-bezier(0.16, 1, 0.3, 1)`).
  - It runs two durations, 480 ms and 900 ms, and settles at 1.16 s, so no pause control is needed.
  - The letters are painted at once and only the mint parts move. At 0 ms the frame reads "PLAY RA"; by 900 ms the ring has closed. This keeps the motion small, which is what the owner asked for.
- **Gates:**
  - Motion only plays under `prefers-reduced-motion: no-preference`, `forced-colors: none` and the account's Reduce motion.
  - It never plays during the loader and never replays between steps (the module-level `brandPlayed` flag).
  - In forced colours the logo paints in `CanvasText`.
- **Layout:**
  - At 1024 and 1440, the logo is centred in its half and the card is centred in the other.
  - At 900 and 390, and at 200% text, the page collapses to today's single card. The small mark comes back, and the card stays first in the DOM.
  - In Arabic the halves swap, and the wordmark stays left-to-right.
  - Admin, pro and customer show the same stage, with no new strings.
- **Spacing:** the stage padding (`--space-8`), the card margins and the card padding are all on the token scale. I saw no one-off values except the admin 78 px (deviation 6).

## The six (seven) NOTES.md deviations

| # | Deviation | Verdict |
|---|---|---|
| 1 | The stage doesn't read `playora.scenes` | **Accept.** DESIGN §6.9 now says "Animated scenes: Off" governs the 3D stages only. A 1.16 s one-shot of the wordmark isn't a scene. The scene-boundary check stays intact. |
| 2 | `wait` hides the logo at every motion setting | **Accept.** The brand arrives with the card instead of before it. Reduced-motion users get the still logo the moment the card is ready. The 4 s reveal covers a missing script. |
| 3 | `play` is gated on `html:not([data-motion="reduce"])` | **Accept.** This is stricter than the spec, because it also honours the account's Reduce motion. |
| 4 | Animation longhands | **Accept.** It's the same output, and the comment explains why. |
| 5 | Full bleed through `padding-inline: 0` plus a doubled card padding | **Accept.** The card's position below 1024 is measured as unchanged at 320–1023. See P3-4 for its fragility. |
| 6 | Admin frame `calc(100svh - 78px)`, sticky at 0 | **Accept.** The behaviour is right because the admin bar scrolls away. See P3-4 for the literal. |
| 7 | The overlay differs on about 125 edge pixels, alpha within 10/255 | **Accept.** That's anti-aliasing on the split paths, and it's invisible at any viewing size (filmstrip 1,200 ms). |

## Findings

- **P3-1, three brand marks on one screen** (`sign-in-layout.tsx`, ≥ 1024).
  - **What I saw:** the header wordmark, the large stage wordmark and "Sign in to PLAYORA" all name the brand. Hiding the card's small mark was the right call.
  - **Possible fix:** shorten the h1 to "Sign in" only on the split. That's an owner-copy choice, so I'm only noting it; it's not required.
- **P3-2, optical balance at 1440** (`sign-in-gate.css`, `.sign-in-split .sign-in-panel`).
  - **What I saw:** the logo is centred at y≈482, while the card is top-aligned at about 173. The halves read slightly top-heavy on the right.
  - **Why not fix it:** the spec keeps top alignment so an error grows downward, which is a sound trade. If it's ever revisited, a smaller `margin-block-start` on the stage frame (the logo sitting at about 45% of the height rather than 50%) would bring the two closer without moving the card.
- **P3-3, no-JavaScript reveal isn't covered by a test** (`frontend/tests/e2e/sign-in-split.spec.ts`).
  - **What I saw:** the `brand-reveal 0s 4s` rule is in `@layer features`, so it beats the legacy `.admin-app * { animation: none }` rules. Reading the code, it should work on all three portals.
  - **What's missing:** no e2e case loads with `javaScriptEnabled: false` and asserts the logo is visible after 4 s.
  - **Fix:** add one case on admin at 1440, since that's where the competing `animation: none` lives.
- **P3-4, two literals tied to other files** (`sign-in-gate.css`).
  - `calc(2 * var(--wrap-margin))` assumes the page's removed inline padding equalled `--wrap-margin`.
  - `78px` copies the admin bar's `min-height` from `admin.css`.
  - **Fix:** if either source changes, these drift silently. A shared custom property (for example `--admin-bar-h`) or a comment in `admin.css` pointing back here would keep them in step.

## Pre-existing, outside this change (notes only)

- A tall blank band sits between the email field and the checkbox, from the reserved error space.
- The customer and staff inputs have different fills.
- At 200% text the collapsed card stays 400 px wide, so lines wrap heavily.

**PASS:** 0 P0 and 0 P1. All seven deviations are accepted, and the four P3 notes don't block.
