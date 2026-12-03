# BADGE246: "−N%" badges and matching service rows (4 December 2026)

## Request

After PRICE245 the owner said: "switch to -N% and also see any other mismatches or problems / also why the boosting and accounts have picture but the shop news dont, also the art of each image is different, the account has borders the4 boosting does not, make them all consistent and also if you need any image just give me prompt for generating".

## Change

**Discount badges.** Every badge now reads "−N%" (U+2212), as DESIGN §6.6 specifies. This covers package, shop and account cards and details, and the custom-service line ("−15% on estimates"). It also covers the staff discount record and rows.

Sentences keep words, for example "The seller asked for 10% off" and "Your 10% discount ended on …". The seller form's "Buyers see “−10%”" line quotes the badge, so it uses the badge form.

**Service rows (home and game hub).** All four rows now lead with the same 96 × 72 `--surface-2` plate:

- First commit (`1057f303`): the Boosting emblem pair at 32 px, the Shop and News glyph at 40 px, the Accounts picture (asset 7).
- Second commit: each service's own picture (see Pictures below).

Before this change, Boosting's emblems stood free, Shop and News sat in 56 px squares, and Accounts had a separately sized framed picture.

The one-line copy is shared between home and the hub (`serviceLines`). On the hub, the catalog's own service description still replaces it. With enlarged text the words wrap under the plate and the arrow stays at the row's end. DESIGN.md line 732 records the new spec.

**Pictures.** The owner generated Boosting, Shop and News pictures in asset 7's style from prompts given in this task. They sent them as the matching pictures, which extends DESIGN §5's picture list to these three companions. The sources are in `docs/brand/playora/service-renders-2026-12-04/`.

Every row now shows its picture on the plate, and the Boosting emblem pair and the Shop/News glyphs are gone. A failed picture keeps its empty plate (`data-failed`, §5.5), so the rows stay aligned.

The web files are made for the 96 × 72 plate: `{accounts,boosting,shop,news}-card-{240,480}.{avif,webp}` with `sizes="96px"`. They use asset 7's encoders: `avifenc -y 444 -d 8 -s 2 -q 90`, and Chromium canvas WebP at 0.92, halving down in steps.

- **Boosting, Shop, News:** the full frame, with a screen blend of `#05110D`. That lifts their pure-black ground to the page ground; bright pixels barely change.
- **Accounts:** a crop of asset 7's master to 1264 × 948 from (248, 223). This centres the device at 80% of the width, like the others.
- The 800 and 1600 files are removed. At 2× density, the homepage now loads 25.6 KB for all four pictures, against 22.5 KB for asset 7 alone before.
- `scripts/check-home-budget.mjs` limits each file to 15 KB at 240 and 40 KB at 480.

## Review and checks

- Independent designer review: round 1 FAIL. It found one P2 and three P3:
  - P2: three seller sentences printed the badge form.
  - P3: "−<1%" for a saving under 1%. Withdrawn: it is accurate and rare.
  - P3: hub and home copy differed. Resolved in DESIGN.
  - P3: the arrow was alone on its own line at 200% text. Fixed.
- Round 2: PASS.
- Pictures, round 3: FAIL, three P2 findings, all fixed:
  - Asset 7 was framed looser than the others. Fixed by re-cropping it.
  - The new three sat on pure black. Fixed by the background lift.
  - The rows loaded files eight times their size. Fixed with the 240 and 480 files.
- Pictures, round 4: FAIL. The asset 7 crop touched the right edge; it was re-centred.
- Pictures, round 5: PASS. Left with the owner: the Boosting chevrons are hard to read at 96 px; a tighter crop would help.
- Rendered on fixtures:
  - Desktop and 375 px, normal and 200% text: no sideways scroll; all plates 96 × 72.
  - With a 10% fixture discount, package details and the boosting, shop and accounts lists all show "−10%".
- Component tests:
  - Catalog and home: 449 tests.
  - Discounts: 38 tests.
  - Submissions and service rows: 143 tests.
  - Other updated files: orders, payments and ui.
- Also ran: typecheck, ESLint, Prettier and Stylelint.
- Not rendered: the custom-service sale line and the staff discount screens, because the fixtures do not contain them. Not run: Safari, real devices and screen readers.

## Release

- Signed `f231ab87b7498798dbb4e8a42e339e319ca427b4` has been live since about 23:49 UTC on 3 December 2026 (03:19 Tehran, 4 December). It carries both commits, `1057f303` (badges) and `f231ab87` (pictures). Schema 60 is unchanged and no migration ran.
- Authority: the owner replied "Yes, deploy both" to "Deploy both commits (badges and pictures) to the live site?". That approval is consumed.
- Gates, all passed on the first attempt:
  - The normal full commit hook on both commits.
  - CI 47225987969.
  - Image build and scans 47229432794.
  - Signature, image pulls and server preflight (configuration valid, live dependency probe passed).
  - Activation, ending in `deployed_verified`.
- Live checks:
  - Eight application services are healthy.
  - On the homepage, all four service pictures load as 240 w AVIF, and the Shop row shows "100+ items" beside its picture.
  - `/games/mobile-legends/packages/package_1` reads "USD 17.40 · USD 29.00 · −40% · You save USD 11.60 · Discount ends 15 Dec, 23:59", and the boosting list shows "−40%" on all seven discounted cards.
  - The removed 800 px Accounts file now returns 404, as intended.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified; never migrate down.
- Kit: `.cache/badge247-release/` on the Mac and `/srv/playora-qualification/badge247/release/` on the server. Manifest: `/srv/playora/releases/f231ab8/deployment.env`.
- Not covered: Safari, real devices, screen readers, signed-in seller and staff discount screens.
