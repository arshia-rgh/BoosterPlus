# Custom boost rank images — RANK198

Owner request, 26 October 2026: inspect the [BoostMLBB calculator](https://boostmlbb.pro/en/#calculator), redesign PLAYORA's custom boost form with rank images, work through repeated independent senior UI/UX review and implement/deploy.

The bounded change pairs each visible progression rule's current rank and current stars with its target rank and target stars. Real MLBB crests identify the selected rank. Native rank selectors, exact catalog option keys, division labels, star bounds, conditional visibility, draft restoration, estimates and order submission remain authoritative. No new division field, pricing rule, catalog publication or guarantee is introduced. Unknown games/ranks and failed images use a neutral emblem with the existing text. Fixed-package and later-stage fields retain their existing layout.

The green/champagne cards sit side by side where the form has room and stack on narrow layouts. The estimate panel and other preferences retain their current behavior. Only selected rank images load; no dependency or backend/schema/runtime setting change is planned.

## Review and qualification

Independent designer `/root/senior_designer` owns [the review record](redesign/reviews/RANK198_DESIGN.md). Round 0 established the direction; subsequent rendered rounds corrected inherited two-column field styles and section margins, enlarged-text header wrapping, and a tall sticky estimate that obscured form content. The compact estimate now scrolls normally when its measured height exceeds 40% of the visible viewport. Only its presentation changes; estimate contents and lifecycle remain intact.

Server-only qualification under `/srv/playora-qualification/rank198` covers 50 distinct component cases and 21 distinct Chromium scenarios. Affected corrections were rerun while unchanged passed evidence was retained. Final formatting, strict types and lint passed; native Tab navigation at 200% text independently confirmed both focused target controls and their labels visible without manual scrolling. Eight widths (320, 390, 640, 760, 768, 1051, 1280, 1440), ten rank families, image failure, empty selection, error/manual estimates, restored review/edit choices, unavailable controls and package/shared-layout compatibility are covered. Scoped automated accessibility audits pass. The fixture includes the production theme styles. Real-device and assistive-technology acceptance are not claimed.

Preserve original round1 lint and asset-path test failures, plus round2 test-only type narrowing and callback lint failures. The asset-path issue came from the test bundler's dynamic URL transformation and was fixed with a bounded filesystem path; it did not identify a missing shipped image. All 13 round1 and 16 round2 browser cases passed, but those rounds did not pass all checks. Final evidence is retained under `.cache/rank198` and the isolated server directory. No failed run is relabeled passed.

The independent final design verdict is PASS after the recorded rounds and final keyboard check. The normal frontend/repository staged hook, exact CI, signed images and preflight remain required before release. No full gate, local application tests, live orders/invoices/funds/messages or customer-data tests ran. Unrelated supplier/model/prototype/cameo/proposal work is excluded and preserved.

## Release boundary

Implementation is in progress; nothing is deployed. Current live signed application remains `3523988` at schema 53. Existing off-host recovery and application rollback remain unqualified, so the normal release procedure requires a fresh decision for the exact qualified release before activation. Previous one-release exceptions are consumed.
