# Static review record

## 11 November 2026 refresh — static PASS

Owner request: compare the load-test code with the latest repository, update it,
and obtain senior tester, senior QA and senior load-test engineer reviews.
**Do not run the load tests.** All work below stayed offline.

Comparison started at `3d5068444855d53e056ba1eab7065efc9cd92daa`; the shared
checkout advanced during the task to
`3f790d973972c82476ba8c37c8c2c86a8e684f7b`. Final inventories match the current
OpenAPI and all three route sources, including relevant current uncommitted
application changes. Application source, production settings and other ongoing
work were preserved. The final OpenAPI SHA-256 is
`8998c16edcad9f730cd7dac502a4d992cc2919387427f0fec0ff205fcfd76061`.

### Contract changes and corrections

- Wallet top-ups now receive provider evidence; purchases separately spend cash
  and eligible restricted credit using a fresh contract-bound funding token.
  Checkout races assert one purchase debit and one receipt. Callback replay and
  uncertain invoice creation retain exact once-only checks.
- Assignments include pay terms and normal booster acceptance. Dedicated finance
  flows cover proposed/declined pay, review, release, former-booster final pay,
  stale refund evidence, caps, immutable decisions and repeated release.
- Refunds and seller proceeds credit the USD wallet. Removed recipient/verify/
  manual-transfer endpoints were replaced with current approval and manual
  wallet-withdrawal flows. Consignment refunds have a separate seller settlement
  review. Failed shop refunds verify the reviewed cap and original wallet sources.
- Grants retain their service restrictions and private staff notes. Customer and
  booster withdrawals check holds and restoration; takeover requires loss of the
  original claimant's staff authority. Customer and booster privacy exports
  include the current wallet/pay sections.
- Platform/game figure reads require service floors and support flags. Browser
  cases use current route/identity bindings and check public canonicals and
  server-rendered catalog details. Provider invoice fixtures validate and echo
  fixed-rate/fee booleans without changing application validation.
- The source checker now detects unknown handwritten application paths,
  unresolved route bindings and observation fields absent from response schemas.
  Mailpit reads have exact origin-bound external-protocol accounting.

`lt_checkout_ready_ms` is emitted exactly once when hosted wallet-funding
instructions are ready, including focused payment/reconciliation flows. It does
not mean the order has been paid. Paid visibility remains a separate metric.
The sequential finance window increases from 15 to 20 minutes for five distinct
one-use journeys; arrival-load profiles, latency/error thresholds and percentile
sample requirements are unchanged. The isolated seed sets only the withdrawal
minimum to USD 1.00; other wallet settings are preserved.

### Independent reviews

| Reviewer                  | Corrections and final decision                                                                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Senior tester             | **PASS**, after wallet protocol/fixture changes, native approval replay expectations, consignment prerequisites, claimant-authority correction and current privacy exports. Independently reviewed wallet/pay lifecycles and the engineer's races and recovery changes.                          |
| Senior QA                 | **PASS**, after new wallet ledger/earnings identifiers, contract-bound unpaid funding previews, consignment observation fixtures and stricter source/route checks. Independently reviewed current finance, callback isolation, final-pay and failed-shop refund assertions against backend code. |
| Senior load-test engineer | **PASS**, after assignment field correction, callback cookie isolation, native wallet race/recovery changes and restoring readiness-metric emission for focused profiles. Reviewed fixture budgets, once-only effects, safety, phase/sample reporting and unchanged performance gates.           |

Initial failures/findings are retained here: the first offline checker stopped
on unknown observation parameter `entry`; stale removed lifecycle endpoints then
blocked regeneration. The stronger handwritten-path check initially identified
eight Mailpit calls as application paths; they were separated by their actual
Mailpit origin. Review rejected `request_key` on assignment in favor of
`pay_request_key`, corrected the exact `pay_offer_changed` error expectation,
and rejected takeover while the claimant remained active staff. A reviewer
initially thought missing optional invoice response flags blocked funding;
source inspection disproved that claim. Echoing them is a fixture-fidelity
improvement, not a proven application failure.

### Offline evidence and limits

Final checks passed:

- `npm run check`: JavaScript/JSON parsing, workflow schemas, lifecycle mappings,
  source/coverage drift, route resolution, profile checks and k6 TypeScript.
- `npm run format:check` and `git diff --check -- loadtest`.
- Offline planning and plan verification for all 21 profiles and five focused
  breakpoint workloads (video, checkout, payment, fulfillment and booster work).
  Finance has five separate pools and ten dedicated fixture identities.

Current source accounting is **479 operations**: 200 canonical GET observations,
263 other written references, 11 compatibility aliases, two inactive Vendoria
callbacks, and three historical-fixture-required operations. There are 121 route
records, 180 browser navigation/resource variants and 202 GET cases including
portal variants. Earlier prose said 433 operations; the actual saved baseline
had 435, with this refresh adding 49 and removing five.

The historical gaps are admin/recipient legacy-transfer wallet conversion and
provider outgoing reconciliation. Fresh native-wallet APIs cannot create those
historical obligations. They remain `runtime: pending-not-run`, require an
approved synthetic historical fixture, and are never counted as exercised
coverage. No direct financial database insertion was introduced.

No load generator, browser, application test, request, seed, service, fault
injection, teardown or deployment ran. Static PASS establishes source readiness
only; runtime behavior, worker timing, real throttling, UI rendering, capacity,
latency, provider integration and recovery remain unqualified. The normal
repository commit/release gate was not run; changes remain local and uncommitted.

## 2 November 2026 refresh

The load-test suite was compared with the API and all three route sources at repository revision `48df6cb`. The API added 31 operations and removed the staff supplier retry call. The new inventory contains 433 operations and 107 route records. The independent contract review verified the 157 route variants and the distinction between ordinary GET observations, binary or signed video responses, routing reads and compatibility exclusions.

- **Senior performance/reliability review, PASS.** Review corrections separated stream latency from SSE and generic API latency, counted only completed successful journeys toward throughput, and made the focused video breakpoint abort on stream errors. The reviewer examined fixture budgets, bounded video transfer, worker completion, profile recovery and stage reporting across the integrated suite.
- **Senior backend/security review, PASS.** Review corrections bound each simulated provider to its private control identity and addresses, retained normal MFA for staff order resolution and verified that the simulator counts creation attempts per paid obligation. The reviewer checked private media ticket handling, cookie isolation, signature/replay assertions, production target denial, staff publication controls and result redaction.

Syntax, types, formatting, contract inventories and offline workload planning are the evidence for this update. Runtime and capacity qualification are pending deployment to the future isolated environment.

Date: 26 October 2026. Scope: loadtest source preparation only. No load,
application, browser, provider, setup or teardown execution was authorized or
performed. No production change or deployment qualification is claimed.

## Design review

Independent performance/reliability and backend/security agents reviewed the
partial folder before implementation. Both selected separate k6 HTTP workloads,
small Playwright deployment smoke, normal application authentication and isolated
protocol stubs. Their initial verdict was CHANGES REQUIRED: the partial folder
contained helpers but no runners, workloads, fixture lifecycle or smoke suites.

## Written review round 1 — changes required

The independent reviews identified and retained these material findings:

- Customer/staff modulo allocation and a changing VU stride could share state.
- Default HTTP success included redirects; mutation checks were not centralized.
- Direct Playwright execution could bypass the production smoke override.
- Several draft request bodies, response fields and query requirements differed
  from the actual API; static contract checks exposed additional mismatches.
- Sign-in reused stale CSRF; recipes could rotate customer identity mid-flow.
- Timelines called ramps “steady”; recovery and per-flow measurements were weak.
- Stock contention used one customer despite the application's reservation cap.
- Booking contention occurs at confirmation, not merely proposal creation.
- Duplicate financial callbacks and supplier retries needed saved-effect checks.
- A bad-signature test also created valid finished provider evidence, allowing
  legitimate background reconciliation to invalidate its assertion.
- Pre-created invoices and idle staff sessions would expire during soak.
- Email cooldown/hourly limits made some fixture/recovery assumptions invalid.
- Private state, temporary writes and teardown needed stronger ownership and
  symlink checks.
- Inventory enumeration did not establish business-flow coverage.

Corrections are being checked against the backend source and the independently
reviewed fixture implementation. Static parse/type/schema failures are retained
in this conversation; they were corrected rather than reclassified as passing
runtime tests.

## Written review round 2 — changes required

The reviewers found expected-error JSON was not parsed; recipe timestamps differed
between preview and submission; failed staff journeys skipped pacing; long chat
histories and unattached media reached real application limits; whole-catalog
SharedArray reads copied too much data; report sampling requirements included
setup and bounded suites; capacity stage verdicts omitted achieved-load evidence;
browser smoke required the wrong load plan; and aged fixtures could be consumed
before eligibility. Namespace deletion also needed exact local daemon/volume
binding. Each finding was corrected in the written implementation.

## Written review round 3 — changes required, followed by corrections

Expanded coverage exposed shared mutable order pools, singleton content/import
writes in parallel traffic, inconsistent k6/analyzer latency gates, insufficient
staff evidence blocking every capacity stage, and no actual focused qualification
mode. Review also found duplicate scan-duration observations, unused large image
buffers, missing analysis snapshots, a draft-label contract mismatch and ambient
personal k6 configuration. These were corrected: dedicated pools, exclusive
lifecycle writes, aligned assessment, effective focused mixes, one selected media
size, immutable SLO/flow snapshots and an explicit empty k6 configuration.

Source contract checks rejected an assumed supplier detail GET and a dynamic
answer-property assertion; both were corrected to actual source contracts. The
original parse/type/schema failures remain part of this preparation history.
No failure was reclassified as passing runtime evidence.

## Final static review — both PASS

On 26 October 2026, after the three correction rounds and a final review of the
formatted integrated snapshot:

- **Independent senior performance/reliability: PASS.** Confirmed workload and
  focused-run planning, 55 mixed journeys with no shared mutable pool names,
  session renewal and pacing, race/lifecycle/recovery wiring, immutable analysis
  settings, qualified latency/error/throughput reporting and capacity scope.
- **Independent senior backend/security: PASS.** Confirmed production denial,
  pinned transport, private provider controls and fixtures, normal MFA/CSRF,
  eligibility before consumption, financial/manual/erasure opt-ins, bounded
  fault recovery, exact Docker daemon/resource identity and private k6 config.

The final static checks passed: JavaScript/JSON parsing, k6 TypeScript checks,
workflow response/payload contracts, lifecycle declarations, source/coverage
drift and formatting. The inventory accounts for 403 API operations and 104
route records; 154 browser navigation/alias cases and 171 GET observation cases
are written. Offline smoke, soak and focused workload planning was also checked;
no planner command resolves DNS or sends traffic.

These decisions establish **static source readiness only**. No application
requests, load, browser execution, services, provider calls, seeding, failure
injection or teardown were run. Runtime correctness, performance, capacity,
deployment and launch qualification remain pending the future isolated
environment, as requested by the owner. No production changes, commits or
releases were made by this task.
