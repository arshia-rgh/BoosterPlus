# INDEXING236 — public search indexing

Prepared 11 November 2026 (Asia/Tehran). Base production release: `e47118f07397defc43d758ce52d1e91f19dd61d4`, schema 60. This change has no backend, migration, dependency, purchase-rule or runtime-configuration change. Release qualification and exact production authorization remain separate steps.

## Findings and changes

The Search Console report observed in the original investigation was last updated 6 November: 132 not indexed, 93 indexed. It does not mean that all 132 should be public. Of 74 noindex examples, 68 are private routes (65 login links, sell, account and the privacy workspace); six are public routes with October crawl dates. Private routes keep their indexing protection. `/contact` was actually missing from the public header allowlist; it now joins that allowlist and the sitemap.

Thirty-five of the 37 duplicate examples are shop detail URLs. Product pages now send their public title/content and a trusted-origin canonical in initial HTML. Shared metadata covers the other public lists and details, contact and legal pages. Canonicals drop tracking/navigation/purchase state but retain meaningful filters, pagination and legal versions. Boost custom/packages remain distinct. A per-game account list cannot change its game through a query parameter.

Public product reads are anonymous, validated and concurrent, bounded by the existing eight-second API deadlines. Seeds use the existing exact-path resource lifecycle. Missing/invalid products and unavailable services return 404; malformed or temporarily failing upstream responses return 503. Both errors exclude indexing and omit a successful-page canonical. Merged shop IDs redirect permanently to a validated same-game survivor, preserving purchase query state. No product inventory was added to the sitemap.

The independent engineering review found a real precedence bug in the first parallel implementation: an unavailable shop's 409 could win over the game/service check and become 503. Product failures are now deferred until authoritative game/service availability is checked. Regression tests cover that case, missing-game precedence, concurrent startup, cancellation and the deadline signal. Review round 2: PASS; no remaining blocking source findings.

## Remaining reported errors

The exact reported login URL ending in shop ID `a460a281-9214-4a01-9cca-2a9404d17261` returned HTTP 200 twice on 11 November, with noindex intact. Its November 6 failure is not reproducible. The current storefront container was created on November 10 at 21:10:54 UTC and does not establish what failed on November 6; historical root cause remains unestablished. No speculative login change is included.

Artwork `56f63423-1f89-4b7d-b7c9-dc91473687f3` exists, is ready and has a wide variant. A fixed SELECT-only snapshot at schema 60 found no current public publication reference using the backend's exact publication predicate. Anonymous traversal also found no reference in six game configurations, 139 shop products, two accounts or the published article. Its public 404 is therefore the intended publication boundary; it must not be exposed merely to clear a crawler report. Five malformed URL examples should likewise remain 404.

The prior Google live inspection showed the MLBB page available to Google. Acceptance of its subsequent indexing request was not observed. The resumed signed-in browser still did not prove acceptance. No new request acceptance or index inclusion is claimed.

## Verification and limitations

- Isolated clean main clone excludes concurrent performance, purchase UX, backend and artwork work in the shared checkout. Four patch context conflicts were resolved against committed APIs; unrelated request-context caching was not imported.
- The documented strict TypeScript tuple error and five unsafe matcher lint findings were corrected without weakening checks. Clean typechecking and focused lint passed.
- The focused route, metadata, error, resource and purchase batch passed 92 tests. After the review fix, all nine product-loader cases passed, including the three additional concurrency/error tests.
- Built checks ran on the server. All three existing SEO HTTP/browser groups passed; the expanded fourth group passed after correcting an incomplete synthetic reviews response. Coverage includes exact canonicals, no-JavaScript product content at 390/1440 pixels, alias redirects, 404/503 responses and private noindex. Existing brand/favicon/sitemap checks passed.
- Independent senior rendered review passed on the four no-JavaScript product captures; see `redesign/reviews/INDEXING236_RENDERING.md`. Purchasing still requires JavaScript.
- Normal hook, exact CI, image scans/signatures, preflight and live verification are recorded separately when completed. The complete repository gate was not requested.
- No authenticated live purchase, payment, message, mail, WebKit, real device or human acceptance test ran. Synthetic checks do not establish Google index inclusion.

Retained failures include the original localhost-listen restriction, TypeScript/lint attempts, the server bundle fetch using a nonexistent `main` ref (fixed to advertised `HEAD`), and the incomplete reviews fixture. No failed attempt is counted as a pass.

Private evidence: `.cache/indexing236/handoff/`, `.cache/indexing236/continuation/`, `/srv/playora-qualification/indexing236/frontend1/` and `/srv/playora-qualification/indexing236/artwork1/`. The ready artwork diagnostic is read-only and contains no customer identities or storage credentials.
