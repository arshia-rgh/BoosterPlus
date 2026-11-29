# Batch review log (Phase 5)

Each batch is re-checked by all five reviewers. They write PASS or FAIL per item in `<folder>/review-BT-0n.md`. A batch is final only when all five reviewers and both implementers AGREE. A finding that fails three rounds goes to the owner.

## BT-01 · Foundations

### Round 1 (build 4)

| Reviewer | Result | Fails |
|---|---|---|
| unslop | 6 pass, 2 fail | R-004: status words misaligned by 6 px between rows with an icon and rows with a dot. R-005: one body-coloured link on `/booster/wallet` |
| design-taste-frontend | 6 pass, 2 fail | R-005: the same `/booster/wallet` link. R-042 interim: a goal lower only in stars still gets a price |
| ui-ux-pro-max | all pass | none |
| impeccable | 6 pass, 3 fail | R-003: filter dialog radii. R-004: two green icons, where green should be a dot only. R-006: forecast range format |
| threejs | all pass | none. Live timing was not judged, because the pane was throttled. The −53 KB home drop is the fixture's stale figures, not BT-01 |

Fixes were sent to implementer B. The frontend session had ended its last turn on a network error (ENOTFOUND); the fix message restarts it.

### Round 2 (together with BT-02), final build after B's sixth rebuild

Sent to all five reviewers on 16 November. B reported that §4 steps 1–11 exit 0 (366 files / 2,765 Vitest tests, 26/26 server tests, shared CSS 8,534 / 9,216 B, lifecycle and money PASS), with step 12 run on the earlier build. Known residual: R-007 CLS 0.0556 on `/account` at 768 under the slow scenario (target < 0.05). Responses go in `<folder>/review-BT-01-r2-BT-02.md`.

## BT-02 · Shared patterns, sign-in and security

Reviewed together with BT-01 round 2 (see above). B report: `BT-02-B.md`.

## BT-03 · Rank Ladder and the Goal step (notes before review)

- A reports its part is ready (`BT-03-A.md`). It fixed two `useFirstView` bugs it found in situ.
- **Spec tension for the BT-03 review:** under PR-3, current stars are required and start empty. So a climb handed off from the home hero (example Epic V → Legend V, C-1) is never valid when the page mounts, and it gets no first fill on the configurator. The reviewers must confirm whether that's intended, or whether the hand-off should carry valid stars.
- In-situ money stillness is not yet observed, because B's Goal step sent no live estimate request (R-045, reported to B).

### Verdicts: BT-01 round 2 and BT-02 round 1

| Reviewer | Fails |
|---|---|
| threejs | none, everything passes |
| unslop | R-012, R-013 (customer side), R-017 (copy) |
| design-taste-frontend | BT-01 R-042 interim (revised after the fixture restart: Mythic ★20 → ★10 still sends `/estimate` once preferences are filled); R-007 (`/booster/calendar` CLS 0.09–0.53); R-010 (admin primary label off-centre); R-012; R-013 (booster "Refresh sessions"); R-030 |
| ui-ux-pro-max | R-007 (minor, `/account` `.overview-help`); R-012; R-013 (minor); R-030 (minor) |
| impeccable | R-007, R-012, R-017, R-030 |

BT-01 is passed by every reviewer except on R-042, which goes to round 3. Consolidated fixes went to B, to be built together with B's BT-03 work.

### Round 3 verdicts (build 4): BT-01 round 3, BT-02 round 2, BT-03 round 1

- **BT-01: CLOSED.** All five reviewers pass R-042 (the final item). Every BT-01 item now has a PASS from all five reviewers.
- **BT-02 round 2 fails:**
  - R-030: the SVG rank emblems over the home 390 Climb picture (taste, impeccable, threejs). The backdrop is known and fixed in source;
  - R-007: the header action group grows about 250 px when the wallet chip arrives (threejs, also failed in round 2), and the order-record h1 shifts (impeccable).

  BT-02 goes to round 3, its final round: any FAIL after it goes to the owner.
- **BT-03 round 1 fails:**
  - R-048 / D2 (all five): the pitch is below 84 px from 1200 to about 1430, with overlap at 1200 and 1280;
  - R-049 / D16: rank names break mid-word, and names collide in the phone sheet;
  - R-050: the same-family ticks are not filled jade (taste);
  - R-059: the empty state at 390 (unslop);
  - R-041: the phone sheet and a layout point (impeccable, threejs).

  Everything else in BT-03 passes, including both P0s, the motion, the money stillness, and D1, D3, D14 and D15.
- **D2 question answered:** the 1200–1279 deferral is rejected. All five agree on one fix with no owner decision: one column with the bottom bar below 1440, and the 8/4 split from 1440. Taste and unslop state that only keeping the split from 1200 at a smaller pitch would need the owner.

## BT-05 · Home page (notes before review)

- **Hero price question (B, 16 November).**
  - The estimate endpoint requires every required estimate-stage field. For MLBB that means region, server and the two completion-hour fields, so a ladder-only hero can never get a price.
  - B builds option A: ladder plus steppers, a request only when the hero can satisfy every required field (never, for MLBB), no price and no "from" line, and "Build this climb" carries the pair. This follows from the settled Q1 (a price only from a real estimate) and the owner's D5.
  - The alternatives are B (put Where you play and the hours in the hero) and C (no steppers and no price element).
  - The parent did not decide the design. The five reviewers confirm or choose in the BT-05 review, and a split goes to the owner.

### Round 4 verdicts (build 5): BT-02 round 3, BT-03 round 2, BT-04 round 1

- **BT-02: CLOSED.** All five reviewers pass R-007 and R-030. BT-02 and BT-01 are both complete.
- **BT-03 round 2 fails:**
  - the phone rank-sheet names at 320 px (impeccable, uxpro);
  - the `?step=` address does not match the visible step (unslop, taste, impeccable).

  Next is round 3, BT-03's final round: any FAIL after it goes to the owner.
- **BT-04 round 1 fails:**
  - the step URL;
  - from 1440 px, the Details estimate is hidden in the sticky card and the sticky summary card is wrong (impeccable, taste);
  - "Updating…" changes the card's height (impeccable);
  - the package page shows a second picture (taste, uxpro);
  - the timezone field accepts any text (uxpro).
- **Configurator CLS (0.019–0.025):** threejs, unslop and impeccable accept it for build 5 only. The fix must ship in the next build, with a target of ≤ 0.005.
- **A's BT-05 OA-1 retargeting:** pre-validated on source (money PASS, lifecycle PASS). The final runs happen on B's next build.
- **Usage limit:** ui-ux-pro-max and both implementers stopped on the weekly limit and resumed after the reset. The servers were restarted with fresh fixture state.

## Assets

### Asset 1 · rank emblems: parent spec check PASS (19 November)

Produced by the `assets-krea` session on route A2: the repository PNGs upscaled with Krea's Topaz "CGI", with the alpha rebuilt from the source. Folder: `docs/brand/playora/redesign-assets-2026-11-15/01-rank-emblems/`.

The parent verified:
- ten masters at 1024 × 1024 PNG with alpha;
- `ranks-128` at 1280 × 128 (AVIF 55,685 B, WebP 54,792 B, target ≤ about 60 KB);
- `ranks-256` at 2560 × 256 (AVIF 133,139 B, WebP 130,958 B, target ≤ about 140 KB), all with alpha;
- the check sheet and the source-versus-master comparison inspected visually: designs unchanged, violet not recoloured, no fringe.

Known limits, from the handover:
- Epic, Legend and Mythic come from 192 px sources, so their masters are softer.
- Their sources are cropped, so Mythic's crown tips end flat.
- The sprite baseline sits 1 px above the spec's edge position.

Handed to B for the swap-in in the next build after the current review round.

### Asset 2 · shop item pictures: parent spec check PASS, with one documented size exception (19 November)

The owner picked a warm key light and Direction A (plain gem piles). Model: Krea, GPT Image 2.6 Flare, at maximum quality. Folder: `02-shop-items/`.

The parent verified:
- six masters at 2048 × 2048 PNG with alpha;
- 24 web files (six keys × 480 and 960, AVIF and WebP) at the exact sizes with alpha;
- every 480 file ≤ 30.6 KB and every 960 AVIF ≤ 69.7 KB.

The exception: `diamonds-tier2-960.webp` is 83,876 B against a target of about 70 KB. The spec allows stopping at the cleaner setting when the target cannot be met without visible damage (lossless alpha on the facets). Its AVIF meets the target.

The contact sheet was inspected visually: no text, logos, characters or violet.

### Asset 7 · Accounts card picture: parent spec check PASS, waiting for the owner's approval of the final

The owner picked Draft 1 of three. Model: Krea, Nano Banana Pro, at 2K. Folder: `07-accounts-card/`.

The parent verified:
- the master at 1600 × 1200 PNG with no alpha;
- `accounts-card-800` (AVIF 22,551 B, WebP 21,808 B, target ≤ about 70 KB) and `accounts-card-1600` (AVIF 78,474 B, WebP 59,396 B; the aim was about 160 KB).

The preview was inspected. The medallion and both counters read at 280 × 210. One note: the picture's lighter background can show as a faint rectangle against `#06110D` at small sizes.

Under the spec, the picture is used only after the owner approves this final. **The owner approved it on 19 November ("Approve it").**

**Commercial-use note:** the assets session asks the owner to confirm on krea.ai/pricing that their plan covers commercial use of the generated pictures (assets 2 and 7).

### Asset 9 · app icons: parent spec check PASS (19 November)

This is a plain export of `frontend/public/brand/playora-symbol.svg` (rendered as vectors at each size by Chromium Skia). Nothing was generated. Folder: `09-app-icons/`.

The parent verified:
- `apple-touch-icon-180`: 180², RGB, 2,456 B;
- `icon-192`: 192², RGBA, 3,675 B;
- `icon-maskable-192`: 192², RGB, 2,307 B;
- `icon-maskable-512`: 512², RGB, 7,050 B.

The preview was inspected: the mark is identical to the existing favicons and stays inside the maskable safe zone under both circle and squircle masks. Handed to B for the next build.

### Asset 8 · social share image: parent spec check PASS, waiting for the owner's approval of the final (19 November)

The owner picked Draft 1 (with the jade line). Model: Krea, GPT Image 2.6 Flare, at maximum quality and 4K, using assets 2 and 7 as style references. There is no wordmark (A-Q1 default). Folder: `08-share-image/`.

The parent verified:
- the master at 2400 × 1260 PNG RGB;
- `web/playora-share-v2.jpg` at 1200 × 630 JPEG, 111,690 B, against a target of about 180 KB.

The preview was inspected on dark and white grounds and at 300 × 157 and the 120 px centre crop. The subject stays inside the central square. There is no text, character or violet. It is in the same family as assets 2 and 7. It is used only after the owner approves the final. **The owner approved it on 19 November ("Approve it", in the assets-krea session).**

### Round 5 sent (build 6): BT-03 round 3 (final), BT-04 round 2, BT-05 round 1

Brief: `round-brief-5.md`. It includes the BT-05 hero-price question (options A, B and C) and the owner decisions since round 4.

B's §4 on build 6:
- every step exits 0, with 374 files and 2,812 tests after a test-only coverage fix;
- the first run failed only the coverage threshold, and both logs are kept;
- lifecycle and money PASS;
- home JS 5,124 B and home CSS 1,718 B;
- configurator CLS 0.

Measured against build 5: the whole home page fell from 1.1 MB to 469 KB, and the initial transfer rose 41–73 KB because the hero ladder now loads up front.

### Round 5 verdicts (build 6)

- **BT-03 round 3:**
  - Unslop, taste, uxpro and impeccable PASS.
  - Threejs: the phone sheet PASSES, but `?step=` FAILs on one case, Forward into the review entry.
  - This `?step=` finding was first raised in round 4 and has now failed two rounds. One fix round remains before it goes to the owner.
- **BT-04 round 2:**
  - Everything PASSES except taste's finding: on Details below 1440, the bar shows "No estimate yet" while updating.
  - Configurator CLS is 0, which meets the earlier condition.
- **BT-05 round 1:**
  - Everything PASSES except threejs's R-035 finding: the featured offers load the full Geist Mono ASCII font (12 KB) on home.
  - The measurement trade is accepted by uxpro and threejs.
- **Hero-price question, round 1:** C from unslop, taste, uxpro and impeccable; A from threejs. A follow-up went to threejs, and if it still objects the question goes to the owner.
- **A's OA-1 checks:**
  - Lifecycle PASS.
  - Money: build 6 behaviour PASS, but the script FAILs because a JavaScript count-up in the first fill passes it (threejs §4.2). A is fixing it, with every limit unchanged.
- **Asset 8 (share image):** approved by the owner.

### Asset 3 · game thumbnail: parent spec check PASS, waiting for the owner's approval of the final (19 November)

The owner picked Draft 2, "towers". The background is an original dusk battleground with a blue tower and a red tower, made with Krea Nano Banana Pro at 4K; rune glyphs were removed with an Ideogram masked edit. The licensed asset-1 Mythical Glory master is composited unchanged at the centre. There are no heroes, logo, UI or map art. Folder: `03-game-thumbnail/`.

The parent verified:
- the master at 1920 × 1080 RGB;
- `mlbb-thumb-160x90` (AVIF 8,227 B, WebP 8,304 B, target ≤ about 10 KB);
- `mlbb-thumb-320x180` (AVIF 19,625 B, WebP 19,516 B, target ≤ about 20 KB), with no alpha.

The preview was inspected at 160 × 90, 114 × 64 and 80 × 45 and in the 64 × 64 Games-menu crop. It reads as MLBB through the emblem. There is no lettering, and no violet beyond the emblem's own gems. It is used only after the owner approves the final. **The owner approved it on 19 November ("Approve it").**
- **Hero-price question: CLOSED, option C.** Threejs moved from A to AGREE C in round 2, in an addendum to `threejs/review-round-5.md`, so all five agree. The hero keeps the ladder without division or star steppers and has no price element. It goes into the next build.
- **Asset 3 (game thumbnail):** approved by the owner. Build 7 does not include it; the next build does.

### Build 7 not sent for review (20 November)

B's §4 on build 7:
- 377 files and 2,841 tests pass;
- server tests 26/26 and SEO 4/4 after two stale-test fixes (test only; the first runs, 25/26 and 3/4, are kept);
- budgets and lifecycle PASS;
- the hub's first load fell from 1.66 MB to 577 KB.

The money check has a known gap: the featured prices are not yet money slots. There is also a new regression, hub CLS 0.023 at desktop and Retina.

Five fixes were already in source for build 8: hero C, asset 3, `twitter:card`, the featured-price hooks and the hub CLS fix. The parent skipped reviewing build 7 to avoid a wasted round, and B is building 8 for the next round.

### Round 6 sent (build 8.1): BT-03 `?step=` (last chance), BT-04 round 3, BT-05 round 2, BT-06 round 1

Brief: `round-brief-6.md`.

Build 8.1 is build 8 plus a one-rule `home.css` fix: "Build this climb" was 6 px below the first screen at 1024 × 768. B's checks pass:
- 379 files and 2,852 tests;
- budgets;
- server tests 26/26 and SEO 4/4 (from build 8);
- CLS 0 everywhere;
- the hero in the first screen at all three sizes.

A's final runs on 8.1: lifecycle PASS, money PASS, and all three count-up tests FAIL as intended.

B's open points have gone to the reviewers: a phone rank strip in the boosting band, a fixed 24 px game name, and the signed-in header chips.

BT-07 has started in source.

### Round 6 verdicts (build 8.1)

- **BT-03: CLOSED.** All five pass the `?step=` item, so nothing goes to the owner.
- **BT-04 round 3:** PASS.
- **BT-05 round 2:** hero C PASS and the home font PASS. The hand-off has two fails: an invalid hero climb is dropped silently (threejs), and Goal stars arrive empty after the hand-off (uxpro).
- **BT-06 round 1 fails:**
  - R-035: the featured offers on the hub, boosting list and shop (all five);
  - the full mono font on `/games` (unslop, uxpro, threejs);
  - no game bar on the hub (unslop, uxpro);
  - the failure handling of assets 2, 3 and 7 (impeccable);
  - R-037: `/games` row 132 px and the name not 24/30 (taste, impeccable).
- **B's open points:**
  - Phone rank strip: no from four, yes from threejs. Follow-up sent.
  - Fixed 24/30 game name: yes from four, no from threejs. Follow-up sent.
  - Signed-in header slots before release: all five agree. Going into the next build.
- **Hub thumbnail placement:** beside the h1 from 768 (unslop, impeccable), or above, accepted (taste, uxpro). Follow-up sent to taste, uxpro and threejs.
- **A on BT-07:** the package and shop-item stages are removed in source (by B). The lifecycle check is extended to the package and shop item pages.
- **Round-6 follow-up: CLOSED, all five agree.** No phone rank strip, and the 52 px gap is closed. The `/games` name is a fixed 24/30 with 120 px rows. The hub thumbnail sits beside the h1 from 768 and above it on phones. Threejs withdrew its first two positions, and taste and uxpro moved to "beside". These go into the build after build 9.
- **Build 9** (BT-07 and the six round-6 fixes) is on the review servers, and B's §4 is running.

### Round 7 sent (build 9): BT-05 round 3, BT-06 round 2, BT-07 round 1

Brief: `round-brief-7.md`.

B's §4 on build 9:
- 383 files and 2,870 tests;
- server tests 26/26 and SEO 4/4;
- budgets PASS;
- lifecycle PASS, now including the package page and the 55 Diamonds item;
- money PASS, with featured slots on the hub, boosting list and shop;
- CLS 0 everywhere;
- scene bytes 0 everywhere, including the configurator.

A ninth type token, `--fs-title` (1.5 rem), was added for R-037. `DESIGN.md` §2.2 still lists eight sizes; that goes in the final report for the owner.

BT-08 has started in source.
- **A's correction on its build 9 money run.** The boosting list, shop and accounts list load their featured row in the browser after a discovery read, and A's check sampled them at `load`, too early. Those three rows are **not covered** by the build 9 money PASS; only home, the hub and the configurator are. The fix is in source (`featuredRow()` waits up to the existing 10 s, and `/accounts` is added) and runs on build 10. No number changed. The build 9 log is kept as recorded.

### Round 7 verdicts (build 9)

Rounds 7 and later ran after a 5-hour usage limit stopped every session, which then resumed.

- **BT-05: CLOSED.** All five pass the hero hand-off. Every BT-05 item now passes.
- **BT-06 round 2:** everything passes except:
  - the featured card rhythm and the game-bar first Tab stop (impeccable);
  - the `/games` Shop count arriving late and shifting the services line (unslop).
- **BT-07 round 1 fails:**
  - the stray "· PLAYORA" article caption (taste, uxpro, impeccable, threejs);
  - the shop and accounts lists shifting on load (uxpro, impeccable, threejs);
  - the package ladder at 1024–1280 (taste, impeccable);
  - the "P" tile shown when an account screenshot fails (taste, uxpro);
  - the account-detail secondary actions row (unslop, impeccable);
  - the money check not covering the boosting-list and shop featured prices (threejs). A already fixed the check in source.
- **BT-08:** all in source and not yet built, with 2,901 tests passing. The new sell labels need a catalog content edit, which is listed for staff and the owner.
- Next is build 10: BT-08, the three settled held items, the round-7 fixes and A's money-check fix.

### Build 10: A's BT-08 results

- **Money PASS:**
  - the payment fill is watched from 17–50 ms in, and the paid amount shows 0 changed frames;
  - the completed fill plays;
  - the featured rows on the boosting list, shop and accounts list show 0 changed frames, which closes the BT-07 timing miss.
- **Lifecycle navigation FAIL on a real product defect.** Clicking an order card on `/orders` lands on `/orders/:id.data/progress` and an API 404. The cause is the `?section=` links plus a loader redirect built from the single-fetch `.data` path. **This also exists at HEAD (427ba50f) before the redesign**, so the owner should check whether production has it. B fixed both ends for build 10.1, and A will rerun lifecycle there.
- **A blind spot in A's own BT-07 money check, found and fixed.** Playwright's stable-element waits let a count-up that runs on reveal finish unseen. A new stricter test catches 0 on the old check and 46 on the new one. No number changed.

## Round 8 (20 November 2026): BT-06 r3, BT-07 r2, BT-08 r1, build 10.3

- B reported "ready" on build 10.3 (`BT-08-B.md` §4: gate 385 files / 2,911 tests, build and boundary, server and SEO tests, budgets, lifecycle and money PASS, CLS 0 on 13 routes at five widths). A's runs on 10.3 (`BT-08-A.md`): liveness 4/4, lifecycle PASS with 7 signed-in hops, money PASS.
- Parent restarted the review servers 5301–5304; they serve the same assets as B's 10.3 preview (root CSS `root-B1NMWEKS.css`, same shop-page asset list as 5401).
- Fixture 8101 started 19 November 19:43 Tehran, so the completed-boost moment qualifies until about 17:43 on 20 November.
- Brief: `round-brief-8.md`. Sent to all five reviewers.

### BT-10a A prepared in source (20 November 2026)

- Record `BT-10a-A.md`, handoff H-BT10a-1, diff `BT-10a-A/budget-bt10a.diff`. Parent checked the diff: every existing limit keeps its number (150 KB runtime, 25 KB, 35/60 KB posters and layers). The only added limit is R-018's 130 KB Three.js cap in `VITE_REVIEW_MEDALLIONS=1` mode, which is the owner's D10 first-view limit, so no new owner approval is needed.
- H-BT10a-1 item 4 (stop copying retired posters into the storefront build): parent ruled **keep copying**. The owner answered A-Q2 "Leave them public. Nothing is moved", so the build keeps shipping them; A's check then applies their unchanged size limits.
- For BT-10b and the owner: Three.js as built is 135,951 B gz, above the 130 KB cap, so the medallion side-by-side needs a trimmed Three.js build to fit.

### BT-10b plan: Three.js size (20 November 2026)

- A's measurements (`BT-10b-A.md`, scratch bundles in `BT-10b-A/three-size/`): a medallion-only import set is 131,136 B gz, 1,136 B over R-018's 130 KB cap. With a medallion-build-only shader-chunk prune it is 125,513 B with direct lights, or 127,223 B with a room environment. GLTFLoader adds about 21 KB (146,643 B pruned), so glTF coins can't fit the cap through three's loader.
- Parent ruling: the side-by-side uses procedural medallions with the prune, only under `VITE_REVIEW_MEDALLIONS=1`, with the approved asset-1 emblems as faces. Show both lighting looks. No limit changes, and no new asset is produced; asset 5 (glTF coins) is not made before the owner's OA-2 decision.
- Open for the owner at OA-2: if 3D coins are approved, glTF files don't fit 130 KB through three's loader. The choices are procedural coins (what the side-by-side shows), a small custom single-mesh loader, or a cap decision. Constraints of the prune: no background texture, no shadows, no XR, MeshStandardMaterial only.

### Round 8 progress (20 November 2026, 12:00)

- Written: taste (1 FAIL), unslop (3 FAIL), impeccable (4 FAIL + 1 new), uxpro (3 FAIL; its session then hit the usage limit after writing). Threejs hit the usage limit before writing. A and B also stopped on the limit (reset 10:40).
- The brief's timing was wrong: the payment moment's window on 8101 closed at 05:43 Tehran, before the round. Taste and impeccable checked it with a pinned or emulated clock; unslop and uxpro could not watch it. Parent restarted fixture 8101 (5304 unchanged), so both moments qualify again for about 22 h. Reviewers' 8101 state was reset.

### A: BT-10b medallions and round-8 N-1, in source (20 November 2026)

- BT-10b (`BT-10b-A.md`, "Implementation in source"): procedural medallion with asset-1 faces, shader prune measured at 125,391 B gz through the real plugin (4.6 KB under R-018's 130 KB), shader-link check `scripts/check-medallion-shaders.mjs`, 15 new tests. The flag guard sits in the storefront root, so staff builds carry no loader and `--boundary` must stay clean. Handoff H-BT10b-1 to B.
- N-1: the done check is held under `[data-moment-pending]` while a completed boost's moment is undecided; 5 new tests. Handoff H-BT08-3 to B.
- The flagged medallion build must go to its own output folder, never `frontend/build`, so the review servers aren't disturbed. The parent serves it on about 5305 after B's next normal build.
- A added `--build=<dir>` to `check-scene-budget.mjs` (default `frontend/build`; limits unchanged) so the flagged medallion build can be checked in its own folder. The parent sends A the folder path and origin when it builds.
- Round 8 complete: threejs wrote its review after the 12:01 restart (1 P2 FAIL: partly watched moment marked played; minor: Done check flash, leave prompt, `/games` at 390). All five reviews are consolidated in `round-8-fixes.md` (F1–F8 for B, A1–A2 for A, one owner design question).
- 3-round limit: F1 (account actions, BT-07) and F7 (`/games` stale count, BT-06) are on their third round. Both fixes are dictated by existing rules (R-072 spec; STATS234), so no owner decision is needed; recorded for the final report.
- A: A1 and A2 done in source (`BT-08-A.md`). A2: `data-moment-seen` is removed when the region leaves before the flag and re-added on return; the order ladder's fill is driven by the card's `data-moment-seen` (handoff H-BT08-4 to B: `firstFill={false}` on the order ladder). 2 new tests; 21 files / 198 tests pass.
- Count-up note: A slowed the injected count-up in the negative test (700 ms → 2 s), so several captures land in it. This makes the negative test robust; it does not change the money check's own detection limit (14 captures at 70 ms), so a count-up much shorter than the capture window could still slip between captures. Recorded as a known limit of the check, not a FAIL.

### Build 11 (20 November 2026)

- B built 11 at 12:49 (round-8 F1–F8, BT-09, H-BT10a-1, H-BT08-3, H-BT08-4, H-BT10b-1 flag wiring only). Gate: 397 files / 2,965 tests with coverage; normal build has no Three.js or medallion chunk. Parent restarted 5301–5304 on it (root CSS `root-CEIqa1Wv.css`, assets identical to 5401).
- A on 5407 (`BT-08-A.md`, "Build 11 results"): liveness 4/4, budget normal mode clean, lifecycle PASS, money PASS, A1 PASS (Done check never shown then hidden, five sizes), A2 PASS (fill restarts on return; flag 612/332/339 ms after return), BT-10a acceptance PASS.
- A fixed a blind spot in the money check: `locator.screenshot()` waited for a stable box, so motion that moved or resized an amount was waited out. It now clips `page.screenshot` with no wait. No number changed. With this, the count-up limit recorded earlier is narrowed: the order negative test is caught 42 times.
- Owner D17 (20 November): "Keep it as is" for the quiet one-rank completed fill. Recorded in `owner-answers.md`; to be listed as a "don't fail" item in the round-9 brief.
- F5 ("Latest update" not newest): B found a fixture fault, confirmed by the parent. `env/mock-api/private.mjs` gave each order version `2 + (n % 4)` while its events took versions 1..path length, so `…0004` (version 2) had an `assigned` event at version 3, which the backend can't produce; the client correctly ignores events newer than the order. Fixed in the fixture: an order's version is now at least its event count (`PATHS`). Parent restarted 8100 and 8101 at 13:42 (reviewer state on both reset; the moments window restarts too). `…0004` is now version 3. B's own copies 8175/8176 are B's to update.
- B "ready" on build 11 (measure rerun alone 13:41–14:20, matching 10.3). Round 9 sent to all five reviewers with `round-brief-9.md` (B's deviations added as §4).

### Medallion review build (BT-10b, OA-2), 20 November 2026

- B built the storefront with `VITE_REVIEW_MEDALLIONS=1` into `frontend/build-review-medallions/` (scratch copy of the same source; `frontend/build` untouched, sha256 list identical). Flag-mode `--boundary`: Three.js 128,124 / 130,000 B gz, three + medallion 129,101 / 150,000, staff bundles clean. Record `BT-10b-B-medallion-build/README.md`. **Not in .gitignore: never commit it.**
- Parent serves it on 5305 against fixture 8100 (PID in `env/storefront-medallions-5305.pid`, log `env/storefront-medallions-5305.log`). The custom boost page serves the medallion chunk. Not covered by `start-servers.sh`/`restart-apps.sh`.
- Next: A runs the shader-link check and liveness on 5305, then the owner's side-by-side.
- A on 5305: shader-link check PASS on real GPU (both looks, every program linked, no errors). Side-by-side in `BT-10b-A/side-by-side/` (Epic V → Legend V, 1440 × 900, DPR 2). Built size gap explained: the 130 KB figure counts the whole medallion chunk; three ≈ 125.4 KB, scene +1,645 B, component +1,007 B; 1,876 B left for medallion code.
- Parent's look at the captures: at rest the coins read as pale discs (near white in room, mid grey in direct) behind the same emblem, heavier than the other eight stops; the 3D only shows during the 360 ms turn. Put to the owner as OA-2.
- Owner on OA-2 side-by-side: "Try a darker plate". A changes the plate in source; B rebuilds `frontend/build-review-medallions/`; A recaptures the side-by-side; back to the owner.
- B rebuild 2 (darker plate, H-BT10b-2): Three.js 128,167 / 130,000 B gz; `frontend/build` untouched. Parent restarted 5305 on it.
- A: darker plate on 5305, shader-link check PASS (room 5 programs, direct 2, all linked). Captures in `BT-10b-A/side-by-side/plate-dark/`. Parent's look: each endpoint sits on a dark green disc close to the emblem box, with a thin steel rim; at rest it is close to the flat ladder. Put back to the owner for OA-2.

### Round 9 results (20 November 2026)

- Written: taste (2 FAIL), unslop (2 FAIL), impeccable (4 FAIL, 2 minor), uxpro (1 FAIL). All round-8 fixes and BT-10a pass, except F6 on phones. Threejs still finishing. Consolidated in `round-9-fixes.md` (G1–G5).
- Threejs round 9: R-019, A1, A2, F6 (desktop), F7 pass; FAILs F-1 (= G1), F-2 (G6), F-3 (G7), F-4 P2 (G8, the motion setting). Owner OA-2: "Ship 3D coins" (procedural, darker plate, room look). Both added to `round-9-fixes.md`.
- A: BT-10b step 2, its G8 part and N-1 done in source (`BT-10b-A.md`, "Step 2"); handoffs H-BT10b-3 and H-R9-G8 to B. Coins load after LCP, only at width ≥ 1024 with a fine pointer on the Full tier, never under reduced motion or in staff builds. D10: the face reuses the emblem sheet the page already loaded (the prototype re-fetched a 130,958 B sheet, which alone would break the first-view cap), so no medallion files. Budget, lifecycle and shader checks retargeted (rules only, numbers unchanged). Guard test `ui/motion-guard.test.ts`. A medallion test race fixed (0 failures in 24 runs). Vitest 159 files / 1,330 tests.
- Build 12 output written 17:12 (B). Coin wiring (H-BT10b-3) confirmed in source: `loadMedallion` in `root.tsx`, the prune in `vite.config.ts`. Parent restarted 5301–5304 on it; B's §4 and A's GPU acceptance pending.
- B "built" 12: 402 files / 2,987 tests; Three.js 127,298 / 130,000 B gz, three + medallion 128,145 / 150,000; no medallion files (D10). B added `build-review-medallions/**` to the ESLint ignores (the review folder held minified files); remove that entry when the folder goes. Parent restarted 5301–5304 again after "built"; assets match 5401.
- A on build 12: coin acceptance PASS (lifecycle with endpoint-only canvases and staff passes, shader check, LCP order, context loss, overlay 0.072% / ΔE 1.49, tier matrix, money). Open: the 360 ms turn never runs, because a goal change moves the endpoint to another stop and the coin re-attaches there. Parent ruled (b): add a ≤ 360 ms turn when a coin arrives at a new stop, because the turn is the behaviour the owner was shown and approved at OA-2 ("each endpoint turns once"). Source now; it lands in the build after round 10, and round 10 does not fail its absence.
- A: the arrival turn is in source (`medallion-scene.ts`, `medallion.tsx`; `BT-10b-A.md`, "The arrival turn"). One turn when an endpoint arrives at a new stop, none on first load; attach and first draw happen before paint (no 2D flash); one renderer kept across stop changes. GPU frame-timing check added to `BT-10b-A/step2/acceptance.mjs` for the next build.
- B "ready" on build 12 (`R9-B.md`). Round 10 sent to all five reviewers with `round-brief-10.md`.

### Round 10 results (20 November 2026)

- All five written. One shared FAIL, H1: the G1 phone lock, now on its third round, misses `a.ui-button` header links on `/admin/shop` ("New product draft", which opens live inputs via `?new=1`) and `/admin/discounts` ("New discount"). Threejs adds H2 (minor): on context loss the last coin frame stays over the flat emblem. Everything else passes, including all the coin checks. Consolidated in `round-10-fixes.md`.
- H1 is on its third round. The fix is set by the agreed R-088 spec, so no owner decision is needed. Recorded for the final report.
- Parent found H3: the frontend reads almost none of the backend fields in `backend-fields.md` (only `work-presentation.ts`), so the "Shop purchase" titles and the R-090/R-093 fallbacks remain although the fields exist. Added to the next build; B sends the fixture diff, the parent applies it.

### Batch status after round 10 (20 November 2026)

- CLOSED: BT-01, BT-02, BT-03, BT-04 (round 3 PASS), BT-05; BT-06 (F7 passed in round 9); BT-07 (F1, F2 passed in round 9); BT-08 (F6 phones, G3, passed in round 10); BT-10a (G8 passed in round 10).
- OPEN: BT-09 (H1, phone edit lock, third round); BT-10b (H2 context loss; the arrival turn not yet built). H3 (backend fields) touches the BT-08 and BT-09 surfaces.
- A: H2 fixed in source (copy canvas hidden unless ready, and cleared on context loss), with threejs N-1/N-2/N-3. N-1 exposed a real bug in the unbuilt arrival turn (the arriving coin would never have shown); fixed, with a regression test. Vitest 138 files / 1,147 tests. Waiting for B's H1 and H3, then build 13.
- B: H1 in source (`R10-B-notes.md`). The new route sweep `scripts/check-admin-phone-lock.mjs` passes on 80 admin routes at 390, and fails on build 12 where the reviewers did. Parent rulings: staff own-account pages stay usable on phones (Preferences holds "Reduce motion"); notification titles are messages, not controls; filters, lookups and message composers stay. A's H2 is already in source. H3 (backend fields) still to do before build 13.
- B: H3 in source (titles, staff names, service names and rank routes read when present, fallbacks kept). Parent applied B's fixture diff `R10-B/mock-api-h3.diff` to `env/mock-api/` (`git apply --check` passed), and also derived the assignment's shared "Starting/Target rank" display from the same release labels as `rank_route`, so `…0005` no longer reads "Legend II" against a route of "Epic III". Parent restarted 8100 and 8101 at 18:54 (reviewer state reset; the 5304 moments qualify until about 18:50 on 21 November).
- B "built" 13 (H1, H3, A's round 10): 402 files / 2,997 tests; Three.js 127,635 / 130,000 B gz. The first run failed the format check (whitespace in `fulfillment/model.ts`); logs kept in `R10-B/checks/build13/first-run/`. Parent restarted 5301–5304 on build 13.
- A on build 13: coins PASS on the real GPU. The turn runs 24 frames over 357 ms, max frame gap 18 ms, with no flat-emblem frame at the new stop. H2: 0 opaque pixels after context loss, and the endpoint boxes match the flat page exactly. Tier matrix, LCP order, overlay and money (including the USD 10 → 16 goal change during a turn) all pass. One inefficiency, fixed in source and not yet built: the unchanged current coin redrew during the goal's turn (now a dirty flag, and the acceptance check fails if it draws more than once). It goes into the next build: with any round-11 fixes, or a final build.
- B "ready" on build 13 (`R10-B.md`): §4 all exit 0, the admin phone lock passes on 80 routes, CLS 0. The hub's warm CLS read 0.003 once; three reruns give 0.001, as in earlier builds. Round 11 (round-10 re-checks plus the final full pass) sent to all five reviewers with `round-brief-11.md`.

### Round 11 results, the final pass (20 November 2026)

- Taste, unslop, impeccable and uxpro: all **OBJECT**. Threejs still writing. Part 1: H2, H3 and the turn pass; H1 has two decision forms live on phones (J2). Final pass: one P1 (J1, a false "choosing your booster" status from one malformed optional field), plus P2s: admin alerts sideways scroll, admin finance CLS, customer record CLS, shop item price colour, review actions. Consolidated in `round-11-fixes.md` (J1–J7 blocking, K1–K8 same build, one backend item for the owner).
- J1 root cause, part fixture: the customer `/api/v1/fulfillment/:id` fixture left `service_name` and `rank_route` as schema filler. Parent fixed `env/mock-api/private.mjs` to derive them like the backend (checked on a spare port 8120). Not live until 8100/8101 restart, which waits for threejs to finish. The client fix (tolerant optional fields, no false state on a failed work read) is still required.
- A: N-7 taken in source. The coin turn now ends on the last frame within 360 ms (unit-tested at 30, 60 and 120 Hz), and the acceptance check fails over 360 ms with no slack. With the redraw fix, for the next build.

### Resumed 21 November 2026

- The earlier sessions stopped partway through the round-11 fixes. Threejs's round-11 Part 2 (the final sweep) was never written (`SWEEP_PLACEHOLDER`), and every review server and fixture was down.
- Source already had edits for J1 (optional work fields tolerant, a "Progress can't load right now" state) and touched files for J2–J7 and K1–K8 (20 November 20:18–20:41, 21 November 00:05), with no handoff entry. Whether each item is complete is unverified.
- The owner said "Yes, resume it", then "Do exactly as it was going, start the sessions and each do its own job". A new parent session restarted implementers A and B on the round-11 fixes. B audits and finishes J1–J7 and K1–K8, then runs §4 and build 14. A confirms N-7 and the redraw fix, then runs its GPU acceptance on build 14. Round 12 then goes to all five reviewers; threejs also writes the final full pass it missed in round 11.
- A, phase 1 (21 November): redraw fix and N-7 confirmed in source; the turn end now allows for frame jitter (latest end 358.5 ms over all tested offsets), and the turn is logged on its own clock for the acceptance check (threejs N-1). No round-11 item touches A's files; no open handoff. Vitest 138 files / 1,153 tests. Waiting for build 14 (`BT-10b-A.md`, "Resumed, phase 1").
- B "built" 14 (J1–J7, K1–K8 and A's phase 1). The audit found most of J1–K8 already in source from the earlier session. B added:
  - tests for J2, J3, J4, J7, K2, K3 and K7;
  - the phone-lock check's decision-field rule (textarea, checkbox, radio). On build 13 the check FAILs on 4 routes; on build 14 it PASSes on 81;
  - "·" fixes on three lines;
  - the recovery line's UUID;
  - the admin record's last shift (`flow-root`).

  The first build-14 run is kept in `R11-B/checks/build14/first-run/`. It had one money FAIL (a shop hover race, reruns PASS; sent to A as H-R11-1) and the admin-record CLS at 0.012–0.016 (fixed, rebuilt). The whole list then re-ran.
- B "ready" on build 14 (`R11-B.md`):
  - §4 all exit 0: Vitest 404 files / 3,015 tests; Three.js 127,854 / 130,000 B gz;
  - lifecycle and money PASS on the headless GPU with the §10 checks;
  - cold-load CLS ≤ 0.006 on every J4, J5, K4 and K5 route at 390, 768, 1024 and 1440 (build 13: up to 0.46).

  A's coin acceptance can run on build 14. The parent restarts 5301–5304.
- B "built" and "ready" on build 14 (`R11-B.md`, `R11-B-notes.md`): J1–J7 and K1–K8 in source, with tests. §4 passes on the final run (Vitest 404 files / 3,015 tests; Three.js 127,854 / 130,000 B gz). The admin phone lock passes on 81 routes; the extended check fails on build 13 at 4 routes. Cold-load CLS is 0–0.001 on every J4/J5/K4/K5 cell. The first build-14 run is kept: one money flake (H-R11-1, to A) and the admin record CLS 0.012–0.016, fixed with `flow-root` before the rerun.
- Parent restarted fixtures 8100/8101 and storefront/admin/booster 5301–5304 on build 14 (21 November, about 03:10), with the J1 fixture fix live. 5305 was not restarted, because the coins are in the normal build. A started its build-14 coin acceptance and H-R11-1. `round-brief-12.md` written.
- A ran the build-14 coin acceptance on its own preview (21 November; headless GPU, ANGLE Metal M4 Pro; §10 checks passed). Every check passed: shader-link, lifecycle with `--admin`/`--booster`, tier matrix, LCP order, context loss, the arrival turn at 346 ms on its own clock (≤ 360), the single-redraw rule (the current endpoint drew 0 times) and money at 3 viewports, including both moments on a moments copy. H-R11-1 is fixed in A's money check: the cause was GPU tile-raster noise, 2 pixels one level apart, not the hover. The check now uses CPU tile raster with WebGL still on the GPU and stays pixel-identical (0/12 reproductions, 3/3 runs pass). Records: `BT-10b-A.md` "Build 14 results" and `handoffs.md` H-R11-1.
- Parent: A's build-14 coin acceptance PASS and H-R11-1 answered, B ready, so round 12 was sent to all five reviewers with `round-brief-12.md` (fresh sessions, read-only, one per skill, as before).
- All five round-12 reviewers stopped at a usage limit before checking anything (status notes in their folders). After the reset, the parent told each to resume and finish round 12 on the unchanged build 14 and servers.

## Round 12 verdicts (21 November 2026)

All five reviewers end round 12 on build 14 with **AGREE**: impeccable, threejs, design-taste-frontend, unslop and ui-ux-pro-max (`<folder>/review-round-12.md`). J1–J7, K1–K7 and the coin items pass in every review; threejs completed its round-11 final full pass (1,216 page loads) inside its round-12 file.

Non-blocking P3s recorded (not fixed in this loop):
- K8 has no effect: `.page-heading h1:has(+ .page-heading-after)` (0,2,1) loses to the register rule (0,3,1); fix by setting `--fs-h1: var(--fs-h2)` on the element (all five).
- Admin submission review shifts on load at ≥ 768 (impeccable N2, unslop N1, uxpro F-1); other desktop staff/settings shifts (threejs F3).
- Admin order record: visible title is an h2, the h1 is a hidden "Order …" (threejs F4, uxpro N-1).
- Phone payment moment can fire while the Paid step is under the tab bar (threejs F2).
- Clipped focus ring on the last phone tab (impeccable N3); white totals on the customer order list (N4); finance tab row opens scrolled (N5); unchecked "In progress" step on a finished boost (N6).
- Three jade primaries on the needs-information record (unslop N3); review stack order (taste note 7).

Next: both implementers are asked for their AGREE (§5.6).

## Final (21 November 2026)

Both implementers stated AGREE (A in `BT-10b-A.md`, B in `R11-B-notes.md`, "Final statement"). With all five reviewers AGREE in round 12, the rebuild is final under §5.6. The owner's report is `final-report.md`. Nothing is committed or deployed.

## Owner follow-ups (21 November 2026)

After reading `final-report.md`, the owner replied "Yes, fix them" to having the implementers fix the ten P3 follow-ups. The fix list is `round-12-fixes.md` (L1–L10): A takes L5 (the payment moment under the phone tab bar), and B takes the rest and builds 15 once L5 is in source. All five reviewers re-check the fixes in round 13. The earlier AGREE stands for everything else.
- B "built 15 / ready" (`R12-B.md`, `R12-B-notes.md`): L1–L4 and L6–L10 in source, with tests. A's L5 and the H-R11-1 money fix were in source before the build. Every §4 step passed on its first run: Vitest 407 files / 3,046 tests; Three.js 127,854 / 130,000 B gz; lifecycle and money PASS on the headless GPU (ANGLE Metal M4 Pro, §10 checks passed); measurement exit 0; contract check exit 0. The admin phone lock passes on 81 routes and the round-12 probes pass. The h1 audit passes on 45 admin and booster routes plus 4 customer records, and the record titles look the same as on build 14 in all 22 cells. Cold-load CLS is ≤ 0.01 on every J4/J5/K4/K5 and L3 cell at 390, 768, 1024 and 1440: worst 0.009, on one of two 1440 loads of the customer `/support/:id`. The signed-out redirect reads ≤ 0.002 on all four loads (build 14: up to 0.14). Build 15 is in `frontend/build`; the parent can restart 5301–5304.
- A: L5 on build 15 PASS (21 November). Real-browser F2 repro at 390 on A's moments preview 8151 → 5453: Paid held at y = 790 under the 65 px tab bar, observer margin -65px, no fill and no flag in 2.5 s; mid-screen it plays once, and doesn't play again after reload. 768 and 1440 are unchanged (margin 0, plays as before). Money passed in B's §4. Record: `BT-10b-A.md` "Round 12 (L5)".
- Parent: restarted 5301–5304 on build 15 (about 14:40 Tehran time; root CSS `root-DbdMOMJQ.css` matches the build). Round 13 sent to all five reviewers: `round-brief-13.md` (re-check L1–L10, plus regressions on the touched surfaces).
- 21 November: all five reviewers hit their usage limit during round 13. impeccable left `impeccable/round-13-status.md` (no verdicts), and threejs left a plan in `threejs/review-round-13.md` (no verdicts). The other three wrote nothing.
- 22 November, about 18:06 Tehran time: the review servers were down after a machine restart. The parent restarted the fixtures 8100 and 8101 and the apps 5301–5304 on build 15 (`start-servers.sh`; root CSS `root-DbdMOMJQ.css`). Fixture state was reset, and 5304 moments qualify for about 24 hours. Round 13 resumed for all five reviewers.

## Round 13 verdicts (build 15)

| Reviewer | Verdict | Items |
|---|---|---|
| ui-ux-pro-max | AGREE | F-1 admin route focus, P3 |
| design-taste-frontend | AGREE | N1 quote price jade, P3; admin route focus as note 1 |
| impeccable | OBJECT | F1 admin route focus ends on `<body>`, P2; F2 account listing CLS 0.0115 at 768, P3; F3 review h1 shows the full UUID, P3 |
| unslop | OBJECT | R1, the same route-focus defect, P2 |
| threejs | paused, no final verdict | L4 FAIL = M1 (P2); the rest of L3, the sign-in redirect and L5 PASS (01:44–01:49); the Part 2 sweep (from 01:49:27) is invalid because of the build overwrite and moves to round 14; nothing new |

L1–L10 pass for all four who have reported, apart from admin route focus. The fix list is `round-13-fixes.md` (M1–M4, all B's), for build 16.
- 23 November, about 01:43 Tehran time: the servers were down again after the app quit. The parent restarted 8100/8101 and 5301–5304 on build 15 (root CSS `root-DbdMOMJQ.css`), at threejs's request. Fixture state was reset.
- 23 November, 01:57 Tehran time: B wrote build 16 into `frontend/build` while threejs was still checking build 15 on the live servers. threejs evidence taken after 01:57 is not valid for build 15. Its remaining L3, L5 and Part 2 checks move to round 14 on build 16, and the servers will be restarted cleanly when B's §4 run ends.
- 23 November: the owner extended backend authorization to the two remaining backend items. One is fixed packages named "Custom rank boost" on booster, earnings and admin surfaces. The other is a customer name in the admin alerts read (`owner-answers.md`, "Remaining backend items"). A new session, impl-backend (`local_45d3beaf-0390-43aa-981d-8125add24868`), does them. It records the work in `backend-fields.md` and asks the parent before regenerating the frontend contract. B then uses the fields in build 17, and the reviewers check them in the round after 14.
- 23 November: impl-backend finished. Both items are done, and 27 of 27 TiDB integration tests pass (`backend-fields.md`, "Remaining backend items"). Plan change to save a round: after B's build-16 run, impl-backend regenerates the frontend contract, the parent adds the fixture fields, and B wires the alerts name and the admin Service row. B then builds 17. Round 14 runs once, on build 17, covering M1–M4 and the backend items.
- B "built 16 / ready" (`R13-B.md`, `R13-B-notes.md`).
  - **M1 root cause:** the admin shell swapped to its signed-out tree while each new route's session read was pending, then rebuilt itself, which dropped route focus to `<body>`. The fix is a `FrameProps.pending` flag; while a read is pending, the admin shell keeps its chrome from the last authorized session. No change to `AccountRouteFocus` or `useOwnPageHeading`.
  - **M2:** the discount strip's checking state takes the loaded shape.
  - **M3:** review h1s use the 8-character reference, and the document title follows.
  - **M4:** quote, agreement and seller-offer headline prices are champagne.
  - **§4:** every step passed on the first run. Vitest 408 files / 3,052 tests; Three.js 127,854 / 130,000 B gz; lifecycle and money PASS (headless GPU, §10 checks passed). The phone lock passes on 81 routes, and the round-12 probes and h1 audit pass.
  - **New checks:** M1 route focus passes 46 of 46 cases (9 admin record types by click and Enter, 3 list moves, at 1440 and 390, plus booster and customer). M4 money colour passes.
  - **CLS:** ≤ 0.0057 everywhere; the account listing is 0 at all four widths.
  - **Process note:** B's intermediate builds and build 16 wrote `frontend/build` while 5301–5304 served build 15. From now on B tells the parent first.
- 23 November: the parent updated the fixture (`env/mock-api/private.mjs` `workName`, used in `staff.mjs` and the fulfillment detail). Package work is now named from the package (for example "Legend to Mythic · 25-star climb · account play"), and custom work keeps the service name. The alerts `customer_name` comes from the schema-driven generator once the contract is regenerated. Build 16 passed §4 on its first run (`R13-B.md`). It is not served to reviewers, because round 14 moves to build 17.
- B "built 17 / ready" (`R14-B.md`, `R14-B-notes.md`). Build 17 is build 16 (M1–M4) plus M5 and M6.
  - **M5:** the admin order Service row shows `order.title ?? service.name ?? kind`. Booster Today, the assignment, booster earnings and admin booster earnings needed no code change: they show the new `service_name`. Package `208636ff` reads "Mythic to Honor · 25-star climb · account play" on all five surfaces; custom `a211eed5` still reads "Custom rank boost".
  - **M6:** `alertsSchema` gains a tolerant optional `customer_name`, shown through `IdentityRef name`. At 1440 and 390, 3 of 5 rows are named, all 5 keep the reference, and there is no sideways scroll.
  - **§4:**
    - every step passed, except step 5's first run. It had one failure in threejs/A's `app/scenes/moment-region.test.tsx` ("a hidden tab ends a playing moment on its final frame"): an async race under full-suite load, in a file unchanged since 20 November. The failure is kept (`05-test.log`).
    - The test passed 3 of 3 runs on its own, and the full rerun passed: 408 files / 3,055 tests.
    - Budgets match build 16. Lifecycle and money PASS (headless GPU, §10 checks passed). Phone lock 81 routes, probes, h1 audit, focus 46/46, money colour and M5/M6 PASS.
    - CLS ≤ 0.0057.
    - Initial transfer is +0 to +1 B against build 16.

## Round 14 started (23 November 2026, 04:27 Tehran)

- B finished build 17 (M1–M6) and passed §4 (`R14-B.md`). Vitest's first run failed once, in an unchanged scene test; that failure is kept as evidence. The rerun passed 3,055 of 3,055.
- The parent restarted fixtures 8100/8101 and apps 5301–5304 together. All four apps serve the build-17 root CSS of their own app.
- `round-brief-14.md` now points at `R14-B-notes.md` and `R14-B.md`.
- Round 14 was sent to all five reviewers. threejs also reruns its Part 2 sweep that build 16 invalidated.
- 04:30–06:40: all five reviewers stopped at the usage limit before writing anything. At 06:41, after the reset, round 14 was resent to all five. Servers were still up on build 17 and were not restarted, so fixture state carries on from 04:27.

## Round 14 verdicts (build 17)

| Reviewer | Verdict | Blocking |
|---|---|---|
| ui-ux-pro-max | AGREE | none |
| unslop | AGREE | none (new P3 N1) |
| impeccable | OBJECT | P1 F1: clicking a finance view lands on Order payments (`?_routes=…`); older than build 17 |
| design-taste-frontend | OBJECT | P2 Q1: the admin phone lock misses the order quote, request and fulfillment sections; older than build 17 |
| threejs | pending | M1–M6 pass; Part 2 sweep still running |

- All five passed M1–M6.
- Fix list `round-14-fixes.md` (S1–S6) sent to B. B fixes in source now and builds 18 only after threejs finishes its build-17 sweep.
- About 09:00–11:40: B and threejs stopped at the usage limit. threejs's Part 2 sweep was unfinished, and B's S1–S6 work had not started (no R15 notes).
- 12:20: the servers were down after the app restarted. The parent restarted fixtures and apps together, still on build 17. Fixture state was reset and the 5304 moments qualify for about 24 hours.
- threejs was asked to finish Part 2 on build 17, and B to do the S1–S6 source fixes without building until threejs is done.
- threejs (mid-sweep) reported two items:
  - S7 (P3): seller payout total not champagne. Added to `round-14-fixes.md`.
  - Fixture: logout returned 200 instead of 204, which broke Sign out in all apps. Fixed by the parent in `env/mock-api/world.mjs`; live from the next fixture restart, which is not done now so the threejs sweep isn't invalidated.
- B fixed S1–S7 in source with tests (`R15-B-notes.md`); build 18 waits for the parent's go-ahead.
  - **Where checked:** a scratch copy of `frontend`, built into its own folder and served on 5411/5412. `frontend/build` was not touched.
  - **S1:** `financeRedirect` ignores the `.data` path suffix and the `_routes` parameter; every finance tab and the rail's Refunds link land on their clean `/admin/finance/<view>`.
  - **S2:** order decisions are locked below 768, with a read-only summary. The extended phone-lock check opens every order: build 17 fails on 34 routes, the source passes on 265.
  - **S3–S7:** pass in the browser.
  - **Source gates:** typecheck, lint and format pass; Vitest 409 files / 3,064 tests.
- 13:20: threejs AGREE (sweep 12:21–13:02, 1,020 loads). New P3 S8: occasional `/account` CLS of 0.0147 at 1440. Added to `round-14-fixes.md`.
- Round 14 final: three AGREE (ui-ux-pro-max, unslop, threejs) and two OBJECT (impeccable S1, design-taste-frontend S2). B is cleared to build 18.
- B built 18 (S1–S8) and ran all of §4 (`R15-B.md`): every step exited 0 on the first run.
  - **S8:** `/account` waits for the wallet read before painting. 0.0000 on 10 cold loads at 1440 DPR 2, and on 5 each at 1024, 768 and 390.
  - **Other checks:** S1–S6 probe 73/73, S7 and sign-out (all three apps at 1440 and 390, logout 204) pass. Phone lock passes on 265 routes; Vitest 409 files / 3,065 tests.
  - **Observation:** customer `/support/:id` at 1440 shows 0.0088 on 1 cold load in 10. The chat rail's refresh button is pushed down when the list arrives; this is under 0.01 and was not fixed.
  - Ready for the 5301–5304 restart.

## Round 15 (build 18)

- 14:40: B reported build 18 with S1–S8. All of §4 passed on the first run (`R15-B.md`, `R15-B-notes.md`). `/account` CLS is 0 at all four widths, and the extended phone-lock check passes on 265 admin routes.
- 14:41: the parent restarted 8100, 8101 and 5301–5304 on build 18. Each app's served root CSS matches its build-18 file. The fixture logout returns 204.
- 14:42: round 15 (`round-brief-15.md`) sent to all five reviewers.
- All five reviewers stopped at the 5-hour usage limit (reset 17:20) before writing anything; no review-round-15.md exists. The app restart also took the servers down.
- 17:20: the parent restarted 8100, 8101 and 5301–5304 on build 18 (root CSS matches; logout 204) and resent round 15 to all five.
- 17:30–17:50: unslop, ui-ux-pro-max and impeccable AGREE. design-taste-frontend OBJECT on T1 (P2): the phone lock misses editors behind in-page toggles (case decisions, refund proposals, booster pay changes, seller offer terms). threejs's sweep is still running (started 17:39).
- 17:55: `round-15-fixes.md` written (V1 blocks; V2–V5 are P3). B is told to fix in source and to hold the build until threejs finishes.
- 23 November, about 18:09 Tehran. The continuation has seven separate Codex sessions. Both implementers and all five independent reviewers use Ponytail along with their original role skills. The four completed round-15 verdicts stand. The Three.js sweep stopped before its verdict, and both interrupted sweep logs remain in `threejs/screenshots/r15/`.
- The parent restored both local fixtures and all four review apps. Both fixture health reads passed. The CSS served by each app matched its build-18 file byte for byte (storefront and moments `root-DbdMOMJQ.css`, admin `root-CkzI6Fec.css`, booster `root-DSivdqn6.css`). Three.js resumed on build 18. B resumed V1–V5 in source. The earlier extended phone-lock script attempt got a connection refusal on port 5402, so it provides no product baseline.
- Three.js finished round 15 with OBJECT on V1. Its 1,260 route/viewport/motion combinations and 36 sign-out journeys are recorded in [its report](../threejs/review-round-15.md). The final count is three AGREE and two OBJECT. Both objections cover expanded admin phone editors. Three.js also found a shift on two seller Overview pages at 768, added as V6. Its other layout finding is covered by V4, with ten extra checks of the affected order Overview at 1024.
- B reproduced V1 on five of 267 build-18 routes. Its private candidate passed the extended phone scan, the 28 targeted interactions, the action and alert checks, 378 order cold loads and 40 review cold loads. See [B’s notes](R16-B-notes.md) for the scratch-build identities and retries. After the last reviewer finished, the parent retired the four build-18 app listeners and cleared B to produce build 19 with V6. Fixtures 8100 and 8101 stayed up for B’s private previews.

## Round 16 (build 19)

- B resolved the intermittent seller layout shift, ran the full ordered §4 checks on build 19, and recorded AGREE. All 3,070 component and 26 server tests passed. The hardware-GPU lifecycle, money and staff-boundary checks passed. The configurator’s phone performance sample includes timeout periods from attempting hidden desktop controls. [B’s report](R16-B.md)
- At 19:23 Tehran on 23 November, after B released the fixture, the parent restarted both fixture APIs and four app servers together. The root stylesheets and route manifests matched the build files byte for byte. The storefront and moments manifest is `a791e17c`, admin is `d276378e`, and booster is `a1ed56ab`. The [round 16 brief](round-brief-16.md) covers V1–V6.
- All five reviewers signed AGREE on build 19. Both implementers recorded final AGREE on the same build. The two build-18 phone-editor objections are closed. Design Taste retained a nonblocking V5 failure on the duplicate admin back link in the 503 state. The three open P3 findings and all seven sign-offs are recorded in the [final owner report](final-report.md). This closes the local review loop on 23 November. No git delivery, deployment or live test took place.

## Round 17 (candidate build 20)

- The owner reopened the three P3 findings and requested a complete final review. The [fix list](round-16-fixes.md) and [whole-product review brief](round-brief-17.md) record the scope. All five reviewers retain their independent roles. The shared build stays on 19 until the baseline work releases it.
- B captured the navigation, money, pointer/touch and authenticated performance baselines. A exercised 20 successful goal changes on each of the cold and warm 390 px runs with the corrected sampler, then released build 19. The coordinator retired the four review apps and restarted the two fixture APIs for B. B has clearance to build 20 after the focused checks. [B’s baseline](R17-B-notes.md) · [A’s measurements](R16-A/phone-configurator/measurement.json)
- Fresh fixture data now binds the three case lists and details to the same records, including one open case and two closed histories. Seller progress derives its state from the seeded submission. The isolated HTTP check passed for both roles and all seven submissions. The original build-19 fixture observations remain in their reviewer reports. [Fixture verification](R17-fixture/verification.md)
- B signed AGREE on build 20 after all twelve ordered checks passed. The final build verified 16 keyboard retry paths, 39 money checks, 52 conversation journeys and 267 phone-lock routes. The corrected phone configurator sample confirmed 20 changes in each cache state. [Build report](R17-B.md)
- At 22:45 Tehran, the coordinator verified the fresh fixtures and all four build-20 apps. Five independent full-product reviews and the supplemental Firefox/WebKit W1–W3 check were released. A has the first timing-sensitive GPU slot; the original reviewer order follows.
- The complete reviews found 15 distinct issues on build 20. These included a pending case read offering the wrong customer action, phone supplier and discount controls, losing the latest admin navigation, an obscured retry after listing refresh, and money moving during purchase review. The supplemental Firefox/WebKit run reproduced the support-help obstruction in WebKit at 1024. Each [finding](round-17-fixes.md) remains tied to its original observation and source. The [Design Taste](../design-taste-frontend/review-round-17.md), [Impeccable](../impeccable/review-round-17.md), [Three.js](../threejs/review-round-17.md), [Unslop](../unslop/review-round-17.md) and [UI UX Pro Max](../ui-ux-pro-max/review-round-17.md) reports retain independent verdicts.
- A and the five reviewers released their hardware browser workloads before B’s matched investigation of the build-19/build-20 phone performance difference. A verified the corrected rank-error text at all four widths on a private origin. B privately verified the fractional shop quote and both booster-list keyboard retries. The [next round](round-brief-18.md) will use a single rebuilt candidate and the corrected fixture data.

## Handover back to the Claude sessions (23 November, 23:44 Tehran)

- The app closed at about 23:41. That stopped every listener, including B's paired build-19/build-20 phone run after pair 11 of 50 (`R17-B/followups/perf/runtime/run-1.log`). The interrupted run and its measurements are kept.
- 23:44: the coordinator restarted both fixtures (8100 and 8101; health 200). No review app is serving; build 20 stays the frozen reference.
- State taken over from `handoffs.md` and `R17-B/followups/successor-checks.md`:
  - X1–X13 pass on B's private candidates;
  - X13's filtered seller discount request still needs its compiled recheck;
  - A's X14 (`dynamic-form.tsx`) and X15 (rank sheet, four files) are in source, and the four X15 file hashes match `R18-A/x15/source-identity.json`;
  - X15's rendered acceptance waits for a build.
- Next: B restarts the paired run from a fresh schedule in a quiet window, finishes the X13 recheck, then builds 21 with X1–X15 and runs all of §4. A verifies X14 and X15 on build 21. Then the coordinator serves build 21 and starts round 18.
- 24 November: B's paired run-2 finished all 50 pairs on their first attempt. Only the cold boosting list's scroll time rose (median +8 ms, interval 2 to 57 ms); every other change was inconclusive. B built 21 and started §4 at 00:57.
- The app closed overnight. §4 stopped at 01:05 during step 10 (lifecycle), with every listener down. Two steps had already failed: 04-format (`app/admin/shell.test.tsx`) and the X13 seller-request recheck (the filtered error and recovered states didn't navigate to `/admin/discounts?tab=requests`). The partial exits stay in `R18-B/checks/build21/`.
- 17:48: the coordinator restarted fixtures 8100 and 8101 and handed B the two failures and a full §4 rerun.

## Round 18 (build 21)

- 24 November, B: the paired phone run 2 (builds 19 and 20) completed all 50 pairs (`R17-B/followups/perf/runtime/run-2/analysis.md`). Only the cold boosting list's scroll time rose beyond noise, by a median of about 8 ms; the other conditions are inconclusive. None of the large single-sample differences repeated.
- B built 21 (X1–X15). The first run stopped when the app closed and is kept in `R18-B/checks/build21-run1/`.
  - **Format:** the X13 test needed Prettier; formatting only.
  - **X13 probe:** it read the URL before the client navigation finished. It now waits, and the product passes at four widths.
- B's fresh §4 run on build 21: every step exited 0. The manifests are storefront `fccca8d0`, admin `1a319a95` and booster `b0ae5f26`. Phone lock passes on 268 routes, X13 at four widths, and Vitest 409 files / 3,091 tests. Ready for the 5301–5304 restart (`R18-B.md`).

## Round 18 (build 21)

- B fixed the Prettier issue (`shell.test.tsx`, formatting only). The X13 failure was the probe reading the URL before client-side navigation finished; with a wait it passes at all four widths. B's fresh ordered §4 run on build 21 passed every step (`R18-B.md`); the stopped run is kept as `build21-run1`.
- 18:17: the coordinator restarted 8100, 8101 and 5301–5304 on build 21. The served manifests match B's (`fccca8d0`, `1a319a95` and `b0ae5f26`), as do the root CSS files, and both fixtures answer 200.
- Round 18 sent to A (X14 and X15 acceptance and the 3D checks) and to all five reviewers.
- A (24 November): AGREE on build 21. X14 passes at four widths and X15 at 390 in three motion modes (after a one-line fix to the probe's locator; the failed run is kept). Every 3D and motion check passes, including a 341.9 ms coin turn, both moments on 5304 in three modes, an ineligible control and the phone configurator. No source edits. Record: `handoffs.md` "Round 18 · A".
- threejs found that every admin order conversation (`?section=messages`) failed with "unavailable or no access". The fixture had no handler for `POST /api/v1/admin/conversations`, so the generic responder returned one example id for every order and the follow-up read was 404. This was a fixture fault, not build 21. The coordinator added an admin find-or-create handler in `env/mock-api/staff.mjs`: it returns the order's existing thread of that kind, or creates one, with 200 as the contract says, and 422 for an unknown order. On a scratch port, two posts returned the same id and the read and messages calls answered 200.
- The coordinator restarted 8100 alone at the time below. Fixture state reset, and every reviewer was told to sign in again. 8101 and the four apps were not restarted.
  (8100 restart: 18:29 Tehran, 24 November)
- Round 18 findings so far, in `round-18-fixes.md`: Y1 (impeccable: the purchase-review total moves when the dialog re-centres after its first frame, so X6 is not closed for packages and custom boosts) and Y2 (threejs: supplier settings cold-load CLS up to 0.083 at 768, which came with X2). B is fixing both in source on a private build. Build 21 stays served.
- A recorded AGREE on build 21 for X14, X15, 3D and motion (`handoffs.md`, "Round 18 · A").
- 18:40: quiet GPU window for threejs (about 15 minutes). The other reviewers and B hold new browser, build and test runs until threejs releases it.
- 18:51–18:59: threejs's GPU window ran with liveness passing at its start and end (`threejs/r18/gpu/`). The others were released.
- 19:10: unslop AGREE (X1–X15 pass; the X1 order conversation passed at 19:06 after the fixture fix). Its P3s are added as Y5–Y7. Unslop's headless CPU runs overlapped threejs's GPU window (18:40–18:59), because the pause message reached it late; threejs was told.
- Design-taste-frontend independently reproduced Y1 as P2 (custom boost total moves 39.8 px at 768 in 3 of 3 runs), and reports the other 14 X items pass. Y1 now names both reviewers.
- threejs independently reproduced Y1. At 768 the custom-boost total jumps 39.8 px in 8 of 15 opens (default 3/5, device-reduced 5/5, Preferences-reduced 1/5). It saw no movement at 1440, 1024 or 390, or on the package, shop or account reviews at 768 in its GPU-disabled run. Evidence: `threejs/r18/y1.mjs` and `y1-*/y1.jsonl`. threejs will OBJECT on X6/Y1; Y2 alone doesn't block.
- threejs judged that its GPU-window results need no rerun despite unslop's overlap. Liveness was the same at the start and end, the coin turn took 321–342 ms with gaps of at most 20 ms (build 20's quiet runs: 319–346 ms), X6 measures position, and the moments timing matched earlier rounds. threejs verdict: OBJECT on Y1 (`threejs/review-round-18.md`).
- Round 18 final on build 21: **two AGREE** (unslop and A) and **four OBJECT**, all on Y1 (impeccable, threejs, design-taste-frontend and ui-ux-pro-max). Each objector reproduced it independently: the custom-boost and package purchase totals move 3–76 px after the review dialog's first visible frame, mostly at 768, so X6 is not closed. All five reviewers passed the other 14 X items. impeccable added P3s Y8 (seller discount request money style) and Y9 (that record's two returns). The full register is Y1–Y9 in `round-18-fixes.md`.
- The review servers are released. B may write build 22 once its private Y1–Y7 checks finish, with Y8 and Y9 included.

## Round 19 (build 22)

- 24 November, B: Y1–Y9 fixed in source with tests and proved on private builds (`R19-B-notes.md`).
- B built 22 and ran all of §4 plus Y1–Y9 on the build (`R19-B.md`).
  - **Manifests:** storefront `e4dd8120`, admin `38b1cd6f`, booster `8701ac0f`.
  - **Result:** every step exited 0.
  - **Y1:** B's matrix 240/240, threejs's sampler 45/45, impeccable's frames 48/48.
  - **Y2–Y9:** all pass. The phone lock passes on 268 routes; Vitest passes 410 files / 3,105 tests.
  - **First run:** kept in `build22-run1/`. Its lint failure (a dead test condition) and the liveness script's module path were both corrected.
  - Ready for the 5301–5304 restart.

## Round 19 (build 22)

- B fixed Y1–Y9. Private checks: Y1 held still in 240 of 240 opens, Y2 CLS 0, Y3–Y9 pass, phone lock on 268 routes, Vitest 410 files. Build 22's fresh ordered §4 run and every Y1–Y9 acceptance check passed on the build itself (`R19-B.md`).
- 21:14: the coordinator restarted 8100, 8101 and 5301–5304 on build 22. The manifests are storefront `e4dd8120`, admin `38b1cd6f` and booster `8701ac0f`, and the root CSS matches. Round 19 (`round-brief-19.md`) was sent to A and the five reviewers.
- Round 19 early report from impeccable: Y1, Y3–Y5 and Y7–Y9 pass on build 22. Y6 misses one view (Z1, P3): the in-progress order 3e0d3d09's Work section has two jade controls. Logged in `round-19-fixes.md` for B.
- threejs correction: its round-18 `r18/y1.mjs` never matched the package, package_1 or shop sticky-footer totals, so those 99 opens recorded 0 money frames (not measured). Its round-18 custom-boost and account results stand. B's R19-B claim "threejs's sampler 45 of 45" is valid only for the custom cells. B's own `y1-frames.mjs` (240 of 240) and impeccable's harness are unaffected. The fixed sampler `threejs/r19/y1b.mjs` follows each money text node; it is running the full 4-width × 3-mode matrix on build 22.
- design-taste-frontend confirmed Z1 on two orders (3e0d3d09 in progress and ff94b1be in queue): the shared-chat button is jade on every order that has a shared chat. So far Y1–Y5 and Y7–Y9 pass; Y1 held still on 132 opens.
- Round 19 · A: AGREE on build 22. X6 unchanged probe PASS; Y1 168 of 168 opens (four reviews, four widths, three motion modes, pointer and keyboard) hold every money figure still from the first frame, with focus returned to the opener; X14 and X15 PASS; shaders, coins, lifecycle, money, both moments, the ineligible control and the phone configurator PASS. See handoffs.md, Round 19 · A.
- 21:40–21:55: every session confirmed the pause for threejs's planned 21:55 GPU window. Threejs then hit its usage limit and the window was cancelled. Unslop, ui-ux-pro-max and impeccable also stopped at the limit with partial round-19 reports.
- Round 19 state on build 22:
  - **A:** AGREE (`handoffs.md`, "Round 19 · A").
  - **design-taste-frontend:** OBJECT on Z1 (P3) only; its motion and booster runs are pending.
  - **The other four:** pass Y1 and Y3–Y9 so far. Y1 held still in 215 (threejs), 168 (ui-ux-pro-max) and 132 (design-taste) opens. Their whole-product passes, Y2 cold loads and threejs's GPU checks are unfinished.
- 22:41: the limit reset. The servers are still up on build 22. The pause is lifted, and every reviewer was told to resume and finish round 19 on build 22; threejs asks for its GPU window when ready.
- 22:47–23:06: all six other sessions confirmed the pause, and the last sweep (design-taste's admin 1440, PID 27251) exited. 23:06: threejs's GPU window opened.
- Round 19 verdicts so far:
  - **AGREE:** A, impeccable and unslop. impeccable adds a P3: supplier badges use the money colour (`suppliers.css:58`).
  - **OBJECT on Z1 (P3) only:** design-taste-frontend. Its motion pass and booster sweeps found nothing new.
  - **Pending:** ui-ux-pro-max (customer sweep paused) and threejs (GPU checks).
- 23:06:53–23:15:10: threejs's GPU window. Every step exited 0, including liveness at the start and end. The others were released; ui-ux-pro-max resumed its customer sweep. impeccable's supplier-badge P3 was added as Z2.
- threejs AGREE on build 22 (Y1–Y9 pass, 3,012-visit sweep with no flags, GPU checks passed in the confirmed quiet window). B fixed Z2 in source: on private admin `c2d621c2` (Z1 and Z2), 0 of 16 badges are champagne, against 16 of 16 on build 22. Waiting only for ui-ux-pro-max.
- ui-ux-pro-max AGREE on build 22: Y1–Y9 pass (Y1 168 of 168 opens still), whole-product pass with no regression, Z1 confirmed at P3 (144 views, 4 with two jade buttons). design-taste-frontend's F2 (line-start "·" in the admin refund heading at 390) is added as Z3.
- **Round 19 final:** AGREE from A, impeccable, unslop, threejs and ui-ux-pro-max; OBJECT on Z1 (P3) only from design-taste-frontend. B is cleared to write build 23 (build 22 plus Z1–Z3) and run all of §4.
- B started writing build 23 (build 22 plus Z1–Z3 and N-1: the seller request breadcrumb reads "Seller requests", label only). Z3 uses the shared no-break separator in both refund headings of `payments/refunds.tsx`. Review servers stay on build 22 until the coordinator restarts them.
- 25 Nov 11:10: the app had closed overnight; every server and B's run had stopped. B's build-23 §4 run had already finished with every step exit 0, and Z1, Z2 and Z3 passed on build 23. Two regression probes stopped at 10:01 with the closure: the impeccable Y1 runner, on a screenshot timeout in one cell, and the Y2 CLS runner, which crashed.
- 11:20: restarted 8100, 8101 and 5301–5304 on build 23 and verified them: storefront `manifest-0efe02a9`, admin `manifest-d7d8f851`, booster `manifest-8701ac0f`, root CSS unchanged. Round 20 was sent (`round-brief-20.md`). B reruns the two interrupted probes and writes `R20-B.md`.
- B wrote `R20-B.md`: build 23 passes all of §4 (411 files / 3,107 tests, phone lock on 268 routes), Z1 (240 views), Z2 (0 of 16), Z3 (24 orders, 2 refunds) and N-1. Y1 passes with threejs y1b (210/210) and B's own runner (240/240). The reruns pass: y1-impeccable 48/48, and y2-cls 0.0000 on 40 loads. The Y3, Y4, Y5, Y7 and Y8 probes were not rerun on build 23; B was asked to run them on its previews.
- B: Y3 (24/24), Y4 (16/16), Y5 (11 routes), Y7 and Y8 pass on build 23, on previews 5401–5403 only (`R20-B.md` §3a). B's build-23 evidence is complete. Waiting for the round-20 verdicts.
- design-taste-frontend round 20, Part 1: Z1 (216 views), Z3 and N-1 pass. Z2 fails its second clause: the supplier library USD amounts are white, not in the money style. This predates Z2 and is logged as AA1 (P3). Part 2 is running.
- B fixed AA1 in source (`suppliers/library.tsx`: USD amounts in the shared `.money` span; test 13/13). On private admin `0785614b` (5432), 10 of 10 amounts are champagne with tabular numerals at four widths, and 0 of 22 non-amounts are; build 23 shows 0 of 10. `frontend/build` is unchanged.
- impeccable round 20, Part 1: Z1 (216/216), Z2, Z3 (18 refund orders) and N-1 pass. New P3 (predates the round): amounts on six admin Finance views are not in the money style, logged as AA2. It independently confirms AA1 on the supplier library.
- Round 20 · A: AGREE on build 23. X6 unchanged probe PASS (10 cases); Y1 lighter recheck 60 of 60; money 30/30 on both fixtures; both moments on 5304 PASS in three motion modes; coins, shaders and lifecycle PASS. See handoffs.md, Round 20 · A.
- threejs round 20, CPU part: Z1 (216), Z2, Z3 and N-1 pass; Y1 75 opens with 0 moves; Y2 CLS 0 on 40 loads; sweep of 3,012 visits with 0 flags. Its P3 is AA1 (a third confirmation). It asked for a 10-minute GPU window; at 11:31 every session was asked to pause and confirm.
- B fixed AA2 in source: on private admin `1ff07ebe` (build 23 plus AA1 and AA2), the Finance amounts probe passes 28 of 28 cells across seven views and four widths; build 23 fails 24 of 28. Tests: 87 files / 551 tests pass. Note: `WalletEntryReceipt` is shared, so the customer wallet receipt amounts also become champagne, as D1 requires. An off-wallet USD amount now reads "USD 64.00", formatted from the exact cents without rounding.
- Round 20 · A: AGREE on build 23 (`handoffs.md`). A paused for the GPU window.
- unslop paused at 11:31:39 (Z1, Z2, Z3 and N-1 pass; its sweep resumes after the window).
- 11:31–11:55: A, unslop, ui-ux-pro-max, B, impeccable and design-taste-frontend confirmed the pause. design-taste-frontend finished round 20, OBJECTing on Z2/AA1 (P3) only. 11:55:43: no sweep or headless browser was left, and threejs's GPU window opened.
- 11:56:08–12:04:24: threejs GPU window; every step exited 0. 12:05: the others were released. A and design-taste-frontend have finished round 20; impeccable, unslop and ui-ux-pro-max resume their sweeps.
- threejs AGREE on build 23 (Z1–Z3 and N-1 pass, closing sweep with no flags, Y1/Y2 hold, GPU checks passed). Round 20 so far: AGREE from A and threejs; OBJECT on AA1 (P3) from design-taste-frontend; impeccable, unslop and ui-ux-pro-max are running their sweeps.
- impeccable AGREE and unslop AGREE on build 23. Unslop's round-19 N1–N3 had been missed from `round-19-fixes.md`, and still reproduce. N2 is covered by AA2; N1 and N3 are added as AA3 (raw finance states) and AA4 (a line-start "·" on deposits at 390). Waiting for ui-ux-pro-max.
- B: AA1–AA4 pass on private admin `e2581c2b` (5432): finance-dots 11 of 11 views at 390 (build 23 fails 2), finance-amounts 28 of 28, and z2-amounts at four widths. The fixture strings "USD Ready" and "×Standard" stay plain. 87 files / 554 tests pass. `frontend/build` is still build 23.
- ui-ux-pro-max AGREE on build 23 (it confirms AA1 independently; no regression). **Round 20 final:** AGREE from A, threejs, impeccable, unslop and ui-ux-pro-max; OBJECT on AA1 (P3) only from design-taste-frontend. B is cleared to write build 24 (build 23 plus AA1–AA4) and run all of §4.
- B wrote `R21-B.md`: build 24 passes §4. The first Vitest run had one failure, the support inbox Y4 focus test timing out at 1,020 ms under load; it is unchanged and passes alone. The rerun passed 412 files / 3,117 tests. AA1–AA4 and every Z and Y probe pass. 13:51: restarted 8100, 8101 and 5301–5304 on build 24 and verified them: storefront `7b1bfce8`, admin `e2581c2b`, booster `de187b85`, root CSS unchanged. Round 21 was sent (`round-brief-21.md`).
- impeccable round 21: AA1–AA4 pass at four widths. New P3 (predates the round): `/admin/finance/cases` shows raw lower-case keys and a dangling "·", logged as AB1. B was asked to fix it privately and sweep every admin and booster route for the raw-key class.
- threejs round 21: AA1, AA3 and AA4 pass. AA2 is still open on one amount, the manual payout record "Seller received · 89.99 USD · bsc" (`manual-payout.tsx:26`, shared with refunds), logged as AB2 (P3). B was asked to sweep the money class with every disclosure open.
- Round 21 · A: AGREE on build 24. AA2 wallet receipts (customer and booster) 24 of 24: champagne and tabular, labels neutral, still from frame one. X6 10/10; Y1 lighter 60 of 60; money 30/30 on both fixtures; both moments on 5304 PASS; coins, shaders and lifecycle PASS. See handoffs.md, Round 21 · A.
- threejs round 21 CPU part: AA1, AA3 and AA4 pass; AA2 is open only on AB2; shared receipt 24 opens with 0 moves; sweep of 3,012 visits with 0 flags; Y1 75/0; Y2 0. At 14:12 it asked for a 9-minute GPU window, and every session was asked to pause and confirm.
- 14:12–14:13: ui-ux-pro-max, A, unslop, B, impeccable and design-taste-frontend confirmed the pause. 14:13:35: no sweep or headless browser was left, and threejs's round-21 GPU window opened. Unslop asked for its own 5-minute window afterwards.
- 14:19: B reported running several short CPU-only Vitest runs (jsdom) during threejs's window after confirming the pause; it has stopped. threejs was told, so it can judge whether its timings need a rerun.
- 14:13:51–14:22:06: threejs's round-21 GPU window. Every step passed. The timed steps started after B's Vitest overlap ended and match build 23, so no rerun was needed. 14:22: the window passed straight to unslop, with everyone still paused.
- threejs round 21 on build 24: OBJECT on AA2-1 / AB2 (P3, the "Seller received" amount) only; everything else passes.
- 14:23:07–14:26:37: unslop's GPU window (coins 335, 335 and 334 ms; moments as in round 20). 14:27: window closed and everyone released.
- Round 21 verdicts so far: AGREE from A, impeccable, unslop and design-taste-frontend; OBJECT on AB2 (P3) only from threejs; ui-ux-pro-max is pending. Unslop independently confirms AB1 and adds AB3: raw states and white amounts in the customer and booster wallet lists. B's class sweeps are extended to customer routes.
- ui-ux-pro-max AGREE on build 24 (it resumed after a network error; AB1 and AB3 reproduce for it). **Round 21 final:** AGREE from A, impeccable, unslop, design-taste-frontend and ui-ux-pro-max; OBJECT on AB2 (P3) only from threejs. Build 25 will be build 24 plus AB1–AB3 and the class sweeps, once B reports.
- B: AB1–AB3 and both class sweeps pass on private storefront `951cc688`, admin `7bb04da6` and booster `560127d0`. The sweeps covered 407 routes (admin 268, booster 29, customer 110) with 1,822 toggles opened. Hits before → after: admin unstyled amounts 262 → 0, non-money in champagne 80 → 0, snake keys 6 → 0, orphan "·" 10 → 0, raw status 65 → 5; booster raw status 18 → 6; storefront unstyled amounts 161 → 0, raw status 6 → 0. The remaining hits were checked by hand as authored copy, titles or IDs. There were about 30 extra fixes. `networkLabel` displays "bsc" as "BNB Smart Chain (BEP20)" without changing data. 415 files / 3,124 tests pass. B is cleared to write build 25 and run all of §4.

- 25 Nov 17:12 Tehran: B reported build 25 (R22-B.md): §4 all exit 0 first run (415 files / 3,124 tests), AB1–AB3 20/20 cells, sweeps admin money 264→0, hot 80→0, keys 6→0, orphan "·" 10→0, status 65→5; booster status 18→6; storefront money 160→0, status 6→0; money values unchanged across 1,628 pages; dialogs still. Coordinator restarted 8100/8101 and 5301–5304 on build 25 (storefront/moments 951cc688, admin 7bb04da6, booster 560127d0; root CSS unchanged) and verified. Round 22 sent to A and the five reviewers (`round-brief-22.md`).
- 25 Nov round 22, early report from threejs (P3): the "Recent balance activity" rows on /account/wallet and /booster/wallet show amounts in body white (customer 0/11, booster 0/15 champagne, all widths), while the receipt dialog and admin wallet activity use champagne. Source wallet/activity.tsx:273–286 (`wallet-row-amounts`). Queued as AC1 for round-22 fixes; B not yet engaged, as the round is still open.
- 25 Nov round 22: design-taste-frontend independently confirmed AC1 (same rows, same source, P3) and reported that AB1, AB2 and AB3's withdrawal and top-up rows pass.
- 25 Nov round 22: design-taste-frontend reported AC2 (P3): the lines of the quote price breakdown ("Rank climb: USD 36.00", "Buyer fee (5%): USD 13.50") are body white with proportional numerals, on the customer order price disclosure and the admin Quote/History sections. Source orders/parts.tsx:118–125; the admin original breakdown already uses .money. Not findings, kept as notes: "Customer withdrawals · processing" is authored wording, and "Paid USD 36.00" in success jade is the success status.
- Round 22 · A (25 Nov): build 25 — moments 6/6 on 5304, coins/shaders/lifecycle PASS, money 30/30 + 30/30, receipts 24/24, X6 10/10, Y1 60/60. AGREE. See handoffs.md.
- 25 Nov round 22: design-taste-frontend reported AC3 (P3): the amounts in /admin/discounts?tab=requests (the "Buyer price" column and the seller net cells, 10 per width at 1440) are body white. They use `.account-money`, which only sets nowrap (ui/price.css:183); the record view's champagne comes from container rules. Source discounts/seller-requests.tsx:71–74 and about :410. taste reports nothing else beyond AC1–AC3; the remaining hits are running text, fixture strings, authored copy or checker artefacts.
- 25 Nov round 22: unslop asked for a ~5-minute GPU window for coin and moment timing; pause requests were sent to all sessions.
- 25 Nov round 22: A paused (no servers, probes or browsers running). A's round-22 verdict, AGREE, is in handoffs.md.
- 25 Nov round 22: impeccable paused (its sweep stopped at the admin-orders step).
- 25 Nov round 22: B paused (only its idle previews 5401–5403 are up).
- 25 Nov round 22: threejs paused (its sweep and class lanes finished at 17:28:10).
- 25 Nov round 22: design-taste-frontend paused. Verdict in review-round-22.md: OBJECT on AC1, AC2 and AC3 (P3, D1). Still running: focus/sweep22.mjs (ui-ux-pro-max) and the scratchpad sweep22.mjs from session 62a0f715.
- 25 Nov round 22: unslop paused.
- 25 Nov round 22: ui-ux-pro-max paused; verdict AGREE. All seven sessions confirmed, no review processes or headless Chrome running. GPU window opened for unslop at 18:51:58.
- 25 Nov round 22: unslop's coin and moment timing ran alone 18:52:09–18:55:00, all pass. Window closed at 18:55; all sessions told.
- 25 Nov round 22: impeccable interim. AB1–AB3 pass at four widths. Confirms AC1 (also on the admin person wallets), AC2 and AC3. New items:
  - AC2 widened: the booster order line "USD 24.00 agreed net for this assignment share" is white.
  - AC4 (P3): the admin branch of resale/offers.tsx:494 renders a raw state (`Offer: ${offer.state}`, e.g. "Offer: draft"); B's §7 item 4 missed it.
  Not findings: /admin/orders line-start "·" at 390 (0 real), "Mythic account · draft" (fixture title), "Customer withdrawals · processing" (authored copy), the jade ✓ (stepper done mark).
- 25 Nov round 22: threejs independently confirmed AC2 (14 customer orders plus the admin quote and history sections) and AC1's admin person-wallet scope (wallet/person.tsx uses WalletActivity). Not judged: "12500 USD" (mock decimal string), "Customer withdrawals · processing" (authored), the "5eed22e9… · Standard" probe artefact. Note only: the catalog-authored service name "25-star climb · account play" wraps to a line-start "·" at 1024 in /admin/orders/3cd72184 overview.
- 25 Nov round 22: impeccable, admin order-section sweep (192 cells, 0 errors).
  - AC4 widened: resale/delivery.tsx:309 renders a raw `Transfer: ${row.state}` for admin ("Transfer: standard" on /admin/orders/2beb26da…).
  - AC5 (P3): payments/cases.css:175 colours the done-status text of the case checklist with `--action` ("Paid USD 36.00", "Done") on 4 order sections. design-taste had read this as the success status. Coordinator ruling: DESIGN.md's Done status is `--success` with a check icon and word, not `--action` text, and the amount follows D1, so it is a fix.
  - "Paid USD … from their wallet" and "Made up of USD … cash." are running sentences and stay neutral.
- 25 Nov round 22: unslop AGREE (review-round-22.md). Its N1–N3 (P3, not blocking) are AC2, AC1 and AC4. Tally: A, ui-ux-pro-max and unslop AGREE; design-taste-frontend OBJECT on AC1–AC3; impeccable and threejs still running (threejs Y1/Y2 in progress, a GPU window request to follow).
- 25 Nov round 22: threejs Y1 (75 opens, 0 moves) and Y2 (0 on all 40) pass; it asked for a ~10-minute GPU window. Pause requests sent to all sessions at 19:13.
- 25 Nov round 22: all six other sessions confirmed paused; no review processes or headless Chrome running. GPU window opened for threejs at 19:13:40.
- 25 Nov round 22: threejs GPU batch ran alone 19:13:45–19:22:02, all 14 steps exited 0. Window closed at 19:22; all sessions told.
- 25 Nov round 22: threejs OBJECT on AC1 and AC2 (P3). Everything else passes on build 25: AB1–AB3, the receipt (24 opens, 0 moves), the 3,012-visit sweep (0 flags), Y1, Y2 and every GPU, motion and money check. Waiting only for impeccable.
- 25 Nov round 22: coordinator drafted round-22-fixes.md (AC1–AC5 plus a widened money sweep). It goes to B once impeccable's verdict is in.
- 25 Nov round 22 closed: A, impeccable, ui-ux-pro-max and unslop AGREE; design-taste-frontend OBJECT on AC1–AC3 and threejs OBJECT on AC1–AC2 (all P3). round-22-fixes.md (AC1–AC5 plus the widened money sweep) sent to B for build 26.
- 26 Nov: B stopped on a network error (ENOTFOUND) after its build-25 before-sweep finished. Coordinator checked that all servers are up and told B to resume the round-22 fixes.
- 26 Nov: on the owner's request, added a sixth reviewer, an award-winning creative web designer and art director (art-director, local_0cf10d2e-749d-4f87-8cb2-9f20575d56e1). No installed skill by that name exists, so the role is set in its brief. Its first review covers the complete website on build 25 (art-director/review-round-22.md); from round 23 on, it joins the AGREE count.
- 26 Nov: B proved round-22 fixes on private builds (storefront 6f16cea4, admin df2453aa, booster 1f5fafa8): AC 68/68; widened sweep admin 294→0, booster 96→0, storefront 144→0, requests tab 28→0; money values unchanged; Vitest 415/3,124. Coordinator accepted B's three decisions (neutral AC5 icon per R-004; status-line 'Paid USD …' amount styled; buttons keep action colour). Art director paused for the build swap; B cleared to write build 26.
- 26 Nov 01:10 Tehran: B wrote build 26 (storefront/moments 6f16cea4, admin df2453aa, booster 1f5fafa8; root CSS names unchanged). Coordinator restarted 8100/8101 and 5301–5304 on build 26 and verified. The art director was told to resume on build 26 (art-director/review-round-23.md). B is running §4 on 5401–5403.
- 26 Nov: on the owner's request, added a seventh reviewer using the design-pro skill (design-pro, local_00fc338f-6f4b-47de-b976-a3adecbf4f6c). Its first full-site review runs on build 26 (design-pro/review-round-23.md), with no timing until it gets a GPU window.
- 26 Nov: the art director's first review was written on build 25 (art-director/review-round-22.md; the pause and resume messages reached it late). Verdict OBJECT on F-01 (P2). The payment breakdown `.order-pay-prices` grid (payments/checkout.tsx:182, checkout.css:63) reads "USD 270.00 Buyer fee (5%)" across its two columns. The coordinator reproduced it on build 26 at 886 px (/orders/fa29eecc…0011/payment). Also noted: P2 F-02–F-08 and P3 F-09–F-15 (not blocking); proposals P-1, P-2 and P-6 (no owner decision) and P-3, P-4 and P-5 (owner decisions). Its claim that there is no 3D story matches owner-decisions.md (story removed). Not covered: checkout, admin and booster at 1024/768, devices and AT. F-01 is carried into round 23 as AD1.
- 26 Nov: the art director resumed on build 26 (manifests confirmed; no browser work during the swap). Told to continue with art-director/review-round-23.md, re-check F-01 and cover its round-22 gaps.
- 26 Nov: owner adopted all six art-director proposals (P-3 rank-up moment, P-4 one homepage portal, P-5 hub art banner, P-1 ladder hero, P-2 typographic tiles, P-6 section rhythm), recorded in owner-decisions.md. Next: the art director writes an implementation spec, then A and B build it (build 27).
- 26 Nov: design-pro's first review (design-pro/review-round-23.md, build 26), OBJECT on two items:
  - DP1 (P2): every fixed-package page shows "Selections changed. Check again…" on a fresh load. The prefill calls setChanged(true) in catalog/dynamic-form.tsx:908.
  - DP2 (P3): the "In progress" and "Completed" status chips are jade (orders/order-workspace.css:460–464), and the "New" badge is jade-filled. Jade must not be a status colour.
  Notes: F3, the jade tab pill (same as art director F-02); F4/F5, configurator layout; F6, admin tiles truncate (same as art director F-08); F7, shop list and detail mismatch (covered by adopted P-2); F8, copy.
  Fixture artefact: the wallet-funding expires_at is iso(-0.25) in env/mock-api/private.mjs:362, so "This wallet check expired" shows on every payment step.
  Proposals: P-1, DESIGN.md is out of date (it still specifies the retired story) and should be rewritten to the shipped system before hand-off; P-2, hide the hero service links at ≥1024 (owner decision, D4); P-3, asset 3 in the hub header (already covered by the adopted P-5).
- 26 Nov: owner decided on design-pro's proposals: rewrite DESIGN.md to the shipped system after build 27 is agreed; keep the hero service links.
- 26 Nov: the art director's round 23 (build 26) is OBJECT on F-01 (AD1, P2), unchanged. F-02–F-08 persist; F-07 also happens at 768. New: F-16 (P3), count badges cover their icons on the collapsed admin rail at 768. Its round-22 gaps are covered. The proposals-spec request has been sent (queued).
- 26 Nov: the art director delivered art-director/proposals-spec.md (P-1 to P-6 and AD1). Builders: A for P-3 and the P-1 medallions, B for the rest; order P-6, P-2, P-5, P-1+P-4, P-3. Owner questions: whether asset 3's approval covers the emblem-free plate (Krea job 4a4b3695) for P-4, and that P-2 narrows asset 2's use. Possible D10 decision if 160 px coin faces exceed 60 KB or the first view exceeds 130 KB (A to measure). D5 stands for news with covers.
- 26 Nov: owner approved asset 3b (emblem-free plate) and P-2's narrowing of asset 2. The export request went to the existing Krea session local_461c66f4 ('Krea.ai integration with Claude').
- 26 Nov: coordinator wrote implementation/round-23-fixes.md, the build 27 scope: AD1, DP1, DP2, P-1 to P-6 per proposals-spec.md, F-02/F-03/F-04/F-05/F-07/F-08/F-16, small P3s and the fixture expiry. The five original reviewers skip a separate round 23; build 27 goes to all seven in round 24.
- 26 Nov: the Krea session exported asset 3b (emblem-free plate from job 4a4b3695…): masters/mlbb-plate-master.png (2752×1536), mlbb-plate-1536.png, and web/mlbb-plate-{960,480}.{avif,webp} (960 AVIF 122,151 B, WebP 114,576 B; 480 AVIF 56,604 B, WebP 63,926 B) in docs/brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/. Coordinator verified the files exist. Open: the Krea commercial-use plan check for asset 3; HANDOVER.md not updated.
- 26 Nov: A's D10 measurement: 320 px faces (face-320-v2-<family>.webp) are 13.4–21.4 KB each (limit 60), and the first view is at most 2 faces, ≤ 42.7 KB (limit 130). Within budget, so no owner decision. Per-family files (an all-in-one sheet would be 160 KB). A asked for a ~10-minute GPU window for its P-3/P-1 probe on private ports; pause requests sent to all.
- 26 Nov: B finished R23-B.md; build 26 is fully qualified (§4 all exit 0, regressions pass, AC 68/68, widened sweep 0). The money-diff exit 1 is a check artefact (the regex crosses a line break into timestamps after the 8100 restart); real amounts are unchanged. Build 27 in source: DP1, DP2, AD1, F-02/03/05/07/08/16 and the fixture expiry done; P-6, P-2, P-5 (21:9 banner, AVIF 134/66 KB, WebP 150/82 KB), the P-1 pair and the P-3 static block in; the P-4 slot is waiting for 3b (already sent). Still to do: F-04, P3s, private builds and acceptance.
- 26 Nov: all eight other sessions confirmed paused (B stopped its build-27 probe partway; partial output kept as b27-accept.jsonl). No review processes or headless Chrome running. GPU window opened for A at 02:38:19.
- 26 Nov: A's GPU window closed at 02:42:55. P-3/P-1 probe 7/7 on private build 6fbd4015 (NOT a pass: it missed the P-3 canvas-size bug; see the correction below). Rank-up turn 338 ms (limit 360), still at 650 ms, one flag; reload plays nothing; reduced motion, 768 and 390 show the 2D emblem with no face downloads. P-1: 2 canvases in the hero pair at ≥1024, goal turn 344–350 ms. Failed runs 1–3 kept in R23-A (probe-side errors, no product change). Not yet run: the scene money, lifecycle and boundary checks (they need full builds; part of B's §4).
- 26 Nov: A corrected its 7/7. The run-4 screenshot showed the P-3 canvas drawing at ~320 px instead of 144 and covering the rank text (medallion.css set the size to auto). Fixed with an explicit size; geometry checks added to the probe; private build ab120dbb. Run 4 is kept, marked as missing this bug. A asked for a ~3-minute rerun window. The seven reviewers were told at the last close to stay idle until round 24; pause requested from B.
- 26 Nov: B paused; no processes running. GPU window opened for A's rerun at 02:46:49.
- 26 Nov: A's rerun window closed at 02:50:51. Run 5 (ab120dbb) failed P-3 geometry (canvas 140 vs 144, measured inside the 2 px ring); kept. Run 6 (80f159bb) passes 7/7 with geometry checks: the P-3 canvas lies exactly over the emblem, turn 338 ms, still by 650 ms; the P-1 coins sit exactly over their boxes at 1440/1024 with B's portal. Coordinator viewed p3-1440-first.png and p1-1440.png. Note to B: the goal pair's 'Mythic' label sits over the portal art; check contrast.
- 26 Nov: A's build-27 report is in (R23-A.md; handoffs 'Build 27 · A'). P-3, P-1 and D10 done; run 6 7/7; typecheck, lint and 474 Vitest tests pass; B approved A's lines in its files. Not covered: scene money, lifecycle, boundary and shader checks (B's §4), timing at 1024, the fill delay below Full tier, other browsers and devices. A's note for round 24: each coin's dark plate shows as a disc over the portal art. A's servers are stopped.
- 26 Nov: B's private build-27 boundary run failed on the old 'medallions ship no file of their own' rule, because of the 320 px faces. A updated check-scene-budget.mjs: only face-320-v2-<family>.webp is allowed, and the D10 caps (60 KB each, 600 KB total, two largest ≤ 130 KB) are now enforced. Coordinator checked the diff: the existing scene budget numbers (150 K runtime, 130 K Three.js, 25 K, 35/60 K posters and layers) are unchanged. The new caps encode D10, so no budget was loosened. A's scratch build passes at 182,918 B total and 42,672 B for the two largest.
- 26 Nov: B proved build 27 on private builds (storefront a6eb4217, admin bbed0ea0, booster c9762198): typecheck, lint, format 0; Vitest 415/3,137; test:server, home and experience budgets 0; scene budget --boundary 0 (runtime 129,145, Three.js 128,173), lifecycle 0, money 0; acceptance 132/132 at four widths; 81 screenshots; 'Mythic' label on a dark backing, contrast ≥ 12.38:1; shared CSS 8,707 of the 9,216 B D7 cap. Not done: F-04's ladder object (still From/To rows), P-1 stroke redraw, P-4 no-climb variant; F-12 waits on an owner call (R-049/D16); F-11 and design-pro F4/F5/F8 left as notes. B cleared to write build 27.
- 26 Nov: owner decided F-12: no soft-hyphen split of rank names; 'Grandmaster' whole on one line, smaller where needed (amends R-049/D16). Queued for B after round 24 starts, or folded into build 28.
- 26 Nov 07:56: coordinator restarted 8100/8101 (fixture expiry fix) and 5301–5304 on build 27 (storefront/moments a6eb4217, admin bbed0ea0, booster c9762198; new root CSS names) and verified. B is running §4 on 5401–5403. Round 24 sent to the seven reviewers and A (round-brief-24.md).
- 26 Nov: A asked for a ~5-minute GPU window (R24-A/run.sh: order moments on 5304, P-3/P-1 probe, check-scene-money; read-only). Pause requests sent to B and the seven reviewers at 07:58.
- 26 Nov round 24: impeccable AE1 (P2). The P-4 portal plate (mlbb-plate-960.avif, 122,151 B) downloads at 390 and 768, where the portal is display:none; home/portal.tsx renders an eager <img> at every width. Fix: gate it to ≥1024 (media source or lazy). Acceptance: no /artwork/portal/ request at 390 or 768.
- 26 Nov round 24: threejs independently confirmed AE1 (P3 in its grading, perf), also with Save-Data on.
- 26 Nov round 24: threejs AE2 (P3), F-16 incomplete: on the collapsed admin rail at 768, a two-digit count ('12' on Discounts) wraps out of its 20×16 .admin-rail-count pill. Fix: nowrap plus min-inline-size and padding (or 9+). Note: the five identical 'Processing · customer withdrawals' tiles are fixture rows, not a label bug.
- 26 Nov round 24: art director AE3 (P2). On /games/mobile-legends/news the P-2 plates for coverless news sit inside the D5 overlay frame (news/news-card.tsx:77): the headline prints twice, copy has no inline padding, the lead card is an empty ~730×550 plate at ≥1024, and the second card stretches to a black void. Fix: coverless cards use the plain tile (plate then copy), the headline appears once, no lead span (or a 4:3 plate), grid aligned to start.
- 26 Nov round 24: design-taste AE4 (P3, F-04 incomplete): at 390 and 768 on package pages, the fixed .package-action-bar jade 'Continue' shows while the form's 'Review order' is in view (two primaries); desktop passes. Fix: mark the bar covered while the form submit row is in view, or make its Continue secondary. Passes so far: AC1–AC5, AD1, DP1, DP2, F-02, F-03, F-05, F-16, P-1 statics, P-4, P-5, P-6, the P-3 static block.
- 26 Nov round 24: design-taste reported three more P3s. Coordinator ruling: all three go into build 28 as required fixes.
  - AE5: a line-start '·' in account tile titles at 1440, new from P-2's narrower tiles; use shared separator handling or a no-break space before ' ·'.
  - AE6: order timeline status entries have a jade left rule (order-workspace.css:566).
  - AE7: the 'Shown' chip on /admin/wanted-accounts has a jade border (wanted-admin.css:101).
  AE6 and AE7 are in DP2's jade-as-status class, so B also sweeps every `--action`/`--action-*` use on non-interactive state elements.
- 26 Nov round 24: art director OBJECT on G-01 (= AE3, P2) only (art-director/review-round-24.md); no processes running, counted as paused.
  - Same as logged items: G-03 = AE1, G-04 = AE2.
  - New P3s, added to build 28: AE8 (G-02), featured offers repeat their title in the plate; AE9 (G-05), boosting packages place 4 items in 3 columns at 1440 (use the spec's auto-fit grid).
  - Coordinator rulings:
    - G-07 (package first screen has no primary) is a note, not a fix: one primary per screen stays 'Review order', consistent with AE4 and F-04.
    - G-06 ('Mythic ★0' on the rank-up) is a note: it is the accurate rank-and-star value from data, the same form used elsewhere; the owner can change it later.
- 26 Nov round 24: impeccable confirms AE2 (grading it P2) with the acceptance: a '12' and a '99+' badge render on one line inside the pill at 768. F-07 and F-08 pass.
- 26 Nov round 24: design-taste asked for a ~15-minute GPU window (P-3/P-1 motion on 5304); queued right after A's window, and asked to pause its cold-load lane now. Still running: unslop (sweep24), impeccable (admin sweep), ui-ux-pro-max (focus/sweep24).
- 26 Nov round 24: unslop asked for a ~6-minute GPU window; queued third (A, then design-taste, then unslop), and asked to pause its sweep now.
- 26 Nov round 24: impeccable independently confirmed AE3 (P2) and added that it also shows in an article's 'More news'. Acceptance: at four widths the headline appears once, the copy inset matches the shop and account tiles, and no card has an empty band taller than its copy.
- 26 Nov round 24: design-pro OBJECT on three P2s (design-pro/review-round-24.md); its 342-page money, jade and motion sweep had 0 hits.
  - Duplicates: DP3 = AE3, DP6 = AE2, DP7 = AE9. Coordinator ruling on DP7: the owner-adopted P-2 auto-fit plate grid supersedes R-040's 3 columns for plate tiles.
  - AE10 (P2, DP4): the shop at 390. The flag/globe marker covers the numeral on 275, 514, 1412 and 2195, pass names clip, and the grid is 2 columns where P-2 says 1. Fix: one column at 390.
  - AE11 (P2, DP5): the rank-up at 1024×768 (5304 f188c5f3…/progress). The coin mounts on the Legend face beside 'Mythic ★0' and stays until scroll; the fill target isn't fully in view, so no flag is written and every reload repeats. 1280–1440 are fine. Fix: start when the emblem block is in view, or show the 2D goal emblem until it starts. For A, with B.
  - Fixture note: the overview fixture sends withdrawal states the backend never sends, which is why all five tiles read 'Processing'. A fixture issue only.
- 26 Nov round 24: ui-ux-pro-max paused (SIGSTOP) and asked for a ~10-minute GPU window; queued fourth (A, design-taste, unslop, ui-ux-pro-max).
- 26 Nov round 24: impeccable asked for an ~8-minute GPU window after its CPU pass (~09:05). It was asked to pause now instead and is queued fifth (A, design-taste, unslop, ui-ux-pro-max, impeccable). Its interim Part 1: AC1–AC5, AD1, DP1, DP2, F-02–F-05, F-07, F-08, P-1 (non-timing), P-3 (static), P-5 and P-6 pass; AE1, AE2 and AE3 fail (P2).
- 26 Nov round 24: impeccable paused (CPU pass done 08:49). All sessions paused, the remaining runs SIGSTOPped, one idle browser at 0% CPU. GPU window opened for A at 08:53:13.
- 26 Nov round 24: A's window closed at 09:00:47. Identity, the P-3/P-1 probe and money on 5301/5304 all exit 0; the moments run on 5304 exited 1 (A is investigating). Design-taste's window is next.
- 26 Nov round 24: A's moments exit 1 came from a probe rule left over from build 25 ('no canvas on an order page'). P-3's rank-up coin is now an allowed canvas. Five of six cases passed; completed/default stopped early. Probe fixed (a canvas only inside .rank-up-coin for completed/default); run1 kept as the failure. A's ~2-minute moments-only window is queued sixth.
- 26 Nov round 24: design-taste window from 09:01; it reported 09:12 as the end, but the machine clock read 09:04 when the window closed. P-3 at 1440×900: turn 351 ms, still by 650 ms, no replay on reload; stills and P-1 pass. Its 'AE8' independently confirms AE11 (the rank-up coin rests on the From face at 1024×768 and turns off-screen; the seen mark is tied to the From/To rows). Fix: tie the turn and the seen mark to the .rank-up block being in view. Unslop's window opened next.
- 26 Nov round 24: unslop's window ended 09:08; coins, rank-up and both moments pass. ui-ux-pro-max's window opened next.
- 26 Nov round 24: ui-ux-pro-max's window ended 09:15. Impeccable's window opened next.
- 26 Nov round 24: impeccable's window 09:16–09:21. A's moments-only rerun window opened next.
- 26 Nov round 24: impeccable OBJECT on AE1, AE2 and AE3 (P2). Everything else passes: A's probe 7/7 on its origins (rank-up 337 ms) and the motion regression 28/28; 840 sweep cells and 128/128 booster views are clean. Its own P3 labels map to the coordinator's:
  - impeccable 'AE7' = AE11 (rank-up at 1024×768);
  - impeccable 'AE4' = AE9 (orphans, 3-column caps for boosting and news);
  - impeccable 'AE6' = AE5 (line-start '·' in listing titles, also at 1024).
  - New AE12 (P3, impeccable 'AE5'): the service pages have no P-6 sunken band.
- 26 Nov round 24: A's moments rerun passed 6/6 on 5304 (exit 0) at 09:21:50. All GPU windows done; 'window closed' sent to everyone at 09:22.
- 26 Nov round 24: A AGREE on build 27 (R24-A/review-round-24.md): P-3 at 1440 and P-1 pass, moments 6/6, money 42 sequences with 0 changed frames. It did not time the rank-up at 1024; that case is AE11, raised by three reviewers.
- 26 Nov: A's proposed AE11 fix was approved: key the rank-up 'seen' on the .rank-up block, not the fill rows. Added acceptance: the off-screen fill shows its final state on scroll with no late replay, and the flag is written once. The shared moment-slot.tsx change is to be agreed with B.
- 26 Nov: B is running the non-GPU §4 steps on build 27; its GPU steps (lifecycle, money, measure-scenes) are held for a quiet window after the remaining round-24 verdicts.
- 26 Nov: A and B agreed the AE11 change: seenTargets only, so a completed card with a coin targets .rank-up (wholeSeen). The ladder's own first-view is off on the order record, and the fill is CSS keyed on data-moment-seen with fill-mode both, so nothing replays. Proof: a Vitest case at 1024×768 and a GPU run on A's private build.
- 26 Nov round 24: unslop drafted OBJECT (closing sweep numbers pending) on N1 = AE10 (shop numerals vs markers at 390), N2 = AE3 (news) and N3 = AE1 (portal bytes), all P2, plus P3s N4 = AE2 and N5 = AE9. DP2 passes. No new items. ui-ux-pro-max is ~50 minutes from its verdict; its moments exit 1 is a known runner gap (receipt links in closed disclosures), to be redone by hand. threejs and design-taste are still running.
- 26 Nov: coordinator drafted round-24-fixes.md (build 28: AE1–AE12 plus F-12), pending the threejs, design-taste and ui-ux-pro-max verdicts.
- 26 Nov round 24: unslop final OBJECT on N1=AE10, N2=AE3 and N3=AE1 (P2), with N4=AE2 and N5=AE9 (P3). Its 528-load sweep, Y1 108/108, Y2, states and keyboard pass; GPU timing passes.
- 26 Nov round 24: threejs asked for a ~8-minute GPU window (P-3 and P-1 timing). Pause requests sent to B, design-taste and ui-ux-pro-max (the others are idle). B's held GPU steps are queued right after.
- 26 Nov round 24: B and design-taste paused; ui-ux-pro-max's runner was in SIGSTOP; nothing else running. GPU window opened for threejs at 09:39:45.
- 26 Nov round 24: threejs's window ended 09:52:50; its shaders, lifecycle, both money checks, coin turns, moments and ineligible case all exit 0. B's GPU window (lifecycle, money, measure-scenes) opened next; design-taste and ui-ux-pro-max stay paused.
- 26 Nov round 24: threejs independently found AE11 and added that 1366×768 laptops are also affected (added to AE11's acceptance). Its 1440 reload re-check is queued after B's GPU window, if it still wants it.
- 26 Nov round 24: threejs dropped its queued window and records AE11 as a confirmed P2 from layout evidence (12 first views). At 390 there is no coin, so the fill waiting for the rail is expected there; AE11 targets coin cards only.
- 26 Nov round 24: threejs OBJECT on AE11 (P2), AE1 (P3) and AE2 (P3); everything else on build 27 passes. Tally: A AGREE; impeccable, art director, design-pro, unslop and threejs OBJECT; design-taste and ui-ux-pro-max pending. B: scene money passed, measure-scenes running. Owner asked for a preview; six reviewer screenshots of build 27 were shared, and a live preview will be offered after B's GPU window.
- 26 Nov round 24: B's GPU steps on build 27 (liveness, lifecycle, money, measure-scenes desktop/retina/phone, liveness) all exit 0. Window closed; design-taste and ui-ux-pro-max released.
- 26 Nov round 24: B's §4 found AE13 (P2): the P-5 hub banner raised the phone hub's cold-cache LCP from 5,468 to 15,520 ms (warm 732→1,272 ms). Added to round-24-fixes: serve only the 960 banner below 1024. ui-ux-pro-max's draft leans OBJECT, using its own labels (its 'AE2' = AE1 portal, its 'AE3' = AE10 shop numerals, its 'AE1' = AE2 badge).
- 26 Nov round 24: design-taste OBJECT on AE4 (F-04), AE5, AE6, AE7 and AE11. Pass: AC1–AC5, AD1, DP1, DP2, F-02/03/05/07/08, P-1/2/4/5/6 and P-3 at 1440 (351 ms). Closing pass clean (400 cold loads ≤ 0.01, Y1 and Y2 at 0, 0 line-start dots at 390, admin and booster sweeps 0 failures). Tally: A AGREE; impeccable, art director, design-pro, unslop, threejs and design-taste OBJECT; ui-ux-pro-max pending.
- 26 Nov round 24: six of seven verdicts in (all objections already listed). round-24-fixes.md finalized (AE1–AE13 plus F-12) and sent to B and A for build 28; ui-ux-pro-max additions to be appended.
- 26 Nov: A's AE11 is in source (moment-slot.tsx seenTargets; new Vitest case; 32 files / 465 tests, typecheck, ESLint and Prettier pass); private build 3a4fdfa5 on 5450/5453. A asked for a ~3-minute GPU window; pause requests sent to B and ui-ux-pro-max.
- 26 Nov: B reports build-28 fixes in source (AE1–AE10, AE12, AE13 and F-12, plus A's AE11) and private build 28 serving on 5431–5433; non-GPU checks running. B asked for a ~15-minute GPU window, queued after A's 3-minute one; B asked to pause now.
- 26 Nov: B and ui-ux-pro-max paused; nothing running. GPU window opened for A's AE11 probe at 11:39:21.
- 26 Nov: A's window closed 11:41:47. P-3/P-1 regression 7/7 on A's private build. AE11 probe run 1 crashed on a probe selector (waited on the hidden .rank-ladder-rail at 1024) before any verdict; its 1024×768 screenshot shows the coin turned to Mythic in view at scroll 0. Run 1 kept as the failure; A's rerun is queued after B's GPU window. B's GPU window opened next.
- 26 Nov: B's build-28 GPU steps on 5431 all exit 0 (liveness, lifecycle, scene money, measure-scenes desktop/retina/phone). AE1 is verified: phone home transfer 668,417 → 546,311 B, with no plate request. AE13 is NOT yet fixed: phone hub cold LCP 14,840 ms (build 26 5,468; build 27 15,520), warm 1,276 (732); the 960 banner still arrives last and is the LCP element. B is working on a smaller phone banner in source. A's AE11 rerun window opened next.
- 26 Nov: A's window closed 12:06:18. AE11 run 2: 4/5 — 1366×768, 1280×800, 1440×900 and reduced motion at 1024 pass; 1024×768 FAILS for real (seen never fires until scroll; seenTargets runs before the coin marks its box, so it still targets the rail). A will switch the target when data-medallion appears and add a late-mount unit test; its next ~3-minute window comes when ready. Window closed: B and ui-ux-pro-max released.
- 26 Nov: A found AE11's root cause: the selector '.rank-up-coin [data-medallion]' (descendant) never matched because the mark is on the box itself, so run 2's passes at 1366+ were on the old rail path. Fixed to '.rank-up-coin[data-medallion]', with the observer re-picking on a late mark or refusal; Vitest now models the real DOM (32 files / 465 pass). Private build 73b12b56. A asked for a ~3-minute window; pause requests sent to B and ui-ux-pro-max.
- 26 Nov: B wrote R24-B.md; build 27 §4 complete, all steps exit 0 (Vitest 415/3,137; AA, Z, Y and W1 regressions pass; y1b 14 runs / 209 cells 0 moved; AC 68/68, b27 125/125; contrast ≥ 12.38:1). The money diff's 21 missing pairs were a pause artefact; a rerun of 48 pairs (193 amounts) matches build 26. Build-28 private checks still running.
- 26 Nov: B paused; AE13 ready to measure (cause: the banner queued behind ~100 CSS/modulepreload requests over HTTP/1.1, starting at 13.3 s; fix: a media-scoped high-priority preload, a 640 w AVIF for phones (35 KB) and a lazy rank-emblem sheet; probe LCP ~5.8 s against a 6,015 ms limit). GPU window opened for A at 12:22; B's ~12-minute window is next.
- 26 Nov: A's window closed 12:23:57. AE11 run 3 on 73b12b56 passes 5/5: at 1024×768 the coin turns in view at scroll 0 (352 ms), one flag, rows at their final clip on scroll and reload with no new fill; 1366, 1280 and 1440 pass (339–340 ms); reduced motion and reloads pass. P-3/P-1 regression 7/7. Runs 1–2 kept as failures. B's GPU window opened next.
- 26 Nov: B's GPU window on build 28 (storefront def2398e, with A's final moment-slot.tsx): liveness, lifecycle, scene money and measure all exit 0. AE13: phone hub cold LCP 5,828 ms (limit 6,015) passes; warm 1,192 ms (limit 805) fails because /artwork/ revalidates each view. Approved fix: import the banner through Vite as content-hashed immutable /assets/ (MEDIA211 pattern; same image, no server change); another ~6-minute measure window to follow. Phone home 3,560 ms / 546,891 B. Window closed; ui-ux-pro-max released.
- 26 Nov: B built the AE13 hashed banner (files moved from public/artwork/game-banners to app/catalog/banners; the build emits /assets/mlbb-banner-*-<hash>; 138 related tests pass). B is ready for a ~6-minute window; pause requested from ui-ux-pro-max.
- 26 Nov: ui-ux-pro-max paused; 'gpu go' sent to B for the AE13 measure at 12:48.
- 26 Nov: AE13 passes on private build 28 with the hashed banner: phone hub cold 5,820 ms (limit 6,015), warm 748 ms (limit 805); other phone routes within ±10% (custom 6,012 vs a 6,204 limit); desktop and retina unchanged; CLS ≤ 0.004; liveness 0. Vitest caught B's jade sweep putting --success on three done-marks (R-004); now neutral (CSS only). B will rebuild private 28 and rerun the non-GPU checks; scene lifecycle and money rerun in the final §4 on build 28. Window closed; ui-ux-pro-max released.
- 26 Nov: B's build-28 private proof (R24-B-build28.md): typecheck, lint, format 0; Vitest 416/3,140; test:server and budgets 0; b28-accept 69/69 motion on and 69/69 reduced at four widths (AE1–AE10, AE12, AE13, F-12); AC 68/68; contrast ≥ 12.38:1; b27 regression 113/125 (the 12 are the old P-6 rule AE12 replaces); AE1 network log clean; AE13 passes; AE7 runtime hits 58 → 0. Note: ~64 px of canvas between the sunken band and the footer on one-band service pages. Writing frontend/build is held until ui-ux-pro-max finishes on build 27 (the review servers would otherwise serve missing assets).
- 26 Nov: ui-ux-pro-max closed its round-24 runs (Y2–Y9 and X13 re-checks move to round 25); nothing is running against 5301–5304. B cleared to write build 28.
- 26 Nov 13:19: B wrote build 28 (storefront/moments c3375c88, admin 48ca3fbf, booster d84aac8b; root CSS C75z7t-n, BcWdNxpA, DuDLCrvI). Coordinator restarted 8100/8101 and 5301–5304 on it and verified. B started §4 on 5401–5403.
- 26 Nov: ui-ux-pro-max round 24 OBJECT on AE1, AE3, AE10 and AE11 (using shared IDs). Round 24 closed: A AGREE; impeccable, threejs, design-taste, unslop, ui-ux-pro-max, art director and design-pro OBJECT, all on items fixed in build 28.
- 26 Nov 13:20: round 25 sent to the seven reviewers and A (round-brief-25.md).
- 26 Nov: B started §4 on build 28 (5401–5403); its ~15 minutes of scene steps are split out and wait for a GPU window, to be scheduled with the reviewers' window requests.
- 26 Nov 13:22: A asked for a ~7-minute GPU window (AE11, P-3/P-1, moments, money on the shared servers). To cut pause churn, round-25 GPU windows are batched into one block from ~13:40 (A, then B's scene steps, then any reviewer who asks by 13:38); all sessions notified.
- 26 Nov round 25: impeccable reports AE2 still FAILS on build 28 (P2): the badge no longer wraps, but nav.admin-rail-nav (overflow:auto, right edge x=56) clips the '12' pill (36–62) and an injected '99+' (36–69) reads '99'. Fix: anchor the pill to grow leftward over the icon, cap at '9+' with the full count in the accessible name, or let it escape the scroll box. AE1 and AE13 pass.
- 26 Nov round 25: design-taste asked for a ~10-minute GPU window (AE11 and P-1), queued third in the 13:40 block. Its interim passes: AE1, AE3, AE4, AE5, AE8, AE10, AE12, AE13, F-12, and AE9 at 1440 (3+1 at 1024 is normal auto-fit wrap). It reports AE2 PASS including '99+', which conflicts with impeccable's clipping evidence; the coordinator will verify.
- 26 Nov round 25: coordinator checked AE2 at 768 on 5302: '12' spans x 29–54 inside nav.admin-rail-nav (right edge 56), so it fits in this browser; an injected '99+' spans 29–62 and is clipped. AE2 still fails its '99+' acceptance. impeccable's 36–62 for '12' likely reflects a different horizontal offset; either way the fix (grow leftward or cap at 9+) is needed.
- 26 Nov round 25: ui-ux-pro-max confirms AE2 FAIL (clipping): at 768 '12' loses 6 px and a simulated '99+' loses its '+'; the collapsed rail at 1440 clips '99+' by 4 px. Interim passes: AE1, AE3, AE4, AE5, AE10, F-12. AE2 is queued as AF1 for build 29.
- 26 Nov: threejs joined the GPU block (~14 min, fourth). Block order: A 7, B 15, design-taste 10, threejs 14 (~46 min).
- 26 Nov: ui-ux-pro-max joined the GPU block (~10 min, fifth).
- 26 Nov round 25: design-taste withdrew its AE2 PASS (it had checked wrapping only) and now confirms the clipping at 768 ('12' 36–62 against the nav edge at 56; '99+' reads '99'); no clipping at 1024. Note: overflow-x: visible won't help, because overflow-y: auto computes it to auto.
- 26 Nov round 25: the art director also confirms AE2 FAIL (P2, clipped at 768).
- 26 Nov: unslop joined the GPU block (~6 min, sixth); the art director needs no GPU window. Block ≈ 62 min from ~13:40.
- 26 Nov round 25: impeccable interim on build 28. FAIL AE2. PASS AE1, AE3, AE4, AE5, AE6/AE7 (its own sweep: 350 views, 0 hits), AE8, AE9, AE10, AE12, AE13, F-12 and all build-27 passes. Note: home CLS 0.0003 at 768, also present on build 27. Joined the GPU block seventh (~6 min); asked to pause its CPU pass during the block.
- 26 Nov 13:37: GPU block called; pause requests sent to all eight other sessions. Order: A 7, B 15, design-taste 10, threejs 14, ui-ux-pro-max 10, unslop 6, impeccable 6.
- 26 Nov round 25: art director OBJECT on AE2 only (art-director/review-round-25.md); everything else passes. New P3s: AF2 (G-09) featured plates are empty one-word slabs (~800 px on phone home), reuse each item's own plate face; AF3 (G-10) 'Grandmaster' crowds its neighbours at 768 and in the phone sheet and sits ~1 px high, use one baseline and the micro size for the row; AF4, the 64 px strip under the last P-6 band, move the bottom padding inside the band. Notes N-1 and N-2. Paused (nothing running).
- 26 Nov round 25: design-pro paused (no GPU needed; interim FAIL AE2 only, the other 12 items pass). impeccable's CPU closing pass on build 28 is clean apart from known harness items (class sweep 840 cells, admin 412/412, Y1/Y2, axe 18/18); Part 1 fails only AE2. B paused: build 28 steps 02–09, identity, phone lock, seller request, contract, AA and Z pass; y1b interrupted; one Vitest timing race in shop/browse.test.tsx (test-only fix, full rerun after the block).
- 26 Nov 14:10: all sessions paused, nothing running. GPU block window 1 opened for A.
- 26 Nov: A's window ended 14:18:16; on the shared build 28, identity, moments, AE11, P-3/P-1 and money on 5301/5304 all exit 0. B's scene window opened next.
- 26 Nov round 25: A AGREE on build 28 (R25-A/review-round-25.md): AE11 5/5 on 5304 (1024×768 turn 338 ms in view at scroll 0, one flag, final clip with no replay), P-3/P-1 7/7, moments 6/6, money 42 sequences with 0 changed frames.
- 26 Nov: B's scene steps on final build 28 (5401) all exit 0. AE13 holds (phone hub cold 5,836 ms / warm 728 ms against build 26's 5,468 / 732); phone home 3,564 ms / 547,043 B; phone custom cold 6,196 ms against 5,640 (within 10%, at the edge; earlier 5,980 and 6,012, so likely noise), noted. CLS ≤ 0.004; desktop and retina LCP < 130 ms. design-taste's window opened next.
- 26 Nov: design-taste's window 14:40:50–14:41:34. AE11 passes (1024/1366/1440 each one turn of 339–351 ms at scroll 0, one flag, no replay on scroll or reload; stills correct); P-1 passes. threejs's window opened next.
- 26 Nov: threejs's window 14:42:00–14:54:18, all 14 steps exit 0. ui-ux-pro-max's window opened next.
- 26 Nov: ui-ux-pro-max's window (~6 min): AE11 passes at 1024×768, 1366×768 and 1440 (one turn ~338 ms, flag set, no replay), reduced and stills correct, P-1 passes (CLS ≤ 0.0006), moments play at four widths (exit 1 only from the known X6 receipt-row timeouts). unslop's window opened next.
- 26 Nov: unslop's window done. The threejs 'class.mjs booster 1440' it flagged (pid 88254) is SIGSTOPped at 0% CPU, i.e. threejs's pause, not running. impeccable's window opened, the last in the block.
- 26 Nov: impeccable's window 15:04:48–15:08:39. AE11 passes (1024/1366/1280, turns 336–340 ms, one flag, no replay); A's probe 7/7. motion.mjs failed one flag-timing assertion at 1024 twice, but a direct check showed the flag written by fill end, so impeccable reads it as harness sequencing (still investigating, read-only). GPU block closed; 'window closed' sent to all.
- 26 Nov round 25: impeccable OBJECT on AE2 only (impeccable/review-round-25.md); AE1, AE3–AE13, F-12 and all build-27 passes hold. motion.mjs fails are harness-caused (it scrolls .rank-ladder mid-fill, pushing .rank-up out of view, so per R-078 no flag), confirmed by flag-timing.mjs. P3 note: at 1024×768 a scroll of >275 px within the first 600 ms leaves the moment unflagged, so it replays next visit. Coordinator ruling: a note, not a fix; it follows R-078 (the flag is written only after a full in-view play).
- 26 Nov round 25: threejs AGREE (threejs/review-round-25.md); AE11 on GPU, sweep 3,012/3,012, 2,448 focus stops and money all pass. It reports AE2 PASS, which conflicts with four reviewers and the coordinator's clipping evidence (asked to recheck). Rulings on its notes:
  1. AE9 [3,1]/[3,2] at 1024 is auto-fit as specified; accepted (as the art director's N-2).
  2. The 64 px canvas strip is AF4, being fixed.
  3. The jade current/done marks of purchase-steps-number and sell-step-mark are accepted: they are the stepper's selection/progress marks, the same class as the accepted stepper ✓ and D17 progress fills.
- 26 Nov round 25: threejs rechecked AE2 for ancestor clipping and amended its verdict to OBJECT: AE2 (P2) ('12' clipped 6 px, '99+' reads '99' at 768; fine at 1024/1440). Tally: A AGREE; art director, impeccable and threejs OBJECT on AE2 only; design-taste, ui-ux-pro-max, unslop and design-pro pending.
- 26 Nov round 25: design-pro OBJECT on AE2 only (design-pro/review-round-25.md); everything else passes; 342 captures with 0 overflow, 0 stray jade, 0 unstyled money; keyboard clean. Notes: AE12's band top padding is 32 px against 48–96 at the bottom, leaving up to 211 px empty under a short news list at 1440 (folded into AF4, band padding); 'Grandmaster' 2 px from 'Master' at 768 (= AF3); the 640 banner looks soft on DPR 3 phones (note only: an accepted LCP trade-off). It finds the 64 px strip acceptable (AF4 still fixes it, per the art director).
- 26 Nov round 25: unslop OBJECT on AE2 only (U1, with acceptance: scrollWidth equals clientWidth on the rail). Everything else passes; GPU AE11 342 ms; sweep 528/528; money 1,689 amounts identical to round 24; keyboard clean. P3 notes: kind-word-only plates (= AF2), 'MasterGrandmaster' at 768 (= AF3), and the /accounts all-games page has no band (added to AF4).
- 26 Nov round 25: design-taste OBJECT on AE2 only; everything else passes (400 cold loads, max CLS 0.0088; Y1/Y2 0; no line-start '·' on 109 routes). It finds the 64 px strip acceptable. Tally: A AGREE; art director, impeccable, threejs, design-pro, unslop and design-taste OBJECT on AE2 only; ui-ux-pro-max pending.
- 26 Nov: coordinator wrote round-25-fixes.md (build 29: AF1 = AE2 badge clipping, P2; AF2 featured plates, AF3 Grandmaster spacing/baseline, AF4 P-6 band edges, all P3) and sent it to B.
- 26 Nov round 25 closed: ui-ux-pro-max OBJECT on AE2 only; everything else passes (Y1–Y9, X13, 0 jade hits on 378 route-views, order CLS 385/385 at 0). Final tally: A AGREE; all seven reviewers OBJECT on AE2 (AF1) only.
- 26 Nov: B wrote R25-B.md; build 28 §4 complete (Vitest 3,140/3,140 after a test-only race fix in shop/browse.test.tsx; all steps exit 0; y1b 14/209 0 moved; AC 68/68, b28 69/69, regressions pass, jade sweep 0; money identical to build 26; phone hub 5,836/728 ms). Build 29 (AF1–AF4) is in source on private 5431–5433; acceptance rerun after a fix to B's own ladder-width check. AF1 note: a two-digit badge now overlaps its icon by 12 px (one-digit 6 px), as the brief allows; the old F-16 overlap check is superseded.
- 26 Nov: B changed AF1 to a '9+' cap on the icon rail (counts ≥10), pill anchored left with 6 px icon overlap and an opaque fill; '9+' ends at 55.6 px inside the 56 px nav at 768 and on the collapsed 1440 rail; no sideways scroll. This is within the brief. Full build-29 report requested.
- 26 Nov: B's build-29 report (R25-B-build29.md; private storefront 8868067b, admin 7990e351, booster 1bdad96a): AF1–AF4 48/48 motion on and 48/48 reduced at four widths. AF1: counts ≥10 show '9+' on the icon rail, 0 px clipped, scrollWidth = clientWidth, aria-label keeps the full count, F-16's 6 px overlap kept. AF2 plates reuse their kind faces; AF3 one size/baseline with gaps ≥5 px; AF4 symmetric band padding, band meets the footer, /accounts banded. Vitest 417/3,141 (one test-only wait fix in reviews/pages.test.tsx); regressions b28 69/69, AC 68/68, jade 0. B cleared to write build 29.
- 26 Nov 16:17: B wrote build 29 (storefront/moments 8868067b, admin 7990e351, booster 1bdad96a; admin root CSS DK6gNX8w). Coordinator restarted 8100/8101 and 5301–5304 on it and verified. Round 26 sent to the seven reviewers and A (round-brief-26.md). B is running §4.
- 26 Nov 16:19: B started §4 on build 29. One round-26 GPU block planned from ~16:40 (B first, ~15 min, then anyone who asks by 16:38); all sessions notified.
- 26 Nov round 26: A AGREE on build 29 (R26-A/review-round-26.md). Identity matches; its scene chunks are byte-identical to build 28 except the coin chunk's import name and AF3's rank-name container query; the round-25 GPU passes stand. No GPU run needed.
- 26 Nov round 26: impeccable interim. AF1 PASS (no clipping at 768 and collapsed 1024/1440, scrollWidth = clientWidth, full accessible names, icon 18% covered), AF2 PASS (note: the featured pass shows a coins glyph where its shop tile uses a ticket), AF4 PASS. AF3 FAIL at one spot (P3, non-blocking): on the /games/mobile-legends/boosting 'Custom boost' card at 768, 'Master' and 'Grandmaster' are 3.2 px apart (other ladders 5–9.8 px).
- 26 Nov round 26: ui-ux-pro-max: AF1 PASS; AF3 FAILS in the phone rank sheet (P2). At 390 'Grandmaster' (235–317) is wider than its cell (233–302) and spills right, so the Epic selection border (the home default From) and its own border cut through the word; at 360 the gap is 0.4 px ('GrandmasterEpic'). The 768–1440 ladder is fine. Logged as AG1 (with impeccable's 3.2 px card gap at 768) for build 30. Suggested fix: content-sized sheet columns (repeat(5, auto); space-between) so each cell and its border hold the whole word.
- 26 Nov round 26: design-taste needs no GPU; interim AF1–AF4 pass, but its AF3 check measured text gaps only; asked to recheck the 390/360 sheet border crossing and the 768 card gap.
- 26 Nov round 26: design-taste withdrew its AF3 pass and confirms both AG1 spots. Cause: the sheet names stay at --fs-small (13 px); AF3's container query only resizes .rank-ladder-name; --fs-micro is also 13 px, so 'micro' buys no room. Coordinator ruling: AG1 blocks (a selection border crossing text is a defect). Acceptance: at 360, 390 and 768 the long name stays inside its cell, nothing crosses a checked border, and every gap is ≥ 4 px; shrink, not truncate (R-049).
- 26 Nov round 26: threejs confirms AG1 and adds 320: 'Grandmaster' overlaps 'Epic' by 6 px ('GrandmasteEpic'); 360 0.4 px; 375 4.9; 390 9.4. Acceptance extended to 320, 360, 375, 390 and 768. AF1, AF2 and AF4 pass; ladder rows pass AF3 at 768/1024/1440.
- 26 Nov round 26: ui-ux-pro-max and unslop need no GPU (unslop's brief 16:26 GPU-flag run was before the block and involved no timing). The block is B only.
- 26 Nov round 26: art director AGREE on build 29 (art-director/review-round-26.md): AF1, AF2, AF3 (text gaps 5/9 px), AF4 (a)(c) pass. New AG2 (P3, G-11): the visible band spacing is still lopsided (news at 1440 95/211 px, shop 119/180) because last children keep bottom padding/margin inside .game-band; zero the last child's bottom padding and margin. The art director did not check the AG1 border crossing at 390/360/320; asked to look.
- 26 Nov round 26: impeccable AG3 (P3, under AF4c): on /accounts (all games) at 768/1024/1440 the new .market-band starts flush under the h1 (glyphs 5–7 px into the band; 'Sell an account →' ends at the band top); other pages have 17 px. Fix: the same header bottom spacing as the game shell before its band.
- 26 Nov round 26: art director amended to OBJECT on AG1 (P2), with measurements (390: 11.7 px into Epic's border; 360: 17.7 px, gap 0.4; 320: 23.3 px and 6 px overlap) and a stricter acceptance: at 320, 360, 390 and 430, with Grandmaster and each neighbour selected, every name's ink stays inside its own cell ≥ 4 px from the border, nothing crosses a selection border, no sideways scroll; 5 columns where they fit, no soft hyphen, one size/baseline per row. Its proposed fix: auto-fill columns of at least 5.5rem (or a fixed 4) below ~440 px.
- 26 Nov round 26: design-pro OBJECT on AF3/AG1 (P2) only (gap to 'Epic': −6 px at 320, 0 at 340, 0.4 at 360; the name isn't centred). Its fix: justify-self: unsafe center on long names (or justify-items on the cell), plus column-gap var(--space-1) or 12 px at 320. AF1, AF2 and AF4 pass; closing pass clean (304 captures, 0 overflow/jade/unstyled money/box-shadow; 849 keyboard stops all ringed).
- 26 Nov 16:36: round-26 GPU block called (B's scene steps only); pause requests sent to B, design-taste, threejs, ui-ux-pro-max, unslop and impeccable (A, the art director and design-pro are idle).
- 26 Nov round 26: threejs OBJECT on AF3/AG1 (P3 in its grading) only; AF1, AF2 and AF4 pass; closing pass clean (3,012/3,012 visits, 2,448 ringed focus stops). Nothing running (counts as paused).
- 27 Nov 01:24: impeccable's session stopped on a network error (ENOTFOUND); its runs had ended. All other reviewer processes are in state T. 'gpu go' sent to B for build 29's scene steps; impeccable asked to resume after the window. All servers are still up.
- 27 Nov round 26: impeccable AGREE (P3 notes = AG1's 768 card gap and AG3); it did not assess the phone-sheet border crossing (AG1's P2 part), which five others confirmed. Tally: A and impeccable AGREE; art director, design-taste, threejs, ui-ux-pro-max and design-pro OBJECT on AG1; unslop pending.
- 27 Nov 01:32: B's build-29 GPU steps all exit 0; phone LCP within build 26 +10% everywhere (hub 5,848/764, custom 5,984, boosting 5,588, home 3,560); CLS ≤ 0.004. Block closed. Coordinator wrote round-26-fixes.md (build 30: AG1 P2 with the full width/selection acceptance; AG2 and AG3 P3).
- 27 Nov round 26 closed: unslop OBJECT on AG1 (overflow 7.7/15.7/18.7/21.7/23.3 px at 430/390/375/360/320); confirms AG2 and AG3; closing pass clean (528/528 loads, money 1,689 amounts identical, jade 0). Final tally: A and impeccable AGREE; art director, design-taste, threejs, ui-ux-pro-max, design-pro and unslop OBJECT on AG1 only.
- 27 Nov round 26: ui-ux-pro-max OBJECT on AF3/AG1 (P2). New AG4 (P3): order f188c5f3 /help and /progress shift on load (CLS 0.026–0.031, from order-status-ladder): the steps and mini rail swap for the emblem rows ~142–250 ms after load; 2/2 sweep views at 1440, 1/60 cold loads (0/40 on builds 27–28). Likely lead: AF3 made .rank-ladder an inline-size container (rank-ladder.css:12). Same family as threejs's unreproduced 0.0297. Added to round-26-fixes; ui-ux-pro-max is done with the servers.
- 27 Nov: B's R26-B.md: build 29 §4 complete and clean (Vitest 3,141/3,141 first run; y1b 14/210 0 moved; AC 68/68, b29 48/48, b28 69/69; regressions pass; jade 0; money identical to builds 26 and 28; phone LCP within +10%). Build 30 AG1–AG3 pass on the private build. AG1 uses 3 columns ≥ 92 px below a 490 px sheet, conflicting with D16 (5×2); the owner chose '3 across on phones', recorded as a D16 amendment. AG4 cause found: the P-3 rank-up block is inserted after the refund/case reads (~160 ms after first paint), pushing the ladder; fix: hold its space from first paint (a one-line completedChecking in moment-slot.tsx, A asked to agree).
- 27 Nov: A agreed B's AG4 change (completedChecking: the coin mounts only once the kind is decided, and the reveal happens in the same render); built the current tree on 5453/8151 (manifest 57d3fc6f = B's private build 30) and asked for a ~2-minute AE11 window. Reviewers are idle; B asked to pause.
- 27 Nov: A's AG4 review: the AE11 seen target, flags and coin mount are unaffected (the kind is undecided while checking; reveal in the same render); 383 order tests pass. Trade-off: an ineligible completed boost (refund/case found) now gets a one-time shift when the held block is removed; B asked to measure that CLS.
- 27 Nov: B paused. Ineligible-boost check (60860a64, case, 1440): natural cold load CLS 0 (the reads land before first paint); with the reads forced 600 ms late CLS 0.0265, held then removed, the same size as the eligible shift it replaces, < 0.05; final card height identical to build 29. A's 2-minute AE11 window opened.
- 27 Nov: A's window closed 02:53:46; the AE11 probe on the AG4 build (57d3fc6f = B's build 30) passed 5/5 (1024 turn 336 ms in view at scroll 0, one flag, no replay; 1366/1280/1440 338–340 ms; reduced shows the 2D emblem). B released.
- 27 Nov: B's build-30 proof (R26-B-build30.md; private storefront 57d3fc6f): checks 0, Vitest 3,141/3,141, b30 60/60 both motion modes, regressions pass, jade 0. AG1 sheet 3 across (D16 amendment), names ≥ 6.4 px inside cells; ladders ≥ 4.6 px; AG2 96/96; AG3 17–19 px. AG4: natural cold-load CLS 0 on all 340 loads (eligible and ineligible, 1440/390, plain and CPU ×4). With reads forced 600 ms late, eligible is now 0 (was 0.0265/0.087) and ineligible is 0.0265/0.087 (was 0). Coordinator ruling: option 1, keep. It fixes the common path, the ineligible shift needs artificially late reads on rare refunded/case boosts, natural loads are 0, and the rest size is unchanged. Noted for reviewers. B cleared to write build 30.
- 27 Nov 03:18: B wrote build 30 (storefront/moments 57d3fc6f, admin 277d0ace, booster 38784806). Coordinator restarted 8100/8101 and 5301–5304 on it and verified. Round 27 sent to the seven reviewers and A (round-brief-27.md).
- 27 Nov: B started §4 on build 30 (adds b30 acceptance and 160 AG4 cold loads). GPU block planned ~03:40 for B's scene steps; all sessions told to pause then and to request timing by 03:38.
- 27 Nov round 27: A AGREE on build 30 (R27-A/review-round-27.md): all 264 storefront client assets match by name and SHA-256 the private build its AE11 probe passed 5/5 on, so no GPU run is needed.
- 27 Nov round 27: threejs reported the phone sheet is 4 across at 414/430 (auto-fill), not 3; everything else in AG1 passes at all six widths (inset ≥ 4.4 px, gaps ≥ 19.5 px, 768 card gap 4.6 px). The owner ruled '4 across is fine there', recorded as a D16 clarification. AG1 passes on this point.
- 27 Nov round 27: impeccable and the art director also flagged 4 across at ~412–480 (messages crossed with the D16 clarification); both told it's the owner-accepted behaviour. Their AG1 geometry passes (inset ≥ 4.4 px, no border crossing). The art director reports AG2, AG3 and AG4 pass (AG4: 0 shift on 80 cold and 20 warm loads).
- 27 Nov round 27: design-taste interim: AG1 PASS (D16 clarification), AG2 (bands within 1 px), AG3 (17–19 px) and AF1/AF2/AF4 hold; no GPU needed.
- 27 Nov 03:33: round-27 GPU block called for B's scene steps; pause requests sent to all (design-taste already paused; its AG4: eligible f188 CLS 0 on 80 cold / 20 warm / 20 forced-late loads).
- 27 Nov round 27: the art director wrote OBJECT on AH1 (4 across at 414–480) before seeing the owner's D16 clarification; asked to amend to AGREE, since that behaviour is owner-accepted. Everything else passes (AG1 fit, AG2 news 95/96, shop 95/148 with the remainder inside the tiles' last row, AG3 17 px, AG4 0 shift; accepts the ineligible trade-off). N-1 optional: text-wrap: balance on .rank-sheet-name.
- 27 Nov round 27: the art director amended to AGREE (AH1 withdrawn as owner-accepted). Tally: A, art director AGREE; six reviewers pending.
- 27 Nov round 27: design-pro wrote OBJECT on the AG1 column count before seeing the D16 clarification; asked to amend. Its AG2/AG3/AG4 pass (AG4 CLS 0 on 160 cold / 40 warm; accepts the ineligible trade-off); closing pass clean. P3 notes logged: 'Mythical Glory' 0.5 px inside its border at 5 across on a 522–575 px sheet, and inconsistent 'Mythical' wrapping (with the art director's N-1).
- 27 Nov 03:51: all sessions paused (only an idle shell, 0% CPU). 'gpu go' sent to B for build 30's scene steps.
- 27 Nov round 27: design-pro revised to AGREE (AG1 count owner-accepted); P3 notes stand. Tally: A, art director and design-pro AGREE; impeccable, threejs, design-taste, unslop and ui-ux-pro-max pending (all interim results pass).
- 27 Nov: B's build-30 GPU steps all exit 0; phone LCP within build 26 +10% (hub 5,836/744, custom 5,992, boosting 5,600, home 3,564); CLS ≤ 0.004. Block closed at 04:13; all released.
- 27 Nov round 27: threejs AGREE (threejs/review-round-27.md): AG1–AG4 pass; build 29's 0.0297 order shift is gone; sweep 3,012/3,012. Note: one natural cold load of ineligible 60860a64 /progress at 1440 shifted 0.0265 (1/80; reads at 194 ms), so the ineligible shift isn't strictly forced-only, but it's < 0.1 and collapses rather than pushes. Tally: A, art director, design-pro and threejs AGREE; impeccable, design-taste, unslop and ui-ux-pro-max pending.
- 27 Nov round 27: design-taste AGREE (AG1 88 sheets, AG2, AG3, AG4 CLS 0 on 259 cold / 80 warm; ineligible forced-late shift recorded as a lab-only limit). Gap noted: its 390 public-regression run stopped at the X14 harness artefact, so later cases in that run didn't execute at 390; a direct probe covers the X14 focus check. Tally: A, art director, design-pro, threejs and design-taste AGREE; impeccable, unslop and ui-ux-pro-max pending.
- 27 Nov round 27: ui-ux-pro-max AGREE; AG1–AG4 pass; closing pass clean (0 jade, order CLS 385/385, Y1–Y9, X13, axe 0). P3 follow-up F-1: the ineligible trade-off's premise doesn't hold locally (first paint ~56 ms; refunds/cases land 104–137 ms, after paint): 1/140 natural cold loads at 0.0306, plus 2 sweep views; on real phone networks the forced 0.087 at 390 is likely the normal case for refunded/disputed boosts. Suggested fix: an overlay over the reserved area, or keep the height until interaction. Non-blocking; recorded for the final report. Tally: A, art director, design-pro, threejs, design-taste and ui-ux-pro-max AGREE; impeccable and unslop pending.
- 27 Nov round 27: unslop AGREE; AG1 (60 states, worst inset 6.4 px), AG2, AG3, AG4 pass; ineligible order 0/60 cold but 2/96 warm reloads shifted ~0.026 at 1440 (P3 note, same as ui-ux-pro-max F-1). Closing pass clean. Tally: A, art director, design-pro, threejs, design-taste, ui-ux-pro-max and unslop AGREE; impeccable pending (closing pass running).
- 27 Nov: B wrote R27-B.md; build 30 §4 complete and clean (all steps 0; Vitest 3,141/3,141 first run; y1b 14/210 0 moved; AC 68/68, b30 60/60, b29 48/48, b28 69/69; AA/Z/Y/W pass; jade 0; AG4 0/160 cold loads; money identical to builds 26 and 29; phone LCP within +10%). B asked for its implementer verdict.
- 27 Nov: B AGREE on build 30 (R27-B.md §7). Open items it lists: AG4/F-1 ineligible shift on real networks; round-23 gaps (F-04 ladder object, P-1 redraw, P-4 no-climb); AF2 ranks read from titles (backend for real data); AF1 '9+' cap is a product call; phone custom LCP near its limit; test load sensitivity; no device/Safari/AT pass. Tally: both implementers and six reviewers AGREE; impeccable pending.
- 27 Nov round 27: impeccable AGREE (impeccable/review-round-27.md): AG1 (80 sheet states at 320–430, every name ≥ 4.4 px inside its cell, 0 border crossings; 4 across at 412–500 per the D16 clarification), AG2, AG3 and AG4 (0 shift on 160 cold / 24 warm loads; accepts the ineligible trade-off) pass; closing pass matches round 26 with nothing new. P3 note: at 320 'Mythical Glory' is one line while 'Mythical Honor' and 'Mythical Immortal' wrap to two (same family as the art director's N-1).
- 27 Nov: **round 27 closed on build 30 with every reviewer and both implementers AGREE** (impeccable, threejs, design-taste-frontend, unslop, ui-ux-pro-max, art director, design-pro; A and B). The §5.6 loop is complete. final-report.md rewritten for build 30. Nothing committed, pushed or deployed. Due next under the owner's 26 November decision: the DESIGN.md rewrite to the shipped system.
- 27 Nov: owner "Yes, rewrite it": DESIGN.md rewritten to version 2 (the shipped build-30 system + P-1–P-6 + D1–D17, OA-1–OA-3, F-12, assets). Section numbers kept (about 220 source files cite them); new §6.11 Rank Ladder and §15.8 review decisions; retired items marked superseded. Version 1 archived unchanged (same SHA-256) at retired/DESIGN-2026-11-15.md. CLAUDE.md and AGENTS.md note the rewrite. All doc links resolve; every section number cited in source exists. design-pro asked for a read-only check (design-pro/design-md-check.md). Nothing committed.
- 27 Nov: design-pro DESIGN.md v2 check OBJECT on F1 (P2: single-band service pages run the sunken band to the footer, AF4a) and F2 (P2: the portal's lower scrim and the pair labels over art were not listed as exceptions); P3 F3–F9 (featured kind-word fallback, 112% widths, rank sheet breakpoints 411/520 and the 0.5 px Mythical Glory, an unsourced stagger rule, lint not enforcing spacing, LCP not script-enforced, sign-in offset is padding). All nine amended in DESIGN.md; recheck requested.
- 27 Nov: design-pro recheck AGREE on DESIGN.md v2 (F1–F9 fixed). Its three P3 wording leftovers (NewsCard row, §15.4 list, the 490 px grid vs ~520 px sheet in §2.2/§4.3/§6.11) amended. The rewrite is done; nothing committed.
- 27 Nov: owner "let the backend session do the backend things". "Custom rank boost" was already fixed on 23 Nov (final-report and DESIGN.md §15.8 corrected); impl-backend briefed on AF2: optional public plate fields (package from/to ranks, account rank and skin count, shop amount) on DiscoveryView promotions. B wires it after; coordinator updates the fixture.
- 27 Nov: impl-backend done (AF2, uncommitted, no schema change): optional rank_route (packages, from preset answers), account_rank and skin_count (accounts, from the current release) on CatalogPromotionView; shop has no structured amount, so it stays title-parsed (an owner/catalog decision). Checks: lint/gosec/race pass, 17/17 TiDB integration, contract:check, typecheck; govulncheck not run (vuln.go.dev 403, no dependency change). Coordinator reviewed the projection diff and updated the fixture (world.mjs presetRoute/accountPlate; verified on a throwaway 8199 instance; 8100/8101 not restarted). B briefed for build 31.
- 27 Nov: B proved build 31 privately (R27-B-build31.md): storefront 38a9c5d0 only (admin/booster unchanged); featured plates read rank_route / account_rank / skin_count; titleRanks removed; Vitest 3,143; b31 24/24 both motion modes; b28–b30, AC pass. Rulings: account rank without art shows the rank name (DESIGN §6.7); the hub Shop "10+ items" shift (0.0001–0.0005, .service-row-text) is pre-existing, masked on 8100 by stale figures, kept out of build 31 and recorded as a follow-up. B cleared to write build 31.
- 27 Nov: B wrote build 31 (storefront/moments 38a9c5d0, admin 277d0ace, booster 38784806). Coordinator restarted 8100/8101 and 5301–5304 on it with the updated fixture and verified (manifests and root CSS present; figures 200; promotions carry the new fields). Round 28 (focused AF2 re-check + regression smoke, round-brief-28.md) sent to the seven reviewers and A; B running §4 on 5401–5403.
- 27 Nov round 28: A AGREE on build 31 (R28-A/review-round-28.md): scene, medallion and moment chunks byte-identical or identical after normalising chunk names; no GPU run needed. A flagged the new optional contract fields; coordinator answered that they are the owner-authorized AF2 backend change (owner-answers.md).
- 27 Nov round 28: art director AGREE on build 31 (AF2 pass at four widths on home and hub; weekly-pass shows "In-game item" with the ticket glyph; P-2 holds; discovery adds only the three public fields; smoke unchanged; known "10+ items" shift 0.0002–0.0003 noted). Tally: A, art director AGREE; six reviewers and B pending.
- 27 Nov round 28: design-pro AGREE on build 31 (AF2 pass at four widths; P-2 holds; CLS 0 from the featured grid; only the three public fields added; 112-capture smoke clean; only difference from build 30 is the known Shop "10+ items" line, +26–28 px, shift 0.0002–0.0003). Tally: A, art director, design-pro AGREE; five reviewers and B pending.
- 27 Nov round 28: threejs AGREE on build 31 (AF2 pass at four widths; P-2 holds; only the three public fields; list grids identical to build 30; 336-visit sweep 0 flags; money/jade identical). Notes: home and hub +27–28 px at 390 from the known "10+ items" line (fresh figures); that shift also on the hub at 768 (0.0014); class-scan +3 is the "skins" label (detector artefact). Tally: A, art director, design-pro, threejs AGREE; four reviewers and B pending.
- 27 Nov round 28: design-taste AGREE on build 31 (AF2 8/8 views; P-2 holds; CLS 0 from the featured grid; only the three public fields; 128-route sweep identical to round 27; only the known Shop-card count shift). Tally: A, art director, design-pro, threejs, design-taste AGREE; impeccable, unslop, ui-ux-pro-max and B pending.
- 27 Nov round 28: impeccable AGREE on build 31 (AF2 pass at four widths; P-2 holds; only the three public fields; smoke unchanged; jade 0/350). P3 notes: known .service-row-text shift 0.0003; new pre-existing follow-up: the signed-in header wallet chip shifts 0.00064 ~450 ms after load (hub 10/10, home 2–3/10 at 768/1024; no wallet/header file changed since 26 Nov), fix = reserve its width; fixture copy "Four Legend skins" vs plate 412 (fixture only; left until the next fixture restart so running checks are not disturbed). Tally: A, art director, design-pro, threejs, design-taste, impeccable AGREE; unslop, ui-ux-pro-max and B pending.
- 27 Nov round 28: ui-ux-pro-max AGREE on build 31 (AF2 pass at four widths; P-2 holds; CLS 0 from the featured grid; only the three public fields; jade 0/378). P3 notes: rank_route carries already-public option keys, never displayed; the known hub Shop-count shift measures 0.0027–0.0031 at 1440/1024 (header actions among the sources), larger than the brief's 0.0001–0.0005 but still far below 0.1; the wallet-chip resize (0.0006, 3/8 package loads) matches impeccable's note. Both shifts stay one follow-up: reserve the count line and the wallet chip width. Tally: seven AGREE; unslop and B pending.
- 27 Nov round 28: unslop AGREE on build 31 (AF2 pass at four widths; P-2 holds; only the three public fields; storefront sweep 240/240; money flags identical to round 27; jade 0/104). Only note: the known "10+ items" shift. Tally: all seven reviewers and A AGREE; B §4 pending (CPU steps running, then a GPU window).
- 27 Nov: owner "when all checks done prepare for commit deploy and release". release-prep.md written (scope in/out, readiness conditions, procedure, two open owner decisions). B queued for the backend-free Playwright suite after its build-31 §4.
- 27 Nov: B build-31 §4 CPU steps all pass (Vitest 3,143; b31 16/16 both modes, correcting its private count of 24; AC 68/68; b28–b30 full; money diffs 0/1,632; jade 0). GPU window opened (reviewers idle, no local load). Server baseline run started (redesign31; npm ci and build exit 0 on Node 24.21.0).
- 27 Nov: B build-31 GPU steps all exit 0 (R28-B.md). Phone custom cold LCP: run 1 at 6,244 ms (40 ms over the 6,204 limit), phone-only rerun in the same quiet window at 5,988 ms; build 31 does not touch that route (builds 28–30: 5,984–6,196). Coordinator ruling: measurement noise at a limit with no headroom (R27-B §7 item 5); both runs kept, and the route is a named release follow-up. B §4 on build 31 is complete; B started release-prep step 2.
- 27 Nov: B step-2 local "before" (44 backend-free specs, both projects, build 31): 775 passed, 366 failed, 138 timed out, 161 skipped (504 failing cases in 34 files), mostly locators of designs replaced in rounds 16–31. Coordinator rule: tests of features retired by recorded decisions are retired with them and listed (test, decision, replacement coverage) for review before commit; redesigned features are retargeted with the same assertion types. Two possible product defects under investigation (contact support e-mail link; layout "Google sign-in is currently unavailable").
- 27 Nov: real defect found by layout.spec (passed pre-redesign): home at 320 px with 200% text scrolls sideways 14 px; the 64 px display h1's longest word (~313 px) exceeds the 288 px content width and widens the hero track. Coordinator approved a one-line fix: overflow-wrap: anywhere on the display h1 (break-word would not lower min-content), home and hub if the hub overflows too; acceptance at 320/200% and unchanged at normal sizes. Goes into the next build (32). The contact e-mail links and Google copy were outdated tests, not defects.
- 27 Nov: server baseline mobile done (301 failed, 130 skipped, 353 passed; 56 specs). B reported defects D2 (news editor section headings h3 under the record h1, axe heading-order) and D3 (two h1s on locked admin editors below 768); coordinator approved D1–D3 for build 32 with acceptance. DESIGN.md §6.7 and §15.8 AF2 lines updated to the build-31 fields.
- 27 Nov: B batch 4 (suppliers, supplier-price-sync, readability, account-ownership). Rulings for build 32: D2 as one pass (section headings directly under a RecordShell h1 become h2, same visual size); D7 approved (long primary table cell wraps from 1280, no page scroll); D8 (existed before the redesign: purchase review body squeezed to 70 px at 320×800 with 200% text) approved if small (header scrolls with the body on the phone sheet, footer stays sticky, body ≥ half the viewport). Owner note: R-088 hides the pause of live supplier purchases on phones, an emergency action. Batch 4 server rerun started (tests-batch4.tgz 912a5911…; product code unchanged).
- 27 Nov: B finished selling-flow (25 pass, 11 width skips; the rest are D2/D9) and the media202 sell-slot cases. The real cause was the redesign reordering the slots while the fixture addressed them by position. D9 (minor: "Save and add photos" 10 px off the form edge on /sell/new) approved; D2 extended to /sell/new. Work split at B's request: A takes rank-goal (about 50) and mlbb-catalog (6) onto the ladder; B keeps media202-review (about 17) and immersive-cards / immersive-card-text-resize (112). All rulings D1–D9 restated to B in one message.
- 27 Nov: A found D10 (real defect): with checkout paused, the custom ladder's stops (div options in a disabled fieldset) still change the climb by click or Space/Enter at ≥ 768; the phone rows are correctly disabled. The old rank-goal test passed without checking anything. Fix approved: A changes catalog/rank-ladder.tsx (aria-disabled stops, no choose or key handling, out of the tab order) with a unit test and the rewritten e2e case; it goes into B's build 32.
- 27 Nov: A fixed D10 in rank-ladder.tsx, .css and .test.tsx (disabled prop or disabled fieldset; stops aria-disabled, out of the tab order, inert; dimmed like radios). rank-goal 60/60 and mlbb-catalog 12/12 on A's private build; 826 unit tests pass. Side effect: the ladder also dims during hydration and busy. Coordinator asked A to measure first-paint dimming on home and custom at 390 and 1440, and to drop the dim for hydration if it shows (keep inert).
- 27 Nov: A measured the D10 side effect: never visible. The home hero ladder is in no fieldset. The server HTML is identical to build 31 (no data-disabled). On custom, data-disabled is added and removed in one task before any frame: 0 dimmed frames in 32 cold loads per build (390 and 1440, CPU 1× and 4×). CLS 0; LCP differences follow load order, not build. D10 accepted as written. A's probe read B's 8150 fixture (its own port was taken); read-only, every non-GET aborted.
- 27 Nov: B after-count (44 backend-free specs, local): 1,234 passed, 55 failing (46 approved defects, 6 A in progress, 3 load flakes that pass alone), 161 skipped (before: 775/504/161). Mobile skips on the server confirmed as declared width bindings. Coordinator reviewed and approved retired.md (16 rows, each with its decision and replacement coverage). D11 (paused-game Continue is a live button that does nothing) and D12 (legacy 404 has no <title>) approved for build 32. identity.spec server context sent to B: /account showed "Connection unavailable" (session read failed), so cause to be determined (test setup, real behaviour = D13, or rate limit). Batch 7 server rerun started (persisted specs; attempt 1 failed at argument parsing on two helper .ts filenames).
- 27 Nov: B fixed and proved D1 (title), D2 (h2/h3 promotion in 14 components, 0 visual change across 138 heading×width pairs), D4 (record-drafts blocker race, guard-only, 17 lines), D5, D6, D7, D8 and D9 on its private build; D3 was a fixture artefact (missing PageTitleProvider), with no product defect on real build 31. Vitest 3,146. D1b found (homepage service-row text also overflows at 320/200%). Coordinator ruled option (c): an em-based container query stacking the row only when narrow in em (unchanged at 100% at every width; no mid-word breaks); fall back to (a) limited to 200% only if needed. Build 32 = D1, D1b, D2, D4–D12 (D10 by A).
- 27 Nov: B finished D11 (dynamic-form Continue aria-disabled with the paused note, focus on press) and D12 (legacy-service meta title and noindex), carrying A's D10; catalog.spec now derives the expected links via activeServices(lead); batch-7 retargets done. Identity baseline failure confirmed environmental (backend 502s behind the proxy in that window), so no defect. D13 approved: account overview "Start with a game" gets one nav landmark with a labelled list per game (axe landmark-unique with duplicate game names). D1b (c) ruling restated. Build 32 = D1, D1b, D2, D4–D13.
- 27 Nov: A rechecked rank-goal and mlbb-catalog with D10 plus D11: 71/72, the one failure (mobile estimate-errors at 390) caused by a Vite dev-server reload from concurrent edits (coupon field reset); 40/40 in isolation. Accepted; evidence to be copied into R28-A/e2e/.
- 27 Nov: B proved D1b (em container query on .service-row: identical at 100% at five widths to 0.01 px; 320/200% scroll 14 → 0, no mid-word break in rows) and D13 (one nav landmark, a labelled list per game; duplicate-name test). Rulings: the home h1 may break mid-word at 320/200% only (D1 as approved; reflow outranks it; hyphens and size cap rejected); D14 approved (pre-existing: /games scrolls 70 px at 320/200%; same em container-query pattern on .game-row). WebKit unverified for container-query em (stated limit). Build 32 = D1, D1b, D2, D4–D14.
- 27 Nov: B wrote build 32 (storefront/moments 333072de, admin 8a327bed, booster 7721e37e) with D1, D1b, D2, D4–D14; 44 backend-free specs 1,301 passed / 0 failed / 161 declared skips on the private build; Vitest 3,148. Coordinator restarted the review servers on build 32 and verified; fixture collector-account description now "412 skins". Round 29 (round-brief-29.md) sent to the seven reviewers and A. Server full-suite run on a build-32 snapshot (snapshot32.tgz, 44b056ee…) being started.
- 27 Nov round 29: impeccable early finding (P3, D2): admin news editor "Article body" is still an h3 under the record h1 (app/news/blocks.tsx:51, missed by the D2 pass), so axe heading-order fails at 768/1024/1440. Sent to B for build 33 with a suite case that would have caught it; build 33 waits for the other reviewers' findings. A asked for a ~4-minute GPU window (configurator coin after D10), held until the reviewers finish.
- 27 Nov: B fixed the round-29 D2 miss (news blocks.tsx h2.section-heading) and added a suite case: the old news-editor-validation ran axe only on the Publication section; the new case runs axe on the Write section at 768/1024/1440 and fails on the old h3. news-editor-validation 28/28, news unit tests 39/39. Held for build 33.
- 27 Nov round 29: art director early finding (P2, D7): at 1280 /admin/accounts spills 23 px past its region (overflow visible from 1280) with the "Game" header broken mid-word and "On sale" squeezed; /admin/discounts "Reduction" header broken mid-word. Not at 1366/1440. Sent to B for build 33 with cause check against build 31 and acceptance (no header word breaks, no spill, sticky header kept, D7 kept).
- 27 Nov round 29: art director OBJECT on build 32, AI1 (P2) only = the D7 1280 table spill and mid-word headers (already with B for build 33). AI2 (P3) = the news blocks.tsx D2 miss (already fixed in source for build 33). Pass: D1, D1b, D14, D2, D6, D8 (body 540/800 at 320/200%), D9, D12; home and hub heights equal build 31; smoke unchanged. Not checked live: D4, D5, D10, D11, D13 (need writes or fixture states).
- 27 Nov round 29 results on build 32 (several sessions hit their usage limit mid-round):
  - **Verdicts:**
    - art director OBJECT (D7 at 1280);
    - design-pro OBJECT (D2 news, D7);
    - design-taste OBJECT (D7, D2; plus pre-existing mid-word breaks in mono refs);
    - threejs OBJECT (D2);
    - ui-ux-pro-max provisional AGREE (P3: D2, D7);
    - impeccable partial, no verdict (P3: D2, D7, D11 has four near-identical "not available" messages);
    - unslop and A pending.
  - **Converged blockers:** only the D2 news "Article body" h3 and D7 at 1280 (accounts spill, mid-word headers).
  - **D7 cause:** from B. Not the D7 rule: header cells wrap from 1280, and sort buttons inherit the workspace `overflow-wrap: anywhere`.
  - **B's progress:** stopped at its usage limit with the accounts and discounts fix in source. /admin/orders spills 17 px with no-wrap headers.
  - **Coordinator ruling for build 33:**
    - headers wrap only at spaces, never mid-word;
    - keep the accounts visual-only "Buyer pays" prefix;
    - mono refs: avoid mid-token breaks where possible;
    - D7 regression gets accounts, discounts and orders.
  - **Follow-ups, not in build 33:**
    - D11 repeated paused messages;
    - admin overview at 390, 26 px taller;
    - customer order composer has no leave guard (pre-existing, P2 suggested; owner decision).
  - **Regression smoke:** covered by design-pro (304 captures clean, AF2, moments, jade 0) and the art director (heights equal build 31, CLS 0).
- 27 Nov round 29: unslop AGREE on build 32 (all 13 fixes; D4 on source; D2 news miss already held; regression clean, money identical to round 27 with 1,689 amounts, jade 0). P3 notes: accounts table at 1280–1350 (predates D7); "Report a problem" dialog loses typed text on Back with no prompt (pre-existing, joins the composer leave-guard follow-up). Usage limits stopped B and ui-ux-pro-max mid-turn; limits have since reset.
- 27 Nov: after the reset, A got its GPU window (D10 coin check) and B resumed with the build-32 server results and the build-33 list.
- 27 Nov round 29: A AGREE carries to build 32 (R29-A/review-round-29.md). Coin, moment and rank code byte-identical to build 31; the ladder chunk equals the tested D10 build. GPU window 21:13–21:16 Tehran: BT-10b PASS (configurator goal coin turns once in 335 ms (corrected by A from 337), no turn on first load, context loss 0 px, lighter tiers draw nothing); P-3/P-1 probe 7/7 (rank-up 336 ms, hero coins 350/343 ms). Window closed; B resumed.
- 27 Nov round 29: ui-ux-pro-max completed: AGREE (replaces partial). D4 PASS (leave alert 5/5 at 1280 and with touch emulation; Stay keeps text and URL). D8 PASS (body 540/800 at 320/200%; 1024×600 unchanged). Part 2 clean incl. WebKit (axe 0, order CLS 385/385 at 0, AF2 unchanged, jade 0). P3 F-1 (news h3) and F-2 (accounts 1280) are already in build 33. Tally on build 32: A, unslop, ui-ux-pro-max AGREE; art director, design-pro, design-taste, threejs OBJECT on the build-33 items; impeccable partial.
- 27 Nov: B proved build 33 (D2 news h2; from 1280 headers and ref buttons wrap only between words; accounts visual-only "Buyer pays"; D7 regression table-fit.ts on accounts, orders and discounts at 1280/1366/1440, failing 6 cases without the rule). 24-page admin sweep 0 problems; 44 specs 1,315 passed, 1 load flake (24/24 alone); Vitest 3,148. Cleared to write build 33.
- 27 Nov: B wrote build 33 (storefront/moments ae713c72, admin 163cf182, booster c9c9a7dd). Coordinator restarted the review servers and verified. Round 30 (round-brief-30.md) sent to the seven reviewers and A.
- 27 Nov round 30: A AGREE carries to build 33 (all 11 owned chunks keep their content-hashed names from build 32; no GPU run).
- 27 Nov round 30: art director AGREE on build 33 (D7: 60+ table views at 1024–1440, every table 1 px inside its region, sticky headers, no mid-word breaks, accounts "Buyer pays" read in full; D2 news h2 axe-clean; smoke unchanged). N-1 (P3, follow-up): /admin/discounts at 1280 wraps an "Applies to" cell with "·" at a line start (not using Segments).
- 27 Nov: B found D15 (real): sign-in from the configurator ("Sign in to continue", returnTo=/games/{slug}/boosting/custom?step=review) lands on /account, because portalReturn's customerRoutes game pattern lacks the D8 boosting path. Approved: add boosting to that alternation only, with portal.test.ts cases accepting the D8 paths and still rejecting protocol-relative, absolute, traversal, staff-portal and encoded or backslash variants. Batch 10 (account, payments helper, stats-recovery, scene-switching, shop-promotion, motion-recording) ready for the server.
- 27 Nov round 30: design-pro AGREE on build 33 (D2 axe-clean; D7 on 16 admin tables at 1280/1366/1440: 0 scroll, fit, 0 mid-word breaks, sticky; 232 captures identical to build 32 elsewhere; jade 0, AF2 and money unchanged). Notes: from 1280, admin table cells settle 4–8 px ~90 ms after load (CLS 0.0002–0.0003, probably D7); older shifts at 1024 (accounts tab counts up to 0.0059, "Updated just now" 0.0007); accounts "40% off" badge is a filled champagne pill against §6.6 (pre-existing). Badge sent to B as a small fix for the next build; the shifts are follow-ups.
- 27 Nov round 30: ui-ux-pro-max AGREE on build 33 (D2 both articles at 768/1024/1440; D7 on 33 admin routes × 4 widths, 64 tables: no scroll, fit from 1280, sticky, no mid-word breaks; "Buyer pays" visually clipped, kept in text; smoke clean, jade 0/378). Notes: the catalog editor games list header is not sticky (5-row non-data table); admin toolbars shift sideways on load (accounts 0.0016–0.0059, orders 0.0004; tab counts and refresh), joining the shift follow-ups. Tally: A, art director, design-pro, ui-ux-pro-max AGREE; impeccable, threejs, design-taste, unslop pending.
- 27 Nov round 30: impeccable AGREE on build 33 (D2; D7 21 views per width, 0 spill or scroll or mid-word, sticky 64 px; round-29 gaps closed: D5 on unit test, D13 with an emptied overview (one nav, axe clean), jade 0/350, AF2 as round 28, moments 21/21; storefront pixel-identical to build 32). P3: admin list load shifts (accounts 0.0012–0.0059, orders 0.0004, shop products 0.0003), mostly predating D7. Tally: A, art director, design-pro, ui-ux-pro-max, impeccable AGREE; threejs, design-taste, unslop pending.
- 27 Nov: B batch 11 (identity, shop, fulfillment, catalog-admin retargets). Findings:
  - **D16 (B's regression from D8):** at 320×450 with 200% text the sticky pay footer covers the consent checkbox (WCAG 2.4.11). Approved: below 600 px tall the footer scrolls with the dialog; 320×800 unchanged.
  - **D17:** staff at 768–1023 cannot reach Manage access for customers or boosters (cards open the wallet). Approved option 1: a "Manage access" link on the staff person-wallet header for staff with access permission.
  - **More D2 misses** (jobs, attempts, site editor) fixed, caught by the existing persisted axe checks.
  - **Traces:** fulfillment and submissions copied to .cache/redesign31/build32-traces.
  - **Next build (34):** D15, D16, D17, the D2 misses and the §6.6 discount badge.
- 27 Nov round 30: design-taste AGREE on build 33 (D2 axe clean; D7 24 views; 128-route sweep identical to round 28; AF2 8/8; 400 cold loads max CLS 0.0088, the known support thread; round-29 leftovers covered). Taste note: the orders Product column is narrow at 1280. Tally: A, art director, design-pro, ui-ux-pro-max, impeccable, design-taste AGREE; threejs and unslop pending.
- 27 Nov round 30: threejs AGREE on build 33 (D2; D7 every admin table; sweep 3,012/3,012 0 flags; plates byte-identical to round 28; axe on 329 pages). Tally on build 33: A and six reviewers AGREE; unslop's round-30 verdict is pending (it agreed on build 32 in round 29). Coordinator added threejs's five remaining axe hits to build 34: heading-order (wallet credit summary, review h3 ×2) and landmark-unique (seller discount card, admin wallet-activity), each with an axe case.
- 27 Nov: B fixed the §6.6 discount badge (tags now use the shared Badge discount kind; badge.css was never imported; ui/price.tsx imports it; --money on --surface-3, radius-xs, fs-micro) and the batch-10 retargets (payments Help scoped; R-088 phone locks asserted for the policy editor and featured offers, editing at 768). Coordinator ruled the seller-discount percentage chip's pressed state champagne → jade selection. Restated D16, D17 and the five axe hits. Build 34 cleared once proven.
- 27 Nov round 30: unslop AGREE on build 33 (D2; D7 on 13 tables; sweep 528/528; money identical with 1,689 amounts; jade 0; AF2 and moments unchanged; note: admin accounts at 1440 CLS 0.0014, in the admin-list shift follow-up). **Round 30 closed: all seven reviewers and A AGREE on build 33.** Build 34 (D15–D17, the D2 misses, the five axe hits, the badge and chip) follows and needs its own round.
- 27 Nov: B wrote build 34 (storefront/moments 47abc5c5, admin c9d8176f, booster 46b94d92): D15, D16, D17, the D2 misses, the five axe hits (wallet credit summary was a redesign regression; the others predate it), the §6.6 badge, the jade seller-discount chip and the trace retargets. Vitest 3,153. Coordinator restarted the review servers and verified; round 31 (round-brief-31.md) sent to the seven reviewers and A; full server suite started on snapshot34.tgz (b32c02aa…).
- 27 Nov round 31: A AGREE carries to build 34 (8 chunks byte-identical; moment-slot and portal identical apart from imports; portal-router +9 B = the D15 boosting route pattern, not scene code; no GPU).
- 27 Nov round 31: art director AGREE on build 34 (§6.6 badge, D16 hit-tested at 320×450, D17 at 768/1280, D2 and axe fixes clean; chip on source; D15 not reachable on the fixture; smoke unchanged, D7 60 views 0 failures). Notes: DESIGN.md read as inconsistent on badge versus chip (clarified in §3.5: a badge states a price change, chips are selection controls); the consent checkbox does not grow with 200% text (follow-up).
- 27 Nov round 31: design-pro OBJECT (P3): review records still fail heading-order on ?section=policy and ?section=history (reviews/pages.tsx:831 and :360, h3 under h1). Everything else passes (badge, D16, D17, the axe fixes; smoke: 232 captures, only change admin shop +3–4 px from the new tag). Sent to B for build 35 with a sweep of all record section tabs and an axe case looping over sections.
- 27 Nov round 31: impeccable AGREE on build 34 (D15 returns to step=review and disallowed returns go to /account; D16; D17 at 768/1440/390; D2 misses; badges; storefront pixel-identical to build 33 apart from the stale fixture count line; jade 0/350; moments 21/21). P3: the review policy h3 (already with B for build 35); /admin/jobs?task= footer shifts 0.026 at 1440 and 0.008 at 768 on 2–4 of 5 cold loads, probably pre-existing (follow-up).
- 27 Nov round 31: ui-ux-pro-max AGREE on build 34 (D15 via the real login page, with external, //, /admin, traversal and javascript: rejected; D16 5/5; D17 with matching people; axe clean; badge and chip correct; smoke clean, 80 cold loads CLS 0). P3s sent to B for build 35: the /account/wallet credit heading grew 18.4→20 px (section-heading specificity; restore the look and check the other build-34 promotions); duplicate "restored choices" notices after a D15 return; order-section returnTo falls back to /account (check intent and build 31); /admin/jobs?task= footer shift 0.026–0.044 (fix if a reserved height).
- 27 Nov: B fixed the round-31 review-record headings and swept 272 ?section= tab views (orders, sales, reviews, admin records, shop, news, accounts, booster): two more misses fixed (shop editor routing "Supplier offers" h3→h2 with h4→h3 subheads; news first subheading with no section heading takes the section level, keeping its look, in preview and public). Sweep 0/272 after; new everySectionAxe helper wired into 4 fixture specs (8/8) and 2 persisted specs (server). Vitest 3,154. Held for build 35 with the other round-31 items.
- 27 Nov round 31: design-taste AGREE on build 34 (D15 incl. rejected returns; D16; D17; axe fixes on 8 pages; badges; chip from source; the sweep matches round 30 apart from 12 new champagne hits = the §6.6 badges). Note: /admin/finance/wallet-activity repeats "Wallet activity" as h1 and h2 (R-015), added to build 35. Tally on build 34: A, art director, impeccable, ui-ux-pro-max, design-taste AGREE; design-pro OBJECT (review headings, fixed in source); threejs and unslop pending.
- 27 Nov round 31: threejs AGREE on build 34 (D15 real sign-in with the draft restored, bad returns to /account; D16; D17; axe 0 on 329 pages plus the jobs task; badges; sweep 3,012/3,012; D7 51/51). Note: after sign-in as a brand-new review-fixture customer the header still showed "Sign in" (maya is fine; likely the fixture). B asked to add a header assertion to identity.spec:13 so the real-backend server run decides. Tally on build 34: six reviewers and A AGREE; design-pro OBJECT (fixed in source); unslop pending.
- 27 Nov round 31: unslop AGREE on build 34 (D15 draft restored, the return settles on the Goal step; D16; D17; axe; badges; sweep 528/528, money 1,689 the same; jade 0; D7 39/39). Its badge-vs-chip note is answered by the §3.5 clarification already in DESIGN.md. **Round 31 tally on build 34: A and six reviewers AGREE; design-pro OBJECT on the review-record headings only, fixed in source for build 35.**
- 27 Nov: B fixed the four round-31 additions in source for build 35.
  - **Wallet heading look:** a specificity regression from build 34; fixed with `:where(:not(.section-heading))`. 267 promoted headings now compare equal to their old tags.
  - **Duplicate restore notice:** the catalog page-level notice existed before the redesign and was removed; the form's notice is the only one. It also claimed a restore when nothing was saved.
  - **Order-section sign-in return:** pre-existing in HEAD and unintended. The allowlist gains the exact customer sections under D15's conditions. portal.test accepts the five sections and rejects traversal, absolute, encoded and backslash forms, unknown sections and the staff portals.
  - **/admin/jobs?task= footer shift:** a missing reserved height; the task panel now shows a Skeleton (`.task-pending`, min-block-size 30rem). Shift now 0 on 5/5 at each width.
  - **Checks:** sweep 0/272; Vitest 3,156.
  - **Still to come in build 35:** the wallet-activity duplicate title and the new-customer header assertion.
- 27 Nov: B finished the last round-31 items in source for build 35: wallet-activity repeated h2 removed (entries become h2.section-heading, sources h3.subsection-heading, same look, axe clean; wallet222 56/56); identity.spec:13 now asserts the new customer's storefront header (wallet chip plus account menu, no Sign in), to be decided by the server run (the review mock returns 401 for unseeded new users = fixture limit). Vitest 3,156. Next: B triages the build-34 server failures, then build 35.
- 27 Nov: B triaged the 27 build-34 server failures: no real defects. orders fixed by D15 (source). Outdated tests fixed: catalog-admin, fulfillment, identity ×2 (an unclosed modal; the phone module search toggle), news, payments (auto-closing report dialog), shop-promotion (URL read too early), shop (two alerts), submissions (R-081), admin-policy (hours on /contact; R-088), shop-purchase plus 3 other specs (order-section paths), media-playback (R-088). Environment candidates for a clean rerun: support:17 (admin session 502) and home:393 mobile (CLS 0 and 320,781 B passed; only completeness failed on a 429 discovery read). Cleared B to write build 35.
- 27 Nov: B wrote build 35 (storefront/moments 7659b739, admin d88608c4, booster 918eec13). Coordinator restarted the review servers and verified; round 32 (round-brief-32.md) sent to the seven reviewers and A; full server suite started on snapshot35.tgz (e6d664fd…).
- 28 Nov round 32: A AGREE carries to build 35 (8 chunks byte-identical; moment-slot and portal identical apart from imports; portal-router changes are only the D15 and order-section route patterns).
- 28 Nov round 32: design-taste and ui-ux-pro-max both partial (usage limits): Part 1 items 2–6 PASS (wallet heading back to 18.4 px with 8/8 margins; one restore notice; order-section returns incl. delivery; jobs CLS 0; wallet-activity one h1), so provisional AGREE pending the ?section= sweep and the Part 2 smoke.
- 28 Nov round 32 on build 35:
  - **Verdicts:**
    - art director AGREE (52 record views axe-clean; order-section returns; smoke unchanged; N-1 fixture "Wallet activity" eyebrow fallback);
    - design-pro AGREE (322 section views axe-clean, 232 captures equal to build 34);
    - unslop AGREE on Part 1 (164 views; smoke not rerun, usage limit);
    - A AGREE;
    - threejs partial, no failures (258 tabs clean);
    - design-taste and ui-ux-pro-max partial, Part 1 items 2–6 PASS;
    - impeccable partial: item 1 PASS (356 views) but item 2 P3: the customer order "PLAYORA response" heading is 20 px instead of 16 (specificity, same as the wallet).
  - **Build-35 server suite:**
    - desktop 13 failed, 767 passed; mobile 13 failed, 659 passed, 139 skipped;
    - mostly the retargeted persisted specs failing at later steps; new media202-review ×2 on desktop;
    - mobile identity:38 header check fails at phone width (desktop passes, so the new-customer header is right on the real backend);
    - home:393 and support:17 again.
  - **Next:** all sent to B for build 36.
- 28 Nov round 32: design-taste completed, AGREE on build 35 (every-section axe 0/234 views; 128-route sweep identical to round 31; AF2 8/8; six pages 24/24; D7 24/24; 400 cold loads max CLS 0.0088; rank-up unchanged).
- 28 Nov: B fixed the round-32 order-record "PLAYORA response" look (305 headings now compare equal; the probe missed it because the mock renders responses only on two orders) and triaged the build-35 server failures: no real defects. Mobile identity:38 now checks the phone Menu sheet; support was the Inbox breadcrumb; payments needed the required skins video upload (pre-existing SIMPLE234 rule); other outdated tests fixed. media202-review ×2 desktop are environment candidates (blank pages, pass at other widths and locally). Coordinator confirmed home:393 mobile from the trace: one 429 on the lead fixture game's discovery read under parallel load, 77 other requests 200, budgets passed: environmental. B cleared to write build 36.
- 28 Nov: B wrote build 36 (storefront/moments 4518ceb7, admin 991eb904, booster 57a257bc): order-record heading look fix plus the build-35 test fixes. Coordinator restarted the review servers and verified; round 33 (round-brief-33.md) sent to the seven reviewers and A; full server suite started on snapshot36.tgz (d345c8bd…).
- 28 Nov: B confirmed the build-35 mobile triage from all 13 mobile error contexts: no new findings; build 36 already holds every fix. The new-customer header is correctly signed in at phone width (wallet chip and Menu).
- 28 Nov round 33: A AGREE carries to build 36 (all 11 chunks byte-identical to build 35; no GPU).
- 28 Nov round 33: art director AGREE on build 36 ("PLAYORA response" 16 px/600 with 20.8 line height and 16 px margins on /orders/…0007/progress and …0008/delivery at 1280 and 390, axe clean; smoke unchanged).
- 28 Nov round 33: threejs found a P2 on build 36, a real D15 race. The custom-boost sign-in return is lost in ~9/23 runs: when the review dialog closes, catalog/public.tsx setQuery(step=details, replace) runs after the link navigated and rewrites /login?returnTo=… to /login?step=details. Sent to B for build 37: guard URL writes when the configurator route is no longer current, audit similar dialog setQuery calls, 20/20 acceptance on both projects, a regression that fails on old code, and orders.spec to assert the return path again (the build-35 "lost race" was this product bug).
- 28 Nov round 33: design-pro AGREE on build 36 (heading 16 px/600 at 390/768/1440, axe clean on 12 views, CLS 0; 144 captures 0 differences from build 35; round-32 open items closed: AF2, moments, D7 48/48). Note (pre-existing): the shop-completion "Your order is finished." is weight 700 against §2.2, added to build 37 with a sweep for other 700 weights.
- 28 Nov round 33: impeccable AGREE on build 36, also completing its round 32 (heading 0 differences; 356 section views 0 failures and 0 look differences; restore notices; order-section returns; jobs shift 0 on 20/20; wallet-activity; smoke identical to build 33; jade 0/350; moments 21/21). P3: wallet-activity eyebrow fallback repeats the title; B asked to check real kinds and drop the fallback eyebrow (build 37).
- 28 Nov round 33: ui-ux-pro-max AGREE on build 36 (heading identical to a bare h3 at 1440/768/390, axe clean, CLS 0 on 16 loads; round-32 items closed: 220 section views 0 axe and 0 look differences; Part 2 only the known package shift, jade 0, AF2, D7). Tally on build 36: A, art director, design-pro, impeccable, ui-ux-pro-max AGREE; threejs found the D15 race (P2, for build 37); design-taste and unslop pending.
- 28 Nov round 33: design-taste AGREE on build 36 (heading at 390/768/1440, axe clean; 128-route sweep identical to round 32; six pages 24/24; 400 cold loads max CLS 0.0088). Note (pre-existing): "Review revision history" in the order review card reads as plain stray text (follow-up). Tally: six AGREE incl. A; threejs P2 (D15 race) for build 37; unslop pending.
- 28 Nov round 33: threejs formal OBJECT on build 36 (review-round-33.md), F1 only = the D15 race already sent to B for build 37. Otherwise PASS: heading 16/600/20.8, axe clean; round-32 items 2–4 closed (wallet heading unchanged, one restore notice, order-section returns); sweep 3,012/3,012 0 flags, plates identical, D7 51/51. Build-36 server run: desktop 8 failed / 772 passed; mobile running.
- 28 Nov round 33: unslop AGREE on build 36 ("PLAYORA response" h2.section-heading 16/600/20.8, margins 16/16 at 1440/390, axe clean; sweep 528/528, money identical to round 31 on 1,689 amounts, jade 0, AF2/moments unchanged, D7 39/39). Round 33 closed: all reviewers and A AGREE except threejs's F1 (the D15 race, P2), which build 37 fixes; round 34 re-checks it.
- 28 Nov build 37 (B): round-33 fixes (D15 race guarded at the write source in catalog/public.tsx with a failing-then-passing regression; 68 weights above 600 → 600; wallet-activity eyebrow) plus build-36 server triage: 3 product defects (SelectionSummary Continue enabled while an upload is pending; optional-revealed required fields placed on Goal instead of Details; support "Manage conversation" h3 under h1), 1 environment (admin conversations 502), the rest outdated tests updated. Manifests storefront 194063a1, admin c7b707fe (root CSS D3nbonhS, weights), booster b57d7edb. Review servers restarted and verified; round 34 brief sent to all seven and A. Server run build37 started on snapshot37 (c4f383e5…, 4,108 files). Note: the qualification scanner container's healthcheck has been failing ("Unable to contact server") since fixture start; upload specs have passed on it throughout, so this is the healthcheck probe, not the scanner.
- 28 Nov round 34: A AGREE carried to build 37 (10 of 11 files byte-identical to build 36; portal differs only by one imported chunk name, 781 B either way). R34-A/review-round-34.md.
- 28 Nov round 34 (early, impeccable P3): 35 author weights between 650 and 750 in 14 CSS files escaped B's 700/800/900/bold sweep; they compute above 600 (they draw at 600, since the face caps there). Sent to B to prepare privately with a Stylelint guard, for build 38 with any build-37 server-run fixes; build 37 is not rewritten during round 34.
- 28 Nov round 34: impeccable AGREE on build 37 (items 1/4/5 on their unit tests, 18/18, since the fixture can't reach those states read-only; heading 20/600; no wallet eyebrows; "Manage conversation" h2 16/600, axe clean; sweep 356 views 0 failures/0 look differences; storefront pixel-identical to build 36; jade 0/350; AF2, D7, moments 21/21). P3s: (1) the 650/750 weights, already fixed privately for build 38; (2) /admin/support/{id} at 1440 shifts 0.0053 as the recent-conversations list loads (0 at 768/1024), likely pre-existing — added to the load-shift follow-ups.
- 28 Nov round 34: ui-ux-pro-max AGREE on build 37 (D15 12/12 real-login runs, 6 desktop + 6 phone, one restore notice each, disallowed → /account; heading 20/600; no wallet eyebrow; upload-pending Continue disabled at 1280/390; "Manage conversation" h2 16/600, axe clean; item 5 not exercisable on MLBB; sweep 220 views 0, jade 0, AF2, D7). P3 F-1 = the same 650/750 weights, fixed privately for build 38.
- 28 Nov round 34: art director AGREE on build 37 (heading 20/600; no wallet eyebrows, axe clean; "Manage conversation" 16/600; returns unchanged; money champagne, jade 0, AF2/rank-up same, D7 60/60, axe clean on 52 tabs, jobs CLS 0). AJ1 P3 = the 620/650/750 weights, fixed privately for build 38. D15 run stalled in its own harness (stopped, exit 144), items 4/5 not reachable on the fixture.
- 28 Nov round 34: design-pro AGREE on build 37 (D15 returns 20/20 desktop+phone, 4 bad returns → /account, draft restore after real sign-in not drivable in the fixture; heading 20/600; no wallet eyebrows; items 4/5 right in source; "Manage conversation" h2 16/600; axe clean on 350 views, 232 captures 0 differences from build 36, jade 0, AF2/moments/D7 unchanged). Note: nine legacy 650 rules still compute in served build 37; asks to confirm they're gone in build 38's computed styles (round 35 item).
- 28 Nov round 34: design-taste AGREE on build 37 (D15 16/16, 8 at 1440 + 8 at 390, draft restored, one notice; disallowed → /account; heading 20/600; no wallet eyebrows; "Manage conversation" 16/600, axe clean; 234 section views 0; sweep identical to round 33; 400 cold loads max CLS 0.0088). Note = the 35 weights above 600, fixed privately for build 38. Items 4/5 not reachable on the fixture. Build-37 server run desktop: 5 failed / 774 passed (fulfillment:18, orders:42, payments:7, support:17, shop-purchase:97), sent to B; mobile running.
- 28 Nov round 34: unslop AGREE on build 37 (D15 20/20 at 1440/390; heading 20/600; eyebrows gone; "Manage conversation" 16/600, axe clean; upload Continue on source; sweep 528/528, sections 164/164, money identical on 1,689 amounts, jade 0, AF2/moments/D7 39/39). P3 = the 650/750 weights, fixed privately for build 38. Tally: A and six reviewers AGREE; threejs pending (46/46 D15 runs so far).
- 28 Nov round 34: threejs OBJECT on build 37, P3 only (the 650/750 weights, fixed privately for build 38). F1 D15 race FIXED: 46/46 runs (23 at 1440, 23 at 390), returnTo kept, draft + one notice, none after clean reload, no /login?step rewrite. Upload Continue, support heading, eyebrow PASS; sweep 3,012/3,012, plates identical, D7 51/51, 258 tabs axe clean. Round 34 closed: A + six reviewers AGREE, threejs's one open item is the weights fix. Build 38 = weights + build-37 server-run triage; round 35 re-checks computed weights (threejs, design-pro) and B's server-run fixes.
- 28 Nov build 38 (B): round-34 weights (35 declarations → 600, Stylelint font-weight guard) plus build-37 server triage (RankUp no-climb status card fix with regression; orders/payments/shop-purchase tests updated; support = environment). Manifests storefront 1940ce74, admin 687a6a30, booster 4a990c14; root CSS unchanged in all three. Served CSS has 0 weights above 600 (only frontend/build/client, a stale 16 Oct build no server uses, still has some). Review servers restarted and verified; round 35 brief sent to all seven and A.
- 28 Nov round 35: A AGREE carried to build 38 (9/11 files byte-identical, ladder JS and portal identical apart from imports; the RankUp change is one line in the no-climb branch, the climb path and AE11's .rank-up target untouched; 26 files/415 unit tests pass, incl. the six P-3/AE11 cases).
- 28 Nov round 35: art director AGREE on build 38 (AJ1 closed: 0 source weights 601–999, computed sweep finds only the default strong bolder above 600; flagged classes compute 600, pixels identical; completed boost without rank-up shows its status card h2 20/600; f188c5f3 rank-up unchanged on 5301/5304; smoke unchanged). Fixture has no completed fixed package without a climb; the server-run fulfillment spec covers that case. B's support.spec fix (R-016 row pattern) is test-only, to be run alone on the server after the build-38 run.
- 28 Nov round 35: design-pro AGREE on build 38 (162 served stylesheets, 0 weights above 600; 350-view sweep only default strong bolder; no-climb boost card 20/600 on 5301/5304 at 390/1440, CLS 0; f188c5f3 unchanged; axe 0 on 350 views; 232 captures 0 differences from build 37).
- 28 Nov round 35: impeccable AGREE on build 38, no new findings (346 views at 1440/390, no author text above 600, only default strong 700 ×182 drawn at 600; all 16 customer orders keep their status card, 60860a64 no-climb card 20/600, f188c5f3 rank-up kept; sweep 356 views 0/0; storefront pixel-identical to build 37 on 12 pages; jade 0/350; moments 21/21; CLS 0 on 12 routes).
- 28 Nov round 35: ui-ux-pro-max AGREE on build 38 (F-1 closed: 131 served stylesheets, nothing above 600 outside @font-face; 192 routes, only default strong; item 2 adjacent cases pass, incl. the ineligible custom boost card 20/600; sweep 220 views 0; jade 0; AF2; D7; CLS 0 on 24 completed-order loads). Nothing open.
- 28 Nov round 35: design-taste AGREE on build 38 (0 source weights above 600; 23 pages at 390/1440 only default strong 700; f188c5f3 rank-up kept; 60860a64, 54cdc1db, 2beb26da status cards 20/600; 234 section views 0; sweep identical to round 34; 400 cold loads max CLS 0.0013, down from 0.0088). Tally: A + art director, design-pro, impeccable, ui-ux-pro-max, design-taste AGREE; unslop and threejs pending.
- 28 Nov round 35: threejs AGREE (0 author weights above 600 on every route; status cards 20/600; sweep 3,012/3,012, plates identical, D7 51/51, 258 tabs axe clean) and unslop AGREE (132 routes, only default strong/th; status cards on 4 completed orders; sweep 528/528, money identical on 1,689, jade 0, D7 39/39). Round 35 closed: all seven reviewers and A AGREE on build 38. Remaining before release: the build-38 server-run failures (B's partial triage: orders:366 and fulfillment:146 outdated tests fixed privately, support:89 the 502; open: payments:530 and media-playback:271). B hit its usage limit.
- 28 Nov build 39 (B): the build-38 server-run fixes. Four product defects, each with a regression: account delivery section links, the audience toggle aria-current, payment-path focus, and duplicate "Accepted agreement" regions. Also the shop delivery messages link, plus test-only updates. Manifests: storefront 432be9ab, admin bab9e71e, booster 4a990c14 (unchanged). Root CSS unchanged. Review servers restarted and verified; round 36 sent to all seven and A. Full server run started on snapshot39 (c7505691…).
- 28 Nov round 36: A AGREE carried to build 39 (all 11 chunks byte-identical to build 38 by content hash).
- 28 Nov round 36 (early, art director AK1, P2): the manual shop delivery's "View delivery proof in Messages" / "Open order Messages" (shop/delivery.tsx:561–572) still builds ?section=messages on the customer path, so the buyer stays on Delivery. It's the same defect family as the account-delivery links; supplier-delivery was fixed, this component was missed. Items 1 and 4 pass. Sent to B with a whole-app sweep of customer-reachable ?section= builders, for build 40.
- 28 Nov round 36 (early, impeccable P2): independently found the same shop/delivery.tsx link defect as art director's AK1, already with B. supplier-delivery's "Open messages" (item 5) passes.
- 28 Nov round 36 (early): unslop and design-taste independently confirm the same shop/delivery.tsx P2 (four reviewers so far). design-taste also reproduced it on cdebd876 and passes items 2 and 4.
- 28 Nov round 36 (early): ui-ux-pro-max confirms the same shop/delivery.tsx P2 (five reviewers so far), and notes B's source fix (AK1) already exists, after build 39, for build 40. The build-39 server run uses snapshot39, taken before that edit, so it is unaffected.
- 28 Nov round 36: art director OBJECT on build 39, on AK1 only (the shop/delivery.tsx P2, fix pending for build 40). PASS: item 1 (account delivery paths), item 4 (one region, axe clean on 3 orders). PASS by source: item 2 (aria-current="true", order-messages.tsx:226) and item 3 (focusPayment). Smoke unchanged.
- 28 Nov B (held for build 40): AK1 plus a whole-app sweep of customer-reachable ?section= builders. Four sites changed, each with a regression:
  - shop/delivery (AK1);
  - fulfillment/coordination "Open the shared chat" (same bug on Progress);
  - support/order-messages audience toggle (added ?section= on the path);
  - identity/portal.ts sign-in return now keeps an allowed channel.
  About 20 admin-only, booster-only and /sell sites were left, with reasons. Coordinator asked B to confirm that the portal.ts return allowlist still rejects //evil, absolute, traversal, encoded/backslash and staff returns, and that the channel pass-through is exact-match only.
- 28 Nov round 36: impeccable OBJECT on build 39, on the shop/delivery P2 only (fixed for build 40). PASS: items 2 (on admin and customer orders), 3 (focus lands on Payment h2 at 1440/390), 4, 5; item 1 by source. Smoke clean (346 views, no weights above 600; sweep 356 clean; storefront identical to build 38 apart from a relative date; moments 21/21).
- 28 Nov B: portal.ts return allowlist confirmed. The existing test "rejects cross-portal routes, normalized traversal and secret query data" covers //evil, absolute, ../, %2e%2e, double-encoded, backslash, newline, unknown and cross-portal; /booster/orders for customer was added. The channel pass-through is now strict: once only, literally support or coordination in the raw query, only on the exact messages forms. A new test covers case, encoding, NUL, duplicates and empty, and fails on the previous decoding version. Also stabilised one old boost-journey assertion after navigate(-1) with waitFor (no weakening). Vitest 419 files / 3,173 tests.
- 28 Nov round 36: design-pro OBJECT on build 39, on the shop/delivery P2 only (fixed for build 40). Item 4 rendered; items 1–3 by source. Smoke clean: axe 0 on 350 views, 232 captures 0 differences from build 38, CLS 0, jade 0.
- 28 Nov round 36: ui-ux-pro-max OBJECT on build 39, on the shop/delivery P2 (F-1) only; the fix is in source for build 40. PASS: item 2 (follows a switch), item 4 (all 12 orders at two widths). Items 1 and 3 verified in source. Smoke clean (220 views, 0 weights above 600 across 131 stylesheets, CLS 0 on 24 loads).
- 28 Nov round 36: design-taste OBJECT on build 39, on the shop/delivery P2 (R36-1) only. Everything else passes (items 2–4, item 1 and supplier link in source). Smoke clean (234 section views, 400 cold loads max CLS 0.0013).
- 28 Nov round 36: threejs OBJECT on build 39, on the shop/delivery link only (rated P3). PASS: toggle, payment focus on quote accept and shop reserve, one agreement region, staff links. Smoke: sweep 3,012/3,012, plates identical, D7 51/51, 252 tabs axe clean, no weights above 600. Unslop pending.
- 28 Nov round 36: unslop OBJECT on build 39, on the shop/delivery link (AH1) only; everything else passes, smoke clean (money identical on 1,689). Round 36 closed: A AGREE; all seven reviewers OBJECT only on the shop/delivery customer Messages link (AK1/AH1/F1/R36-1/F-1), already fixed with the whole-app ?section= sweep and the stricter return-channel allowlist, held for build 40. B cleared to write build 40; round 37 re-checks it; targeted server rerun of the affected specs.
- 28 Nov build 40 (B): AK1 + customer ?section= sweep + strict return-channel rule. Manifests storefront 2e85f476, admin 18c1fb1b, booster ede9a1ca; root CSS unchanged. Review servers verified; round 37 sent. Targeted server rerun40 (8 specs) on snapshot40 8217d4e2…. Round 37: A AGREE (8 byte-identical, 2 identical apart from imports, portal-router +120 B from the portal.ts channel rule, not scene code).
- 28 Nov round 37 (early, impeccable P3): /reviews/{id} "Edit or withdraw from your purchase" links to /orders/{id}?section=progress#purchase-review. The legacy redirect drops the hash, so the buyer lands at the top of Progress. Sent to B for build 41: build the link with the section path, and keep the hash in the shared redirect. Items 1–5 pass so far; 118 customer pages swept clean otherwise.
- 28 Nov round 37: art director AGREE on build 40.
  - All five items pass: AK1 on two orders at 1440/390; shared chat via coordination; the toggle path; sign-in return channel accept/drop and every unsafe return to /account; staff ?section= kept.
  - Smoke unchanged.
  - Harness note: the first rank-up sample was taken before the flag was written under load 31–40. It was written once by 1.5 s; no moment code changed.
- 28 Nov round 37: design-pro AGREE on build 40.
  - All five items pass at 390/1440.
  - A 220-page customer crawl found no order ?section= links apart from the by-design /sell and /reviews tabs.
  - Smoke clean: axe 0 on 350 views, 232 captures 0 differences from build 39.
  - P3: the same /reviews "Edit or withdraw" hash drop as impeccable (editor 1,592–1,950 px below the fold), already queued for build 41.
- 28 Nov B (held for build 41): the /reviews purchase-review link now uses the section path plus #purchase-review. Root cause 3: the panel never scrolled into view, even at the correct address, because the record loads behind its skeleton after the browser's native fragment scroll. reviews/form.tsx now scrolls it into view once it has layout. Full-load bookmarks keep the hash through the 302. There's no in-app legacy link left, so no client-side link rewrite was added (coordinator's decision). Regressions fail on the old code; Vitest 3,176 tests.
- 28 Nov round 37: impeccable, design-taste and unslop AGREE on build 40. Threejs OBJECT on P3 F1 only: the /reviews purchase-review hash link, already fixed by B for build 41. Threejs also noted two small class-total decreases on build 40 (admin 1440 jade 24→21, customer 390 raw 5→4), not investigated. ui-ux-pro-max pending. Tally: A and five reviewers AGREE.
- 28 Nov round 37: ui-ux-pro-max AGREE on build 40.
  - All five items pass at 1440/390, including one real sign-in that lands in the shared chat.
  - Smoke clean.
  - P3: the same /reviews purchase-review hash link, already fixed for build 41.
- Round 37 closed: A plus six reviewers AGREE; threejs OBJECT on the P3 link only. B cleared to write build 41 (the link plus the scroll-into-view fix). Round 38 re-checks it, then the final full server run.
- 28 Nov build 41 (B): the /reviews purchase-review link (path plus #purchase-review) and its scroll-into-view, with regressions. Manifests: storefront 31ebce26, admin 2f04fb97, booster ede9a1ca. Review servers verified; scanner files still identical to the live hotfix. Round 38 sent. Final full server run started on snapshot41 (dc1d8b62…). Round 38: A AGREE (all 11 chunks byte-identical to build 40).
- 28 Nov round 38: art director AGREE on build 41. The purchase-review link goes to the progress path plus hash and lands clear of the sticky header (y 108 vs 65 at 1440, y 97 vs 57 at 390). The old bookmark ends in the same place; the staff link is unchanged. Smoke unchanged.
- 28 Nov round 38: impeccable AGREE on build 41. The link passes by click at 1440, tap at 390, old bookmark and direct URL. Smoke clean (346 views, sweep 352, moments 21/21, CLS 0 on 10 routes). P3, recorded as a follow-up and not blocking: after the #purchase-review jump, keyboard focus stays on the order h1 while the view shows the panel. Focusing the panel heading (like focusPayment) would align them.
- 28 Nov round 38: design-pro OBJECT on build 41, two P2s on the purchase-review link.
  1. Shop and account orders have no Progress section; the review is on Delivery, so the link and the legacy redirect land on Overview with no panel.
  2. A cold anchor landing gives CLS 0.36 at 1440 and 0.48 at 1024: the footer is visible, then the page jumps with the anchor scroll.
  Sent to B for build 42 with impeccable's P3 focus note folded in.
- 28 Nov round 38: ui-ux-pro-max AGREE on build 41 (boost review link passes twice each at 1440/390, CLS 0 on its in-app click; smoke clean). Its focus note matches impeccable's P3, already in B's build-42 work.
- 28 Nov round 38: design-taste AGREE on build 41 (boost link 40 px below the header at 390/1440; widened sweep of 142 customer views finds 0 /orders ?section= links; smoke clean, cold-load max CLS 0.0088, the known support shift). It checked boost orders only; design-pro's shop/account P2 stands.
- 28 Nov round 38: threejs AGREE on build 41 (F1 fixed for boosts: click and old bookmark land 23 px clear of the header at 390/1440; sweep 3,012/3,012; round 37's class-total decreases were run variance). Unslop pending.
- 28 Nov round 38: unslop AGREE on build 41 (boost link in view at 1440/390, old bookmark the same; its crawl now includes /reviews/{id}; smoke clean, money identical on 1,689). Round 38 closed: A plus six reviewers AGREE; design-pro OBJECT on two P2s (shop/account section, cold anchor CLS), with impeccable's focus P3. All three are in B's build 42; round 39 re-checks them.
- 28 Nov build 42 (B): the purchase-review link by order kind (record-shell aliases: progress↔delivery; hash kept); CLS 0 on 90/90 cold anchor loads (deferred scroll, id gate during arrival); focus on "Your purchase review"; ui/route-focus and account/route-focus leave a #fragment destination to its target. Manifests: storefront ae415a39, admin c2e69890, booster 3e2255e5; root CSS unchanged. Scanner files still identical to the hotfix; Dockerfiles untouched. Review servers verified; round 39 sent. The final full server run will be on build 42, since route-focus is shared, after build 41's mobile half finishes.
- 28 Nov round 39: A AGREE carried to build 42 (11 files byte-identical; the route-focus fragment rule and record-shell aliases don't reach the moments: moment pages carry no hash, and moments start only when their own target is seen). Unit tests: 27 files / 421 pass. The moments browser probe was not rerun (GPU); the reviewers' moments smoke covers it.
- 28 Nov round 39 (early, art director AL1, P2): a regression from build 42's route-focus fragment rule. /games/{slug}/accounts#wanted-accounts (cold or client) stays at the top with focus on BODY, because the section renders after the client data load, after the browser's fragment scroll. Build 41 focused the h1. Items 1–3 pass (36 cold bookmark loads CLS 0, focus on the review h2). Sent to B: a bounded wait for the hash target in shared route-focus, then scroll and focus, falling back to the h1; for build 43. Environment note: the admin "View on site" link points at the admin host in the review env (no storefront origin configured), so not a product defect.
- 28 Nov round 39 (early, design-taste): the same wanted-accounts failure on a fresh load (admin "View on site" opens a new tab). wanted.tsx's own hash effect never fires because `shown` is already true at hydration. Ruled blocking as part of AL1; forwarded to B for build 43 (cold and client coverage, no double scroll).
- 28 Nov round 39 (early, impeccable P3): the same wanted-accounts landing. It notes that cold-load body focus matches the round-38 baseline, so the miss is the scroll. Already covered by AL1 for build 43. Items 1–3 pass on all four orders at three widths (60 cold loads, CLS 0).
- 28 Nov round 39: art director OBJECT on build 42, on AL1 (P2) only. Items 1–3 pass; smoke unchanged.
- 28 Nov round 39: design-pro OBJECT on build 42, on item 4 only (the wanted-accounts landing, rated P3, covered by AL1). Its round-38 P2s are fixed: by-kind landings, cold CLS 0 on 45/45, focus on the review heading 16/16. Smoke clean, 232 captures 0 differences from build 41. Note: the shop/account link goes via /progress then replace-redirects; linking /delivery directly is optional (the review API doesn't know the kind, which is why the alias exists).
- 28 Nov B (held for build 43): AL1 fixed once in ui/route-focus.tsx `arrive()`.
  - A bounded 2 s wait for the #fragment target, then a two-frame-deferred scrollIntoView and focus. A page that already focused its own target wins, and the fallback is the h1 on client navigation.
  - Also removed `.wanted-accounts` scroll-margin, which stacked with R-026 scroll-padding.
  - Regressions fail on build 42.
  - Private build: wanted-accounts cold and client CLS 0 with focus on the section at 1440/1024/390; #purchase-review unchanged across 45 loads; readability, game-retry and wanted-accounts specs 74/74.
  - B corrected design-taste's diagnosis: build 42 had no wanted.tsx hash effect, and the section isn't server-rendered.
- 28 Nov round 39: impeccable AGREE on build 42, with the wanted-accounts P3 (fixed for build 43). Items 1–3 pass on four orders at three widths with no Overview flash in a per-frame trace; 60/60 cold loads CLS 0; storefront 12/12 pixel-identical to build 41.
- 28 Nov round 39: ui-ux-pro-max AGREE on build 42 (items 1–4 pass: 24/24 cold loads CLS 0, focus on the review heading after 8 clicks and 24 loads, N-1 from round 38 resolved; smoke clean). P3 note = the cold #wanted-accounts landing, fixed for build 43.
- 28 Nov round 39: design-taste AGREE on build 42 apart from AL1 (fixed for build 43). Items 1–3 pass; 90/90 hash cold loads CLS 0; no wrong tab painted. Note (as design-pro): shop/account hrefs name /progress and redirect in 30–50 ms. It's accepted because the review API doesn't know the order kind.
- 28 Nov round 39: threejs AGREE on build 42 (36/36 cold bookmarks land by kind, CLS 0, review h2 focused, no Overview ever current; sweep 3,012/3,012). Unslop pending.
- 28 Nov round 39: unslop OBJECT on build 42, AL1 only (purchase review 48/48 cold bookmark loads pass; smoke clean, money identical on 1,689). Round 39 closed: A, impeccable, ui-ux-pro-max, design-taste and threejs AGREE; art director, design-pro and unslop OBJECT only on AL1 (the #wanted-accounts landing), fixed by B for build 43. B cleared to write build 43; round 40 re-checks AL1; the final full server run is on build 43.
- 28 Nov build 43 (B): AL1 fix in ui/route-focus.tsx arrive() plus one marketplace.css line. Manifests: storefront f48641f4, admin 133662d7, booster c7d54f86; root CSS unchanged. Review servers verified; scanner and Dockerfiles untouched. Round 40 sent. Build-42 full run: desktop 780/0, mobile 672 with 2 failures new since build 41 (rank-goal:905 "Your goal" region; shop-purchase:239 staff "Action" select), sent to B for triage. Round 40: A AGREE (11 files byte-identical; unit 27 files / 424 tests; arrive() runs only with a fragment, and moment pages have none).
- 28 Nov round 40: design-pro AGREE on build 43 (AL1 fixed: cold #wanted-accounts lands at y 144/136, clear of the header, focus on the section, one scroll, CLS ≤ 0.0006; #purchase-review unchanged; a missing fragment falls back to the h1; smoke clean, the one capture difference didn't reproduce). Triage notes: "Your goal" fine on phones; the admin "Action" select is unreachable in the fixture, and its phone lock is CSS-only.
- 28 Nov B triage, build-42 mobile: rank-goal:905 = test host network (102/261 requests ERR_NETWORK_CHANGED; the app never mounted), not a regression; 10/10 on private build 43. shop-purchase:97 awaiting its trace; my first copy was truncated by the outage and wrongly reported complete. It has been recopied and verified.
- 28 Nov round 40: impeccable AGREE on build 43 (AL1 passes cold and by client navigation at 1440/1024/390; #purchase-review 36/36 with CLS 0 on 60 loads; route focus as documented; smoke clean; "Your goal" fine on phones; the admin "Action" select is unreachable in the fixture). Latent P3, recorded as a follow-up (fold it into the next build if one happens): a hub→Shop client click and then a client navigation to /accounts#wanted-accounts doesn't land, because deliberate() treats the reused h1 (tabindex -1, focused by RouteFocus) as the page's own focus. No in-app link takes that path today.
- 28 Nov round 40: art director AGREE on build 43 (AL1 cold and client at three widths, focus on the section, CLS 0; #purchase-review unchanged; a missing fragment waits 2 s then focuses the h1; "Your goal" fine at 390; the admin "Action" select is unreachable in the fixture, since all shop orders are completed or expired). Home/hub are 26–28 px shorter only because the mock's figures went stale at 16:57 UTC (fixture state).
- 28 Nov round 40: ui-ux-pro-max AGREE on build 43 (AL1 cold 2× per width and by in-page click, CLS 0, focus on the section; the router-navigation CLS 0.25–0.32 is the page swap itself, the same without the hash; #purchase-review 32/32; "Your goal" clean in 18 phone loads). Note: under heavy machine load (5 timeouts, kept as attempt 1) it saw one brief "Overview" on /progress that didn't recur in 32 clean loads. Recorded as a watch item, not reproduced.
- 28 Nov round 40: threejs AGREE on build 43 (AL1 9/9 cold plus clicks at three widths; #purchase-review 12/12; route focus as documented; "Your goal" fine; 6 sweep visits that timed out during the outage were rerun clean, giving 3,012/3,012). Pending: design-taste and unslop.
- 28 Nov round 40: unslop AGREE on build 43 (AL1 9/9 cold at three widths; #purchase-review unchanged; smoke clean, money identical on 1,689). Pending: design-taste only.
- 28 Nov round 40: design-taste AGREE on build 43 (AL1 cold, signed in and out, at three widths, CLS ≤ 0.0006; #purchase-review unchanged; route focus as documented; "Your goal" fine; 400 cold loads max 0.0088, the known shift).
- **Round 40 closed: implementer A and all seven reviewers AGREE on build 43, with no objection.** The first unanimous round since round 34. Recorded follow-ups (not blocking): impeccable's latent route-focus P3 (hub→Shop then a client navigation to #wanted-accounts); the stray space in "New support reply , unread"; the homepage's per-game discovery requests; the earlier load-shift and leave-guard follow-ups.
- 29 Nov, after release: owner decision "ok bring back accounts and for shops do the middle option then deploy". Account cards show the listing's own thumbnail (emblem plate as fallback); shop cards show the asset-2 cut-out behind the amount. Independent senior designer review: **PASS** with five P3 findings. Fixed: featured passes and bundles now use the shop plate, pictures hide in forced colours, card `sizes` match the drawn width, DESIGN.md says "largest text". Kept: the account alt "{title} — title image". Not checked: a listing with a video, WebKit.
