# Impeccable round-17 coverage matrix

**Preparation for candidate build 20.** Each row below defines a fresh check. Findings and verdicts belong in the round-17 report after the coordinator verifies the served build and fixtures. [Round-17 brief](../implementation/round-brief-17.md) · [Whole-product brief, Part 2](../implementation/round-brief-11.md) · [Register](../register.md) · [Owner answers and asset decisions](../owner-answers.md) · [Design decisions, §15](../../../../DESIGN.md)

## Reopened findings

| Item | Paths and states | Evidence required for a verdict |
| --- | --- | --- |
| W1 · Failed review navigation | Customer and admin review detail, entered directly and by keyboard from a filtered list, at all four widths | Record the sole **contextual** return link in the pending, 503 and loaded states, its destination including the filter, the heading and active focus. Retry with Enter and follow the return link. Keep global account/rail navigation distinct. [Customer probe](r17-evidence/customer-return.mjs) · [Admin probes](r17-evidence/admin-findings.mjs) |
| W2 · Agreed pay and refund amounts | Owner’s booster-earnings record `5eed1405`, refund-bearing order Payment records `1b7f17f9` and `60860a64`, four widths | Compare pay and refund numbers with the actual record response. Inspect money colour and tabular numerals on the digits, adjacent text colour, and stable geometry before and after disclosure. Capture the phone and desktop render. [Admin probes](r17-evidence/admin-findings.mjs) |
| W3 · Conversation and image help | Order messages for `fa29eecc…0011` and admin support, plus the shared customer and booster conversations where the attachment controls exist | Open staff triage then attachments, and reverse that order. Hit-test the Image limits control and open/dismiss it by keyboard, pointer and emulated touch. Check focus return, access to the draft composer and the admin phone lock. Capture overlap or occlusion in the actual viewport. [Admin probes](r17-evidence/admin-findings.mjs) · [Workspace probes](r17-evidence/workspaces.mjs) |

## Product routes and register rules

The common viewport set is 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2. Fixture identities are public/guest or Maya on 5301, owner on 5302, booster on 5303, and Maya on 5304 for eligible moments. Every origin uses `impeccable.localhost`. Current fixture records and rendered links determine available detail journeys. [Route inventory](../routes.md)

| Register | Surfaces | Checks |
| --- | --- | --- |
| R-001–R-009 | Public, customer, admin and booster shells | Permitted images, borders, spacing, status and link appearance, date format, stable authenticated loading shell, available-cash chip, skip link and route-heading focus. Compare representative viewport captures and API values. |
| R-010–R-019 | All portals’ sign-in, security and workspace components | Sign-in layout and validation, authenticator and dialog focus, refresh hierarchy, heading and row consistency, slow/empty/error/recovery states, device and Preferences reduce, absence of stage code from staff pages. Use rendered screens plus current-build boundary evidence for bundle-only claims. |
| R-020–R-036 | Home and homepage configurator entry | Owner’s headline, service links, empty versus personal estimate, ladder interaction, approved service pictures, offer cards and FAQ. Inspect retired story/animation/video items as removal and replacement checks. Check first-screen and below-fold content. |
| R-037–R-040 | Games directory, game hub, boosting list | Directory and disabled games, approved thumbnail, game navigation, links to all available services and packages. |
| R-041–R-062 | Custom boost configurator through purchase review | Validate empty/equal/below-current goals, Now/Goal, visible rank names and accessible controls, long/same-family and stars-only paths, live estimate/amount, summary/Continue, responsive layout, Details and review. On phones, open the actual rank sheets and verify the changed row. Inspect Full-tier coins only in the assigned slot. |
| R-063–R-065 | Fixed package purchase | Open a real package, inspect rank visual and relevant fields, use its purchase entry, verify fixture amount and review wording. |
| R-066–R-069 | Shop list, filters and item | Open an item from the list. Check quantity, image, receipt/region copy, nonmonetary labels, quoted price, slow/error filters and keyboard retry. |
| R-070–R-072 | Accounts and listing purchase | Open a fixture listing, inspect media and empty media states where available, alert affordance, held price, and keyboard review entry/dismissal. |
| R-073–R-074 | News index, article and How it works | Follow a real article link, inspect art availability, readable text and the buying-step explanation at the four widths. |
| R-075–R-077 | Customer account, wallet, order list and records | Compare product titles, states and money with fixture data. Check header, navigation, sections, delivery, cases and responsive content width on records across the fixture’s order kinds. |
| R-078–R-079 | 5304 paid order `a211eed5`, completed boost `f188c5f3`, and controls | Check qualifying events, timestamps, receipt, refund/case state, reduced/static presentation and negative controls. During the GPU slot inspect actual fills, once-only replay and the still check mark. Record the input and environment before reporting timings. |
| R-080–R-081 | Customer messages, support, selling and both seller overview records | Keyboard entry to threads and attachments, composer draft, shared W3 behavior, seller status, offer information, options, validation and modal recovery. |
| R-082–R-087 | Admin rail, dashboard, site content, finance, reports and catalog | Follow each owner rail destination and the ten finance views. Inspect filters, records and decision hierarchy. Sample the actual queue, table, editor and read-only/error presentations at each width. |
| R-088–R-092 | All other admin modules and record sections | Cross-check the current route patterns, follow rendered section links and expand toggles on sensitive editors. Verify phone lock and its conversation exceptions, 768 px tables, identity names, one clear action, visible tabs and focus. Include alerts, support, seller submissions and customer, booster, review and financial records. |
| R-093–R-096 | Booster Today, assignments, order records, messages, calendar, earnings, wallet, security and preferences | Navigate between work and financial views. Compare assignment titles, rank route, progress and pay to response data. Check calendar actions, controls, money formatting and account settings. |

## Owner decisions and evidence

- **D1–D7, D13–D16.** Inspect dimmed but reachable Continue, breakpoint-specific rank sizes, Now/Goal, homepage service links, estimate policy and headline, approved pictures, grouped play location, dual rings/one label, the proportional star bar and the named 5 × 2 phone rank grid. Use interaction evidence for state changes and screenshots for layout.
- **D8–D12, D17 and OA-1/OA-2.** Inspect payment and completion eligibility, the check mark, approved single-rank fill and Full-only darker-plate coins. The owner declined the intro and story video. Refer to same-candidate budget/boundary results for build bytes and staff exclusions. Draw/frame timing requires the coordinator’s slot and the environment §9–10 liveness checks. A gate failure or expired fixture is recorded with its actual scope. [Environment and fixture guide](../environment.md)
- **Assets.** Compare approved rank emblems, item images, game thumbnail, Accounts service art, and share/icon assets with current references. Apply the owner’s Games-menu art exception, accepted emblem colours and asset dispositions. Asset rights and physical-device/human assistive-technology checks have their own evidence requirements.
- **Shared feedback.** The accessibility probe records first keyboard focus, headings, notices, broken images, document overflow, representative rich/slow/empty/error screenshots and an axe WCAG scan on four surfaces at four widths. Verify any automated finding in the rendered UI. Distinguish browser-intercepted 503s, actual fixture responses and fixture limitations in the final report. [Accessibility and state probe](r17-evidence/accessibility-states.mjs)

## Prepared runs

Run the probes from `impeccable/r17-evidence` after the coordinator’s verified-build signal. Each writes new attempt evidence. The approved GPU slot is needed only for the timing run.

| Runner | Planned execution |
| --- | --- |
| [public-storefront.mjs](r17-evidence/public-storefront.mjs) | Default for public routes, purchase entry, visible phone controls, rank validation, same-family and stars-only cases, and fixture-backed amounts. `reduced-motion` for 16 home/configurator comparisons using device or Preferences reduction after real endpoint changes. |
| [workspaces.mjs](r17-evidence/workspaces.mjs) | Separate `customer`, `booster`, `states` and `moments` runs, including signed-in Preferences and qualified fixture records. |
| [admin-run.mjs](r17-evidence/admin-run.mjs) | Separate `routes`, `locks`, `W1`, `W2` and `W3` runs with fresh attempt names. The `inventory` mode reads source paths offline. |
| [customer-return.mjs](r17-evidence/customer-return.mjs) | Eight direct/filtered entry paths across four customer viewport widths. |
| [accessibility-states.mjs](r17-evidence/accessibility-states.mjs) | Browser and axe evidence across the four portal surfaces. |
| [motion.mjs](r17-evidence/motion.mjs) | Hardware-qualified 1024 and 1440 coin arrivals plus CSS payment/completion moments at the four widths. DOM eligibility checks are available outside the timing slot. |

Prior review reports and screenshots are references for expected behavior and reproduction steps. The final report will identify the fresh evidence used for each verdict, any reruns and any unexercised state. [Round-16 report](review-round-16.md)
