# SOURCING197 — private multi-source review design

Date: 26 October 2026. Scope: Nexus and FazerCards source linking, product adoption and staff purchase evidence. Independent senior design decisions informed by the existing supplier library, product editor and fulfillment controls. No customer sourcing disclosure or public design replacement.

## Current delivery boundary

The initial design introduced a standalone private review component. The implementation integrates it into the authenticated product editor through `RoutingWorkspace`, with explicit private link saving and separate private-draft adoption. Link saving and adoption never publish a product or enable FazerCards buying; publication follows the separately validated product publication flow. Server authorization, immutable revision checks, recent verification, audit and persistence remain mandatory integration responsibilities. The dated review rounds below distinguish source acceptance from rendered and server-test evidence, including earlier checkpoint copy that kept shared-source publication unavailable.

FazerCards access is production catalog access, including during its trial. Show **Catalog access only — live purchasing is disabled**. Saving a reviewed link does not enable buying or change a published product. Nexus's existing live controls remain separate. Vendoria remains deferred. Discovery never silently creates or publishes a new product.

## Workspace and three-step review

Keep the existing product title, local tabs and back navigation. A source review stays in this workspace rather than opening an unrelated page. Use a small numbered progress list, one primary action, Back and Cancel review. Save only at the final step. Unsaved changes use the existing record-draft guard. Session/identity or evidence-revision changes clear in-progress private review state.

1. **Choose a product.** Match an existing PLAYORA product explicitly. Show its title/region in the supplied option label. New product creation remains a separate private-draft action in the supplier library. Similar names or equal diamond totals alone never establish equivalence.
2. **Compare and map.** Display the product and offer side by side for game, edition, benefit, guaranteed amount, region, delivery, purchase conditions and quantity rules. Explicitly confirm each matching fact. Unknown or differing facts prevent approval and show what needs review. No bulk “all equivalent” action. On mobile, stack each pair of labeled facts rather than requiring horizontal scrolling.
3. **Review price and save.** Show one product-level price rule, highest currently eligible cost, current published price and proposed private-draft price. Markup uses the highest eligible cost, with 15% as the initial default; existing custom markup and fixed overrides are preserved. Fixed prices respect cost and USD 1.00 floors. The server must validate the authoritative final calculation and current eligibility. Save private review is separate from publication and purchasing.

The standalone component shows **imported unit-price references**, not a fresh or arbitrary-quantity checkout quote. Current private adoption/reference calculation compares all available reviewed imported sources and may include a purchase-disabled source. Fresh customer quoting separately excludes purchasing-disabled sources. The component labels this distinction explicitly. Its adapter supplies the highest reviewed imported one-unit cost and published unit reference, normalizes exponent notation into plain decimals without losing precision, and changes the evidence key when source data changes. Support 18 fractional digits in cost evidence and at most 12 positive minor-unit digits in prices. Reject a markup result below cost or USD 1.00; do not silently raise it, since that would differ from the exact backend calculation. Fixed-mode saved markup is validated too. Quantity-aware final quotes remain backend-owned.

## Input mapping scope

Current `InputMapping` supports **explicit field renaming only**. No constants, concatenation, splitting, normalization or other transformations are supported in this release. Map every canonical field to one supplier field in a bijection, including optional fields. Preserve requiredness and secret handling; allow only compatible types. Both schemas must still validate the actual value on the backend. The review contains field definitions and dummy/display labels only, never recipient values or credentials.

The current component restricts selection by compatible type/requiredness/privacy, rejects missing or reused fields, and records exact native field IDs. Unknown or changed form shapes require a revised, reviewed mapping. No automatic guessed mapping is preselected.

## Catalog and adoption integration

`SupplierLibrary` retains visible search and should use the existing `ListFilters` modal/chips for game, region, delivery, source and link status. Each compact row shows private cost, last check and a precise Not linked / Linked / Review needed / Unavailable state. Main action: **Link to product**. Secondary action: **Create separate draft**.

Replace the product editor's singular Supplier offer section with **Supplier offers**. Put one product pricing summary above compact source cards. A linked but ineligible/paused source is not included in the live eligible-cost aggregate merely because it has been reviewed; preview proposed changes clearly. Never call a source permanently “cheapest.”

Legacy Nexus adoption preserves the URL, images, current public revision and accepted history. The reviewed candidate set is copied into a new publication only through the normal publication flow. Changing imports or links cannot redirect an accepted order. Manual products and their prices remain supported.

Requirements changes must identify exact old/new facts, such as a newly required Server ID or altered region. Hold the affected source, not every source indiscriminately. Product-level availability follows the remaining approved eligible sources. Fixed-price cost violations remain actionable price alerts.

## Staff fulfillment design

Add a private Purchase source summary above the existing retry controls: selection time, chosen source/offer, saved ceiling, actual cost and cost variance. Before selection, say Checking delivery availability. A source is selected only after verified payment and fresh comparison; persist it once. **No cross-source fallback.**

Confirmed funding failure offers Retry after funding on the same source using the existing customer payment. Uncertainty offers status reconciliation, never replacement buying. Terminal failure follows the existing customer-safe resolution/refund path. An unavoidable FazerCards price change after the final check is PLAYORA's cost and never changes the accepted customer total. Keep protected bounded/redacted diagnostics in the existing disclosure; do not put raw supplier errors in public order history.

Customer-facing schemas continue to expose only the product, final price, requested delivery details and plain delivery status. Supplier names, cost, markup, routing comparisons and private diagnostics stay inside authenticated staff boundaries.

## Visual and accessibility decisions

Preserve green surfaces and primary actions; use champagne sparingly for private price emphasis and the current review step. Prefer row dividers over nested bordered cards. Status words accompany color. Keep field labels, inline price/mapping guidance, an announced focused validation summary, keyboard-visible focus and responsive stacked comparisons. Loading/save state prevents duplicate submissions, with a plain saved confirmation or recoverable error. Raw exception text is never rendered.

## Exact integration points and pending checks

- Catalog actions/model: `frontend/app/suppliers/library.tsx`, `prepare.tsx`, `model.ts`, `status.tsx`.
- Existing offer pricing: `frontend/app/suppliers/editor.tsx`; move shared retail-rule authority to the product workspace rather than allowing contradictory per-source retail overrides.
- Same-workspace product tabs: `frontend/app/shop/editor.tsx`, `fields.tsx`.
- Difference/cost holds: `frontend/app/shop/price-alerts.tsx`.
- Selected-source evidence: admin-only branch of `frontend/app/shop/supplier-delivery.tsx`, `supplier-retry.tsx` and the fulfillment queue's next action.
- Reuse `ListFilters`, `RecordShell`, record-draft guards and existing authenticated/recent-verification infrastructure. Keep new staff models out of public `suppliers/contracts.ts` projections.
- New isolated files: `routing-review.tsx`, `routing-review.css`, `routing-review.test.tsx` in `frontend/app/suppliers/`.

Focused fixtures must cover unauthorized visibility, exact confirmations, missing/conflicting evidence, field bijection/protection, markup/fixed pricing, no activation/publication action, stale evidence reset, save failure and duplicate submission. Server-rendered desktop/mobile review must follow before a visual PASS. No local application tests, live financial calls or production changes belong to this design stage.

## Independent scoped review — 28 October 2026, UI2 round

Scope inspected: `routing-review`, `routing-workspace`, `routing-api`, the product-editor integration, and the changed catalog/purchasing copy. Source inspection included private identity boundaries, exact per-fact confirmations, explicit field mappings, imported reference pricing, separate confirmation/save/adoption actions, error recovery and unchanged-publication messaging. This review did not inspect unrelated work or qualify live supplier payloads, backend procurement safety, production operation or publication.

Evidence: `.cache/fazer-research-2026-10-26/ui2/result.json` reports the focused server formatting, contract, types, lint, component and browser stages passed. The reported 48 component and 14 fixture browser cases are supporting test evidence, not tests run by this reviewer. Actual UI2 PNGs were inspected for 1440px desktop, 768px intermediate and 320px mobile comparison layouts, plus saved desktop/mobile and failed-save mobile states. The comparison layout stacks labeled facts at narrow widths, preserves readable long text, presents manual-confirmation status in words and keeps the field mapping and navigation together. The error capture preserves confirmed sources and presents a focused recoverable error.

Initial source/rendered verdict: **CHANGES REQUIRED**. Two actionable findings were returned for a fix/review round trip:

1. **P2 — Saved source status contradicts the saved confirmation.** After a successful private save, `setReviewed(new Set())` makes every unchanged saved source display “Needs review”, while the same screen confirms the review was saved and presents private-draft adoption. This is visible in both `private-saved.png` captures. Distinguish current saved evidence from changed evidence and unsaved confirmation; preserve the requirement to review any changes before saving again.
2. **P2 — FazerCards' purchasing boundary is absent from the source list.** The default and saved workspace display “FazerCards · Live” without persistent catalog-only/disabled-buying copy. The wizard has an explicit notice, but staff should see that boundary before opening it. Add “Catalog access only — live purchasing is disabled” to the workspace's FazerCards source presentation, and use equally explicit language in its catalog purchasing summary.

Follow-up evidence required: refreshed saved desktop/mobile captures covering those changes and a desktop/mobile capture of the final price/confirmation step. UI2 has no price-step capture, so its visual presentation is not yet accepted. Delivery enum labels and the coexisting singular legacy offer tab were raised as optional clarity improvements, not additional blockers. No local application, live browser mutation, financial test, production change or credential access was performed for this review.

### Staff purchase evidence implementation decision

Place an always-visible **Purchase source** section within `SupplierRetry`, immediately after its Staff only marker and above attention/retry controls. Use a compact two-column definition list that stacks below 540px. Show the friendly source/environment, persisted offer title or ID, persisted selection time, saved procurement ceiling in USD, actual confirmed supplier cost and a plainly labeled variance baseline. For example, “USD 0.20 above saved ceiling” is distinct from variance against the last checked offer cost; choose the label matching the actual persisted evidence. Preserve exact decimal values and wrap long offer identifiers. Missing costs say “Not confirmed”; missing legacy selection evidence says “Not recorded”. Never invent zero cost or substitute order creation time for selection time.

Before selection, show “Checking delivery availability. A source will be selected after verified payment.” For a selected source, explain that it remains fixed and that status checks or permitted retries stay with it. A confirmed FazerCards overrun may add “PLAYORA covers this difference. The accepted customer total is unchanged.” The section has no routing, replacement or buying controls. Existing eligible retry actions and protected diagnostics remain in their current locations, but any hardcoded Nexus funding/diagnostic labels must use the selected source's friendly name.

All evidence belongs only in the authenticated staff purchase response and component, never the customer delivery response. Preserve access/session clearing. Acceptance requires source inspection and desktop/mobile renders of selected, unknown/preselection and positive-variance states, plus focused privacy and conditional-state tests. This design decision is not acceptance of the as-yet-unimplemented summary.

## Follow-up review — 28 October 2026, UI3 and UI4 preparation

The two UI2 P2 findings are resolved in source and in the actual UI3 saved desktop/mobile PNGs: current persisted sources say **Saved review**, while changed/blocked/locally dirty sources keep their attention states; FazerCards carries the persistent catalog-only/disabled-buying notice. These fixes receive **source and rendered PASS**. UI3's actual 1440px and 390px markup-price captures also pass for hierarchy, imported-price limitations, acknowledgement and responsive actions. A long native select option shortens at 390px, but the adjacent markup label and explanation retain its meaning; no blocker was found.

UI3 reported passing types, lint and 48 component cases, with 14 browser cases passed and four price tests failed before their fixed-price captures. The failure was a test expectation, not a missing acknowledgement guard: the form intentionally permits submission to reveal a focused validation explanation. The corrected test verifies an unchecked acknowledgement, the focused “Confirm this private review before saving.” error and zero POST requests, then acknowledges and captures the fixed-price state. Preserve the UI3 failure record. **Fixed-price rendered acceptance remains pending UI4.**

The implemented `procurement-summary.tsx`, its component cases, the `SupplierRetry` integration and responsive CSS received source review. They preserve exact displayed decimal evidence, distinguish unknown actual cost and missing historical selection time, state the saved-ceiling variance baseline, retain the same-source restriction and expose no selection controls. Source verdict: **PASS for the inspected selected/unknown/preselection presentation**, subject to the separately identified cancelled-stage correction and focused server checks. No backend procurement safety conclusion is implied.

Added synthetic supplier-retry fixture modes for a selected FazerCards overrun, a selected legacy purchase with absent actual cost/selection time, and preselection. Browser cases request 390px/1440px screenshots, exact-cost/unknown-state checks, read-only/no-routing controls, no horizontal overflow, focused accessibility checks, customer privacy and clearing on an admin identity change. These tests were authored but not run locally. **The purchase-summary rendered verdict remains pending its UI4 PNGs.**

## Final rendered review — 28 October 2026, UI5

**Rendered verdict: PASS for the changed private staff workflow.** Inspected the actual UI5 PNGs in `.cache/fazer-research-2026-10-26/ui5/screenshots/`: fixed-price review at 390px and 1440px, selected FazerCards overrun at both widths, selected legacy purchase with absent actual cost/selection time at both widths, and preselection at both widths. These eight captures complete the visual coverage left pending in UI3; earlier comparison, saved-state and error-state acceptance remains valid.

The fixed-price form keeps unit input, imported total, cost evidence and acknowledgement clearly grouped. Its checked acknowledgement leads to the explicit in-tab confirmation action while persistent source-link saving remains separate. The purchase summary appears above retry/status controls, uses two columns on desktop and one on mobile, wraps the long offer reference and 18-place decimal evidence without overlap, and states the variance against the saved ceiling. The positive variance has the PLAYORA-cost/customer-total explanation. Missing values remain “Not recorded” or “Not confirmed”; the unknown outcome offers status checking without replacement buying. Preselection states the verified-payment boundary without inventing a selected source or cost. No additional layout or interaction finding remains in those captures.

Supporting UI5 receipts record passing formatting, contracts, types, lint, 64 component cases, 78 fixture browser cases and all three production builds. The run's overall `passed` value remains false because of a separate proxy test failure, reported by the parent as a synthetic raw HTTP request missing its Host header. That server check, native persisted qualification, release and production readiness are outside this visual PASS. UI4's earlier lint failure and UI3's incorrect test expectation remain preserved evidence. The cancelled-stage source correction is present and its component case passed; no cancelled-state screenshot or native qualification is claimed here.

One final source-copy finding was returned: the saved-reference paragraph still said “Shared-source publication is not available yet”, while adoption success correctly directs staff to preview and publish after normal checks. The parent replaced it with “Review and publish the private draft through the normal publication controls.” The current source was inspected and this correction is accepted: **source verdict PASS; no design findings remain open.** The narrow workspace-component check and saved-state desktop/mobile captures were collected as Copy7; the final inspection is recorded below. No local application tests, live browser mutations, live supplier calls, credential access or production changes were performed by this reviewer.

### Copy7 closure — 28 October 2026

Inspected both actual `private-saved.png` captures under `.cache/fazer-research-2026-10-26/copy7/screenshots/supplier-routing-every-sou-15375-ng-publication-is-untouched-{desktop,mobile}/`. The corrected publication paragraph is complete and readable at both widths, wraps within the saved-reference panel, preserves the private-draft consent/action separation and introduces no clipping or overlap. Saved source states and FazerCards' disabled-buying notice remain clear. The parent reports the narrow checks passed; no additional tests were run for this inspection.

**Final scoped senior design verdict: source PASS and rendered PASS. The design review is closed with no open findings.** This accepts the changed private staff linking, pricing, saved-state and purchase-evidence presentation only. Native persisted qualification, security/proxy qualification, release approval and live purchasing activation remain separate; this review does not authorize them. Earlier failed qualification receipts and review rounds remain preserved.
