# RANKCSP237 rank sprite CSP fix — delivered 12 November 2026

## What shipped

Signed `ca30a47fecd57bf55a8171815d8b631b7e85b09d` is live at unchanged **schema 60**, with no migration, since 03:04 Tehran on 12 November (23:34 UTC on 11 November). Its direct parent is the previously live combined release `e1d62817c9ca43876160d5c7305b08bef3b2a01c`. The release changes exactly four rank files: the component, its stylesheet and two tests.

The live check after e1d6281 found that the fixed package `package_2?variant=variant_1` showed the first sprite cell for both Epic II and Mythic. The production `style-src 'self'` policy blocked the inline offsets in the server-rendered HTML. Rank offsets now come from external CSS selectors keyed by `data-rank`. The CSP header, sprite asset, backend, dependencies and documents are unchanged.

## Authority

The owner asked “There is a build but without deploy and release please deploy it”. After a passing preflight, they answered **“Yes, deploy ca30a47”** to a question naming ca30a47 with its recovery risk: no pre-release backup under the standing pause, the scheduled backup failing (`backup_storage_unavailable`), the last good backup at 20:53 Tehran on 10 November with its restore untested, and application rollback unqualified. That approval is consumed. The consumed e1d6281 approval was not reused.

## Checks that passed

- Retained from preparation: the normal frontend hook on exact ca30 (2,087 component cases and 26 server cases), the isolated focused runtime (29 component cases and 50 browser cases; four expected original-source failures kept as negative evidence) and the independent rendered review.
- Exact CI [43094180401](https://github.com/arshia-rgh/BoosterPlus/actions/runs/43094180401).
- Image build and scans [43102736933](https://github.com/arshia-rgh/BoosterPlus/actions/runs/43102736933) and the verified signature (manifest SHA-256 `060832b4…`).
- Server staging, pinned digest pulls for all five images and signed scanner controls.
- Preflight at 23:30:49 UTC, including baseline and candidate dependencies and candidate readiness.
- Activation, followed by a separate final verification. The release state is `deployed_verified`, and all six application containers are healthy on the new images.
- Live check in the built-in browser with anonymous GET requests only, at 375 px and desktop width. Epic II and Mythic have no inline style, show computed transforms of −236.78/−355.17 px (cells 4 and 6), and are fully decoded. The response is HTTP 200 with an enforcing `style-src 'self'`. The screenshots show the correct emblems.

## Failures kept as evidence

- The first image-pull attempt pulled admin, backend, gateway and scanner. The storefront pull then stopped correctly at the unchanged 20% disk floor, with about 1.8 GB of headroom. Only the unused Docker build cache was removed (`docker builder prune`, 5.6 GB, no active builds); images, volumes, data, evidence and the Go cache under separate review were untouched. Free space went from 20.6% to 22.4%. The storefront pull and scanner controls then resumed through a wrapper that reuses the reviewed pull and scanner logic unchanged and skips only the four completed components. The failed log is kept in `candidate-only/attempt1-failed/`.

## Not covered

The independently sealed post-activation runner (`rank-csp-postlive/`) was not executed. Its strict CSP-directive comparison, the request-count gate, the custom-form re-check and the original-finder screenshot review remain open. There was no sign-in, purchase, payment, mail or message test, and no WebKit or real-device check. The desktop homepage transfer-budget failure recorded for e1d6281 is unchanged.

## Release files

Active manifest `/srv/playora/releases/ca30a47/deployment.env`; next-release baseline `/srv/playora/releases/ca30a47/release-state.json`. Signed e1d6281 is retained. Application rollback is unqualified, a forward fix may be required, and production must never be migrated down. Private evidence: `.cache/engineering-audit-2026-11-10/continuation-2026-11-11/rank-csp-release/` (`delivery-receipt.json`) and `/srv/playora-qualification/rank-csp-rel/release/`.
