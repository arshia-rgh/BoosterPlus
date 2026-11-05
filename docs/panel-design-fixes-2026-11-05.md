# Panel design fixes — 5 November 2026

The owner asked to fix the small issues noted during the panel background review, with a senior UI/UX designer deciding and reviewing until PASS. No new owner decision is needed to keep these rules, but changing them needs one.

## Delivery

PANEL225: signed `4cea5662cb2b11e95063afedb93fb27f265a9ccc` is live at unchanged schema 60, with no migration, under the owner's "Please fix the small issues also then deploy all together". The owner gave that instruction before this commit existed and did not see this hash; the approval record says so. That authority is consumed.

Exact CI `42030171237`, image build and scans `42034958170`, signature and scanner controls, preflight, activation and final verification passed, and eight services are healthy. The deployment took under two minutes. Thirty anonymous read-only live browser cases passed at 390 and 1440 pixels: public pages keep the picture and glow, and signed-out panel addresses show sign-in with no picture. The live stylesheets carry the new sidebar rule on all three hosts. No one signed in, so the changed panels themselves were not seen live.

No pre-release backup was taken, under the standing pause. The 16:00 Tehran backup succeeded after about 46 minutes, close to its 55-minute limit, so the last good recovery point is about 16:45 Tehran on 5 November; its restore is untested.

Active manifest `/srv/playora/releases/4cea566/deployment.env`; next-release baseline `/srv/playora/releases/4cea566/release-state.json`. Previous signed `47ece0a` is retained, application rollback remains unqualified, a forward fix may be required, and production must never migrate down. Private release evidence: `.cache/panel225/` and `/srv/playora-qualification/panel225/`.

PANEL226: signed `c969108c66e466211d012ad828785c2909381fc3` then followed under the owner's "fix these all then deploy", given before this commit existed and without seeing this hash; that authority is consumed. It adds the Messages heading and shop editor toolbar fixes and the corrected tests. Exact CI `42043911344`, image build and scans `42048414103`, signature and scanner controls, preflight, activation and final verification passed, with eight healthy services and 30 of 30 anonymous read-only live browser cases. The deployment took under two minutes. No one signed in, so the changed pages themselves were not seen live.

No pre-release backup was taken, under the standing pause. The last good recovery point is still about 16:45 Tehran on 5 November, and its restore is untested. The next run is at 20:00 Tehran.

Active manifest `/srv/playora/releases/c969108/deployment.env`; next-release baseline `/srv/playora/releases/c969108/release-state.json`. Previous signed `4cea566` is retained, application rollback remains unqualified, a forward fix may be required, and production must never migrate down. Private release evidence: `.cache/panel226/` and `/srv/playora-qualification/panel226/`.

## Decisions and result

| Issue | Decision | Result |
|---|---|---|
| Corner glow cut hard under the header and mobile tabs | Fix | The glow is hidden on workspace pages, so the page is flat `#071611` right under the header. Public pages keep it. |
| Wallet card merging with the glow | Fixed by the glow change | Card `#12261c` on page `#071611`. |
| Customer and booster sidebar rule stopping short | Fix | `.account-sidebar` stretches, so the rule reaches the footer. |
| Shop delivery block indented from its headings | Fix the indent, no frame | `.supplier-delivery` aligns with its headings and keeps its 60rem maximum width. Shop purchase pages stay centred. |
| Admin refund bottom strip | Dismissed | Test artifact from an old capture; the real footer runs to the last pixel. |
| No glow on admin | Dismissed | All panels are now flat. |

The change is three CSS rules plus regressions in `workspace-chrome.spec.ts` and `wallet222.spec.ts`.

## Review rounds

1. First designer: decisions, then PASS on the implementation at 320, 390, 820, 851, 1440 and 1920 pixels.
2. Further states rendered because that PASS listed them as unseen: code delivery with open terms, keyboard focus, a route change with motion allowed, sign-in, 200% text and print.
3. Second designer, working independently: FAIL on one finding, that the sidebar rule stops short on tall screens. A rule was added to fix it.
4. Second designer: retracted the finding after finding that the replica omitted `.page`, whose `min-height: 76vh` already reaches the footer. PASS. The added rule did nothing and was removed.
5. Re-measured on the final code: the rule meets the footer at heights of 1300, 1600 and 2000 pixels.

## Evidence and failures retained

Private evidence: `/srv/playora-qualification/design225/` (captures) and `design225-fix1/` (checks).

Passed on the server: format, type check, lint on changed files, build and budgets, 46 cases in `wallet222.spec.ts` before the final assertion and the new regression on the final code at both widths, and the public glow assertion in `workspace-chrome.spec.ts`.

Failures at that stage, resolved later as described under the third batch:

- `workspace-chrome` fails both widths at the booster drawer's Security link in the ad hoc server setup. The same failure occurred on the code before the panel background change. Its new panel assertions come before that point and pass.
- `supplier-shop.spec.ts` fails the same three tests at both widths: "reviewed library prepares a private listing", "unpaid, pending, uncertain, partial and cancelled statuses" and "manual products retain recipient checkout". The same three fail on desktop on the code before the panel background change.
- The first capture of this work stopped on a setup mistake: the spec imported a fixture that loads CSS. A later capture showed a changed admin filter row because that fixture's CSS leaked into other scenes; loading it lazily restored admin to pixel-identical.

## Limits

Synthetic data and fixture shells around real components, Chromium only, no real devices, Firefox or WebKit. Public glow was asserted on the built storefront on a single page. Nothing here qualifies signed-in live use.

## Second batch

The owner then asked: "Please fix the small issues also then deploy all together." The first designer decided again, and a third designer reviewed independently.

| Issue | Decision | Result |
|---|---|---|
| Phone section content sits 8 pixels inside the order title and tabs | Fix (the designer changed an earlier "not a defect" judgement) | Title, tabs and section content share one left edge on phones. Section wrappers no longer take the 8-pixel fieldset inset. |
| Order section heading larger than the order title | Fix | Title 27.2 pixels, sections 24 on desktop; 20.8 and 20 on phones. Delivery, Help, Messages and Progress match. |
| Admin order reference "Order real-sho" | Dismissed | A deliberate eight-character reference; the fixture ID was short. |
| Wrapped second refund button sits 8 pixels in on phones | Fix, scoped to this group | One left edge when wrapped, 8-pixel gap side by side. The shared global button rule is unchanged. |
| Activity launcher floats mid-page in print | Fix | Hidden in print everywhere. Unchanged on screen. |

Review rounds: the first designer passed the first implementation. The third designer failed it, because only some section headings had shrunk, leaving Messages and account delivery larger than the title. The selector was widened and the third designer passed all seven changes together.

Shop and account-submission editors on phones were rendered before and after. The measured left edge and width of their wrapper did not change. Account delivery was confirmed from source only; it needs an account order, which these fixtures do not render.

Regressions were added for the wrapped refund actions and the print launcher. Part of the third designer's review used a local render on a private copy, for size measurements only, using different fonts.

## Third batch and failing tests

The owner then said "fix these all then deploy", about the four candidates and the failing tests.

| Issue | Decision | Result |
|---|---|---|
| Messages heading about 20 pixels lower than other order tabs | Fix | Its top now matches Delivery and Help at 1440, 390 and 320 pixels. Customer workspace only; admin was not captured and is unchanged. |
| Shop editor "Refresh product" about 8 pixels out of line | Fix | Toolbar actions share one left edge when wrapped and 12-pixel gaps side by side. The global button rule is unchanged. |
| Delivery terms box stops at 60rem, short of the tab line | Dismissed | Left edge is right and the block keeps one column. Widening would break its relation to the two-column facts or lengthen the lines. |
| Header wallet overlapping scrolled content on phones | Dismissed | It is inside a sticky, opaque header. Content passes under it cleanly and only what was scrolled past is hidden. Not captured scrolled at 200% text. |

The designer who raised the two dismissed items agreed with both dismissals and passed the two fixes.

Failing tests, which replace the failures listed above:

- `workspace-chrome` was not a site or test defect. My ad hoc server setup set portal origins, which rewrites `/booster` links. Run without them, as the test expects, it passes.
- Three `supplier-shop.spec.ts` tests were stale, and the product is right: the library now has a third connection (FazerCards), customers see an unresolved delivery as processing since DEDUP212, and delivery evidence must be internal staff proof since WALLET222. The expectations and fixture were updated to match; no product behaviour changed.
- `test:portals` lacked three newer read responses; its fixture now has them.

All passed on the final code on the server: format, type check, lint on changed files, build and budgets, `test:portals`, `workspace-chrome` (4), `supplier-shop` (56) and `wallet222` (50). The `workspace-chrome`, `supplier-shop` and `wallet222` runs used the ad hoc server setup without portal origins, not the full database-backed runner.

## Candidates, not implemented

None are open from these reviews. New items need their own previews and owner approval.
