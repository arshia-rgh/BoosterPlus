# SHOP200 — automatic shop upkeep and staff delivery resolution

Status: **senior UI/UX review PASS**, 29 October 2026, after two rendered rounds and the focused server UI6 checks. This verdict covers the changed SHOP200 interfaces; deployment and live purchasing qualification remain separate.

## Design decisions

Keep the green/champagne storefront and existing compact product cards. Supplier names, cost, markup, purchase errors and routing stay inside staff workspaces.

New automatic products use human-readable region labels without altering canonical sourcing identity. Brazil joins the existing country badges using the same pinned [flag-icons v7.3.2 MIT asset set](https://github.com/lipis/flag-icons/blob/v7.3.2/flags/4x3/br.svg); the existing license is retained and there are no runtime third-party image requests.

The Supplier catalog starts with one **Shop automation** area. Each game shows its automation state, markup, last run and three clear counts: Published, Updated, Needs attention. **Manage automation** opens only that game's settings. A single checkbox grants automatic publication of matching products; the separate purchasing control retains authority over live spending.

Configure artwork and terms by choosing an existing published product for each supported family: diamonds, weekly pass, twilight pass and digital code. A searchable, paginated native dialog lists published products from the same game. Selected template titles link to their product; users never need to type IDs. Unconfigured families remain private. Markup starts at 15%; fixed overrides and deliberate staff pauses remain unchanged. Unknown semantics or missing images stay visible as exceptions instead of silently inventing product data.

FazerCards activation is offered only when this deployment reports purchasing capability, and still requires the owner's normal saved purchasing control. It is limited to qualified Player-ID top-ups; digital-code purchasing remains unavailable. If capability is later removed, pausing a previously enabled connection stays available. A link review never claims to activate spending. These notices remain staff-only.

Automatic field updates apply to future purchases. Existing accepted orders retain their input and commercial snapshots. Separate source availability lets one reviewed usable offer keep a product available before route selection. The lowest eligible cost is selected once after confirmed payment. There is no retry-with-another-provider control or promise of fallback.

## Delivery decisions

Customer delivery pages never interpret a supplier failure as a failed customer order. They show a calm processing/delay message, keep the recorded payment clear and direct customers to the existing order Messages. Only an explicit staff failure decision displays **Delivery couldn’t be completed**. Existing partial quantities, completed codes, payment and account-access privacy remain intact.

Private staff delivery controls retain precise error codes and protected diagnostic responses. A compact **Resolve delivery** area shows only server-authorized actions:

- **Take over delivery** stops automated purchasing for this order and records a staff-managed obligation. It does not buy or send anything.
- **View delivery details** opens a private modal after normal staff verification, only after safe takeover. Secret fields start masked; all details clear on close, window change, session change or after one minute. Expired information directs staff to the existing secure chat-form workflow.
- **Record completed delivery** requires the selected published proof from this exact order's Messages and a short delivery note.
- **Mark order failed** requires a customer-facing reason. The confirmation explains that this neither refunds payment nor cancels a supplier delivery already in progress. An uncertain delivery may be explicitly marked failed by staff, but its existing attempt continues to reconcile and cannot be replaced by another purchase.

Unknown, pending or partial provider outcomes cannot grant permission to buy again. Partial or affirmative delivery evidence blocks manual resolution until reviewed. If staff action is unavailable, the panel points to status checks and diagnostics instead of rendering a misleading retry button. Existing qualified same-source retries remain explicit; duplicate clicks are fenced while pending and uncertain outcomes do not invite another submission.

The main order header, lists and account overview use the explicit `shop_resolution` marker for a staff failure or staff-managed delivery without changing financial/refund eligibility states. All staff notes must omit credentials, supplier details and internal costs.

## Accessibility and state handling

Use existing native controls, inline errors and focus-on-first-invalid-field behavior. Template selection uses a native modal with initial search focus, Escape/Close support and focus return to the exact opener. Action confirmations focus their heading; validation focuses the reason or proof. Busy controls prevent duplicate requests. A lost response remains uncertain rather than claiming success. Failed verification preserves editable text. Private values remain only in current-page memory.

At 320px the automation cards and action rows stack; labels, titles, counts and private values wrap without horizontal scrolling. Details use the existing restrained surface/border hierarchy. Avoid new text-heavy information panels and customer supplier terminology.

## Required focused review scenarios

1. Customer pending, retryable, failed, cancelled, partial and unresolved provider outcomes; only staff failure may show a failed order label.
2. Administrator/owner resolution, denied customer/booster, missing reason/proof, double click, interrupted response, cancelled recent verification, parent version change and session loss.
3. Recipient modal masking, cross-order rejection, late responses after blur/session change, one-minute expiry and protected details clearance.
4. Per-game rules, exact markup conversion, fixed override copy, disabled/new rule, no template, supported/unknown families, stale revision, saving versus running, server denial and session loss.
5. Template dialog same-game published-only results, search, pagination, selected title, empty/error states, keyboard focus and 320/390/1280px layouts.
6. Existing manual product delivery proof selection and protected diagnostics remain unchanged after extracting their reusable evidence component.

No local application tests or live customer/provider transactions are part of design review. Use server fixtures and retain initial failures. Independent rendered review must pass before release qualification.

## Rendered review — round 1, 29 October 2026

Reviewed server-captured automation settings, template selection, staff resolution, customer delays, funding retry and protected diagnostics at 320, 390 and 1280/1440px in `.cache/shop200/ui5/review1/`. Customer delays keep the payment and next step clear without exposing provider errors; diagnostic references wrap and the protected response scrolls within its panel.

Three issues require a second capture: the private recipient modal had an invalid definition-list structure because its reveal action was outside the value element; template removal competed visually with saving; and the one-field failure form repeated validation in a large summary as well as the field. Corrections place the reveal button inside its definition value, use scoped secondary buttons and a compact 44px Remove target, retain field focus/error plus one short notice, and distinguish the explicit failure confirmation with the existing destructive color treatment. No assertions or protection checks were removed. Recipient masking, modal close/focus return and accessible structure must pass the remaining browser cases before a rendered PASS.

## Rendered review — round 2, 29 October 2026

**Verdict: PASS. Unresolved findings in this reviewed scope: none.**

Reviewed the updated automation editor, template chooser, staff failure decision and private recipient dialog at 320, 390 and 1280px using the exact server captures in `.cache/shop200/ui6/review2/`. The editor now gives Save clear priority over choosing or removing templates, with legible wrapping and separate product-family rows. The chooser has clear search, selection and dismissal controls. The staff decision keeps its warning and inline error near the action without the repeated summary, and its destructive confirmation is visually distinct from Cancel. Recipient labels and values align, secrets start masked, the reveal control stays inside its value group, and the modal fits the narrow and wide viewports.

UI6 recorded 24 passing focused component cases and 20 passing browser cases across desktop/mobile projects, including the corrected semantic accessibility check, missing-reason focus, template dialog Escape/focus return, recipient masking and dismissal, and uncertainty restrictions. Formatting, contracts, types, lint, build and server checks also passed. Earlier customer delay, existing retry and protected-diagnostic review results remain valid because their reviewed presentation was unchanged by this correction.

No additional source changes were needed in round 2. Preserve the failed UI4/UI5 receipts and first-round captures as part of the review trail. This was fixture review with synthetic information, not a live purchase, publication or message test.
