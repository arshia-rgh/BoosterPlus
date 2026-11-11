# Custom rank image loading — RANK237

Owner request, 11 November 2026: make rank images change immediately when selecting ranks in custom boost, fix and deploy. The owner also authorized coordinating this release with the existing SIMPLE234 and engineering audit chats.

## Change

All ten MLBB rank emblems now share one transparent WebP sheet, eagerly requested when the enhanced rank form appears. Selecting another recognized rank changes the displayed cell on the same already decoded image element, requiring no new image request. The sheet is 91,318 bytes compared with 1,546,204 bytes for the ten originals (94.1% less). It holds ten 176 px cells, sufficient for the usual 88 px emblems at 2x density. Original PNGs remain intact. The initial image still needs to download; no claim of zero initial network time is made.

Rank labels, catalog keys, stars, conditional fields, prices, drafts and purchase behavior are unchanged. Unknown games/ranks remain neutral. Failed image requests retain readable labels and neutral art; changing the rank permits retry. Fixed-package emblems use the same sheet and existing frame dimensions.

## Qualification

Independent engineering review PASS with no actionable scoped findings. Focused server component checks passed 29 cases across rank presentation, star bounds and dynamic controls. All 46 focused Chromium browser cases passed across desktop and mobile profiles: eight viewport widths, both rank sides, all ten families, delayed first download, offline rapid switching with the same decoded image and no new requests, failure/empty states, star validation, drafts, keyboard/enlarged text, staff preview and fixed-package shared scaling. Formatting and lint passed. The independent rendered design review passed with no actionable scoped findings. Exact release qualification and activation remain pending; this document does not claim deployment.

Initial retained failure: browser regression's redundant null guard on a non-null Playwright element handle triggered TypeScript ESLint `no-unnecessary-condition`. The first attempted correction addressed a different callback guard; the same lint failure was retained. Removed the actual redundant guard before browser execution; product code stayed unchanged. No gate or assertion was relaxed.

Private evidence: `.cache/rank237/` and `/srv/playora-qualification/rank237/`. No local application tests, backend/schema/runtime changes, live purchase/payment/mail/message test or full repository gate were run for this scoped change.
