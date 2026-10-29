# SEO204 independent engineering review

Date: 30 October 2026. Reviewer: independent senior engineer `/root/seo_engineering`.

## Scope and initial decision

The owner requested the existing PLAYORA logo in search, clearer homepage title and description, structured brand information, and a public sitemap, followed by usual reviews and server-only checks and deployment preparation. This review covers those changes and their public/private indexing boundary. It does not authorize activation, production content changes, transactions, or broader SEO work.

Initial source inspected at `50cd50c0fe068882bf66a23b17cf724736cba89e`: storefront root and homepage metadata; brand sharing helper; public catalog and news loaders; public catalog discovery schemas; existing news sitemap; and Node server host routing, indexing headers and static handling.

Approved implementation direction, pending final source and server evidence:

- Render the agreed title and description consistently, canonical homepage URL, and homepage-only `WebSite` and `Organization` structured data with known brand facts. No invented legal entity, address, social profiles, ratings or guarantees. Escape embedded JSON correctly and retain the document nonce/CSP boundary.
- Derive URLs from validated configured public origin, with the already-configured customer origin available as a fallback when the SEO-specific origin is absent. Do not trust request Host or forwarding headers. Reject inconsistent origin configuration rather than publishing two authorities.
- Use exact, finite public brand-asset paths to remove the generic static-file indexing restriction on the customer host only. Preserve all private workspace/API/unknown-path exclusions and all staff/booster-host exclusions. Existing authentication remains the actual access boundary.
- Add a sitemap index and a bounded core public-page sitemap using only anonymous public catalog data. Reference existing per-game news sitemaps only where the current published game exposes active news. Follow pagination, validate slugs, reject repeated cursors, and cap total work/time and XML entries. Invalid or incomplete upstream results must fail without a partial successful sitemap. Never derive entries from drafts, staff APIs, private records, search/filter URLs, or transaction routes.
- Keep source reads anonymous with existing public proxy authority and no user cookies. Keep sitemap responses uncached until a separate stale-publication policy is justified. No backend/schema changes are necessary for this initial discovery sitemap.

The bounded initial sitemap may cover core public pages and active game/category landing pages plus existing article maps. If product/account detail enumeration is excluded, document that limit explicitly; it is not evidence that every indexable route has been enumerated.

## Required focused server evidence

1. Exact homepage title, description, canonical and brand structured data; correct serialization, CSP nonce and no private/staff metadata bleed.
2. PNG/ICO output signatures, dimensions and representative rendered small-logo legibility; public GET/HEAD and existing static cache behavior.
3. Customer brand assets indexable while staff/booster assets, workspace, API and unknown static paths retain exclusions; forwarded-host inputs cannot select a canonical/portal.
4. Missing, invalid, fallback and conflicting configured origin cases.
5. Multi-page public catalog, repeated cursor, invalid slug, publication/archive/pause/all-off filters, upstream failure, and count/time bounds; XML content type and escaping.
6. News sitemap linkage follows current public capability and preserves the existing public-only article projection.

No local application tests or live changes were performed for this decision review.

## Round 1 — source review during implementation

Verdict: **FAIL — two actionable findings**, with server qualification still pending.

- **SEO204-E01 (P2), core sitemap location:** the initial `/sitemaps/pages.xml` contains `/`, `/games` and other URLs above its parent directory. Move it to a root path such as `/sitemap-pages.xml`, and update index references, the server allowlist and qualification assertions. This avoids relying on future Search Console submission for scope. [Google's sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) says a sitemap otherwise affects descendants of its parent directory; the [sitemap protocol](https://www.sitemaps.org/protocol.html) specifies the same directory boundary.
- **SEO204-E02 (P2), news canonical authority:** `news/loaders.server.ts` still uses only `PUBLIC_SITE_ORIGIN`, while the new sitemap falls back to the configured storefront origin. In production without the optional SEO origin, article/news canonical metadata remains absent while the map has valid canonical URLs. Use the same configured-origin helper in the affected news loaders and preserve tests for missing/conflicting configuration.

The current draft's exact asset allowlist, homepage-only escaped JSON-LD, configured-origin validation, anonymous source reads, shared 8-second catalog deadline, 100-page/50-entry cap, duplicate cursor/slug guards and public/active filters match the initial decision. No other actionable source finding was identified in this round. Final source re-review and server evidence remain required.

## Round 2 — corrected source

E01 is resolved in the route, sitemap index, Node indexing allowlist and qualification assertions: the core map now lives at `/sitemap-pages.xml`. E02 is resolved in both news index and article loaders, which use the same configured-origin helper as homepage, game and sitemap output.

The catalog cursor validation matches the existing backend public `List` contract (50 games per page, slug cursor). A shared 8-second abort signal bounds traversal time; the 100-page cap permits at most 5,000 games and at most 20,005 core entries, below the sitemap 50,000-entry limit. Both caps fail closed rather than returning truncated success. Existing public article maps remain bounded independently and public-only.

Maintained tests now cover origin ambiguity, serialized brand identity, 51-game pagination, publication/state filters, repeated/invalid cursors and slugs, overlarge pages, upstream errors and exhaustion. The built HTTP/browser cases cover canonical identity, favicon bytes/GET/HEAD/304, spoofed host inputs, no cookies on public catalog reads, index/news links and private portal exclusion. These are reviewed test definitions, not yet passing evidence.

Source verdict: no remaining actionable product-code finding identified. Final engineering PASS remains pending focused server receipts; no local application tests were run by this reviewer.

## Round 3 — built-render qualification finding

Verdict: **FAIL — SEO204-E03 remains actionable**. The implementing agent's `frontend4` server-built SEO case failed because the homepage canonical was absent despite valid configured origin. Independent source confirmation found React Router 8.3.1 calls route metadata functions with `loaderData` (`frontend/node_modules/react-router/dist/development/lib/dom/ssr/components.js`), while the existing homepage, catalog game, news index and article handlers destructured `data`.

**SEO204-E03 (P1), framework metadata payload mismatch:** data-dependent metadata was falling through to its unavailable branch. For game and news pages this can emit `noindex` even after a successful published-data read; the homepage loses canonical and social metadata. Correct these four public handlers to consume `loaderData`, update direct unit callers to the real framework contract, and verify actual built routes. Successful game/news/article reads must show the expected title/canonical without `noindex`; unavailable/error reads must retain exclusion. This is a necessary SEO correction within the requested scope, with no layout or transactional behavior change.

The earlier source-only no-findings statement was not a runtime PASS. Preserve `frontend1` type failures, subsequent lint/test-fixture failures and this `frontend4` built assertion failure. Final verification remains pending corrected server evidence.

## Round 4 — metadata correction and error exclusions

E03's four metadata handlers now consume the actual `loaderData` framework field; direct unit callers use that same contract. `frontend5` (implementing-agent report; final receipts pending) reached passing game/news/article title and canonical assertions, then stopped on an error-page exclusion assertion. Its other built case encountered duplicate `Cache-Control: no-store, no-store` directives from existing middleware/router header merging. Comparing the normalized directive set with exactly `{no-store}` is semantically equivalent and preserves the privacy requirement.

The reviewer inspected the added `noindex,nofollow` metadata in `GameUnavailable`, `GameContentError` and `NewsError`. These components render only the affected error boundaries, so the correction does not exclude successful published readers or change visible layout/actions. The new built reader case checks server-rendered HTML with browser JavaScript disabled, successful public title/canonical/description and absence of exclusion, homepage-only structured brand graph, and missing/invalid game/article URLs with 404 plus explicit exclusion and no canonical. This directly exercises the framework boundary missed by direct metadata-unit calls.

Source verdict: E03 correction and error-side completion accepted; no remaining actionable source finding identified. Final rendered/HTTP result for the corrected candidate remains pending. Retain both original `frontend5` failures.

## Operational preparation review

At the implementing agent's request, the reviewer inspected the private SEO204 candidate/preflight helpers as source. **PASS for preparation-only scope — no actionable finding identified.** This verdict is separate from actual CI, signed-image, pull, scanner and preflight outcomes, which were not yet available at this review.

The binding helper requires exact target/tree/parent, scoped owned files and review hashes, one complete passing focused result plus the normal server hook result, unchanged backend/dependency/deployment source and schema 56. Parent-code drift beyond the qualified MEDIA203 floor is rejected. The release helper uses exact-commit CI and release workflows, preserves uncertain dispatches and verifies the signed bundle against the existing trusted key. Transfer verifies exact file membership and digests before exclusive writes. Pulls use only signed digest references and in-memory registry pull tokens, with the existing 20% storage floor. The preflight checks the currently deployed signed baseline, preserved private configuration and stable tooling, isolates config-only validators from network/writable production mounts, and uses a closed command list. Migration commands are inspection-only (`version`, `verify`, `status`, `plan`); `up` and `down` are explicitly rejected. Standard readiness and dependency probes include the existing temporary private-object round trip. Final source/config/runtime checks guard against drift. No activation call is present.

The wrappers `run-preflight.py` and `pull-images.py` were also reviewed. The former transfers the original server preflight bytes and stops at the exact recovery decision; the latter retains the GitHub credential locally and passes only repository-scoped registry pull tokens over SSH stdin.

Reviewed SHA-256 digests (under ignored `.cache/seo204/`):

| Helper | SHA-256 |
| --- | --- |
| `release_binding.py` | `06e7ab33df0d18e62ccad1d97cfe56a3ceeef0565e32c1281bded3d8c51ca9ac` |
| `preflight-server.py` | `95a97ddad9ac0b08b6a028d8b1aea8111c5b4445c6389e8cbadbf2924e1f6c8a` |
| `prepare-signed.py` | `dd090c67a31044e236b87594b37a8786a82f3c1edef12abc214e7b396d1fcacc` |
| `release-candidate.py` | `c4036fafd04461c57824a27ed0ebab844ff13c68b820e688c1bc792d55b8a1a0` |
| `pull-image-server.py` | `704e072931d92ac57a67391d0f9e2911006ca98d4b322b402ee1ea787f543783` |
| `run-preflight.py` | `76f20414a0f14cbb28e0836d309f2edcb85d74c913faac63becea51a6843e5c9` |
| `pull-images.py` | `06bc3f1c00ec8761dfda397ca90a68d12623445796a26b9599804f4a9de08b8f` |

Actual candidate preparation remains contingent on passing focused qualification, both final reviews, normal server hook, exact CI/image scans/signatures and fresh preflight. This review does not approve production activation or qualify off-host recovery/application rollback.

## Round 5 — final focused server evidence

**PASS — no remaining actionable engineering findings in the reviewed SEO204 scope.** E01, E02 and E03 are resolved. The reviewer inspected the final diff, `.cache/seo204/frontend6/result.json`, `components.log`, `server.log`, `seo-http-browser.log` and the generated homepage metadata record. All eight focused stages succeeded: contract, formatting, types, lint, components, build, server tests and built SEO HTTP/browser tests. Component qualification passed 11 files / 32 cases; server qualification passed 13 cases; all three SEO HTTP/browser groups passed with zero failed, cancelled or skipped groups.

The built evidence verifies the expected title, description, homepage canonical, site name, both favicon links and nonce-bearing `WebSite`/`Organization` graph; known-size image bytes and GET/HEAD/304 behavior; public/private indexing boundaries and trusted authority; paginated/public-only map output with failure closure; and successful/missing game/news/article server documents. The reader group disables browser JavaScript, so canonical metadata and valid-reader inclusion are present in the server document, not repaired after hydration.

The reviewer independently recomputed SHA-256 for all 29 frontend implementation, asset and test entries in the final result and found **zero mismatches** with the current local candidate. The qualified parent is `c7cf53bebfcdfc3250d4cd8bb9a9d5d7fd1a0d01`; its difference from the delivered MEDIA203 `50cd50c` is documentation only. Review/task documentation may be finalized afterward without changing this product-source binding.

Final receipt hashes:

- `frontend6/result.json`: `e9436c291bef67fa8d1ba019ac4c54f4aa9ae97c64e977d66d03b5014c832a9f`.
- `frontend6/source.json`: `a19f6e0cdc482956189a811a97d8119031280cd5c66790be7267c3df631dc2bd`.
- `frontend6/seo-http-browser.log`: `1b423f4e908190b72a8a3a722a39154011d1ff966a99c0c03a98af84b3a66e04`.

Limits remain explicit: initial sitemap coverage is core discovery/game/category pages plus existing article maps, not exhaustive product/account/package detail enumeration; no Search Console action, Google crawling/indexing/AI Overview outcome, Safari/WebKit qualification, full gate, local application tests, live transactions, production mutation, deployment or recovery qualification is claimed by this review. Earlier failed attempts remain preserved. The normal server hook, exact-commit CI, signed-image scans/signatures and preflight are subsequent release requirements; production activation still requires the separate exact recovery decision.
