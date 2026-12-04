**PASS**: no P0 or P1. There is one P2, the slow-session rebuild, and three P3s.

# ui-ux-pro-max · split sign-in · round 1 · build 1

4 December 2026. I reviewed build 1, the uncommitted working tree, against `SPEC.md` and `BRIEF.md`, looking at accessibility, focus, responsive layout, reduced motion and RTL.

**What I read:**
- the `build-1/` captures and `NOTES.md`;
- the diff of `frontend/app/identity`, `DESIGN.md` and `frontend/tests`, and the new `sign-in-split.spec.ts`.

**How I tested:**
- I rendered the build myself. I made a scratch copy of the working tree in my own temp folder and ran `npm run build`, which passed, including `budget:scenes --boundary`: "admin/booster bundle: no scene code". I served it on a private port, 4391.
- I did not touch `frontend/build`, the review servers or the application code, and committed nothing.
- Sessions were mocked as signed out, and every non-GET request outside `/api/v1/auth/` was aborted.
- Chromium only, with `--disable-gpu`.
- My scripts, logs and captures are in `round-1/`: `probe.mjs` (geometry, accessibility, RTL and zoom, motion) and `hdr.mjs` (the admin header in all seven languages).

## What passes

| Area | Result |
| --- | --- |
| **Screen readers and landmarks** | On all three portals at 1440 and 1024:<br>• `.sign-in-brand` has an empty accessibility tree (`ariaSnapshot` = "").<br>• There's no landmark inside the stage, and still exactly one h1.<br>• axe finds **0 violations** on all six pages. |
| **Focus order** | Exactly today's order. The first eight Tab stops never enter the stage.<br>• **Customer:** skip link → header links → email → terms.<br>• **Admin:** skip link → home → language select → storefront → email → checkbox → terms → primary.<br>• **Booster:** the same pattern.<br>The DOM has the card first and the stage second; the stage is placed first visually with `grid-column`. That is fine, because the stage has no focusable or readable content. |
| **Split geometry** | Measured at 1440×900, 1440×1200, 1280×600 and 1024×768 on all three portals:<br>• The stage starts at x = 0 and ends at exactly half the width.<br>• The card is 400 px wide, centred in the inline-end half and top-aligned.<br>• `scrollWidth` = `innerWidth` everywhere.<br>• The logo is centred in the visible area below the header to the pixel: customer and booster mid 442+41 in a 65–900 view; admin 439 = 439 in every language.<br>• On short windows (1280×600) the logo stays in view while the tall staff cards scroll. |
| **Collapse** | Below 64rem the stage is `display: none` and the card's mark shows (spec tests plus my zoom sweep).<br>• Splits: 1280 at 125% (1024 CSS px), 1440 at 125% (1152) and 1920 at 150% (1280).<br>• Single card: 1440 at 150% (960) and 1920 at 200% (960).<br>• Root text at 200% gives the single card (`customer-text200-1440.png`). |
| **RTL** | `/ar/login` at 1024 and 1440:<br>• The stage is on the right (x = 512 / 720) and the card on the left.<br>• The seam hairline moves to the stage's left edge (`border-left` 1 px, `border-right` 0), which is still the seam.<br>• The SVG's `direction` is `ltr`; the wordmark is not mirrored.<br>• No sideways scroll. See `round-1/customer-ar-1024.png`. |
| **Motion off** | • OS reduced motion with a 1.5 s session check: the stage is `wait` with the SVG at opacity 0 during the loader, then `still`, opacity 1 and **0 animations**.<br>• The account's Reduce motion and forced colours are covered by the spec tests, which pass in NOTES.<br>• It never moves alongside the session-check loader. |
| **Layout shift** | No horizontal overflow, and the stage is sized from first paint. The spec's CLS = 0 case at 1440, 1024, 768 and 390 passes in NOTES. I didn't re-measure CLS. |
| **Seven languages** | No new strings. The admin header is 78 px in en, ru, fr, id, ar, ja and zh-Hans at 1024 and 1440, so the admin frame offset (`78px`) holds in every catalog. |

## Findings

### P2-1 · On a slow session check, the whole logo shows and then breaks apart and rebuilds

- **Where:** `sign-in-layout.tsx`, the `ready` effect, together with the 4 s `brand-reveal` failsafe in `sign-in-gate.css`.
- **What I saw:** with the customer session response delayed 5.5 s (`round-1/log-motion.json`):

  | Time | State |
  | --- | --- |
  | 0 ms | `wait`, the SVG at opacity 0 |
  | **4,098 ms** | `wait`, the **complete still logo** (the failsafe fired) |
  | **5,723 ms** | `play`, the P at opacity 0.91 (it had dropped back) |
  | 5,925 ms | `play`, the P at opacity 1 |

  So the mint P, shard and ring vanish from a finished logo and rebuild. That is the exact "parts vanish and rebuild" case §3.2 set out to avoid. It also contradicts "the brand arrives with the card", because the logo arrived 1.6 s before the card.
- **Who sees it:** anyone whose session check takes more than 4 s after first paint, for example on a slow or flaky connection or a cold API. That is a realistic case on a sign-in page.
- **Fix:** choose `still` instead of `play` once the failsafe has fired. Either works:
  - in the effect, `const late = performance.now() >= 4000;` and play only when `!late`;
  - or a one-shot `animationend` listener for `brand-reveal` on the SVG.

  Add an e2e case with a 5 s session delay: `data-brand` = `still`, and no path animations.

### P3-1 · The page always scrolls a little, even when the card fits

- **Where:** `sign-in-gate.css`, `.sign-in-split { min-block-size: calc(100svh - var(--header-h)) }` at the split.
- **What I saw:** `--header-h` is 64 px, but the storefront and booster headers measure 65 px (a 1 px border) and the admin bar 78 px.
  - At 1440×1200, where the card fits with room to spare, `scrollHeight` is 1201 on customer and booster and 1214 on admin.
  - In a browser with classic scrollbars (Windows, or macOS set to always show them), every split sign-in page shows a vertical scrollbar. That takes about 15 px of width, and the page can be scrolled 1–14 px for nothing.
- **Fix:**
  - subtract the header's actual height, for example `calc(100svh - var(--header-h) - 1px)`;
  - give admin the same `78px` override the frame already has, best as one local custom property (`--sign-in-top`) used by both the split and the frame, so the 78 is written once.

### P3-2 · On admin, the logo sits a little above centre after scrolling

- **Where:** the `.admin-app .sign-in-brand-frame` override (`inset-block-start: 0; block-size: calc(100svh - 78px)`).
- **What I saw:** once the admin bar has scrolled away, the frame sticks at 0 but stays 78 px short. The logo then sits up to 39 px above the visible centre: at 1280×600 fully scrolled, the logo's middle is at 261 against a visible centre of 300. It stays fully in view and never overlaps anything, so this is cosmetic only.
- **Fix (optional):** let the frame be `100svh` tall and offset the logo inside it by the bar's visible height. Or accept it: the logo is in view at every scroll position, which was the requirement (§8.2 item 10).

### P3-3 · "Animated scenes: Off" isn't honoured: accept it, but get sign-off

- **Where:** `NOTES.md` deviation 1. I confirmed it: with `playora.scenes` = `off`, the customer stage is `play` with 4 animations.
- **Assessment:** I accept it, because:
  - the accessibility need is fully covered by OS reduced motion, the account's Reduce motion and forced colours, all verified;
  - the motion is a 1.16 s one-shot with no loop;
  - reading the key from the shared component would break the admin and booster scene boundary;
  - `DESIGN.md` §6.9 states the exception accurately.
- **Fix:** `BRIEF.md` lists "Animated scenes: Off" under "Constraints that still hold", so the art director or owner should accept this exception explicitly in the round record. No code change.

## The NOTES.md deviations

| # | Deviation | Verdict |
| --- | --- | --- |
| 1 | No `playora.scenes` read | **Accept with sign-off** (P3-3). |
| 2 | The `wait` hiding at every motion setting | **Accept.** It's better than the spec. Under reduced motion the stage is empty during the loader, and the still logo appears with the card with no animation, which I verified. Hiding it only inside the motion query would have shown, hidden and re-shown it across hydration. The 4 s no-JavaScript failsafe is right in itself, but see P2-1 for how it interacts with a slow session check. |
| 3 | `play` gated on `html:not([data-motion="reduce"])` | **Accept.** `play` is only set after hydration, so the server's default `reduce` is already gone. The account's Reduce motion also resolves to `still` in JavaScript first. |
| 4 | Animation longhands | **Accept.** No UX effect; all 4 animations run and settle (spec test plus my probe). |
| 5 | Full-bleed padding moved into `.sign-in-split` | **Accept.** The stage reaches both edges on all three portals. Below the split the card is still 400 px wide, centred and top-aligned (top 165 at 390, 173 at 768–1023). I could not compare it pixel for pixel with the pre-change page, because the review servers' `/login` fixture renders a different state. I relied on the implementer's same-build measurement. |
| 6 | Admin frame `78px` | **Accept.** It's stable in all seven languages at 1024 and 1440. Write it once, with P3-1. |
| 7 | The overlay tolerance (alpha ≤ 10/255 on about 125 edge pixels) | **Accept.** That's anti-aliasing at the seams between the split paths, which can't be seen at 1×. The path data is checked exactly. |

## Not covered

- WebKit and Safari, Firefox, real devices and screen readers. "Silent" was checked from the accessibility tree and axe, not with VoiceOver or NVDA.
- The signed-in, email-code and authenticator steps beyond what the spec's e2e cases cover.
- A pixel comparison below 1024 against today's live page.
- My own CLS measurement.
