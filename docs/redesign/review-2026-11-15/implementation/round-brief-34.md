# Round 34 brief · build 37

28 November 2026. A short round. Build 37 is build 36 plus three things:
- the round-33 findings: the D15 sign-in return race, the font weights and the wallet-activity eyebrow;
- three product defects found by the build-36 server run;
- test-only updates.

Record: `R28-B-build37.md`, and `R28-B/e2e/changes.md` under "Round 33: weights above 600" and "Build 36 server run triage".

## Build

The review servers were restarted on build 37 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-194063a1` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-c7b707fe` | `root-D3nbonhS` (changed: weights) |
| 5303 booster | `manifest-b57d7edb` | `root-C7oQplLL` (unchanged) |

## Part 1 · Re-checks

1. **D15 race (threejs F1).**
   - Start on the custom boost, choose "Sign in to continue", sign in, and repeat that many times on desktop and mobile.
   - Every run lands on `/login?returnTo=/games/{slug}/boosting/custom?step=review`, returns to the custom page and restores the draft.
   - Disallowed returns still go to `/account`.
2. **Weights.**
   - "Your order is finished." on a completed shop order is 20 px at 600.
   - No text computes above 600 except the browser's default `bolder`, which the 600-cap face draws at 600.
   - No other look changed.
3. **Wallet activity.**
   - On `/admin/finance/wallet-activity`, entries no longer repeat "Wallet activity" as their eyebrow.
   - `legacy_refund` reads "Refund" and `legacy_seller_payout` reads "Account sale proceeds".
4. **Upload-pending Continue (new).** On the custom boost and other order forms that take an image: while a chosen image is still being checked, the summary card's and the bar's Continue are disabled, the same as the form's own button.
5. **Conditional fields stay on Details (new).** A required field that only an optional preference reveals appears on the Details step, not back on Goal. Example: "Hero", revealed by "Single hero". MLBB's published form is unaffected.
6. **Support "Manage conversation" (new).**
   - On the admin conversation record, this heading is now `h2.section-heading` with the same 16 px/600 look.
   - axe `heading-order` is clean.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade-on-state 0;
- AF2 plates and the moments unchanged;
- D7 tables pass;
- CLS 0 on the changed routes;
- the section sweep has no heading-order or look differences.

## Known, don't fail

Everything recorded in rounds 28–33.

## Where to write

Write `<your folder>/review-round-34.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
