# Shop implementation design for Nexus and FazerCards

Status: design recorded and implementation authorized on 26 October 2026. Live FazerCards activation remains pending qualification.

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
4. Compare the order's captured candidates only after every required observation is conclusive and current. If both are freshly available and eligible, choose the cheaper total; if one is confirmed unavailable, the remaining fresh eligible offer may be selected. Equal prices use a stable deterministic preference. Unknown, stale or review-required evidence holds the whole paid selection, even when another candidate appears usable; it cannot be excluded to manufacture a choice. Retain the comparison evidence and resume bounded read-only recovery where applicable.
5. In one transaction persist the chosen supplier, environment, merchant, offer revision, compared costs, recipient mapping, purchase ceiling and unique attempt reference before any order-creation request. The selected route is immutable for this order's supplier purchasing workflow.
6. Recheck paid/order guards immediately before claiming the external request. Submit only to the chosen supplier. Queue redelivery or a worker restart must resume the persisted choice, not select again.
7. Reconcile that supplier's authenticated order state and signed notifications. Deliver through the existing order workspace after confirmed fulfillment.

Selection is based on confirmed product availability and price, not a new customer-facing wallet-balance prerequisite. Keep funding evidence private. A qualified insufficient-balance rejection from the selected Nexus supplier retains its existing safe staff-retry workflow; it does not cause the router to choose the other supplier. FazerCards POST failures do not yet have qualified retry evidence and remain blocked from resubmission.

Before a route is selected, bounded read retries may resolve missing quotes without making a purchase. Once selected, no route change is allowed even if another supplier later becomes cheaper or available. There is no automatic fallback, staff switch-supplier button, split delivery or cross-supplier replacement in this scope.

## Outcomes and staff actions

| Outcome | Order handling | Further purchase action |
| --- | --- | --- |
| Confirmed complete delivery | Complete fulfillment and preserve receipt evidence | None |
| Confirmed terminal refusal, such as invalid region or an ineligible one-time offer | Mark fulfillment failed with a clear customer-safe reason; preserve the successful payment and existing refund/support process | No other supplier and no retry button |
| Qualified safe retryable supplier refusal, currently supported for Nexus | Keep an honest processing delay visible to the customer; show protected diagnostics and the funding action to staff | Deliberate staff retry on the same supplier and offer only, with no new customer payment |
| Local preflight failure before the selected request was claimed | Preserve the selected route and payment; show the blocked preflight condition to staff | Deliberate same-supplier retry after fresh guards pass; FazerCards requires both `preflight_failed` and an unclaimed POST |
| FazerCards failure after its POST was claimed, including a reported funding refusal | Retain protected diagnostics and reconcile or hold according to the exact evidence | No retry; native POST failure evidence has not been qualified to authorize another purchase |
| Timeout, network interruption, ambiguous error or lost response | Keep the purchase unresolved and reconcile the selected supplier | No blind resubmission or other-supplier purchase |
| Partial delivery or conflicting evidence | Preserve delivered value and require staff review | No automatic remainder purchase, replacement or resubmission |
| Every offer confirmed unavailable before selection | Record fulfillment unavailable and provide staff/refund resolution | No purchase request; no automatic rerouting loop |
| Any captured candidate has unknown, stale or review-required evidence | Hold paid selection with bounded read-only recovery where applicable and staff attention, even if another candidate is usable | No purchase until all required comparison evidence is sufficient |
| All fresh costs exceed the accepted ceiling, or requirements no longer match | Record the specific staff hold and customer-safe delay | No purchase outside the accepted constraints |

An HTTP error alone is not proof of no charge or delivery. Each adapter classifies outcomes from documented, qualified evidence. A terminal fulfillment failure does not erase the customer's payment, automatically issue a refund, or promise a refund outside the accepted policy.

Safe staff retries retain the selected supplier. Require confirmed no delivery, eligibility for retry, the original payment and current order/case guards, a fresh cost within the ceiling and a durable new attempt where the provider contract requires it. The implemented FazerCards exception is strictly a local `preflight_failed` attempt whose POST was never claimed; supplier HTTP errors, `failed`/`refund` labels, missing history and seven-day key expiry cannot grant retry permission. Reconciliation remains available while new purchasing is paused. Do not add automatic timed purchase retries.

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
- Use Ent for generated queries and explicit SQL migrations through the existing CLI. Keep existing orders in their already-pinned legacy path; do not backfill or rewrite accepted contracts, attempts or customer history. Shared routing is a reviewed opt-in on new immutable publications and quotes.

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
| Purchase cost limit | Support confirms no maximum-charge or binding-quote input. The owner accepted only the unavoidable post-read price race at PLAYORA's expense on 26 October. Qualify the implemented final selected-offer guard and actual-cost recording; a fresh GET still cannot guarantee the final charge |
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
2. One confirmed unavailable offer: the remaining fresh eligible candidate may be selected with honest comparison evidence. Any unknown, stale or review-required candidate holds paid selection even if another is available; recover through bounded reads or staff review without fabricating unavailability. Neither available: no purchase.
3. Selected supplier terminal failure: mark fulfillment failed; assert zero order-creation requests to the other supplier, including after worker restart and queue replay.
4. Qualified Nexus funding failure and unclaimed local preflight failure: customer retains one payment; deliberate staff retry remains on the same supplier even if another is now cheaper. A claimed FazerCards POST cannot retry, including after a reported funding failure.
5. Timeout, response loss, crashed worker, delayed status, duplicate or out-of-order callbacks and partial delivery never cause a second supplier purchase.
6. Concurrent workers and duplicate payment events produce one route selection and one durable submission claim. Expired leases or idempotency retention do not reset them.
7. Highest-cost retail calculation, half-up rounding, fixed overrides, coupons/discount floors, quantity changes and supplier cost increases preserve accepted totals and procurement ceilings.
8. Region, edition, delivery method, first-purchase bonus and pass differences prevent incorrect product merges. Material mapping changes cannot affect existing contracts silently.
9. Complete and interrupted imports, changed requirements, staff pauses and independent offer holds behave correctly; `isReleased` never affects availability.
10. Cross-merchant callbacks, forged signatures, key rotation, secret-bearing responses, staff permissions and recent verification retain existing security boundaries.
11. Existing pinned Nexus purchases, manual shop products, customer history, private diagnostics and accepted policy snapshots remain compatible.

## Implementation progress on 26 October 2026

The owner authorized implementation and supplied the API key through ignored `production/secrets/fazercards-production.env` (file mode 0600). This file contains `FAZERCARDS_API_KEY` and a blank `FAZERCARDS_WEBHOOK_SECRET` for later setup. No username or dashboard password is needed. A receiver URL will be supplied only after it is implemented and verified; do not configure a guessed route.

Authenticated GETs confirmed active trial access through 31 October 2026 09:12:52 UTC, 293 top-up categories and 412 offers across 11 MLBB top-up categories, excluding the separate Adventure category. Global offers contain pack-specific country exclusions and first-purchase bonus differences; Special and Exclusive categories lack a normal region identity and remain unmapped. The gift-card catalog separately includes MLBB vouchers. Private evidence is in `.cache/fazer-research-2026-10-26/account1/`; none of these reads purchased a product or changed the account.

The senior engineering review requires a separate routing-plan record before payment, followed by a write-once pointer to the existing immutable selected supplier purchase. It also identified the current global purchase switch, numeric merchant/order assumptions and singular binding/quote structures as explicit migration boundaries. Do not relax immutable historical purchases or let configuring read-only FazerCards disable live Nexus or activate FazerCards.

The senior designer specified one product editor with a Supplier offers tab, shared retail pricing above compact comparison cards, exact mapping and price-impact review, clear source-specific holds, and persisted selected-supplier history. No fallback controls or new customer-facing supplier presentation are included. These are design decisions; rendered review remains pending implementation.

Stage 1 implementation now includes a native read-only adapter, strict JSON/evidence validation, mandatory enrolled-account checks before catalog/balance/subscription reads, and catalog fixtures. The pure pricing/selection foundation uses exact quantities and decimals, the highest fresh eligible cost for retail pricing, and the cheapest fresh eligible source within the accepted procurement ceiling. It performs no writes, purchase requests or fallback. The account API exposes no immutable merchant ID; a versioned login/creation-time continuity pin is acceptable only for read-only work and cannot qualify purchasing. Provider confirmation has been requested for maximum-charge protection, stable identity, uncertain-order lookup and safe failure codes. Server run `adapter1` passed race tests but failed four lint rules; those failures are retained. Corrected run `adapter2` passed both changed packages with race detection, golangci-lint and standalone gosec. Independent senior engineering round 2 passed this restricted adapter/pricing foundation after account-pin, metadata and pagination corrections. The normal commit hook, persisted mappings/selection, runtime configuration, UI, migration and deployment remain pending; live Nexus operation is unchanged.

Authenticated read-only evidence also confirms eight MLBB gift-code offers with explicit stock and quantity limits. They remain separate from direct top-ups. The owner requested a support message covering price caps, immutable account identity, idempotency/timeout lookup, exact order evidence, safe failure codes and test controls; the message is prepared, not sent by PLAYORA. Continue independent catalog/model/UI implementation while those purchase-contract answers are pending.

## FazerCards support reply and owner decision — 26 October 2026

The owner supplied FazerCards' written reply. It confirms no server-side maximum charge, binding quote, price-movement rejection or API cancellation. The owner explicitly chose “Accept price changes at PLAYORA’s expense; never charge the customer extra.” This is a narrow commercial exception for a cost change after our final fresh read, not authorization to submit an already known over-budget purchase, bypass qualification, make test purchases or activate the provider now. Never expose the extra cost as a customer surcharge or silently rewrite an accepted contract.

Immediately before submitting the persisted selected route, fetch that exact offer again and check its mapping, availability and exact total cost against both the immutable procurement ceiling and the customer’s accepted payable total. If either is exceeded, do not POST and do not switch suppliers. Record a price hold and send the paid order to staff/refund resolution; a local hold does not undo NOWPayments or execute a refund. The pure `CheckSelectedOffer` guard covers these conditions and cannot select an alternative. Dispatch persistence and wiring remain pending.

For an unforeseen price increase between this check and the supplier POST, retain the actual USD charge and a private cost-variance incident. Reconcile the original purchase and deliver verified successful fulfillment normally. Do not mark delivered value absent, charge the customer more, create a replacement purchase, or assume cancellation can undo it. This exception does not relax Nexus's enforceable `maxTotalPrice` or the existing discount floors at quote time.

Their reply confirms the account login survives API-key rotation, although no immutable account ID is exposed. Keep the enrolled login/creation-time continuity pin and stop on a mismatch; this is the stated upstream assurance, not an immutable-ID claim. Idempotency is account-scoped for seven days, same-request replay returns the original order, changed-body replay conflicts, and expired keys can create another order. Persist the local submission fence indefinitely while unresolved; never treat expiry or a missing history page as permission for a fresh purchase.

The refreshed public OpenAPI spec (SHA256 `47b5d6d78c02cc0d156eaab284c31655cff40163af12d89af9f8c732cdfbe109`) documents only `page`/`limit` for `GET /api/v2/orders`, and generic additional-property order responses. Support's follow-up confirms there is no direct key lookup: match each entry's `idempotency_key`, retained for the lifetime of the order. Fetch full details with its `public_id` (`ord-…`), which is the identifier explicitly supported by the current OpenAPI. Keep the internal `id` as comparison evidence; do not guess undocumented query parameters or substitute our request as echoed evidence. A balance comparison never proves whether a particular purchase happened.

The order list is limited to 50 queries per minute. Reconciliation must be bounded, resumable and conservatively paced per merchant, distinguish an incomplete scan from a found entry, and never interpret absence as permission to resend. Seven-day idempotency expiry cannot clear PLAYORA's durable submission fence. Matching requires the exact saved key, type, native category/offer/card IDs, quantity and USD charge; full recipient evidence is additionally required before accepting fulfillment. Support confirms the states `created`, `processing`, `completed`, `failed`, `refund`, describing the last two as unexecuted and returned to the supplier balance. This is supplier-side evidence only: it does not refund the customer's NOWPayments payment, choose another supplier or authorize an automatic retry. Missing, contradictory, duplicate or malformed details remain unresolved. Digital-code delivery still requires a qualified code payload, not merely a completed label.

Support calls subscription-inactive 403, validation 422 and rate-limit 429 safe, but gives no exhaustive machine-code contract and qualifies 400/insufficient-balance guidance. Preserve authenticated per-attempt diagnostics; 400, timeout, 5xx, conflicting and incomplete evidence remain uncertain. A funding retry requires confirmed absence of charge/delivery for that attempt, and remains on the selected supplier. The reply does not authorize blindly retrying any failed HTTP request. No sandbox exists; fixtures remain the default and an actual purchase needs separately approved bounded spending and a controlled recipient.

Sources: the support reply pasted by the owner, [API reference](https://reseller.fazercards.com/en/docs), [public OpenAPI](https://api.fzr.cards/public/docs/openapi.json) and [official SDK reference](https://github.com/FZR-cards/fazercards-node/blob/main/README.md). Live activation and final qualification remain pending.

The final local guard passed senior engineering review after binding the persisted quantity as well as candidate/revision. Server `priceguard4` passed scoped race tests, golangci-lint and standalone gosec. These are foundation checks only, not deployed purchasing behavior; see [review record](redesign/reviews/SOURCING197_ENGINEERING.md).


### Persistence implementation checkpoint — 26 October

The senior engineering review approved lazy opt-in instead of purchase backfill. The implementation adds separate reviewed offer links/revisions, publication bindings, typed quotes and order/contract-unique routing plans in explicit migration54. Existing singular bindings and purchases remain unchanged; draft mode becomes explicit. Accepted snapshots retain exact candidate revisions, fresh price observations, quantity, retail basis, final total and captured discount arithmetic. Canonical recipient inputs remain encrypted and will be translated only through the selected immutable mapping. These records are not yet wired into shared purchasing or publication.

Review corrections cover fractional units, unsupported pricing snapshots, malformed field definitions and new legacy draft classification. The initial normal server hook passed formatting, dependency checks, generated-code verification and vet, then its five-minute linter deadline expired. Preserve `foundation1` as failed; the linter time budget increases to20minutes without changing any enabled rule or severity. The foundation and persistence work will be qualified together before a completed-stage commit; no full gate or local application tests.

Persistence qualification passed scoped race, lint, standalone gosec and compilation checks, the real schema53→54 startup/legacy preservation scenario, and concurrent independent uniqueness fences. Preserve persistence1's missing enum branch lint failure and persistence2's incomplete Decimal test fixture failure; persistence3 reran only the affected persisted scenario after correcting and validating its complete synthetic snapshot. Independent model review passed after three rounds. The normal focused hook remains pending; there is no deployment or live buying change.

The normal focused hook's later stage2-hook4 attempt passed static/security checks, then caught the packaged-migration regression still expecting 53 files. Correct that exact expectation to 54 and retain the failure. The separate paged-import/read-only quote stage remains unqualified until its server checks finish; later concurrent main commits are preserved when preparing the combined stage. No passing database scenario or full gate is repeated for this assertion correction.


### Private discovery, links and reconciliation reader checkpoint

Implemented bounded resumable FazerCards catalog imports, reviewed field normalization, separate read-only quote capability, explicit trusted-source link revisions and GET-only order evidence/scanning. Senior engineering source review passed after correcting whole-history overlap/duplicate handling, generic404 classification and reverse legacy-source ownership. Source identity persists across key rotation; changes stop reads rather than silently retargeting an import or order. Purchasing stays disabled and no provider POST ran. Catalog7 passed affected race/static/security checks and all nine isolated persisted import/link scenarios. The normal staged-change hook follows before committing this private foundation; final shared publication/checkout/paid routing, UI and runtime reconciliation are still unfinished.


### Shared checkout and staff workspace checkpoint

Implemented the private Supplier offers workspace and authenticated source review/adoption endpoints, exact release-aware public reads, common discount floors, shared quote/reserve endpoints and confirmed-payment lifecycle. A durable paid-selection worker captures the cheapest fresh eligible source once, before a separately queued purchase; changed/uncertain evidence holds instead of falling back. Unpaid expiry preserves uncertain financial evidence and permanent order fences. These source changes passed independent scoped engineering reviews; focused server execution and rendered UI review are in progress. Shared publication remains blocked and FazerCards purchasing is still disabled.

The server storage cleanup recovered approximately24.54GB from proven disposable test dependencies/images/databases, while preserving production data and releases. A later cache-path error stopped catalog8 before any tests; the temporary directories were restored. Catalog9 and UI1 are the new focused snapshots. No full gate, local application tests, live purchase, funds, publication or deployment occurred in this checkpoint. Native FazerCards persisted reconciliation/pacing and dispatch integration, shared publication/repricing and final release qualification remain unfinished.


### Native dispatch, publication and UI qualification — 28 October

The implementation now includes selected-source native FazerCards dispatch, durable POST fencing, account-wide persisted read pacing, paginated lost-response reconciliation, protected POST/GET diagnostics and a staff-only procurement summary. Signed FazerCards notifications use their separate secret and only request an authenticated status GET for an existing exact merchant/order/attempt binding. They cannot establish payment, complete delivery, learn an unknown purchase identity or create a replacement purchase. The receiver is not deployed or configured with a live webhook secret yet. Generic completed gift-card payloads remain held until actual delivery-code evidence is qualified.

Shared publication and fifteen-minute repricing now use fresh eligible sources, immutable published/accepted evidence, existing fixed-price overrides and independent availability/review holds. Independent source review corrected a cross-window race: an older supplier read cannot overwrite a newer unchanged-price observation or a staff acknowledgement. The correction uses the captured review version as well as the product/release authority.

Server capacity was observed at approximately290GiB disk and32GiB RAM after the owner's upgrade; no additional cleanup was necessary on28October. Native generation passed and was merged by source hashes. Native1 passed integration compilation and scoped unit/race checks, then stopped at23 lint findings; its database scenarios had not run. UI2 passed48 component and14 browser cases. Senior review found two presentation issues (saved reviews still labeled pending and FazerCards catalog-only status missing from the source list); both are corrected. UI3 passed types, lint, components and14 browser cases, but four new price-step tests had an incorrect disabled-button expectation. The intended accessible behavior permits clicking Confirm and focuses the missing-acknowledgement error without sending a request; the test now verifies this. Original failures and outputs remain retained. Current focused continuation includes the webhook, shared publication/repricing and staff-summary changes; no full-gate or production qualification is claimed.

FazerCards buying remains disabled at configuration and runtime levels. Existing Nexus buying is unchanged. No live orders, invoices, money transfers, customer messages, publication or deployment occurred during these checks. The normal focused commit hook, exact signed release/preflight and fresh release-specific recovery decision remain prerequisites to deployment.

### Current staff workflow and remaining activation boundaries — 28 October

The scoped engineering source reviews are PASS, including native purchasing/reconciliation, shared publication/repricing, webhook hints and the private procurement summary. UI5 and the final copy7 design review are PASS. Native4 has passed scoped lint and standalone gosec; its 67 scoped persisted scenarios are running and four existing Nexus compatibility checks are queued. These are current qualification milestones, not a completed database run, release, deployment or live-provider verdict. Earlier checkpoint statements about unfinished source describe their dated state; the following boundaries describe the current implementation.

Authorized staff use this workflow:

1. Import supplier offers privately, review exact equivalence and recipient-field mappings, and attach approved revisions to the shared product. Discovery does not publish a product or enable buying. Unqualified or changed requirements stay in review.
2. Review the highest eligible cost basis, markup or fixed override and customer price impact. Save the shared draft and use the normal reviewed publication controls only when publication is authorized and current checks pass. Subsequent aggregate repricing preserves fixed overrides, staff pauses and accepted checkout snapshots.
3. After verified payment, inspect the saved procurement stage. Before selection, an uncertainty or review hold has no chosen supplier or actual cost. After selection, inspect the immutable source/offer, selection time where recorded, saved ceiling, actual cost when proven, and the exact amount above or below that ceiling. Legacy purchases retain their existing route and do not invent a selection time.
4. Use protected attempt diagnostics to resolve the selected obligation. Retry only when the existing staff action is eligible: qualified Nexus failures or an unclaimed local FazerCards preflight failure. A claimed FazerCards POST stays with GET reconciliation or staff/refund resolution. There is no switch-supplier action, automatic replacement, customer surcharge or second customer payment. Staff/refund resolution does not itself execute a refund.

Remaining prerequisites are explicit:

- Complete the in-progress focused server scenarios and queued Nexus compatibility checks, resolve any failures, and retain their original evidence. Then complete the normal focused staged-change hook and exact signed release/preflight. Deployment still requires the owner's fresh release-specific recovery decision; no deployment approval is implied by the source or design passes.
- Keep FazerCards buying disabled. Before any separately authorized activation, revalidate the actual account/continuity pin and applicable commercial terms, and qualify the exact native order, recipient, quantity and USD evidence for the product family to be enabled. Gift-card delivery additionally needs an authoritative code payload; generic examples and a completed status cannot qualify delivery. Read-only checks and synthetic fixtures remain the default. Any necessary real purchase needs separate explicit bounded spending and a controlled recipient; this document grants neither.
- Preserve the accepted price-race decision: known cost above the saved ceiling or customer payable amount blocks POST, while an unavoidable increase after the final read is PLAYORA's expense. The implemented final guard and private cost evidence do not create an upstream maximum-charge guarantee.
- The optional webhook receiver is implemented but not deployed or configured with a live secret. Before configuring supplier notifications, verify the deployed receiver and separate secret through the normal operational process. Keep scheduled authenticated polling available; callbacks only prompt GET reconciliation and are not delivery evidence. Do not reuse the API key as the webhook secret.
- Native retry after a claimed FazerCards POST remains unsupported. Adding such a retry would require qualified per-attempt proof of no charge/delivery and a separately reviewed implementation; it is not supplied by the current support descriptions. The current no-resubmission path can remain in place without inventing a safe-failure classification.

Automatic mapping, draft creation or publication rules beyond the explicit reviewed controls remain future scope. No new discovery is automatically published, and no runtime switch, merchant setting, live webhook configuration, financial operation or customer message is authorized by this closeout.


### Final isolated sourcing checks — 28 October 2026

All67 new sourcing scenarios and four affected existing Nexus compatibility scenarios passed, combining preserved native4 passes with the disjoint native7 continuation and affected native8 fixture reruns. The initial gift-card fixture used the API wire type instead of the normalized family; its corrected fixture now proves unqualified code payloads remain held. No runtime validation was weakened. Native4 was deliberately stopped after preserving completed cases, and only failed/unfinished cases were split across three isolated groups of disposable databases on the upgraded server. The first parallel port layout was rejected by the existing test-endpoint allowlist before scenarios could run; native7 kept that guard unchanged and used separate test schemas on the approved isolated instance. Scoped lint and standalone gosec passed. UI5 passed64 component cases,78 browser cases and all three production frontend builds; its one raw-proxy test-harness failure was corrected and passed in proxy6 together with the portal-host boundary checks. Final saved-state copy passed six component/two browser cases in copy7, and the independent designer closed the rendered review with no open findings. The lifecycle fixture now compares exact decoded JSON instead of TiDB serialization whitespace. Pricing scenarios now use current instant-delivery policy values instead of legacy delivery hours; all seven affected price scenarios were rechecked. No runtime validation was weakened. All original failed/stopped evidence is retained. No full gate, local application tests, live supplier purchases, funds, messages or production publication were run. Normal focused staged-change checks and the signed release process follow this qualification; this paragraph does not claim deployment or live FazerCards qualification.


### Delivered release and operating boundaries — 28 October 2026

SOURCING197 delivered (28 October 2026): signed `328b6df48ee28492d66f74081643f74cb155a86c` deployed and verified at schema54 after the exact owner approval “Deploy 328b6df multi-supplier catalog update with this recovery risk”; this one-release exception is consumed. Private FazerCards discovery and exact reviewed shared-source links, highest-eligible-cost retail pricing, paid-only cheapest-source selection, permanent no-fallback purchase fencing and protected procurement evidence are implemented. Existing Nexus buying stays enabled; FazerCards buying is hard-disabled and its optional webhook secret remains unset. No product import/link/publication, live purchase/invoice/funds/message test or provider-setting change was performed during release. Independent senior source/rendered reviews,71 persisted scenarios,64 scoped components/78 browser cases, final copy6components/2browser cases, corrected proxy checks, normal server focused hook (245 files/1,246 frontend cases), exact CI40688150039, image40689825411, scans/signatures/preflight, schema54 migration/dependency/readiness verification, eight healthy services and15 live read-only browser cases passed. Preserve all initial failures, including the stale supplier-test label and existing staff-test concurrency timeout; the final hook used four supported Vitest workers without relaxing assertions/timeouts. No full gate or local application tests. Manifest `/srv/playora/releases/328b6df/deployment.env`; receipts `.cache/fazer-research-2026-10-26/` and `/srv/playora-qualification/sourcing197/`. IMPORTANT: `/srv/playora-qualification/sourcing197/private/backend.env` is now active production configuration and must not be removed as test cleanup. Prior signed ea2e310 is retained but must never restart schema53 application code against54; off-host recovery/application rollback remain unqualified and recovery may require a forward fix. Checkout/Nexus buying enabled; payouts/deletion disabled; Vendoria absent. Actual FazerCards order/recipient/code payload qualification and separately authorized live activation remain pending. See `docs/shop-multiple-suppliers-2026-10-26.md`.

The earlier pending-check checkpoints above are historical. Release10 completed the normal focused hook after preserving release7's style finding, release8's contract formatting failure, and release9's stale “Manual products” assertion plus unchanged staff-account timeout. The final correction changed only the expected reviewed “Shop products” label and ran the supported four-worker test bound; all22 targeted cases and then all1,246 component cases passed. The passing71 database scenarios were retained. A transient GitHub read timeout did not restart CI or the image build. Server capacity remained above the existing safety floors; no additional cleanup or threshold change was needed in this final release.

Staff may now use the normal authenticated Supplier catalog import and each shop product's **Supplier offers** review. New offers stay private; exact equivalence, recipient mapping, pricing acknowledgement and normal publication approval are still required. No existing product was automatically converted to shared sourcing by this release. FazerCards is catalog-only, so linking an offer cannot silently enable purchases. Customer prices, accepted orders and legacy Nexus routes remain intact until an explicitly authorized reviewed product change.

Before enabling FazerCards buying, qualify actual native order/recipient/quantity/USD evidence for the intended product family with a separately approved, bounded live test and a controlled recipient. Gift-card delivery additionally needs verified code evidence. The present release deliberately refuses enabling FazerCards buying through configuration alone. Its optional receiver remains unconfigured and no live webhook qualification is claimed; scheduled authenticated reconciliation is retained. Do not reuse the API key as a webhook secret. The account trial was confirmed active through31October2026 09:12:52UTC before release; recheck account/subscription state before any later activation.
