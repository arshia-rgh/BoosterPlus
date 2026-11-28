# threejs · review round 39 · build 42

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-ae415a39` / `root-Bf1fyo_a`;
- admin: `manifest-c2e69890` / `root-D3nbonhS`;
- booster: `manifest-3e2255e5` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r39/`:
- `rev39.mjs` (BOOK, LINK, FOCUS, WANTED);
- the full sweep, class scan, `p28`, `p29`, `p30`, `p32` and `p34`.

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | Section by order kind | **PASS** | **Old bookmarks:** `/orders/{id}?section=progress#purchase-review`, 3 cold loads each at 390, 1024 and 1440, **36 of 36** correct. The boosts (`f188c5f3`, `60860a64`) end on `/progress`; shop `54cdc1db` and account `2beb26da` end on `/delivery`. Each keeps `#purchase-review`, with the panel in view below the sticky header (top 80 px under 57 px at 390; 88 px under 65 px at 1024 and 1440). **Review links:** all four review records (`730280b5`, `07336cbf`, `7d031e1c`, `c436d51b`) land on the same sections by kind, at 390 and 1440. **No Overview flash:** a per-frame recorder of `aria-current="page"` from document start never saw "Overview" current on a cold bookmark load. The sequence is "Orders", then "Progress & sessions" or "Delivery". |
| 2 | No jump on landing | **PASS** | CLS **0** on all 36 cold bookmark loads and all 8 link landings. |
| 3 | Focus | **PASS** | After every landing, focus is on **h2 "Your purchase review"**, not the order h1. |
| 4 | Route focus elsewhere | **PASS** (with an environment note) | Normal client navigation still focuses the page h1: `/account` to Orders, Wallet and Messages focus "Orders", "Wallet" and "Messages". The admin wanted-accounts "View on site ↗" opens `/games/mobile-legends/accounts#wanted-accounts` in a new tab on the **admin** host here, which is "Page not found". That's the review-environment limit: `Anchor` maps hosts through `PUBLIC_ORIGIN`/`ADMIN_PUBLIC_ORIGIN`, which these servers don't set. The storefront `#wanted-accounts` landing itself is the coordinator's known AL1 (P2, fixed for build 43), so I'm not counting it. |

**Note:** for shop and account orders the review link's `href` is still `/orders/{id}/progress#purchase-review`, and the app moves it to `/delivery`. The landing is correct with no flash or shift, so this is cosmetic. A direct `/delivery#…` href would save the hop.

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits, with 0 flags.
- **Money and jade:** class totals are identical to build 41 on all 17 lanes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views pass.
- **Section sweep:** 250 tabs, axe-clean.
- **Layout shift:** only the known header/wallet-chip shift.
- **Weights:** 0 author-computed weights above 600.

## Verdict

**AGREE.** The purchase-review link and old bookmarks land on the right section for every order kind, with no flash, no shift and the review focused. Route focus elsewhere is intact. The smoke found nothing new.
