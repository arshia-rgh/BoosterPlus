# Build 35 · Implementer B

27 November 2026, written to `frontend/build` with the coordinator's clearance. Reviewers were idle and nobody was on 5301–5304; my 5431–5433 were stopped first. Nothing is committed. There is no separate build-34 record: build 34's contents are listed in `R28-B/e2e/changes.md` ("Build 34") and repeated under "Since build 33" below.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-7659b739.js` |
| Admin | `manifest-d88608c4.js` |
| Booster | `manifest-918eec13.js` |

Identical to the proven private build.

## Contents

Since build 33, in build 34:
- **D15:** sign-in returns to the boosting configurator.
- **D16:** the phone pay footer is static below 600 px tall.
- **D17:** "Manage access" on the person-wallet page.
- **D2 misses:** jobs, attempts and the site editor.
- **Five threejs axe hits.**
- **Discount badges and the seller chip.**

New in build 35 (round 31):
- **Review records:** the policy and history sections use `h2.section-heading`.
- **Shop editor "Supplier offers":** h2, with its subheads as h3.
- **News preview and published articles:** a subheading that comes before any section heading takes the section level.
- **Wallet heading look:** restored; the account-panel h2 rule no longer applies to D2 headings.
- **One restore notice:** the page-level "Check your restored choices" notice is removed.
- **Sign-in return from customer order section paths:** `/orders/{id}/(messages|progress|delivery|payment|help)`.
- **`/admin/jobs?task=` footer shift:** a placeholder holds the task panel's place.
- **Wallet activity title:** shown once; entries are h2.

Tests:
- `everySectionAxe`: runs axe on every section tab of 4 fixture records and 2 persisted journeys.
- The new-customer header assertion in identity.spec.
- The build-34 server-run fixes (triage in `R28-B/e2e/changes.md`).

Details are in `R28-B/e2e/changes.md` ("Round 31 for build 35", "Round 31 additions", "Build 34 server run triage").

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint, format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 417 files, 3,156 tests |
| Section sweep on the private build (axe heading-order and landmark-unique on every record tab) | 0 of 272 views |
| D2 heading look against the old tags | 267 headings, 0 differences |
| `/admin/jobs?task=` cold loads, 1440 and 1024 | CLS 0 on 10 of 10 |
| Fixture specs touched (wallet222, readability, discount-customer, round-31 section cases) | all passed locally |

## Limits

- **Persisted specs** (identity, orders, fulfillment, payments, shop, shop-promotion, shop-purchase, submissions, news, admin-policy, catalog-admin, media-playback, support): updated from the build-34 evidence, not run locally. They need the server run.
- **Environment candidates:** support:17 (admin session 502) and home:393 (one 429 on the discovery read) wait for a clean rerun.
- **New-customer header on the mock:** it shows "Sign in" after a real UI sign-up, because the mock knows only its seeded users. The server run decides.
- WebKit wasn't checked.
