# Build 43 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it. Round 39 closed with three objections (art director, design-pro and unslop), all only on AL1, which this build fixes. Build 42's full server run passed 780 of 780 on desktop; the mobile run is still going. The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-f48641f4.js` |
| Admin | `manifest-133662d7.js` (changes because of the shared `resale/marketplace.css`) |
| Booster | `manifest-c7d54f86.js` (changes because of the shared `ui/route-focus.tsx`) |

These match the proven private build. `app/`, `admin-app/`, `booster-app/`, `scripts/`, `public/`, `package.json` and `package-lock.json` are byte-identical to the private source.

## Changes since build 42

- **`ui/route-focus.tsx`, `arrive()` (AL1):** a `#fragment` arrival on a first load or a path change waits up to 2 s for its target.
  - Two frames after the target appears, it scrolls the target into view (scroll-margin and scroll-padding apply) and focuses it, or the h1 if the target can't take focus.
  - A page that lands its own target wins, so `#purchase-review` gets no second scroll.
  - A client navigation whose target never appears falls back to the h1.
- **`ui/route-focus.test.tsx`:**
  - three regressions that fail on build 42's file: a late target after a client navigation, a late target on the first load, and the h1 fallback;
  - one guard that a self-landing target is left alone.
- **`resale/marketplace.css`:** the old `scroll-margin-top: 6rem` on `.wanted-accounts` is removed. It stacked on R-026's scroll-padding.

Nothing else changed. `resale/wanted.tsx` and its test were touched, but their content is build 42's. The scanner files and Dockerfiles weren't touched by me. `backend/internal/media/scanner.go`, `scanner_test.go` and `integration/scanner_readiness_test.go` carry the coordinator's SCANNER238 change, and the three Dockerfiles have no changes.

## Acceptance (private build, identical to this build)

| Case | Result |
| --- | --- |
| Cold `/games/mobile-legends/accounts#wanted-accounts`, 5 each at 1440, 1024 and 390 | section top 144, 144 and 136 px, below the header and game bar; focus on the section; Tab goes next to "Sell your account"; CLS 0; axe clean |
| Client arrival from the hub by real click, 5 each | same top, focus on the section, CLS 0 |
| `#purchase-review`, 5 cold loads × 3 orders × 3 widths (45 loads) | CLS 0, one panel scroll, "Your purchase review" focused, panel at 88, 88 and 80 px (as in build 42) |
| `readability.spec`, `game-retry.spec` and `wanted-accounts.spec`, desktop and mobile | 74 of 74 |

A scripted `router.navigate()` from the hub with no input scores 0.25–0.30 CLS. That is the hub-to-service transition itself: the same with no hash and for `/shop`. Real clicks score 0.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`: admin and booster free of scene code) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864, homepage JS 5,397) |
| Typecheck, lint, Stylelint, format, `contract:check`, `test:server` | 0 |
| Full Vitest | 419 files, 3,184 tests |

## Limits

- **WebKit:** not checked.
- **Persisted specs:** the final full server run will be on this build.
