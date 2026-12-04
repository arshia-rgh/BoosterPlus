# Impeccable review: multilingual branch, round 1 (4 December 2026)

Saved by the parent from the reviewer's report (subagents cannot write files). Evidence root: session scratchpad `i18n-review/impeccable/` (`shots/`, `sheets/`, `crops/`, `english-leftovers.txt`, `layer-order-evidence.txt`). 310 Playwright captures (Static tier) plus built-in browser checks.

## What held up
No horizontal overflow or off-screen text in 310 captures; `dir=rtl` on every Arabic page; Arabic shaping and ja/zh fallbacks correct; money consistent per locale from real data; rank ladder, progress fill, list chevrons, order back link and tab order mirror; Arabic admin discount form validates and focuses the first error; French punctuation spacing correct.

## Findings
- **IMPEC-I18N-01 (P0)** cascade layers inverted in every non-English locale (en `reset > … > overrides`; ar/fr `tokens > overrides > reset > …`). `locale-scripts.css` loads first; the built asset showed no leading `@layer` statement. All 17 `overrides` rules lose (`.wrap`, `.btn`/`.ui-button`, `.bidi-*`, `.money`, `.mono`, `.tabular`, RTL mirror rules, `.page-heading[data-concealed]`, heading focus-ring suppression). Fix: order statement first in `<head>`, or link after `<Links/>`; test the en order under `?lang=ar`.
- **IMPEC-I18N-02 (P1)** login validation errors in English (`identity/identity.tsx:636-641`).
- **IMPEC-I18N-03 (P1)** home buying steps in English (`site/buying-steps.tsx`).
- **IMPEC-I18N-04 (P1)** status pills fall back to English: `booster-workspace.tsx:375` `workStatus(work)`, `orders/admin-list.tsx:406`, `submissions/admin-list.tsx:138`; `i18n/request.server.ts` does not load `orders` for the booster area.
- **IMPEC-I18N-05 (P1)** no bidi isolation in RTL ("Diamonds · 514 Indonesia", "?Can I play duo…", ops-figure ellipsis on the wrong end). Fix: `dir="auto"`/`<bdi>` on data strings; `unicode-bidi: plaintext` on clamped `.ops-figure-*`.
- **IMPEC-I18N-06 (P1)** goal route reads backwards (`fulfillment/order-details-card.tsx:18`, `work-presentation.ts:121 routeLine`). Fix: isolate each endpoint, mirrored arrow.
- **IMPEC-I18N-07 (P1)** literal → after link text (`operations/overview.tsx:179,275,312`, `support/inbox.tsx:469`; also `account-presentation.tsx:253`, `rank-ladder.tsx:620`, `package-facts.ts:29`, `rank-goal-fields.tsx:286`, `featured-plate.tsx:46`, `seller-requests.tsx:138`, `wallet person.financeWalletActivity`).
- **IMPEC-I18N-08 (P1)** mobile breadcrumb back arrow not mirrored (`catalog/detail-breadcrumb.css:29-36`).
- **IMPEC-I18N-09 (P1)** French 390 px tab bar labels collide; "Vue d'ensemble" starts at x=0. Fix: equal columns, gap, two-line labels, 44 px targets.
- **IMPEC-I18N-10 (P1)** catalog English text not marked `lang`/`dir` (fixture content; owner decision on per-locale catalog fields).
- **IMPEC-I18N-11 (P1)** Arabic "More games coming" splits names ("League of Legends", "Wild Rift"). Fix: each name in `<bdi>` with `nowrap`.
- **P2:** 12 ↗ in `visitStorefront`/`visitThePLAYORAWebsite` not mirrored; 13 mobile-menu sign-in icon not mirrored; 14 ja headings break mid-word; 15 Arabic footer operator line beside the language select; 16 ja ops-figure title "top-up.。"; 17 backend `units_display` English and LTR; 18 desktop language selector only in menu and footer (owner choice, same as English).

## Not defects
Fixture catalog data in English; blank package rank emblems (same in English); ops-figure clamp (same in English); Static tier.

## Coverage
Storefront public 12 routes and customer 7 routes, admin 6 and booster 5, in en/ar/ja/fr/ru at 1440 and 390 (screenshots), plus built-in browser checks (home ar/fr/en; custom, package, login ar; customer ar overview/order, fr order; admin ar overview, discount validation, login; booster ru login validation). Not covered: id, zh-Hans, 768, purchase-review, verification and booster dialogs, WebKit, devices, screen readers, WebGL tier, live payments.

## Verdict
**FAIL**: P0 1 · P1 10 · P2 7.

## Round 2 (4 December 2026): FAIL
P0 and nine of ten P1 fixed (layer order verified reset…overrides; notices at 16–374; statuses translated; bidi isolated; goal line correct; arrows mirrored; equal tab fifths). Open: IMPEC-I18N-10, English catalog text without `lang` (WCAG 3.1.2).

## Round 3: PASS
Custom page H1 and 15 elements in `main` carry `lang="en"`. Remaining P2: catalog option labels and help text in shared field components have bidi isolation but no `lang`; fix in the shared field components when catalog text is distinguished from `t()` text.
