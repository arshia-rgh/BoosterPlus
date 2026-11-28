# Build 28 (round 24 scope) · Implementer B · private build 5431–5433

26 November 2026. These are the round-24 fixes (`round-24-fixes.md`), in source and proven only on the private build. They have not been written into `frontend/build`, and nothing is committed.

The private build was made in a scratch copy with the same steps as `npm run build:<app>` and its postbuild. It runs against 8100 and includes A's final AE11 change in `moment-slot.tsx`. The manifests are in `R24-B/checks/private28/manifests.txt`. I didn't touch 5301–5305 or 8100/8101.

## 1. Results

| Check | Result |
| --- | --- |
| Typecheck, lint (ESLint and Stylelint), format | 0, 0, 0 |
| Full Vitest on the final source | 0: 416 files, 3,140 tests. The previous full run had 1 failure: R-004, `--success` used for three done-marks. I fixed it, and it is the reason for the final rebuild. |
| `test:server`, home, experience and scene budgets (with `--boundary`) | 0, 0, 0, 0 |
| **b28 acceptance** (`b28-accept.jsonl`), 390/768/1024/1440, motion on | **69 of 69** |
| b28 acceptance, reduced motion (`b28-accept-reduced.jsonl`) | **69 of 69** |
| AC1–AC5 (round 22) | 68 of 68 |
| b27 acceptance, as a regression | 113 of 125. The 12 failures are all the old "P-6 game" rule on shop, accounts and news (last band canvas). AE12 replaces that rule on purpose (§2). |
| P-4 label contrast | pass; worst 12.38:1 |
| Jade class sweep (`jade-sweep.jsonl`), three apps, 1440 and 390 | **build 27: 58 hits → build 28: 0** (§3) |
| Screenshots (`shots/`) | 9 pages × 4 widths × motion on and off, plus each page in full at 1440 |
| GPU, in the coordinator's windows (`private28-r26c/`) | Liveness, lifecycle, scene money and measure all exited 0. The lifecycle and money run was on the build before the hashed banner and the R-004 colours; neither change touches scene code. The full §4 reruns both on the final hash. |

## 2. What changed, by item

| Item | Files | Change, and how it was proven |
| --- | --- | --- |
| **AE1** | `home/portal.tsx` | Below 1024 the first `<source>` is a 1×1 `data:` GIF, so a hidden portal requests nothing. Proven at 390/768, cold and with Save-Data: 0 `/artwork/portal/` requests. At 1024/1440 the plate loads once, LCP is the h1 and CLS is 0. On the phone, initial transfer for `/` fell from 668,417 to 547,046 B. |
| **AE2** | `admin/shell.css` | The badge is `white-space: nowrap` with 4 px inline padding. At 768, "2", "12" and "99+" each render on one line, 16 px high, inside the pill. |
| **AE3** | `news/news-card.tsx`, `news/news-card.css` | A card without a cover is the plain P-2 tile. It has no overlay frame, and its copy sits at the shop and account inset. The plate shows the kind ("Patch notes", "Guides"), so the headline is printed once. Plated cards never span as the lead, and the grid aligns to start. Proven on the news list and an article's "More news" at four widths. |
| **AE4** | `catalog/package-overview.tsx` | The package bar also watches the form's "Review order" row (`.configuration-actions`). At 390/768, with that row on screen, the bar is `data-covered` and its Continue is off screen. |
| **AE5** | `resale/account-presentation.tsx` | Account titles use the shared `TitleText`. At 1024/1440, no wrapped line starts with "·". |
| **AE6** | `orders/order-workspace.css` | The timeline's jade left rule is removed, leaving `--line`. |
| **AE7 sweep** | 15 CSS files (§3) | Every jade state mark found is now neutral, or the money colour where it is an amount. |
| **AE8** | `catalog/featured-plate.tsx` | A featured plate shows its kind ("Boost package", "Account", "News", "In-game item"), or a shop amount's numeral. It never repeats the title. Proven on home and the hub. |
| **AE9** | `catalog/boosting-list.css`, `news/news-card.css` | Packages and news use the P-2 auto-fit tracks; the three-column caps are gone. At 1440, four tiles form one row. |
| **AE10** | `ui/immersive-card.css`, `ui/tile-plate.css` | The shop grid's own 2/3/4-column rules are removed, so the plate grid applies: one column at 390. Plate names get 0.15em of room inside the clamp, so ascenders and descenders are no longer cut. Proven at four widths: no marker–numeral overlap and nothing clipped. |
| **AE12** | `catalog/game-shell.css` | Bands alternate from a sunken first band, the list under the h1, and the last of two or more is canvas. Shop, accounts and news (one band) are now sunken; boosting is sunken, then a canvas FAQ. The hub is unchanged. |
| **AE13** | `catalog/game-thumbnail.tsx`, `catalog/banners/` (moved from `public/artwork/game-banners/`), `catalog/rank-emblem.tsx` | (§4) |
| **F-12** | `catalog/rank-emblem.tsx`, `rank-ladder.tsx`, `rank-sheet.tsx`, `rank-ladder.css`, and the new `rank-name.test.ts` | There is no soft hyphen. A long one-word name ("Grandmaster") is marked `data-long`, set at `--fs-micro` (13 px) and centred. Where its column is narrower than the word (the ladder at 768–900, the phone sheet's 68 px cells), it spills evenly into the empty space beside it, never into a neighbour's name. Proven at four widths: one line, no soft hyphen, no touching. |
| **AE11** | A's `moment-slot.tsx` and `order-moment.test.tsx` | A's change, which A proved 5/5 on A's build. It is included in this private build unchanged. |

## 3. AE7 class sweep (DP2, AE6, AE7)

`scripts/jade-sweep.mjs` checks every visible element in `<main>`, the header and any open dialog, on 18 storefront routes, every non-parameter admin route plus two order records, and every booster route, at 1440 and 390. It records any element with a jade colour, fill, border, outline, shadow, SVG paint or `::before`/`::after` marker.

The sweep allows these by rule:
- a control itself, or text that only inherits the control's own colour;
- selection marks (checked, selected, current);
- the climb (ladder, sheet, stage, home pair, story climb, rank-up coin, medallion);
- the aperture rim;
- the single-ring loader;
- the user's own flow progress (order steps, purchase steps, sell stepper, `<progress>`).

**Before (build 27), 58 hits:**

| Hits | Element |
| --- | --- |
| 32 | `order-card-next` / `order-next-label` (jade text) |
| 10 | `list-unread` dot |
| 10 | `wanted-chip[data-state=shown]` border |
| 6 | `activity-dot` (unread) |

**After (build 28), 0 hits.**

The source fixes cover each of those hits and the same pattern elsewhere:

| Element | Was | Now |
| --- | --- | --- |
| Order-list next labels (`order-next-label`, `order-card-next`), case notice | jade text | `--text` |
| Unread dots and rules (list rows, activity dot, inbox row, header bell count) | jade | `--text` |
| `wanted-chip` shown | jade border | `--line-hover` |
| Timeline rule (AE6) | jade | removed (`--line`) |
| Ready, done and submitted marks (media chip, sell review state, sell submitted, sale milestones) | jade | `--text`, or `--line-control` for the border. R-004 keeps `--success` for status dots only. |
| News-kind and offer-label dots | jade | `--text-muted` |
| Review histograms and ratings | jade bars | `--text-muted` |
| `.package-price` default, `.experience .package-price`, admin estimate amount | jade on an amount | `--money` |

Kept by rule, for the coordinator's ruling if needed:
- the climb visuals (owner decision §15.1 item 2, R-041);
- the flow steppers and progress fills;
- the single-ring loader;
- A's rank-up coin border.

## 4. AE13: the phone hub LCP

**Cause.** In the measurement's phone profile, every request goes over HTTP/1.1 with 0.56 s of latency, sharing six connections. The banner `<img>` was found after about 100 stylesheets and module preloads, so its bytes only started at 13.3 s. The file size barely mattered: the 960 w file and the 640 w file both finished at about 14 s.

**Fix.** The design and image are unchanged:
- **Preload:** a media-scoped, high-priority React `preload()` in the SSR head, one per width range, for the AVIF the `<picture>` picks;
- **Phone file:** phones get a new 640 w file (AVIF 34,823 B, WebP 43,318 B, from the same 1920 master), and tablets the 960 w file;
- **Rank sheet:** the shared rank-emblem sheet loads lazily;
- **Caching:** the banner files are imported through Vite (the MEDIA211 pattern), so they are content-hashed and immutable. The `public/` originals were my untracked P-5 files and nothing else referenced them, so they were moved, not copied.

| Phone hub | Build 26 | Limit (+10%) | Build 27 | Build 28 |
| --- | --- | --- | --- | --- |
| Cold LCP | 5,468 ms | 6,015 | 15,520 | **5,820** |
| Warm LCP | 732 ms | 805 | 1,272 | **748** |

- No 1920 request is made below 1024, at four widths.
- The other phone routes are within ±10% of build 26. Phone custom (6,012 vs 5,640) is the closest.
- Desktop and retina are unchanged within noise. CLS is 0 cold and at most 0.004 warm everywhere.

## 5. Notes for review

- **Canvas strip:** on the one-band service pages (shop, accounts, news), the sunken band now ends about 64 px above the footer, and that strip is canvas (the page's bottom padding). This follows from AE12's "last of two or more" rule.
- **Not done** (from round 23, still open):
  - F-04's 80 px ladder object;
  - P-1's redraw motion;
  - P-4's no-climb variant.
- **Not covered:** no physical device, Safari or screen reader. The phone numbers are emulation over HTTP/1.1 to the fixture.
