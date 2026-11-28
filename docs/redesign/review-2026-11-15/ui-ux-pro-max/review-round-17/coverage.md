# UI UX Pro Max · Round 17 coverage plan

Candidate build 20, local production-mode fixtures. This matrix describes the planned execution. The final report will list actual route, viewport, identity, selected record or state, input, build and evidence path. Previous reports identify reproductions and supply scripts. Their outcomes belong to their original builds. [Round 17 brief](../../implementation/round-brief-17.md) · [Whole-product brief](../../implementation/round-brief-11.md) · [Register](../../register.md) · [Owner answers](../../owner-answers.md) · [DESIGN §15](../../../../../DESIGN.md#15-design-decisions)

## Reopened findings

| Finding | Routes and states | Required observation |
| --- | --- | --- |
| W1 · Review navigation | Admin and Maya review `730280b5…0001`, from direct entry and a filtered review list. Four widths. Pending, 503, keyboard retry and success. | Count contextual returns by resolved href, identify their accessible names and location, follow the return to check list state. Record heading and focus through retry. Capture both roles’ error screens. |
| W2 · Money styling | Admin booster earnings `5eed1405…`, order Payment & cases on `1b7f17f9…0014` and `60860a64…0016`. Four widths, including expanded refund disclosures. | Compare each individual amount with its record read, computed colour against `--money`, and numeric styling against the established money component. Inspect the label separately. Capture text and geometry across settled frames and a disclosure interaction. |
| W3 · Conversation overlap | Admin order `fa29eecc…0011?section=messages` and an admin support conversation. Phone touch and keyboard, tablet and desktop pointer and keyboard. | Try both opening orders for Details & actions and Attach image. Reproduce the original geometry, use a real click or tap on Image limits, close it and examine returned focus. Verify a reachable composer, editable conversation triage and continued phone finance locks. |

[Reopened acceptance criteria](../../implementation/round-16-fixes.md)

## Route and rule matrix

Every surface below receives 1440 × 900 DPR 2, 1024 × 768, 768 × 1024 and 390 × 844 coverage. The narrow route uses touch/mobile emulation. Screenshots and keyboard/touch interaction evidence are paired with route inventory and DOM measurements. Fresh authenticated fixture contexts separate roles and scenarios. Source-of-truth reads determine the expected amount, status and identity.

| Register | Surface and route families | Interaction or visual evidence |
| --- | --- | --- |
| R-001–019 | All three shells, their sign-in flows, workspace loading, identity menus, headers, tables, dialogs and error states | Heading and navigation order, focus styling, typography, status cues, amounts, cash versus credit, dates, layout stability, empty and retry affordances, incidental images and scene imports. Check both ways to reduce motion. Staff account settings include security, recovery and Preferences. |
| R-020–036 | Home `/`, service links, ladder, offers and FAQ | Work the home ladder, open service and offer destinations, inspect real game and product art, H1, estimate and FAQ on phone and desktop. Confirm the retired scroll story and optional videos do not render. |
| R-037–040 | Games directory, game hub and boosting list | Use directory, hub and service navigation, follow offer or package links, check page heading, card text, hit area and complete phone rows. |
| R-041–062 | Custom boost Goal, Details and review | Empty Continue and recovery focus, invalid/equal/lower goal, same-family and stars-only paths, distinct rank labels, live estimate, Details recap and review. Use the *visible* five-by-two phone selection sheet and verify the selected rank changes in the view. Compare money to the estimate response. |
| R-063–065 | Fixed package detail and purchase review | Confirm actual package ranks and price, complete eligible input fields, inspect validation and review dialog and dismiss by keyboard. |
| R-066–072 | Game shop list and item detail, accounts marketplace, game accounts and listing detail | Use filters, select an item or listing, open purchase/review entry. Inspect delivery terms, region messaging, pricing, imagery, notices and conditional actions. |
| R-073–074 | News, article, How it works, terms, contact and sign-in routes | Follow an article and its return link, inspect the purchase steps and link destinations, try actual sign-in controls. Check missing-art and error behavior where the dataset exposes them. |
| R-075–079 | Customer account, orders of the available kinds and states, section URLs, dedicated payment and completion moment records on 5304 | Compare product titles, status and paid value to record reads. Exercise actual section navigation, latest update, progress, payment and delivery. Verify once-only eligibility, replay, reduced motion, visibility and stable money. |
| R-080–081 | Customer messages, support thread, selling intake and seller records, reviews, wallet and Preferences | Check composer and help, validation and input focus, seller progress and disclosure, wallet navigation, review return and retry. Verify the two seller fixture reads now agree if the reset supplies compatible values. |
| R-082–092 | Admin overview and audit, every current rail module, route and record family | Open rail or phone menu and use module links, filters, record tabs and return paths. Inspect people, team, calendar, finance views, catalog, offers, listings, content, media, reviews, reports, jobs, support, notifications and privacy. Every accessible editor on phones is checked with disclosures open and applicable chat/personal exceptions. |
| R-093–096 | Booster Today, assignments and records, calendar, wallet, earnings and Preferences | Navigate work to assignment to earnings and between wallet views. Compare product/route and amounts to fixture reads. Inspect calendar interaction, empty states, pay and withdrawal wording and account controls. |

Through the suite, rich/slow/empty/error responses and signed-out states are recorded where supported. Throttled, browser-injected, empty and rich runs retain their own labels. The matrix distinguishes a missing fixture record or ineligible control from a product failure. [Route inventory](../../routes.md) · [Fixture accounts and scenarios](../../environment.md)

## Owner and evidence rules

- D1–D3 and D14–D16 govern validation, endpoint sizes, Now/Goal, same-family rings, the stars-only fill and the phone picker. D4–D7 govern the home service links, estimate, headline and approved pictures. D13 covers the combined region/server choice.
- D8, D9 and D17 govern motion after payment and eligible completion. D10 and OA-2 cover the approved procedural coins on Full-tier storefront pages and flat endpoints elsewhere. D11 and D12 have no active clip to evaluate. OA-1 retargeted structural checks and retained numeric budgets. Existing owner asset decisions govern the generated product pictures, game thumbnail and emblem art.
- The evidence set includes regular input, system reduced motion and Playora reduced motion. Only a coordinated, exclusive, healthy GPU run can establish authored motion timing. Emulation establishes browser behavior at a named viewport. Physical-device, human screen-reader and natural-trackpad results still require their own evidence. Commercial asset rights and deployment are owner decisions.
- Re-evaluate fixture limitations using this build's actual reads. Earlier notes on missing display names, case versions and seller progress are leads. Explicitly distinguish automatic fixture read acknowledgements or preview requests from submitted transactions. Refer to the retained historical exceptions when their original conditions still apply. [Earlier scope](../../implementation/round-brief-10.md) · [Build-19 limitations](../../implementation/final-report.md)

## Execution and evidence

Local host for every route is `uxpro.localhost`. The storefront, admin and booster use ports 5301, 5302 and 5303. Qualifying order moments use 5304 and the independent 8101 fixture. Record the coordinator's verified build and fixture reset before opening any page.

Offline enumeration yielded the following candidate route sets. The final counts will distinguish completed visits, repeated states, redirects, fixtures with no matching records, and any failed checks.

| Suite | Planned routes or states, before browser execution | Runnable entry |
| --- | --- | --- |
| Public | 20 routes, with independent link, rank-picker, product-review, login and motion-preference journeys | [Public checks](public/journeys.mjs) |
| Customer and booster | 118 customer paths, 32 booster paths, eight moment-fixture cases and six representative scenario targets. The order paths cover 16 seeded records over four kinds and 11 states. | [Workspace runner](workspaces/run.mjs) · [Route matrix](workspaces/matrix.mjs) |
| Admin | 44 registered admin page patterns and 27 rail links, covered by 276 initial paths. Freshly served record and section links may add visits. The 24 initial order identities exercise the read-only and conversation rules. | [Admin runner](admin/runner.mjs) · [Reopened checks](admin/reopened.mjs) |
| Interval and accessibility regressions | Repeated fresh-context order, review and seller samples, and an axe/keyboard sample on six surfaces at four widths. Keep these counts separate from the route sweep. | [Repeat checks](repeat-checks.mjs) · [Accessibility checks](accessibility.mjs) |

The runnable checks are grouped in `public/`, `workspaces/` and `admin/`. The repeat runner's `--list` lists the archived checks it can run into fresh attempt directories under `runs/`. The optional `coins-gpu` and `moments-gpu` commands use the coordinator's assigned timing slot. Preserve the original attempt and make a separately named rerun if a probe fails. [Repeat runner](repeat-checks.mjs) · [Moment checks](moments-gpu.mjs)

The accessibility sampler covers home, configurator, customer wallet, admin review, admin pay and booster Today at all four widths. It saves WCAG-tagged axe results, the accessibility tree, keyboard focus observations and representative screenshots. The reviewer inspects each flagged element in its actual state. [Accessibility sampler](accessibility.mjs)
