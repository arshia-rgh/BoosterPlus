# Static review record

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
