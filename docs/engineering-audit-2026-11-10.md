# Engineering audit, 10 November 2026

The source review started from `1bc934f1a626d799f9e6c4f7b101d3c6e903813a`. One engineer identified findings by tracing the affected code. A second engineer owns the fixes. The source under review includes the Go worker and payment adapter, order history reads, frontend data loading and notification refreshes, the media transfer tool, and related test and release evidence. Concurrent customer purchase and seller UX edits belong to a separate change.

## Findings

| Area | What can go wrong |
| --- | --- |
| Job leases | Finishing a handler cancels a renewal already in flight. The worker can leave completed work unacknowledged for a later retry. |
| Job enqueue | Every enqueue recompiles the same job-kind regular expression. |
| Payment network lookup | A cancelled caller can leave a shared provider-directory failure cached for one minute, affecting independent callers. |
| Provider authentication | Overlapping requests can invalidate a newer token after an older request fails. A caller waiting on authentication can also be held past its own deadline. |
| Notification badges | An earlier refresh that finishes last can overwrite the unread count returned by a newer refresh. |
| Order history in the browser | The client rereads earlier pages and can silently truncate history after 40 pages of 50 events. |
| Boost timeline on the server | Polls can replay boost history even for timeline results which require no status enrichment. |
| Public game pages | Parent and child loaders can fetch the same game twice in one server render and receive different published releases. |
| Public catalog queries | The game directory loads draft configuration blobs for up to 50 games and then loads the published configurations it actually uses. |
| Media transfer | A destination object created concurrently can be verified without recording its individual receipt. The tool also hashes the entire transfer plan again for each receipt. |
| Homepage artwork | Small carousel previews request artwork sized for much larger images. The no-JavaScript fallback test intercepts the old artwork path and misses fingerprinted hero and service images. |
| Images without JavaScript | The server renders images in a loading state that hides them. A successful native browser download cannot clear the state when JavaScript is disabled. |
| Static asset delivery | The frontend origin sends uncompressed JavaScript and CSS. In the baseline storefront build, the homepage referenced 34 such assets totalling 648,340 bytes. Compressing the same files independently produced 182,415 bytes with gzip and 157,741 with Brotli. |
| Homepage transfer evidence | The byte-budget assertion can fail before the browser test saves its measurements. |
| Game service cards | Near 1024 px, four service cards overlap. The release check recorded 6 px of horizontal overflow. |
| Refund integration test | The test targets a retired recipient route, so its assertions do not exercise the current HTTP contract. |
| Identity browser journeys | The booster journey assumes the wrong heading level. Staff and owner journeys look for staff records and staff invitations in the customer directory. |
| Seller submission browser journey | The test expects outdated chat labels and tries to advance past a required field that the current form validates immediately. |

## Measurements and release evidence

On an Apple M4 Pro with Go 1.27.3, the same validation of `orders.reconcile` took 16.6–17.8 µs and 732 allocations per call when compiling the pattern for each match. Reusing the compiled pattern took 158–160 ns and zero allocations. These are three single-CPU microbenchmark runs per implementation, excluding queue persistence and database latency.

The existing STATS234 desktop and mobile browser measurements were 1,590,591 and 1,157,359 bytes against a 1 MiB lab budget. The lab connects to the frontend server directly. Production uses a gateway with compression. A separate live observation records one figures-endpoint HTTP 500 followed by thirteen HTTP 200 responses. Its cause is unknown.

The candidate build links 34 scripts and styles from the homepage. The files total 648,719 bytes uncompressed, 181,893 bytes with gzip, and 169,435 bytes with Brotli. All compressed files round-tripped to the original bytes. The two initial desktop carousel previews now total 8,224 bytes, down from 79,692. A fresh browser run is needed to determine total homepage transfer, including artwork, API responses, fonts and any other resources the browser requests.

## Fixes and independent review

The worker now allows an in-flight renewal to finish before acknowledging the job. Enqueue reuses one compiled validator. The directory cache distinguishes caller cancellation from provider failure. Authentication refreshes coalesce, waiters have independent cancellation, and a late rejection invalidates only the matching bearer. Portal badges guard against out-of-order responses and account changes.

The browser appends order events up to the requested revision and checks forward progress. It discards stale results on order changes, permission loss and revision rollback. The server skips boost-history enrichment on neutral pages and limits replay to the prefix needed for the requested changes. Game routes share one release read within each SSR request, and the public catalog queries select only the columns needed to assemble the published summaries.

Media transfer records a verified receipt when a matching object appears during a copy, and hashes the plan once. Homepage previews have dedicated 128 px renditions. Successful images remain visible with scripting disabled. The origin serves build-time Brotli and gzip representations of immutable scripts and styles, negotiates the encoding, and preserves conditional requests and range behavior. The four-card grid now constrains cards to their own columns. Updated browser and integration tests cover the current refund, identity, seller, image and layout behavior, and save transfer diagnostics before asserting the budget.

| Round | Outcome |
| --- | --- |
| 1 | **Fail.** The type checker found nullable session users and an incompatible router-context type. Review also caught a conditional-request test whose client forced revalidation, and encoding negotiation that selected gzip ahead of equally acceptable Brotli. Two existing component tests still expected the old behavior. An earlier implementation check also caught events newer than the requested revision entering the timeline. |
| 2 | The reviewer passed source tree `7645638a`. Subsequent comparison found that the seller browser test included labels from concurrent UX work. The implementer rebuilt that test from the release base and the two audit corrections. |
| 3 | **Source review passed** on tree `229ae5a08d270c009d8aac1b09db9f81b3a4322d`. The same reviewer checked the rebuilt test against the shipping seller UI, ran four seller component tests, and checked the other 54 paths for unrelated changes. |

## Qualification and deployment

The reviewed 55-file change is based on `30a9c37d555ff60a2ec50af58a938d6fa1067665`, which adds the STATS234 delivery record to the signed application source. The audit-only patch at `.cache/engineering-audit-2026-11-10/reviewed-fixes.patch` has SHA-256 `4e9e6b6d83582d6478a9b012fcf132d292ac6ec7abc63dea4c7245599007e732`. Applying it to a fresh index at that base reproduced the round 3 tree exactly. Use the patch when isolating this release from the customer purchase and seller changes in the shared checkout.

| Check | Result |
| --- | --- |
| Frontend | All 1,952 component tests in the isolated tracked suite passed. The four route-coverage thresholds passed. Storefront, admin and booster builds, type checking, formatting, lint, and the API contract check passed. The lockfile installed offline and selected the pinned negotiator 1.1.0. |
| Worker, payment and history regressions | Race-enabled tests passed for the catalog, jobs, fulfillment, orders, order-state and media-transfer packages. The three payment cancellation and token regressions also passed across ten repetitions. |
| HTTP asset handling | In-process requests through the actual Express application passed for JavaScript and CSS across Brotli, gzip, identity, an unacceptable encoding, HEAD, matching and nonmatching cache validators, and range reads. |
| Backend | Module verification and CLI, API and worker builds passed. Generator checks, vet, repository checks, golangci-lint and gosec passed. The broad race run passed 38 packages. Seven more packages stopped when their HTTP fixtures tried to listen on a loopback socket. |
| Security and commit gate | The normal staged-change hook stopped when `govulncheck` could not resolve `vuln.go.dev`. The frontend dependency audit returned an incomplete report. Production preparation also stopped at the live vulnerability lookup. |
| Persisted database and browser | The isolated database connection was denied for the refund and figures tests. Playwright could not start its local web server. Final homepage transfer, 1024 px geometry, no-JavaScript navigation, and authenticated identity and submission journeys still need server evidence. |
| Release | GitHub SSH name resolution failed and the production SSH connection was denied in this session. The audit fixes were neither committed nor deployed. The last recorded production release is signed STATS234, `1bc934f1`, schema 60. |

Resume with a network-enabled PLAYORA checkout. Apply the verified patch to its base, run the normal hook and the affected persisted and browser checks, then follow the existing exact-commit CI, image scan, signing, preflight, activation and post-deployment verification process. Preserve the homepage budget and the outstanding test results.

Connection retry on 11 November 2026 reached the same blockers. GitHub and the Go/npm security endpoints failed name resolution. Production SSH and a loopback listener returned `Operation not permitted`. The retry did not permit release qualification or deployment. Receipt is at `.cache/engineering-audit-2026-11-10/connection-retry.json`.
