# Build 27 (round 23 scope) · Implementer B · private builds

26 November 2026. Everything here is in source and proven on private builds only. `frontend/build` is still build 26, and nothing is committed.

The private builds are:
- storefront `manifest-a6eb4217` on 5431;
- admin `bbed0ea0` on 5432;
- booster `c9762198` on 5433.

They were built in a scratch copy with the same steps as `npm run build:<app>` and its postbuild (copy-preview-assets for the storefront, then precompress). They run against 8100, and they include A's medallion work and A's updated D10 rule. I didn't touch 5301–5305 or 8100/8101.

## 1. Checks on the current source and the private builds

| Check | Result |
| --- | --- |
| typecheck, lint, format | 0, 0, 0 |
| Vitest | 0: 415 files, 3,137 tests on the clean rerun |
| `test:server` | 0 |
| Home budget | 0: homepage CSS 1,853 of 8,192 B; shared CSS 8,707 of 9,216 B |
| Experience budget | 0 |
| Scene budget with `--boundary` | 0 with A's D10 rule. Runtime 129,145 of 150,000 B; Three.js 128,173 of 130,000 B; ten faces between 13,448 and 21,430 B; admin and booster bundles contain no scene code |
| Scene lifecycle | 0 |
| Scene money (`check-scene-money`) | 0 |
| Build-27 acceptance (`checks/private/b27-accept.jsonl`), 390/768/1024/1440 | **0 failures in 132 checks** |
| P-4 label contrast (`label-contrast.log`) | 0. Worst case 12.38:1 for "Mythic" over the art at 1024; 17.07:1 for Now |
| Screenshots (`checks/private/shots/`) | 9 pages × 4 widths × motion on and off, plus a full page of each at 1440: 81 files |

**Kept failures:**
- `09-budget-scenes-1.log` exited 1 under the old D10 rule, because A's new face files trip it. It passed after A's rule update, with the build unchanged.
- The first `test:server` run exited 1 because my private-build harness skipped `postbuild` (precompress). I fixed the harness.
- Three Vitest cases failed before I updated their tests for the portal image, the F8 copy and `--fs-numeral`.

**Acceptance results by item:**
- AD1 4/4, F-03 4/4, F-02 4/4;
- DP1 8/8, DP2 8/8;
- P-3 static block 4/4 (96/120/160 px, no amount in the card);
- F-04 8/8 (h1 in the left column; one primary, "Review order");
- F-05 20/20, P-6 on game pages 20/20, P-2 20/20, P-5 4/4;
- P-6 on home 4/4, P-1 4/4, CLS on home 4/4 (0);
- F-07 4/4, F-08 4/4, F-16 1/1 (768).

## 2. What changed, by item

| Item | Files | Change |
| --- | --- | --- |
| **AD1** | `payments/checkout.css` | The price lines are one column at every width. The cause was the order record's `.order-current-data dl` two-column grid. |
| **DP1** | `catalog/dynamic-form.tsx`, with a test | "changed" is set only by an edit after a check. Prefill, and edits before any check, show the unchecked guidance. |
| **DP2** | `orders/order-workspace.css` | "In progress" and "Completed" chips are neutral; "New" is `--surface-3` / `--text-muted`. |
| **F-02** | `ui/design-system.css` and the three record overrides (customer, admin, booster) | The selected tab is `--text` at weight 600 with a 2 px jade underline, as the game bar. |
| **F-03** | `payments/checkout.tsx` | The purchase stepper is gone from the order record. |
| **F-04** | `catalog/public.tsx`, `package-overview.tsx`, `package-detail.css`, `dynamic-form.tsx` | The h1 leads the left column. The price card's Continue is secondary, so the form's "Review order" is the one primary. "Your package" shows only when a coupon has priced the package. |
| **F-05** | `catalog/game-shell.tsx` | The FAQ shows on the hub and the boosting pages only. The FAQ entries have no service tag, so shop, accounts and news show none. |
| **F-07** | `admin/shell.css` | The rail is untinted, and its divider is the content column's edge, which runs to the footer. The footer margin no longer shows the body's lighter band. |
| **F-08** | `operations/overview.tsx`, `admin/operations.css` | The state leads the label ("Processing · customer withdrawals"). Labels and sub-lines wrap to two lines, and the tiles align to start. |
| **F-16** | `admin/shell.css` | The badge is 16 px high on the icon's top-right corner, overlapping the glyph by 6 px only, with a 2 px ring. |
| **F-13** | `ui/site-chrome.tsx` | The footer address wraps after "@", never inside the domain. |
| **F-14** | `ui/site-chrome.css` | The session placeholders keep their space but draw nothing, so a visitor never sees a signed-in chip outline. |
| **F8 copy** | `shop/public.tsx` | "Enter your player ID." |
| **Fixture** | `env/mock-api/private.mjs` | `expires_at` is `fromNow(0.25)`. This takes effect only when 8100/8101 restart. |
| **P-6** | `home/home.css`, `catalog/game-shell.css`, `game-shell.tsx`, `game-discovery.tsx` | Full-bleed bands, sunken then canvas, counted from what renders, with the last band canvas. Padding is 48/64/96 px. Forced colours draw a border; print has no fills. |
| **P-2** | `ui/tile-plate.tsx` and `tile-plate.css` (new); shop, package, account, news (no cover) and featured cards; `ui/tokens.css` (`--fs-numeral`); `scripts/stylelint-design-rules.mjs` (allows that token) | 4:3 `--surface-2` plates, the `plate-grid`, and skeletons. F-10: the service rows get kind glyphs, and the hub's Accounts row gets asset 7. F-09: a service page's highlights render only with two or more items. |
| **P-5** | `catalog/game-thumbnail.tsx`, `game-shell.tsx` and `.css`, `ui/primitives/aperture.css` (`[data-rim]`), `ui/tokens.css` (`--rim-aperture`, `--radius-portal`) | The 21:9 banner, beside the h1 from 1024 and above it below that. Files in `public/artwork/game-banners/`: AVIF 134,184 / 65,878 B and WebP 149,974 / 82,260 B, at 1920 / 960. |
| **P-1** | `home/hero-ladder.tsx`, `home/home.css` | The focal pair (aria-hidden) in a 12-column hero from 1024. A owns the coins in the pair and dropped the track's medallions. |
| **P-4** | `home/portal.tsx` (new), `home/home.css`, `scripts/check-home-budget.mjs` | The portal: 28 px radius, the rim with a break at the top-right corner, the scrim, Now half outside, and labels on a dark backing. The plate files are in the home budget. |
| **P-3** | `orders/rank-up.tsx` and `.css` (new); `order-status-banner.tsx` (`rankUp`); `customer-workspace.tsx`; `moment-slot.tsx` (`completedClear`, agreed with A) | The goal emblem block, with the card's h2 and reason in its text column. A owns the coin. |

## 3. Not done, and notes

- **F-04, partly:** the climb still renders as the phone From/To rows, not the 80 px ladder object. The 7-column left side is narrower than the ten-stop ladder, and `rank-ladder.*` is read-only in this scope.
- **P-1:** the stroke has no redraw motion when a value changes. It switches instantly, which is the reduced-motion behaviour.
- **P-4 with no climb:** a game without a boost service gets no portal. The current game has a climb, so this isn't reachable today.
- **F-12** is unchanged. The soft hyphen in "Grand-master" is the agreed R-049/D16 rule; avoiding it needs an owner call or a wider column.
- **Notes only:** F-11 (configurator summary spacing), design-pro F4 (Earliest/Latest on one row), F5 (phone "Save to favorites"), and the rest of F8 (the Mythic sub-label, the booster route shown twice, the five links on account detail).
- **P-2 limits:**
  - the private staff account-card preview still shows the chosen title image;
  - the news grid keeps its lead layout;
  - featured package and account plates show the name, because the offer carries no rank or region.
