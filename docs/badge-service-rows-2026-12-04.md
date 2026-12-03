# BADGE246: "−N%" badges and matching service rows (4 December 2026)

## Request

After PRICE245 the owner said: "switch to -N% and also see any other mismatches or problems / also why the boosting and accounts have picture but the shop news dont, also the art of each image is different, the account has borders the4 boosting does not, make them all consistent and also if you need any image just give me prompt for generating".

## Change

**Discount badges.** Every badge now reads "−N%" (U+2212), as DESIGN §6.6 specifies. This covers package, shop and account cards and details, and the custom-service line ("−15% on estimates"). It also covers the staff discount record and rows.

Sentences keep words, for example "The seller asked for 10% off" and "Your 10% discount ended on …". The seller form's "Buyers see “−10%”" line quotes the badge, so it uses the badge form.

**Service rows (home and game hub).** All four rows now lead with the same 96 × 72 `--surface-2` plate:

- Boosting: the emblem pair at 32 px.
- Shop and News: the kind glyph at 40 px.
- Accounts: the approved picture (asset 7), filling the plate.

Before this change, Boosting's emblems stood free, Shop and News sat in 56 px squares, and Accounts had a separately sized framed picture.

The one-line copy is shared between home and the hub (`serviceLines`). On the hub, the catalog's own service description still replaces it. With enlarged text the words wrap under the plate and the arrow stays at the row's end. DESIGN.md line 732 records the new spec.

**Pictures.** Matching pictures for Boosting, Shop and News would make the four rows fully alike. The owner was given generation prompts in asset 7's style. No new picture is wired yet; adding them changes DESIGN §5, which allows only asset 7 today.

## Review and checks

- Independent designer review: round 1 FAIL. It found one P2 and three P3:
  - P2: three seller sentences printed the badge form.
  - P3: "−<1%" for a saving under 1%. Withdrawn: it is accurate and rare.
  - P3: hub and home copy differed. Resolved in DESIGN.
  - P3: the arrow was alone on its own line at 200% text. Fixed.
- Round 2: PASS.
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
