# PLAYORA Three.js implementation prompt

A ready-to-send instruction for the agent that will implement the PLAYORA Three.js experience in `/Users/arshia/Projects/sites/boosting`. It follows `docs/redesign/threejs-experience-spec.md` (the design) and was aligned with it on 13 November 2026. Preparing this file changes no authority: **sending the prompt below is what authorizes local implementation.** It excludes commits, pushes, deployment and live transactional tests.

Copy from "Task" to the end.

## Task

Implement the PLAYORA Three.js experience exactly as designed in `docs/redesign/threejs-experience-spec.md` ("Through the Portal"). Work in `/Users/arshia/Projects/sites/boosting`, on the existing `main` checkout. Carry it through implementation, focused verification, measurement and independent rendered review, and stop at a complete local preview for my review. Do not stop after a plan or a single hero demo, and do not reduce the design to an image-depth effect or animated cards.

The specification is the design authority for everything 3D. Make the choices it makes; where it is silent, choose the option that best keeps its principles (§1) and record the choice. If something in it cannot be built as written, stop that part, record exactly why, finish the independent parts, and report the open decision.

## Authority and boundaries

Read root `AGENTS.md` (especially REDESIGN238 and THREEJS239), `DESIGN.md` (§5.6, §10–§11, §15.4 and the unchanged rest), `docs/redesign/00-audit.md` §5, and the full specification before editing.

I authorize, for this local implementation:

- the scoped design changes listed in the specification's §2.1 and `DESIGN.md` §15.4 items 13–22;
- frontend source changes in the storefront needed to build it, including the specification's layout changes to the home, game hub, boosting list, configurator, package detail, shop item and the order record's confirmation blocks;
- adding exact-pinned dependencies only if the specification requires them (it requires none beyond the `three` 0.187.0 already in `frontend/package.json`; React Three Fiber, Drei, GSAP, post-processing, decoders, physics, audio, XR and WebGPU are out of scope);
- new budget and import-boundary checks described in the specification's §14.6 and §15.5.

Not authorized: commits, pushes, force operations, branches or worktrees, deployment, catalog or content publication, backend/schema/API changes, live orders, invoices, funds, messages or customer-data tests, weakening CSP, or changing an existing check to make it pass. Existing release approvals are consumed and not reusable. Keep every audit §5 invariant and every business, financial, security, privacy and authentication rule.

## Preserve existing and concurrent work

- Start with a fresh `git status`/diff and record the source identity. The checkout contains other people's uncommitted work (documents, `frontend/app/home/cameo/`, prototypes, `.impeccable/` and more). Never reset, stash, delete or overwrite it.
- `frontend/app/home/world-depth/` and `frontend/app/preview3d/` are untracked experiments, not approved implementation. Follow specification §17: reuse what it names (eligibility checks, poster-identical start frames, depth-plate approach, sprite-cell token texturing, the `?3d=preview` gating pattern for the preview period), drop what it drops (particles, fireflies, idle drift, bobbing, pointer light, card tilt), and replace their hooks in `root.tsx`, `home/page.tsx`, `catalog/game-shell.tsx` and `catalog/rank-goal-fields.tsx` with the `<Stage>` integration. **Do not delete their files.**
- `docs/redesign/06-3d-plan.md` and `docs/redesign/reviews/WORLDDEPTH_3D_2026-11-13.md` are historical evidence. Do not rewrite their results; record new work in new files.
- Re-read complete files before surgical edits. Never replace `AGENTS.md`, `DESIGN.md` or `docs/progress.md` with an excerpt.
- Apply my decisions in specification §20.1 (D-3D-1 to D-3D-7). The existing in-house depth map is approved for the local implementation and preview only, bound to `frontend/app/home/world-depth/mlbb-depth-768.jpg` with SHA-256 `8f07e0fc930ced1c68a6624560adb093f59727e4598d5e24fc442c3c206f705a`; its publication-rights check stays open. Verify the hash before use; if it differs or the file is missing, use the flat world plate and report it, and do not regenerate the map without a new review.

## What to build (specification sections)

1. **Stage system** (§4): `<Stage>` hosts with SSR posters and reserved size; Static/Light/Full tiers and runtime downgrade; one renderer per document with live-stage election and canvas re-parenting; the per-stage control (Pause / Skip) and the footer "Animated scenes" preference (Auto/On/Off).
2. **Shared world** (§5): procedural portal from the logo O, terrace, plinths, tokens, path and item objects; `scenePalette` from token primitives with a test; the listed materials, lighting, shaders and camera rules; no post-processing.
3. **Home** (§6): hero stage (entrance once per session, service-row view dissolves, camera look and ambient with Pause in Full); layout chosen by width in CSS, never by tier; the story — Paths, Climb (with the navigation-state handoff to the configurator), How buying works as the Handoff — with the sticky stage at ≥ 1024, native-scroll scrubbing and triggered transitions, chapter posters below 1024; section order and conditions; no-JS, failure and unavailability states.
4. **Game hub** (§7) and **Portal passage** compatibility.
5. **Rank Ascent** (§8): the read-only view model from the real form state, composition (division notches, star pips, path, same-family climbs, loadout tray for heroes and play-together only — no win-rate, delivery or lane markers), a stage that is never sticky, camera and transitions, plinth selection through the target card's existing handler, layouts per width, Review-step removal, CSS RankStage as static tier and fallback.
6. **Packages and products** (§9): Climb preview on the boosting list (≥ 1024), a still package stage, and the inspectable shop item stage for shared-art diamond items only (eligibility from the card's existing `sharedGameArt` test and amount parser); no 3D on accounts or news.
7. **Confirmation moments** (§10): request received, payment confirmed (MLBB lobby-entry and neutral variants), completed — with the exact conditions of §10.2 (payment only while still `queued` and unassigned; boost completion only with a customer-visible refund indicator), most-advanced-only and removal when the state moves on, fail-closed storage, first-observation played flag written before playback, Skip, text first, static finals, removal on refund or cancellation, and no access from scene code to order-mutating functions.
8. **Architecture** (§14): imperative Three.js r187 (no Fiber), the module responsibilities, SSR safety, lazy loading after `load` + idle, demand rendering, lifecycle and disposal, context loss, Strict Mode safety, CSP compliance with no workers/WASM/blob URLs, commerce import boundaries, and no 3D code in the booster or admin builds.
9. **Assets** (§16): the manifest (`app/scenes/assets.ts` and `docs/brand/playora/scenes/MANIFEST.md`), procedural textures generated at build, and the poster pipeline (headless Chromium via the repository's Playwright, AVIF/WebP/JPEG at 480/768/1200/1680 w). Load no asset without a recorded rights status; use no game client models, UI, fonts, music or voice.

Motion is governed by §12, accessibility by §13: ambient only on hero and hub stages in the Full tier, stopping after 20 s idle, with a visible Pause; everything stops off-screen and in hidden tabs; every scene input has an HTML equivalent; no text motion, scroll interception, flashing, card tilt or motion near money.

## Sequence

Follow specification §18:

- **S0** Reconcile and measure the current home baseline (§15.3 step 1).
- **S1** Host + hero slice. Measure every §15.1 category on the production build served by `server.mjs` with production headers. **If the shared runtime, startup or hero targets are missed, apply §15.4 in order and report before expanding.**
- **S2** Configurator Rank Ascent. **S3** Home story. **S4** Hub, boosting list preview and package stage. **S5** Shop item stage. **S6** Confirmation moments. **S7** Qualification.

## Verification

- Use the repository's scoped stage checks and focused tests under the standing full-suite pause; dependency or build changes may broaden the required checks. Do not run `make full-gate` without separate authority and do not bypass hooks or checks.
- Keep existing regressions green and unchanged: rank keys, bounds and package scope; consent reset; request-key recovery and 409; wallet pay guards and double-submit; pending versus paid states; drafts across polling and navigation.
- Add meaningful tests: tier selection and preference changes; the Ascent view model against real form states; the climb navigation-state handoff (applies only without a saved draft and only after catalog validation); every row of the §10.2 mapping, including polling, remount, Strict Mode, refresh, Back, ended and refunded orders; no scene chunk requested on routes without stages; no `three` in booster/admin bundles; no import from scenes into order, payment, wallet or identity modules; no leaked canvases, contexts or listeners after repeated navigation.
- Measure per §15.3: transfer per category cold and warm, frame distributions, startup, LCP/CLS/INP, estimated GPU memory, desktop reference and phone reference. Label localhost desktop numbers as such; emulation is not a phone pass; report missing physical-device coverage as an open limit. Record results in a dated file under `docs/redesign/reviews/`.
- Rendered review at 320, 390, 768, 1024 and 1440 px and 200% zoom, with keyboard, focus, loading, failure, reduced motion, Save-Data, forced colours, context loss, resize/orientation, back/forward and the empty/unavailable states of each surface. Chromium, Firefox and WebKit; screen readers and physical phones where available.

## Reviews

Use independent reviewers: a senior UI/UX designer (rendered design gate, `docs/redesign/DESIGN_CHANGE_GATE.md`), a senior engineer (commerce boundaries, state derivation, CSP, lifecycle) and a performance/accessibility reviewer (measurements, fallbacks, WCAG 2.2 AA). Reviewers report; implementers fix; the same reviewer verifies until an explicit scoped PASS. A review of the specification or of earlier experiments is not a pass for the implementation. Keep failed rounds and their evidence.

## Skills

Open each skill's `SKILL.md` when its phase starts: `threejs-web` and `impeccable` for direction; `threejs-scene` and `threejs-html` for integration; `threejs-animation` and `threejs-interaction` for the story and the configurator; `threejs-product-viewer` for inspect; `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-shaders` and `threejs-assets` for the world; `threejs-accessibility`, `threejs-performance` and `threejs-testing` throughout; `threejs-debugging` when needed; `threejs-deployment` only to verify build and asset delivery, never to publish. Do not use `threejs-r3f`, `threejs-postprocessing`, `threejs-physics`, `threejs-audio`, `threejs-xr` or `threejs-webgpu`; the specification excludes them.

## Delivery

Deliver the working local preview; a concise changed-file summary; the asset manifest; the measurement file with every §15.1 category; the review records; and a truthful list of remaining limits and open owner decisions (including §20 of the specification). Stop before commit, push or deployment. Keep progress updates brief; finish independent work when one asset or external check is unavailable and record that limit precisely.
