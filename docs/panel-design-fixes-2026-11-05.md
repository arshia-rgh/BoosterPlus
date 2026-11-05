# Panel design fixes — 5 November 2026

The owner asked to fix the small issues noted during the panel background review, with a senior UI/UX designer deciding and reviewing until PASS. No new owner decision is needed to keep these rules, but changing them needs one.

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

Failures, retained and not fixed:

- `workspace-chrome` fails both widths at the booster drawer's Security link in the ad hoc server setup. The same failure occurred on the code before the panel background change. Its new panel assertions come before that point and pass.
- `supplier-shop.spec.ts` fails the same three tests at both widths: "reviewed library prepares a private listing", "unpaid, pending, uncertain, partial and cancelled statuses" and "manual products retain recipient checkout". The same three fail on desktop on the code before the panel background change.
- The first capture of this work stopped on a setup mistake: the spec imported a fixture that loads CSS. A later capture showed a changed admin filter row because that fixture's CSS leaked into other scenes; loading it lazily restored admin to pixel-identical.

## Limits

Synthetic data and fixture shells around real components, Chromium only, no real devices, Firefox or WebKit. Public glow was asserted on the built storefront on a single page. Nothing here qualifies signed-in live use.

## Candidates, not implemented

These need their own previews and owner approval: the mobile delivery section sits 8 pixels inside the order headings, "Item delivery" renders larger than the order title, the admin sticky bar truncates the order reference, the wrapped second button on admin refund sits 8 pixels in on phones, and the activity launcher floats mid-page in print.
