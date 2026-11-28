# UI UX Pro Max · Admin and review records · Round 17

Build 20, local owner, administrator and Maya fixtures on `uxpro.localhost`, 23 November 2026 Tehran. Admin served `92538960` and the coordinator verified storefront `b0f1b675`. The four viewports were 390 × 844 in Chromium phone emulation, 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2. The 2D checks used Playwright Chromium 153.0.8010.12. [Build brief](../../../implementation/round-brief-17.md)

## Blocking finding · The supplier automation editor opens on phones

**P2 · FAIL.** On `/admin/shop/suppliers` at 390 px, both an owner and an administrator opened Shop automation and activated **Manage automation** for Mobile Legends. The automatic-publishing checkbox and **Default markup (%)** were enabled, and the markup field took keyboard focus. All four template categories exposed enabled Choose and Remove buttons. **Save automation** was enabled and no phone read-only notice appeared. At 1440 px the same two roles could open the editor as expected. The four probes sent zero non-read requests. Keep the phone summary and gate the editing form and actions below 768 px. [Role and control evidence](supplier-verified/rows.jsonl) · [Owner phone](supplier-verified/owner-390-editor.png) · [Administrator phone](supplier-verified/admin-390-editor.png) · [Desktop control](supplier-verified/owner-1440-editor.png)

## Article preview · Tablet reflow failure

At 768 × 1024, the saved preview of news article `5eed8606` made the document 840 CSS px wide. The rendered `pre` contained the single-line sample “Reviewed screenshots: rank, skins and win rate match the submission.” The code extended past the viewport, and the page gained 72 px of horizontal scrolling. The reviewer lead separately measured a 751.53 px-wide code block with a 766 px scroll extent and confirmed the page was 840 px wide. The 390 px editor lock hides the preview and the two larger widths fit. Contain the code block within the article measure while preserving access to the whole line. [Original tablet capture](inventory-resume/_admin_news_5eed8606-0250-4107-8d55-553526827108_section_preview-768.png) · [Independent geometry](../runs/article-discount/attempt-1/observations.jsonl)

## W1 · Review navigation · PASS

All **16 journeys** recovered the record by keyboard and ended with focus on the review heading. Both Maya and the owner opened the record directly and through a real link in the published filter at every width. Each pending, 503 and recovered view had one visible contextual return. Activating it on the recovered page restored the applicable list URL, including `?state=published` when present. The direct visit began with document focus. Following a record link from the filtered list put focus on the heading. The error was a browser-local response to the detail read. The successful retry read the fixture. The fixture lists return their rows regardless of the filter, so these journeys verify filter context and URL preservation. [Journeys and list destinations](reopened-sequential/observations.jsonl) · [Owner 503](reopened-sequential/W1-owner-filtered-390-503.png) · [Customer 503](reopened-sequential/W1-maya-filtered-390-503.png)

## W2 · Agreed pay and refund headings · PASS

All **12 route–width combinations** rendered the fixture amounts. Agreed pay was USD 24.00, and the two refund headings were 12.00 USD on `1b7f17f9` and 8.00 USD on `60860a64`. Each amount used champagne `#E8C98A`, weight 600 and tabular numerals. The surrounding labels stayed in their ordinary text colour. Twelve settled samples per window captured the amount text ranges and their containing rectangle. The refund amounts retained their text and positions after opening refund terms. [Money observations](reopened-sequential/observations.jsonl) · [Fresh-session repeat](reopened-resume/observations.jsonl) · [Refund heading](reopened-sequential/W2-60860a64-390.png) · [Pay value](reopened-sequential/W2-pay-390.png)

## W3 · Attachment help · Browser-dependent

**Chromium PASS.** All **36 interactions** completed on the order conversation and standalone support conversation. At each width the reviewer opened the two panels in both orders, activated Image limits with a real pointer and by keyboard, closed the help, and returned focus to Attach image after dismissing attachments. The phone also passed all four touch combinations. The 65-point hit test reached the correct target at every sampled point across all 36 runs. Staff status and assignment stayed enabled, the composer accepted focus, and the phone checks found no visible record edit controls in either conversation. The 32 separate system-reduced and Playora-reduced admin samples all reported reduced motion, zero running animations and zero canvases. [Expanded views and hit tests](reopened-sequential/observations.jsonl) · [Fresh phone and 1024 px recovery](reopened-resume/observations.jsonl)

**W3 overall FAIL.** In the reviewer lead’s WebKit 26.6 run at 1024 × 768, the standalone support conversation left the “Assign support staff” select over the centre of Image limits in both panel orders. Only 15 of 35 tested points reached the button, and the centre click left it closed. The embedded order conversation reached 35 of 35 points and opened normally. This WebKit result is attributed to the lead’s separate run. [Lead’s WebKit evidence](../runs/webkit/attempt-1/observations.jsonl)

## Admin route inventory and navigation

The same **285 unique route and view cases** rendered at each width, for **1,140 verified observations**. Each set covers all 44 registered admin page patterns and every named module, including the signed-out login and the five personal account pages. Each width includes all seven named sections on all 24 fixture orders, plus 34 named sections on other records and modules. The one page-level reflow failure was the tablet article preview. The generic phone edit-region check covered marked regions on page load. The focused supplier test establishes the separate list-level failure after opening its controls. [Deduplicated counts](verified-counts.json) · [Full inventory](inventory-resume/observations.jsonl) · [Earlier retained phone rows](inventory-compact/observations.jsonl) · [Earlier retained desktop rows](inventory-wide/observations.jsonl)

| Viewport | Route/view cases | Module paths | Order sections | Other named sections | Rail links taken | Page overflow |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 390 × 844 | 285 | 27 | 168 | 34 | 27 | 0 |
| 768 × 1024 | 285 | 27 | 168 | 34 | 27 | 72 px on article preview |
| 1024 × 768 | 285 | 27 | 168 | 34 | 27 | 0 |
| 1440 × 900, DPR 2 | 285 | 27 | 168 | 34 | 27 | 0 |

All 27 module links were reachable at their centres and opened by keyboard at all four widths. Escape closed the phone sheet and put focus back on Menu. The 768 px rail exposed its 27 icon links, and the desktop collapse control toggled at 1024 and 1440. Nine desktop destinations were rechecked in fresh sessions. On eight, the first DOM sample after the URL transition still identified Orders. The settled DOM confirmed the new active module and H1 focus on all eight. The Wanted accounts → Submissions link also passed in a fresh session. Full-width captures of all 27 modules and targeted phone views were inspected. [Phone sidebar](sidebar-first/observations.jsonl) · [Tablet and desktop sidebar](sidebar-rest/observations.jsonl) · [Wanted accounts transition](sidebar-fresh/rows.jsonl) · [Settled desktop destinations](sidebar-settled/rows.jsonl)

The reviewer lead separately verified phone decision controls on a seller-discount request. Our general route inspection reached that record at each width. The focused diagnosis belongs to the lead’s evidence, and is distinct from our supplier automation finding. [Seller-discount check](../runs/article-discount/attempt-1/observations.jsonl)

## Representative states

All **16 order-list states** rendered on the owner fixture. At every width rich and slow settled to 24 linked order records, the empty scenario showed the empty state, and the failed read showed the error and retry affordance. None widened the page. The review included phone captures of the order states, alerts, account inventory, reviews, staff directories, site content, shop products, jobs and reports, and both 503 review headers. [State observations](states-first/observations.jsonl) · [Rich](states-first/rich-390.png) · [Empty](states-first/empty-390.png) · [503](states-first/error-390.png)

## Scope and retained attempts

The initial browser group encountered timeouts under host load. Its completed observations and logs are preserved. The subsequent checks ran one active browser at a time. Some initial phone and 1024 px conversation navigations landed on sign-in. Fresh sessions completed the actual interactions. The fixture evicts least-recently-used browser state at 400 contexts, but the expired identity was not observed directly in those historical failures. No failed launch, timeout or login redirect contributes a passing observation. No supplier, financial, moderation or conversation decision was submitted. Conversation views can automatically issue open/read acknowledgements on this local fixture. Physical-device, human assistive-technology and GPU-timing evidence is outside this admin lane. [Initial W2 timeout](reopened-first.log) · [Original interaction attempts](reopened-sequential/observations.jsonl)

**OBJECT on build 20.** The verified phone supplier editor violates the admin read-only rule.
