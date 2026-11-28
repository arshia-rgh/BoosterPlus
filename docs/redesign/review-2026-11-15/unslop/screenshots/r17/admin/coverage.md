# Unslop round 17 admin review preparation

The offline inventory maps all 45 declarations in the current admin route manifest, including the wildcard, to fixture examples. It expands to 97 paths with finance views, deep record sections, filtered lists and create panels. Examples are hypotheses until the verified candidate renders. Inventory details are in [inventory.json](inventory.json).

| Area | Role and entry points | Review on the verified candidate |
|---|---|---|
| Entry, shell and navigation | Signed-out visitor on /admin/login and /admin/orders. Owner and Administrator on /admin, audit view, calendar and notifications | Signed-out entry, heading, keyboard traversal, rail groups and visible modules, phone sheet/Escape/focus return, wide collapse toggle, navigation from the rail into a list and record |
| People and workspace | Owner and Administrator on customers, team/boosters, team/staff, reports, jobs, privacy and personal settings, security, sessions, recovery and preferences | Real role outcomes, headings, primary and secondary controls, phone reading, representative focus and disclosure behavior. Personal settings remain editable. |
| Operations and commerce | Owner and Administrator on orders and record sections, support and conversation, catalog, shop, orders and suppliers, shop item, coupons, discounts, new discount, discount record, seller discount request, accounts and listing, wanted accounts, submission list and record | Task hierarchy and rendered states at four widths. Keyboard opens first available disclosure on each path. The phone sweep separately expands all eligible record toggles and inspects edit fields and edit actions. |
| Finance | Owner and Administrator on Finance, withdrawals, deposits, wallet activity, refunds, seller/booster earnings, payments, wallet settings, policy, reconciliation, wallet record and pay agreement | List and record navigation, phone lock, readable heading and amount. Explicit W2 cases include local fixture pay and transfer values. |
| Publishing and moderation | Owner and Administrator on media, alerts, content, news list/editor, reviews and record | List, record and filters, review pending, local 503, keyboard Retry, recovery and return. Separate fixture-response override renders an empty review listing. |
| W1 | Owner and Maya on review 730280b5, direct and via published review list | Hold the first record GET for pending, inject one local 503, count return choices in the visible admin breadcrumb plus the content, verify destination including list filter, keyboard Retry, loaded ID, focus, Tab and actual return navigation. |
| W2 | Owner on agreed pay 5eed1405 and Payment on 1b7f17f9/60860a64; shared rendered controls in finance queues, seller payout sections, Maya orders and seller records, and a booster earnings record discovered from the list | Inspect individual text-node colour, numeral style and range coordinates; check amount text against the fixture JSON for the pay and order records. Sample the named refund heading again after opening its terms. Record an unpopulated secondary surface separately when the fixture has no transfer. |
| W3 | Owner on order fa29eecc Messages and support thread e8c451fd | Both opening orders. Inspect all 65 target samples, normal pointer or phone touch, keyboard open/close, Escape focus return, enabled triage fields and composer focus. Device and app reduced motion run separately. |
| Admin phone lock | Owner and Administrator, dynamically discovered routes on 5302 at 390 px | Reuse the repository checker and its nested opening logic; add the seller-discount request missing from its list lookup, named payments, agreements and order chat. The checker reports the actual number and any missing record. |

## Entry points

Run from the repository root only after the coordinator's verified start. Each run writes a fresh attempt directory; give failed retries a new name. Main evidence includes compact JSONL and representative viewport screenshots.

- `node <admin>/run.mjs modules modules-01 owner,admin,guest` covers all four widths. Owner and administrator each get 96 direct paths. Guest gets login and the protected order list.
- `node <admin>/run.mjs targets targets-01 owner,maya,booster` runs the W cases, rail and empty-state probe across the four widths in normal, device-reduced and app-reduced modes. Individual roles, widths and modes can be supplied after the attempt name to split the work.
- `node <admin>/phone-lock.mjs owner` and `node <admin>/phone-lock.mjs admin` run the dynamically expanded lock check. Redirect each invocation to its own log in this folder.
- `node <admin>/routes.mjs` reads only source and old evidence. `node <admin>/prepare-phone.mjs` reconstructs the local checker from the current source. Neither starts a browser.

## Scope and gaps

The 97 paths represent every route pattern and selected section/state examples. The normal module pass does not exercise every paginated data row or business mutation. The dynamic phone checker adds every order linked from the fixture list and its discovered sections. Representative slow and error states use a held/failed browser-local review read. The empty listing uses a browser-local copy with no items. They will be reported separately from fixture-backed rich states. Inspect any permission boundary, missing fixture or selector error before assigning its result. Phone, keyboard and motion-setting results are emulated. This admin setup makes no physical-device, human assistive-technology, live transaction or 3D timing claim.
