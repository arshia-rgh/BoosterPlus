# BOOSTPRICING214 scoped design review — 1 November 2026

Reviewer: independent senior UI/UX agent `/root/pricing_copy_review`.

## Scope and acceptance

Remove the generated hero-count surcharge explanation from the shared custom boost form. Keep authored help, linked lane/hero guidance, selected-state controls, validation, requested service values, estimate totals and details available. The owner's rank-rate, selected-role surcharge and authored option/help/FAQ changes are a separate catalog publication through the normal admin editor. They do not require removing the win-rate values themselves.

Source base: `38807605f6236793153b715e0fd5f68cc31976c3`. Reviewed application delta: `frontend/app/catalog/dynamic-form.tsx` and deletion of `frontend/app/catalog/surcharge-hint.ts`; updated component/editor/browser regression files accompany it. Exact source and formatter hashes are retained in the private qualification receipts.

## Rounds

Round 0: **BLOCKED — rendered evidence missing.** Source inspection recommended removing the generated hint plumbing, including its accessibility-description branch, without changing authored help or pricing arithmetic. Existing helper-only assertions needed replacement by real form-state coverage. The reviewer identified that the lane field is also matched automatically from heroes. The implementing agent reports the owner chose “10% for any selected role” and disclosed that matched lanes are included; this review does not invent a separate pricing policy.

Round 1: **PASS — no remaining actionable findings in the source-change scope.** The six hero-state captures (empty, one selected, two selected at 390 and 1280 pixels) show the generated surcharge line removed, retained search and removal controls, clear selected chips, intact lane matching and no resulting spacing or wrapping defect. Authored historical fixture help and option labels are intentionally unchanged in these captures; their old percentages are not generated-hint failures and these fixtures are not evidence of the separate live catalog publication.

The existing live-estimate scenarios also passed at 320, 390, 768 and 1280 pixels. Visual inspection included the 320/768-pixel details dialogs and 1280-pixel error state: totals remain readable, narrow details fit their dialog, the close control has a visible focus indicator and errors retain the configuration. Automated assertions retain keyboard containment/escape/focus return, provisional totals, manual/error/recovery states, layout bounds and scoped axe checks.

## Qualification and evidence

Server-only isolated run: `/srv/playora-qualification/boostpricing214/frontend3`.
Local retained evidence: `.cache/boostpricing214/frontend3/evidence/`.

- Formatter, frontend type checking and focused ESLint: passed.
- Four scoped component files: **44 cases passed** (dynamic form 18, linked choices 16, live estimates 9, surcharge editor 1).
- Six Chromium browser cases: **6 passed**, including two new hero-state cases and four retained live-estimate cases.
- `browser/mlbb-catalog-MLBB-preferen-dee6d--surcharge-figures-at-390px-desktop/heroes-{empty,one,multiple}-390.png`.
- `browser/mlbb-catalog-MLBB-preferen-e4cbd-surcharge-figures-at-1280px-desktop/heroes-{empty,one,multiple}-1280.png`.
- `browser/live-estimate-live-price-s-f0e4e-ls-stay-accessible-at-320px-desktop/details-320.png`.
- `browser/live-estimate-live-price-s-6122d-ls-stay-accessible-at-768px-desktop/details-768.png`.
- `browser/live-estimate-live-price-s-4db78-s-stay-accessible-at-1280px-desktop/error-1280.png`.

Preserve frontend1's local network-permission stop before server changes and frontend2's component-test type failure: Testing Library does not accept Playwright's `exact` option. Only the two test options were corrected; production source did not change, and frontend3 passed. Formatter outputs were restored only after matching the captured local input hashes.

No local application tests, full gate, WebKit/Firefox/device/screen-reader acceptance, live purchases, orders, invoices, messages or deployment were performed by this reviewer. The fixture checks qualify the source presentation change, not real commercial totals or the final combined live catalog. Normal release checks and the required exact recovery decision still apply before application activation.
