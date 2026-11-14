# Three.js experience specification — document review, 13 November 2026

Scope: `docs/redesign/threejs-experience-spec.md` and its alignment edits in `DESIGN.md`, `01`–`04`, `AGENTS.md` (THREEJS239) and `docs/threejs-implementation-prompt-2026-11-13.md`. This is a review of a **specification**. Nothing has been built, rendered or measured; this record is not a rendered design-gate pass for any implementation stage.

Reviewer: an independent senior UI/UX and web-graphics reviewer agent, spawned for this document; it reported only and edited no files. It checked the spec's claims against `orderStep`, `receiptPaid`, `RequestConfirmation`, `RankPicker`, `stageDistance`, `rankFamilyGroups`, `orders/model.ts`, the brand SVGs and the asset file sizes.

## Round 1 — FAIL (1 Blocker, 7 Major, 13 Minor)

| ID | Severity | Finding | Resolution in the spec |
|---|---|---|---|
| TS-01 | Blocker | The payment moment's condition (`settled` and not ended) let it play when the order was already in progress or completed (second device, instant shop delivery), showing false "in the queue / nothing played" text; shop could get two moments. | §10.2: payment moment requires `settled`, `state === "queued"`, no `assigned`/`reassigned` event, and for shop an empty or processing resolution and no refund; kinds that skip `queued` get none (verified per kind at S6). Only the most advanced qualifying moment plays; a moment is removed when the state moves on. |
| TS-02 | Major | Refunds are only detectable for shop orders; a refunded completed boost could still get "Completed". | §10.2: completed moment for shop with no refund; for boosts only if S6 finds a customer-visible refund indicator in existing data, otherwise none; accounts never. |
| TS-03 | Major | Layout depended on tier, which the server cannot know, causing post-hydration layout shift; Light at ≥ 1024 and Full→Light downgrade undefined. | §6.3: layout by width in CSS only; at ≥ 1024 every tier gets the sticky stage (Full scrubbed, Light time-based re-framing, Static poster swap without Three.js). |
| TS-04 | Major | Focusable control inside an `aria-hidden` stage; contradicted §10.4. | §4.1, §4.4, §10.4, §13: `aria-hidden` on canvas and poster only; the control is their sibling positioned over the stage. |
| TS-05 | Major | Scene contradicted `RankPicker` (the current family can be a valid target); same-family climbs undefined; "ten segments" for ten plinths; families wrongly described as catalog order. | §5.1, §8.1, §8.2, §8.5: plinths from catalog families via `rankFamilyGroups`; n − 1 gap segments plus an intra-plinth segment; same-plinth composition with lit notches; plinth clicks go through the rank card's extracted family-choosing function, so clickability equals card enablement. |
| TS-06 | Major | Sticky configurator stage could hide focused Details fields (2.4.11). | §8.3, §8.4, §13: configurator stage is never sticky; focus-visibility test added. |
| TS-07 | Major | Budgets did not add up (code 250 vs 205; existing 800 w/1200 w plates exceed the texture cap; session cap below today's baseline). | §15.1: per-tier plate widths (480 w service plates), recomputed per-route sums equal to module caps (home Full 235 KB gz), session targets as S0 baseline + delta. |
| TS-08 | Major | Speed cap on the scrubbed camera contradicted the 0.5 s settle claim. | §5.4, §6.4, §12.1: scrubbed camera is a direct damped function of scroll progress (120 ms, no cap); the cap applies to time-based moves only. |
| TS-09 | Minor | Wrong source file for the O; gaps undefined. | §5.1, §16.1: the `translate(351 20)` path in `playora-dark.svg`; world plate masked to the inner circle. |
| TS-10 | Minor | Portal light sampled from art could turn violet. | §5.2, §10.3: fixed `--green-50` light; MLBB "dusk tone" removed. |
| TS-11 | Minor | Removing a focused Skip button drops focus. | §10.4: focus moves to the confirmation text first. |
| TS-12 | Minor | No rule when storage fails. | §10.4: fail closed, no moment. |
| TS-13 | Minor | `PaidCard` is shared with the admin. | §10.4: mount from the storefront order route only. |
| TS-14 | Minor | Home Climb demo: wrong `stageDistance` use, private family list, current/target conflict, router invariant, draft side effects. | §6.6: family-difference levels, catalog-derived families, target auto-moves with announcement, portal-router `Link` state, no draft written by the handoff, state cleared by `replace`. |
| TS-15 | Minor | Shop item eligibility data unnamed. | §9.3: the same `sharedGameArt` test and existing title-amount parser the card already uses; diamonds only; everything else no stage. |
| TS-16 | Minor | Lane glyphs not in the inventory; delivery chevrons read as a speed promise. | §8.1, §8.2: lane and delivery markers removed. |
| TS-17 | Minor | Live-stage tie between hero and story at the seam. | §4.3: visible-area then DOM-order tie-break with hysteresis. |
| TS-18 | Minor | rAF deltas under demand rendering are not frame cost. | §4.2: CPU and GPU frame time during the first continuous animation. |
| TS-19 | Minor | Preference called both Switch and SegmentedControl; "On" collides with reduced-motion tokens; "camera travel cut" ambiguous. | §4.4: SegmentedControl; scene-owned durations; minimal-motion mode defined (camera cuts, no scrubbing). |
| TS-20 | Minor | Flash rule ambiguous. | §12.4: restated in WCAG 2.3.1 terms plus a stricter house rule. |
| TS-21 | Minor | CPU throttling does not emulate shader compile. | §14.3, §15.1: `compileAsync`, off-screen warm-up behind the poster, physical-device results recorded separately. |

Optional suggestions adopted: chapter text carries a real link and permitted count (§6.3); package detail stage is still, without inspect (§9.2); the payment moment's camera stays still (§10.3).

## Round 2 — FAIL (3 Major, 3 Minor new; all round-1 findings resolved except TS-07)

The same reviewer checked the spec text itself. TS-01–06 and TS-08–21 resolved (TS-03, TS-05 and TS-15 each left one stale sentence, fixed below); TS-07 was superseded by TS-23.

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| TS-03/05/15 leftovers | — | §4.2 Full row still named the sticky stage; §8.6 dimmed "plinths at or below current"; §9.3 said options could change the tier | Full row now says "scrubbed story camera"; §8.6 dims plinths whose rank card is disabled; §9.3 tier comes from the title only |
| TS-22 | Major | Per-service counts in the home Paths chapters break audit invariant 7 (counts only on that service's card) | §6.3: counts removed; chapters carry sentences and the real link only |
| TS-23 | Major | Texture arithmetic still wrong: the 91 KB rank sprite was uncounted on the home; tier rows conflated phones with Light tablets and desktops | New ≤ 45 KB derived token atlas; §15.1 per-route-and-tier table computed from real file sizes (home Full ≤ 635 KB, Light ≥ 1024 ≤ 585, Light 768–1023 ≤ 490, phone ≤ 440, Static ≤ 360 / 180 over the S0 baseline); hero hover plates load on first hover or focus |
| TS-24 | Major | Stacked Static posters would download in every tier | §6.3: only the first Paths poster has a real source; the rest are assigned by script in the Static tier only and counted in its row |
| TS-25 | Minor | No defined object for non-diamond shop moments | §10.3, §14.6: crystal only under the §9.3 diamond rule, otherwise an empty plinth; moments receive `diamondTier` from the same rule |
| TS-26 | Minor | Home demo undefined when current is the highest family | §6.6: the highest family is omitted from "Current rank" |
| TS-27 | Minor | House flash rule (420 ms) contradicted four 200 ms crossfades | §12.4: house rule set to 200 ms; identical-frame canvas fade-in exempt |
| Optional | — | Runtime headroom over the 133.6 KB quad is small | §14.1: O, plinths and path precomputed at build time into typed arrays; no runtime `ExtrudeGeometry` |

## Round 3 — FAIL on three Minor findings only

All round-2 findings and leftovers resolved; the reviewer re-added every row of the §15.1 table (all within their caps) and confirmed the plate and depth-map sizes against the files.

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| TS-28 | Minor | Below 1024, `srcset` could select the 1200 w chapter poster on high-density screens, breaking the 35 KB-per-poster budget | §6.3: below 1024 the chapter posters' `srcset` lists only 480 w and 768 w |
| TS-29 | Minor | §6.8 promised every chapter poster without JavaScript, but at ≥ 1024 only the first loads | §6.8 reworded per width |
| TS-30 | Minor | The 200 ms house rule contradicted reduced-motion instant swaps | §12.4: single, non-repeating instant swaps under reduced motion are exempt |

## Round 4 — FAIL on one Minor finding introduced by the TS-30 edit

TS-28, TS-29 and TS-30 resolved.

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| TS-31 | Minor | The TS-30 "Exempt:" sentence, followed by the rest of the §12.4 semicolon list, read as exempting five prohibitions | The exemption moved inside the house-rule parenthesis; the list continues as prohibitions |

## Round 5 — PASS

TS-31 resolved. All 31 findings (TS-01–TS-31) resolved; no actionable findings remain on the specification document.

**Scope of this PASS:** the specification document only. Each implementation stage (S1–S7) needs its own rendered design-gate PASS, and every figure in spec §15 remains a target until measured.
