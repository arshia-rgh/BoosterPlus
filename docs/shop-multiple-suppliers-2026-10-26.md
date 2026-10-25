# Shop implementation design for Nexus and FazerCards

Status: design recorded on 26 October 2026. Implementation and activation are pending.

PLAYORA will present one product for equivalent supplier offers. After verified customer payment, it will refresh those offers and choose the cheapest available eligible supplier once. A failed purchase never triggers a purchase from another supplier. Customer pricing remains the highest eligible supplier cost plus the configured markup, initially 15%, with existing manual price overrides.

This is the owner's corrected routing decision and replaces the automatic fallback proposed in the earlier research discussion. Existing Nexus purchasing continues unchanged until the implementation is qualified and deployed. Vendoria remains deferred. No supplier account, subscription, funds, publication or runtime setting is changed by this design.

## Product identity and approved mappings

A shared product represents the same game and edition, guaranteed diamond total, region, delivery method and purchase conditions. For example, 78 base diamonds plus 8 guaranteed bonus diamonds can match 86 diamonds only when all other conditions agree. First-purchase bonuses, passes with daily claims, redemption codes and instant ID top-ups remain distinct where their benefits or conditions differ. Mobile Legends Adventure is separate from Mobile Legends Bang Bang.

Each supplier offer retains its environment, merchant, category, product and offer identifiers, source revision, requirements and approved mapping. FazerCards category and offer identifiers together identify an offer; an offer identifier alone is insufficient. Names and images can suggest a match but cannot approve one. [FazerCards API documentation](https://reseller.fazercards.com/en/docs)

Mappings are versioned. Staff approve equivalence and the translation from PLAYORA's recipient fields into each supplier's fields. A different or additional required customer field needs review and a new form revision; do not invent a value or collect unnecessary credentials. Previously accepted orders retain the mappings and conditions they accepted. A newly discovered supplier is not added retrospectively to a paid order's eligible set.

There is one public listing, URL, artwork set and authored description. Supplier identities, costs, markup and routing remain private. Products available from only one supplier are valid. PLAYORA's own manually fulfilled products retain their existing workflow and prices.

## Retail pricing and immutable checkout

For the requested quantity and reviewed conditions:

```text
retail basis = highest valid total cost among approved equivalent offers
customer list price = round USD half up(retail basis × (1 + markup))
purchase choice = cheapest freshly available eligible offer after payment
```

The default markup is 15% and remains editable. A fixed selling-price override takes precedence and is never overwritten by a synchronization job. Adding a more expensive approved offer can raise the list price; the admin must see the before-and-after calculation before enrolling it.

The retail cost set excludes disabled connections, unapproved mappings, genuinely unavailable products and quotes outside their validity window. Temporary supplier-wallet funding shortfalls do not alter the product's retail price. A failed read is unknown, never zero cost or proof of product removal. Preserve the last good displayed price within a bounded freshness policy, while preventing new checkout when no offer has sufficiently current eligibility and pricing evidence.

Accepted checkout snapshots capture the final USD amount, fees and terms, discount or coupon outcome, markup or override, cost basis, approved candidate revisions and the permitted procurement ceiling. Prices never increase after acceptance or payment. Apply existing non-stacking discount/coupon rules and the USD 1.00 minimum. The proposed conservative discount floor is the highest cost among the retained candidates, so every candidate included in that checkout remains covered. Fixed prices below a candidate's cost require explicit candidate exclusion before accepting checkout, or a purchase hold; never silently sell below cost.

Fresh dispatch prices must fit the immutable procurement ceiling and paid amount protections. If no eligible route fits, hold for staff resolution without charging the customer again. A late supplier cost increase is not permission to change the agreed customer total.

Illustrative amounts, not live supplier quotes: Nexus USD 2.00 and FazerCards USD 1.80 produce a USD 2.30 list price at 15% markup. If both remain eligible after payment, purchase through FazerCards at USD 1.80. The USD 0.50 difference is before payment and other operating costs.

## Selecting one supplier after payment

1. Reuse the existing verified NOWPayments allocation for the current accepted contract. A browser return, supplier callback or queued job cannot establish payment.
2. Claim the order's shared purchase record with a database lock or fenced lease. Recheck customer, order, case and purchasing-pause conditions.
3. Refresh availability, exact total cost and requirements for the order's approved candidate offers. Use bounded product-specific reads; a full catalog refresh for every paid order is unnecessary. Where the API only supplies a catalog, coalesce bounded reads and retain complete-snapshot checks.
4. Compare fresh eligible offers. If both are available, choose the cheaper total; if only one is available, choose it. Equal prices use a stable configured preference. An unknown offer is not asserted to be unavailable or cheaper; choose only from fresh confirmed offers and record the excluded uncertainty.
5. In one transaction persist the chosen supplier, environment, merchant, offer revision, compared costs, recipient mapping, purchase ceiling and unique attempt reference before any order-creation request. The selected route is immutable for this order's supplier purchasing workflow.
6. Recheck paid/order guards immediately before claiming the external request. Submit only to the chosen supplier. Queue redelivery or a worker restart must resume the persisted choice, not select again.
7. Reconcile that supplier's authenticated order state and signed notifications. Deliver through the existing order workspace after confirmed fulfillment.

Selection is based on confirmed product availability and price, not a new customer-facing wallet-balance prerequisite. Keep funding evidence private. A confirmed insufficient-balance rejection from the selected supplier enters its existing safe staff-retry workflow; it does not cause the router to choose the other supplier.

Before a route is selected, bounded read retries may resolve missing quotes without making a purchase. Once selected, no route change is allowed even if another supplier later becomes cheaper or available. There is no automatic fallback, staff switch-supplier button, split delivery or cross-supplier replacement in this scope.

## Outcomes and staff actions

| Outcome | Order handling | Further purchase action |
| --- | --- | --- |
| Confirmed complete delivery | Complete fulfillment and preserve receipt evidence | None |
| Confirmed terminal refusal, such as invalid region or an ineligible one-time offer | Mark fulfillment failed with a clear customer-safe reason; preserve the successful payment and existing refund/support process | No other supplier and no retry button |
| Confirmed safe retryable refusal, such as insufficient supplier balance | Keep an honest processing delay visible to the customer; show protected diagnostics and the funding action to staff | Deliberate staff retry on the same supplier and offer only, with no new customer payment |
| Timeout, network interruption, ambiguous error or lost response | Keep the purchase unresolved and reconcile the selected supplier | No blind resubmission or other-supplier purchase |
| Partial delivery or conflicting evidence | Preserve delivered value and require staff review | No automatic remainder purchase, replacement or resubmission |
| Every offer confirmed unavailable before selection | Record fulfillment unavailable and provide staff/refund resolution | No purchase request; no automatic rerouting loop |
| No usable quote because reads are inconclusive | Keep preparation pending with a bounded read-only recovery process and staff attention | No purchase until evidence is sufficient |
| All fresh costs exceed the accepted ceiling, or requirements no longer match | Record the specific staff hold and customer-safe delay | No purchase outside the accepted constraints |

An HTTP error alone is not proof of no charge or delivery. Each adapter classifies outcomes from documented, qualified evidence. A terminal fulfillment failure does not erase the customer's payment, automatically issue a refund, or promise a refund outside the accepted policy.

Safe staff retries retain the selected supplier. Require confirmed no delivery, eligibility for retry, the original payment and current order/case guards, a fresh cost within the ceiling and a durable new attempt where the provider contract requires it. Reconciliation remains available while new purchasing is paused. Do not add automatic timed purchase retries.

Nexus may create another order with an external reference after an earlier order has failed, so its external reference is not a permanent local duplicate fence. FazerCards documents account-scoped idempotency retained for seven days; retention expiry never authorizes another attempt for an unresolved purchase. [Nexus documentation](https://nexus.amadeustech.dev/docs/api.md), [FazerCards idempotency guide](https://reseller.fazercards.com/en/docs/cookbook)

## Backend boundaries and stored evidence

The current listing binding, accepted quote and supplier purchase each pin one supplier. Refactor this explicitly rather than adding a second request inside the existing dispatcher.

- Keep a shared PLAYORA product identity with versioned approved supplier mappings. Store each offer's catalog evidence, price, availability and independent review or purchase hold.
- Capture candidate revisions in the accepted contract or a contract-bound immutable routing snapshot. Candidate capture is separate from the supplier selected after payment.
- Preserve one shared purchase record per order and contract. Add a write-once route selection with a history of same-supplier attempts. Enforce uniqueness in the database as well as in workers.
- Treat `not selected`, `selected but not submitted`, `submission claimed`, `processing`, `unresolved`, `retryable`, `completed`, `terminal failed` and `partial/review` as explicit states. A crashed worker resumes the saved state. Expiring a worker lease never resets a submission claim or selected route.
- Store comparison evidence, selection reason, request identity and actual charged amount privately. Encrypt recipient credentials, delivered codes and sensitive diagnostic bodies; redact them from logs and ordinary event payloads.
- Add a native Go FazerCards adapter with fixed API origins, bounded responses, deadlines and no transport-level blind POST retries. Keep its authentication and signing contract separate from Nexus.
- Map callbacks by supplier, environment, merchant and external order ID. A callback cannot adopt another supplier's order or change the chosen route. Persist deduplication and reconciliation work atomically before acknowledging delivery.
- Use Ent for generated queries and explicit SQL migrations through the existing CLI. Backfill existing orders as already pinned to their original supplier; do not rewrite accepted contracts, attempts or customer history.

FazerCards signs the raw webhook body with a separate webhook secret. Verify before parsing, reject cross-connection evidence and reconcile with authenticated order reads. Its notification delivery can be disabled after repeated failures, so status polling and an operational alert remain necessary. [Webhook documentation](https://reseller.fazercards.com/en/docs/webhooks)

## Catalog discovery and price synchronization

Retain the current fifteen-minute check cadence unless later operational evidence justifies a change. Imports are bounded, paginated and staged until complete. An interrupted import must not remove offers. Supplier metadata such as Nexus `isReleased` remains ignored as instructed by the owner; actual availability and requirements remain authoritative.

Price updates are aggregated once per shared product. Individual provider jobs must not independently overwrite the public price and cause alternating prices. Serialize the aggregate update, check the captured source versions, create an immutable publication revision and preserve in-flight checkouts. A failed provider read retains last-good evidence within its freshness policy; a requirements change holds only that supplier offer unless no eligible route remains. Preserve explicit staff pauses and fixed-price overrides.

Discovery supports these proposed controls:

| Control | Behavior |
| --- | --- |
| Import privately | Store all accessible offers and show unmatched or unsupported rows for review |
| Attach approved equivalents | Automatically refresh or attach offers only through an already approved exact mapping rule |
| Create drafts | Use approved game, region, delivery and content templates; ambiguous products remain in review |
| Publish within an approved rule | Publish only when the owner has approved the rule's product scope, required terms, artwork, pricing limits and current requirements |

New automatic publication rules are part of the future implementation, not an authorization to publish new products now. Initially keep new FazerCards discoveries private. Existing listings keep their URLs and images; unmatched single-supplier products can be published once their own normal checks pass. Preserve approval revisions and revoke prospective approval when material terms or requirements change.

## Admin and customer presentation

The product editor gains a private Supplier offers section showing source, exact region and conditions, current cost, freshness, availability and mapping status. Pricing shows the maximum cost basis, markup or fixed override and resulting customer price. Before payment, label the cheapest offer as a current comparison, not a guaranteed route.

The order workspace shows the actual selected supplier and why it was selected, its attempts and protected diagnostics. For safe funding failures, use the existing Retry after funding pattern and state that the retry stays with the selected supplier. There is no fallback priority list or switch-supplier action. Requirements alerts show the exact old and new fields or conditions instead of only Requirements changed.

Customers retain one product, one agreed price and one order. Keep the current immersive cards, region badges and checkout flow. Show understandable fulfillment status and actionable terminal recipient errors, without exposing sourcing, supplier balances, costs or markup. Do not collect customer payment again for a permitted staff retry.

## FazerCards qualification prerequisites

The public research snapshot is dated 26 October 2026; the implementation must verify the authenticated account's current contract before relying on it.

| Item | Required implementation evidence |
| --- | --- |
| API origin and authentication | Verify the current v2 contract, actual account catalog, stable merchant binding and credential rotation behavior; store the API key privately |
| Purchase cost limit | The current order specification has no documented maximum-charge or binding-quote input. Confirm provider support, or obtain an explicit owner decision on the residual price race before enabling live FazerCards purchases. A fresh GET cannot guarantee the final charge |
| Idempotency | Confirm concurrent same-key behavior, body mismatch, failed-response replay, retention expiry and lookup/reconciliation options; retain the local durable submission fence regardless |
| Order evidence | Qualify exact SKU/recipient/quantity/charged-currency binding and which failures prove no charge or delivery |
| Commercial settings | Confirm actual subscription prices, plan-specific product costs, fees and funding minimums from the authenticated account; public marketing/examples conflict |
| Real testing | Official guidance describes real purchases during the trial and no separate sandbox. Use fixtures and read-only checks first; any real test needs a separately approved bounded spend and recipient |

Sources: [current OpenAPI specification](https://api.fzr.cards/public/docs/openapi.json), [pricing](https://reseller.fazercards.com/en/pricing), [trial and testing guide](https://reseller.fazercards.com/en/blog/python-sdk-gift-card-delivery). Removing fallback does not remove these single-supplier purchase risks.

## Implementation stages and acceptance

| Stage | Deliverable | Acceptance |
| --- | --- | --- |
| 1 | Authenticated read-only FazerCards adapter and contract fixtures | Actual account prices, field mapping, stable identity and unresolved purchasing prerequisites recorded |
| 2 | Shared products, approved offer mappings and immutable routing snapshots | Explicit migration, startup readiness, unique purchase constraints and existing Nexus history preserved |
| 3 | Admin mapping, retail pricing and discovery controls | Reviewable exact matches, maximum-cost markup, fixed overrides, actionable differences and no unapproved publication |
| 4 | Post-payment selection and selected-supplier dispatch | One chosen route, no cross-supplier fallback, paid-only submission and durable recovery |
| 5 | Webhooks, status reconciliation and same-supplier staff retry | Duplicate, unknown, partial and terminal outcomes handled without a second purchase |
| 6 | Focused qualification and staged release | Relevant security, race, isolated TiDB, component and browser checks; scoped senior design review for changed UI and independent engineering review of purchasing |
| 7 | Controlled live FazerCards activation | Qualified provider contract, approved real test where necessary, signed release/preflight and normal exact recovery decision before deployment |

No full suite or local application tests are added by this design. Run focused checks on the server and maintain regression coverage for later complete qualification. Public browsing must preserve its current batched reads; provider network reads happen in import, pricing and checkout/dispatch work, not once per rendered card.

Required regression cases:

1. Both sources available: pick the cheaper only after verified payment; equal-price choice is stable; one-source products work.
2. One unavailable or inconclusive offer: select only a fresh confirmed eligible source and retain honest comparison evidence. Neither available: no purchase. Both inconclusive: read-only recovery, no fabricated failure.
3. Selected supplier terminal failure: mark fulfillment failed; assert zero order-creation requests to the other supplier, including after worker restart and queue replay.
4. Selected supplier funding failure: customer retains one payment; staff retry remains on the same supplier even if another is now cheaper.
5. Timeout, response loss, crashed worker, delayed status, duplicate or out-of-order callbacks and partial delivery never cause a second supplier purchase.
6. Concurrent workers and duplicate payment events produce one route selection and one durable submission claim. Expired leases or idempotency retention do not reset them.
7. Highest-cost retail calculation, half-up rounding, fixed overrides, coupons/discount floors, quantity changes and supplier cost increases preserve accepted totals and procurement ceilings.
8. Region, edition, delivery method, first-purchase bonus and pass differences prevent incorrect product merges. Material mapping changes cannot affect existing contracts silently.
9. Complete and interrupted imports, changed requirements, staff pauses and independent offer holds behave correctly; `isReleased` never affects availability.
10. Cross-merchant callbacks, forged signatures, key rotation, secret-bearing responses, staff permissions and recent verification retain existing security boundaries.
11. Existing pinned Nexus purchases, manual shop products, customer history, private diagnostics and accepted policy snapshots remain compatible.

The approved design checkpoint is complete. All implementation stages remain pending; no application tests, provider purchases or deployment are claimed by this documentation update.
