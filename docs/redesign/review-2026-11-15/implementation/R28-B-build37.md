# Build 37 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator's "Only then write build 37" (round 33 and the build-36 server run). The coordinator was told before the write. My servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-194063a1.js` |
| Admin | `manifest-c7b707fe.js` |
| Booster | `manifest-b57d7edb.js` |

Identical to the proven private build.

## Contents

Round 33 (details in `R28-B/e2e/changes.md`):
- **D15 sign-in race (P2):** the configurator's review flow writes the address only while the configurator is still where the router is going (`catalog/public.tsx`). A regression in `review-address.test.tsx` fails on the old code. orders.spec asserts the exact `returnTo` on `/login` and the exact path after sign-in.
- **Weights:** "Your order is finished." uses `--fs-h3` at 600, and all 68 declarations above 600 in `app/**/*.css` (30 files) are now 600.
- **Wallet activity eyebrow:** `legacy_refund` and `legacy_seller_payout` have plain labels. An unknown kind shows no eyebrow, never "Wallet activity". There's a unit case for an unknown kind.

Build-36 server run ("Build 36 server run triage" in `changes.md`):
- **Product defects, fixed in shared code with regressions that fail on the old code:**
  - **Summary Continue during an image check:** the summary card's and bar's Continue are disabled while a chosen image is still being checked (`SelectionSummary` `barDisabled`).
  - **Step placement:** a field that only an optional preference reveals and requires stays beside it on Details (`dynamic-form.tsx`). Before, "Hero" was added to Goal after the buyer had left it.
  - **Support heading:** "Manage conversation" is `h2.section-heading`, keeping its 16 px / 600 look (axe heading-order).
- **Outdated tests updated:**
  - catalog-admin: hub, navigation and the three-step journey, checked in a scratch harness against the release the run published.
  - payments: "Offer: Offered" and "Transfer: Delivered".
  - shop-promotion: R-066 typed tile.
  - fulfillment: Latest update under Activity.
  - shop-purchase: the shared leave alertdialog.
  - admin-policy: report filters "From" and "Until", and "Apply".
  - shop mobile: R-088 read-only at 393, sections at 768.
- **retired.md:** two rows, the catalog-admin hub framing and its "Price & selections" sheet.
- **Environment:** support mobile, where the admin conversation list returned 502.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint, format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 418 files, 3,161 tests |
| Fixture specs: live-estimate, rank-goal, featured-offers, foundation-components, featured207-review, mlbb-catalog, workspace-dialog | 138 / 138 (desktop and mobile) |
| catalog-admin customer steps in the harness | pass at 1280 and 393 |
| D15 sign-in returns, private build (round 33) | 20/20 desktop, 20/20 mobile; 10/10 each slowed; 5/5 each again on this build |
| Support heading on a staff conversation | h2, 16 px / 600, 0 heading-order |
| Section sweep (PER=6) and look probe | 0 of 272 views failing, 0 differences in 277 headings |

## Limits

- **Persisted specs:** updated from the build-36 evidence and, for catalog-admin's customer half, the harness. They weren't run against a backend locally. The steps of catalog-admin that need the backend between admin edits (price after republishing, conflict, pause, archive) need the server run.
- **Harness:** the harness mocks validate, estimate and discount with the backend's messages. It proves the UI flow and selectors, not server behaviour.
- **WebKit:** not checked.
