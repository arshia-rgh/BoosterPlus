# Image and product loading — PERFORMANCE193

Owner authorization, 25 October 2026: improve loading without changing images,
resolution, effects or design; defer CDN. Qualified base `65dfde6`; previous live `e81435e`; delivered `99ddf08`, schema52.

## Evidence and scope

Read-only production samples found shop-list requests taking 1.1–5.1 seconds;
the first card image in one browser sample began at 3.5 seconds and took a
further 1.1 seconds despite being only 79 KB. Main bundled artwork returned
`Cache-Control: no-store`. These are diagnostic samples, not a user percentile
or guaranteed speed improvement. Compression and fingerprinted code caching
already work and remain unchanged.

- Batch each page's product releases, supplier bindings/connections and stock,
  preserving exact ordering, filters, price floors, visibility and fresh
  transactional purchase checks. No cross-request financial-data cache.
- Begin the public shop read in the route loader and stream results independently
  of the game hero. Exact query-bound initial data avoids a duplicate hydration
  fetch; filter errors, retries, navigation and scroll behavior remain.
- Allow browser reuse of bundled public image/font bytes with ETag revalidation.
  Existing unversioned filenames are not treated as permanently immutable.
  Hashed code retains its existing one-year immutable policy. Authenticated
  pages, APIs and unpublished artwork retain private/no-store behavior.
- Conditional uploaded-artwork requests still validate readiness and current
  publication/access before returning 304, without unnecessary object-storage
  reads. New/full image reads retain checksum and post-I/O access validation.
- Prioritize the actual visible game hero and first three shop card images;
  preserve every source, crop, dimension, effect and below-fold lazy loading.

No CDN, image recompression, migrations, price/policy/catalog publication,
live purchase/invoice/funds/message tests or runtime-control changes.
Preserve unrelated prototypes, cameo and loadtest work.

## Qualification

Independent scoped senior designer source review passed after correcting pending
copy scope, game/query loading keys and new-result handling after retries. Rendered
review also passed at four responsive sizes. The 43 scoped component cases, types and changed-file
frontend lint passed on the server. Initial test-arrow and React-effect lint
failures are retained in the private evidence; both were corrected without
weakening rules. Server-only focused tests and the normal focused commit hook passed; no full
gate. Regressions cover query-count/visibility/stock parity, conditional-image
access, static caching, early/streamed reads, hydration, query navigation and
failure/retry behavior. The HTTP regression confirms the hero is not delayed
while products load.

The 12 distinct scoped browser scenarios passed, with the original selector and
stale decorative-arrow expectation failures preserved. Both built-server HTTP
checks passed: the header/hero is streamed before a held product response, one
initial public read emits the exact published card, unchanged bundled bytes
return 304 with no body, and HTML remains no-store. HTTP harness corrections
used a real browser user agent (generic Mozilla was detected as a crawler),
built the required admin graph for the existing dual-server test, and used a
raw conditional request rather than Node fetch's automatic no-cache header.
No production check was weakened.

The new persisted batch scenario passed with **9 Ent reads for 37 products**;
its complete public records match the individual detail reads. It also verifies
that changes in purchasing permission and publication take effect on the next
read. All six distinct persisted scenarios passed, covering batch/detail parity,
purchasing/publication refresh, image revalidation and revocation, released
sorting/filtering, merchant visibility and discount-aware price ordering. Task
TiDB containers were removed after each scenario. The normal focused hook
subsequently passed; no local application tests or full gate ran.

The first normal focused hook passed backend static/security/race/build checks
and all frontend component cases, then stopped at the unchanged route coverage
threshold: the new shop route wrapper had no direct unit invocation. A dedicated
route regression now verifies that products start before the game read finishes
and remain independently streamed. The original failed receipt is retained;
no coverage threshold was lowered, and production source is unchanged by this
test-only correction.

## Delivered — 25 October 2026

Signed `99ddf08b7c80d677c374d56b7187af14412f69bb` is deployed at unchanged
schema52 after the exact owner approval “Deploy 99ddf08 loading performance
update without an off-host backup”. The one-release exception is consumed.

The normal server hook passed 239 frontend files / 1,175 component cases,
100% route coverage, backend lint/gosec/vulnerability/race/build and repository
checks. Exact CI40201291084 and image40202288024 passed, followed by signatures
and preflight. The first download stopped safely before activation for storage
headroom. Only inactive Go/linter/browser downloads and task test builds were
removed; required headless Chromium, source, data, evidence and signed images
were retained. The unchanged 20% storage floor remained enforced. Only the
stopped image download and preflight were resumed; passing tests/builds were not
rerun for this operational correction.

All eight services are healthy. Ten read-only live browser checks passed at
desktop/mobile sizes, including browse/detail pages, three login portals and
unauthenticated staff restrictions. Public homepage and MLBB hero bytes match
the originals exactly (368,431 and 382,748 bytes); conditional requests return
304 with empty bodies, while page HTML remains no-store. Three ordinary public
shop GET samples returned 50 products in 0.316, 0.885 and 1.015 seconds. These are
diagnostic server-side samples, not a load test, real-user percentile or promised
speedup; CDN and image recompression remain outside this release.

Manifest: `/srv/playora/releases/99ddf08/deployment.env`. Private receipts:
`.cache/performance193/` and `/srv/playora-qualification/performance193/`.
The prior signed e81435e release is retained, but application rollback and
off-host recovery remain unqualified; recovery may require a forward fix.
Checkout/Nexus purchases stay enabled, payouts/deletion disabled and Vendoria
absent. No live invoice, funds, purchase, message or customer-data test occurred.
Concurrent supplier automation and unrelated prototype/cameo/loadtest work were
excluded and preserved.
