# FazerCards price checks (PRICECHECK213, 31 October 2026)

## Problem

After the shop became FazerCards only (DEDUP212), 94 of 139 MLBB listings were hidden by an automatic “check failed / availability pending” hold. A read-only diagnostic (`/srv/playora-qualification/dedup212/holds2/`) found the FazerCards account and subscription active and every listed product present, available and unchanged. The holds came from failed lookups, not real unavailability:

- Every product check made three FazerCards reads (purchase-account check, catalog identity check, catalog page). The 15-minute price pass checked 139 products, about 400 reads in a couple of minutes, plus a similar automation pass. Rate limiting is the most likely cause (individual errors were not recorded).
- A failed read was recorded as an unknown result, which hides the product until a later check succeeds, and each flip created a new product release.
- A product missing from its FazerCards category was also recorded as unknown instead of unavailable.
- Mixed Nexus+FazerCards listings used to hide this because their Nexus offer stayed eligible.

## Owner decision (31 October 2026)

“Yes, build the fix”, then “Do these also with next release” for:

1. Read the FazerCards account and each regional catalog once per check, instead of once per product.
2. If a lookup fails temporarily, keep the product's last good state instead of hiding it. Checkout already makes its own fresh check before any order, so nobody can buy something that is actually unavailable.

## Change

- Background price and automation checks mark their read context (`suppliers.WithSharedObservation`). The FazerCards client then shares successful account and category-page reads for one minute. Errors are never shared. Checkout quotes, staff publication, purchase dispatch, order creation and reconciliation never carry the marker and always read fresh.
- A product missing from its FazerCards category is reported as this exact offer being unavailable.
- A read that fails for a passing reason (FazerCards outage or network failure, rate limit, timeout) is marked temporary. When every eligible offer of a listing failed that way, the last check of the same release was good (current or repriced, no hold), offers paused now were already paused then, and that good check is under 2 hours old, the price check writes nothing: no hold and no new release. The run still counts the failed read. After 2 hours the normal check-failed hold applies. Rejected credentials, removed categories, invalid answers and configuration problems are not temporary.
- During the grace period the shown price can be up to 2 hours old; checkout recomputes from a fresh read and shows the real amount before payment.
- At purchase time a missing product now behaves like an out-of-stock offer (skipped before any order request), with the cost ceiling unchanged; with one provider per listing this simply holds the order for staff.

## Reviews and checks

- Independent senior engineering review: round 1 CHANGES REQUIRED (grace measured from the last release instead of the last good check, missing classification tests, too-broad temporary class, invisible deferrals, a second account read per page, evidence-time comment). All fixed; round 2 **PASS**; round 3 (paused offers ignored) **PASS**; its optional note (only keep the state when offers paused now were already paused at the good check) is applied.
- Server-only focused checks (no full gate, no local application tests, no live purchases): `backend11` stopped at golangci-lint (unchecked context type assertion; fixed). `backend12` passed static, security and race stages and the shop group (10/10); two new routing scenarios failed because the fixture's disabled FazerCards offer is always paused and the rule required every offer to have failed (fixed). `backend13` passed everything (routing 17/17, shop 10/10). `backend14` on the final source (after the paused-offer refinement) passed gofmt, generated parity, vet, compile, golangci-lint, gosec, race and all persisted scenarios (routing 17/17, shop 10/10).
- Normal server commit hook `delivery3` (full focused gate): backend static, security, race and builds passed and all 263 frontend component files passed, but the unchanged frontend dependency audit (`npm audit --audit-level=low`) failed on a newly published advisory, GHSA-g3hv-75wg-m249 (minimatch below 11.0.1, moderate, denial of service through glob patterns). It is development tooling only (eslint, eslint-plugin-jsx-a11y, typescript-eslint, openapi-typescript); production dependencies have 0 vulnerabilities and no runtime image contains it. No fix is available upstream: minimatch 11 (published 27 October) drops the default export the older tools call, and even the latest eslint still requires minimatch 10. No commit was created; the release is waiting for the owner's decision on this advisory.
- Owner decision on the advisory (31 October 2026): “Accept exactly this one”. `npm run security` now runs `frontend/scripts/audit.mjs` with the exact acceptance in `frontend/security/audit-acceptance.json`: production dependencies must be clean, and any other advisory, package, severity or range still fails. Unit cases in `frontend/tests/audit.test.mjs` (run by `test:server`). The advisory remains present, not fixed.

## Delivery (31 October 2026)

- Normal server commit hook `delivery4` passed (backend static, security, race and builds; 263/263 frontend component files; dependency audit with exactly the one accepted advisory; 22 server tests). Commit `6eb1de97d2bfe8c9a1085b0da3fff00a93d20e94` adopted without touching concurrent work and pushed.
- CI 41187964174, signed release images 41189114538 (all five images rebuilt), signature verification and changed-scanner controls (clean accepted, control rejected, network none) passed. Release helpers `.cache/dedup212/pricecheck-release/` passed an independent release-engineering review.
- Preflight attempt1 stopped at its own source assertion, before reading any production data, because it allowed only the 5fff961 budget check as a frontend change; corrected to include the four pinned audit-exception files and archived as `preflight-attempt1`. Attempt2 passed: schema 58 unchanged, no pending migrations, candidate dependency and readiness checks, origin and edge smoke.
- Deployed after the owner's “Deploy it” to the exact decision “Deploy 6eb1de9 FazerCards price-check fix with this recovery risk” (verbatim in the private authorization receipt); this one-release exception is consumed. Activation was dispatched after the 09:45 price-check window finished; no migration ran (read-only schema confirmation only); state `deployed_verified`, eight application services healthy. Manifest `/srv/playora/releases/6eb1de9/deployment.env`; next-release baseline `/srv/playora/releases/6eb1de9/release-state.json`.
- Result (read-only diagnostic `holds5`, 10:05 UTC, after the first 10:00 price check on the new code): **all 139 FazerCards listings available with no hold** (77 current, 62 repriced), every product present at FazerCards, subscription active. Before: 94 (09:41) and 97 (09:44) hidden.
- Previous signed `d687fda` retained; application rollback unqualified, off-host recovery absent, recovery may require a forward fix; never migrate down. No live purchase, invoice, funds or message test.
