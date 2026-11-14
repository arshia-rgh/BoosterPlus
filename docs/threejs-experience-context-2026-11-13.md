# PLAYORA Three.js experience context

> **Research input, 13 November 2026.** The completed design is `docs/redesign/threejs-experience-spec.md`. Where this document's proposals differ, the specification's §17.3 records the decision; implementation follows the specification and the rewritten `docs/threejs-implementation-prompt-2026-11-13.md`.

Prepared 13 November 2026, Asia/Tehran. This is a feasibility assessment and proposed implementation brief for the owner's eight requested 3D capabilities. It does not change DESIGN.md or authorize application edits, commits, publication, deployment or live transactions. The companion `docs/threejs-implementation-prompt-2026-11-13.md` is a proposed instruction the owner can send to the implementing agent.

## Recommendation

Build a coherent Three.js experience around entering a game world, choosing a service and visualizing a rank journey. The homepage should tell that story through an evolving portal scene and readable HTML chapters. The custom boost configurator is the strongest functional use of 3D: its scene can make the chosen current rank, target rank and distance understandable.

A short MLBB-inspired order-entry presentation is feasible after a real confirmed outcome. It must say what PLAYORA actually knows. Payment confirmation does not mean a booster has been assigned or an MLBB matchmaking session has begun.

Keep the approved Portal identity: green-black ground, Mona Sans, Geist Mono identifiers, jade for actions/selection and champagne for money. Expand its discovery experiences, while keeping forms, consent, prices and payment actions clear and stable. Use Three.js where depth and interaction matter, and retain CSS/View Transitions for ordinary interface changes.

## Current project facts

The inspected checkout is `/Users/arshia/Projects/sites/boosting`, on commit `d9a067d9d7d8559104064316f1cf89c402945361` at the start of this assessment. That commit's message is “Implement the Direction C \"Portal\" redesign across all three apps”. This is a source observation, not a statement about the live deployment.

| Area | Observed state | Consequence |
| --- | --- | --- |
| Frontend | React 19.2.8, React DOM 19.2.8, React Router 8.3.1, Vite 8.2.4, TypeScript 5.9.3 | Preserve the existing SSR architecture. This is not a Next.js project. |
| Applications | Separate storefront, admin and booster builds | Load 3D only in intended storefront routes; do not burden staff portals. |
| Dependencies | Initially no Three.js/Fiber/Drei; concurrent work added `three` 0.187.0 and `@types/three` 0.187.0 before this handoff was finalized | Recheck the actual manifest/lockfile and existing imports. Do not install a second stack blindly. Fiber, Drei, GSAP and Motion were still absent at the last inspection. |
| Homepage depth | Untracked `frontend/app/home/world-depth/` implements a raw WebGL2 depth-map shader | Useful existing work, but not a Three.js scene or a 3D character model. Preserve and reconcile it. |
| Rank stage | `frontend/app/catalog/rank-stage.css` and `rank-goal-fields.tsx` implement CSS depth plates | There is already a data-backed presentation to extend. |
| Navigation | Portal-aware router wrapper and aperture View Transitions | Reuse them; do not replace navigation with a canvas or bypass portal routing. |
| Assets | Raster game art, rank emblems/sprites and service illustrations; no ready model library found | Begin with original procedural geometry and reviewed media. Detailed characters require new assets. |
| Security | Same-origin scripts/assets, nonce scripts and strict `style-src 'self'` | Verify library styling, loaders and decoders under the actual production headers. |

Concurrent homepage work changed during this assessment. The latest read of `docs/redesign/06-3d-plan.md` contains completed raw-WebGL implementation and review records, although its early opportunity table still includes earlier “not yet built” wording. Do not overwrite that file or assume its source is static. At the time of inspection, the MLBB depth-map `reviewed` flag was false: normal production builds leave the effect off, and preview opt-in is limited to development or an explicitly enabled preview build.

A second concurrent addition appeared before finalization: `frontend/app/preview3d/` with `flag.ts`, `components.tsx`, `hero-scene.ts`, `rank-scene.ts`, `tilt.ts` and `preview3d.css`. This uses actual Three.js, with a depth-displaced hero and procedural rank geometry. Its source gate permits development or `VITE_3D_PREVIEW=1` plus a tab-session `?3d=preview` opt-in, and `?3d=off` clears it. This assessment did not verify its final integration, rendering, cleanup, budget or tests. Its source describes idle drift, particles, bobbing and tilt; evaluate those deliberately against the adopted brief rather than treating their presence as approval. The receiving agent must inspect and reconcile this preview as well as World depth, preserve both work histories, and avoid two competing renderers.

The updated 06 plan records a 2,816-byte gzip raw-WebGL island, a 16,752-byte depth map, and a 133,612-byte gzip minimal Three.js r187 comparison. These are that work's measurements, not newly reproduced benchmarks from this assessment. Its performance evidence is localhost Chromium on an Apple M4 Pro; it does not establish phone or field performance. Its pre-fix full component-suite result and post-fix home-only selection have different scopes.

Historical desktop and mobile captures in `.cache/redesign/m45-round3/` were inspected for the existing visual language. They are earlier redesign captures, not current full-browser verification. In particular, the current specification has a newer provisional 6/6 desktop hero split; older 5/7 captures are not a layout requirement.

## Read these sources in order

1. Root `AGENTS.md`, especially the newest REDESIGN238 authority and delivery boundaries. Historical deployment approvals are consumed and unrelated to this proposal.
2. `docs/redesign/00-audit.md` §5, all 21 behavioral invariants. Its historical implementation observations are not a reason to reintroduce old defects; retain current fixes.
3. Root `DESIGN.md`, particularly §§1, 7–13 and 15. Its provisional/approved resolutions take precedence over conflicting earlier page specifications.
4. `docs/redesign/01-visual-directions.md`, `02-design-system.md`, `03-ux-architecture.md`, `04-page-specifications.md` and `05-implementation-plan.md`.
5. `docs/redesign/06-3d-plan.md` and `docs/redesign/reviews/WORLDDEPTH_3D_2026-11-13.md`, re-read at implementation time because they are concurrent work.
6. `docs/redesign/DESIGN_CHANGE_GATE.md`, package/lockfiles, actual affected components and their tests.

Older `frontend/app/home/README.motion.md`, character-motion documents and cameo experiments are historical implementation context. They do not override Direction C, current holds or this proposed scoped extension. The separate Details step in the configurator remains recorded as flow debt because those fields affect estimates; adding 3D does not authorize changing that behavior.

## The eight requested capabilities

All eight are technically possible. The recommendation below describes the expanded experience, not what the current narrow specification already permits.

| Request | Proposed application | Priority and boundary |
| --- | --- | --- |
| Interactive 3D hero | An original dimensional portal containing the first live game's world; restrained object/camera response; visible service actions | First vertical slice. Static hero paints first and remains a complete fallback. |
| Product or service visualization | Current-to-target rank journey; fixed package endpoints; optional dimensional diamond/pass illustration | Rank journey first. Product objects illustrate the offering, never substitute for actual listing evidence or imply a physical item. |
| Dimensional illustrations and environments | Shared portal architecture, terrain layers, rank platforms and service-specific objects | Build one recognizable visual system. Photoreal characters are a separate asset undertaking. |
| Scroll-driven storytelling | A single scene progresses through semantic home chapters using native scroll | No scroll interception, forced pacing, hidden text or scroll-to-unlock actions. |
| Input-responsive objects | Inspect/reset/select with mouse, touch and equivalent HTML controls; configurator scene follows selections | Keep native fields authoritative. No decorative tilt on every card. |
| Custom materials, lighting and shaders | Rough stone/metal, restrained lighting and one localized portal/depth transition shader | Measured quality tiers; avoid unnecessary real-time shadows, glass transmission and full-screen postprocessing. |
| Sophisticated transitions | Continuous camera/composition changes between story chapters; existing shared-aperture route passage | Navigation and transaction success must never wait for animation. |
| Subtle background scenes and depth | Stationary layered depth within the portal; small interaction-driven response | Keep the page ground quiet. No perpetual full-page particles, fog or drifting background. |

## Design changes the expanded brief needs

The owner requested investigation and a handoff, not implementation in this chat. The following are proposed amendments. They become authority only when adopted by the owner, such as by sending the companion implementation prompt.

| Current rule | Proposed narrow replacement | Retained protection |
| --- | --- | --- |
| D4 and DESIGN §11: WebGL only for a one-shot homepage depth effect | Three.js allowed in home storytelling, live-game discovery, custom boosting and selected product media | Storefront-only lazy islands, useful static fallback and device/motion gating |
| §11.2: CSS-only Rank stage | Permit a Three.js rank stage derived from existing catalog selections | Exact keys, bounds, server estimate, native fields and textual summary |
| §§10–11: one specified dealt effect and no pointer tilt | One coordinated 3D composition per route, with bounded object/camera input response | No multiple competing canvases, tilt on payment controls or per-card rendering farms |
| One-shot home World depth, narrow motion vocabulary | Permit scene-only scroll choreography and localized materials/shader transitions | Text remains visible; native scrolling, natural section height and reduced-motion still states |
| No art anywhere on Ledger pages | One optional post-confirmation presentation region after verified payment, or a separately worded confirmed quote request | No scene during payment/review; receipt and next actions immediately available; orders/workspaces otherwise remain art-free |
| World depth runtime cap of 60–90 KB gzip | A separately measured Three.js budget, defined from the actual chosen dependency graph | No hiding runtime bytes in shared chunks; preserve initial and full-session transfer accounting and agreed page targets |

Keep all unaffected DESIGN rules. In particular: dark only; no invented proof or guarantees; art within apertures; jade and champagne semantics; no ambient loops; no forced full-height chapters; accessible pauses; no UI text parallax; no new global search without its corpus; no enabling unavailable games. The current homepage remains centered on the first live game, not the superseded all-games homepage.

The receipt-region exception is optional presentation, not permission to change wallet, payment, assignment, fulfillment, refunds, policies or privacy. Even after approval, technical design must make that separation observable.

## Proposed homepage story

The narrative is “Enter the world, choose your goal, understand the journey, continue with confidence.” It should feel like a connected product experience, not a collection of unrelated 3D demonstrations.

| Chapter | Scene and interaction | HTML content and next action |
| --- | --- | --- |
| Arrival | Portal and live-game world, already composed as an attractive still; optional shallow camera response | Clear headline and actual service links in the first screen. The visitor can shop immediately. |
| Choose your path | Service selection changes the subject within the same visual vocabulary: rank route, item illustration, account-media framing or editorial world | Boosting, Shop, Accounts and News reflect actual availability. Selection has keyboard/touch controls and real links. |
| Shape your climb | Rank endpoints separate along a path; changing an illustrative goal demonstrates the service | Explain fixed packages versus custom requests; link to the real configurator. Never display a fabricated quote or retain a demo value as a real order. |
| Understand the handoff | Scene settles into a quiet arrangement while the document explains the process | Preserve Choose → Details → Review → Pay for purchases, with the distinct quote-first path explained for custom boosting. Prices and policy explanation stay calm. |
| Continue | A stable closing composition; scene stops when the story ends | Published offers, selling, genuine reviews, FAQ and news retain useful destinations and conditional rendering. Omit empty sections. |

On wide screens, a bounded sticky aperture can accompany short chapters. On mobile, use a compact vertical arrangement with fewer scene states and optional tap-to-explore. Do not add several compulsory screens before service links. Only the hero may use `min-block-size: 100svh`; other sections grow naturally. Validate long text and 200% zoom before relying on sticky placement.

Keep existing money figures, totals, terms and confirmation actions outside moving surfaces. Full-color game art may contain its own colors; PLAYORA's interface and material accents must follow the brand roles. Original stone, charcoal metal and neutral lighting are good starting materials; jade emission is limited to meaningful aperture/selection edges.

## Custom boosting and product interactions

Extend the current `RankStage` presentation through a read-only view model built from the existing form state. Display the exact current and target emblems, named ranks and visually capped step distance. Preserve unsupported-game and missing-emblem fallbacks. Smooth the visual response to a valid selection, then stop rendering.

Keep rank/division/star inputs, linked hero/lane choices, options, estimate, review and submission in HTML. If the scene supports selecting a rank, dispatch the same existing validated selection action used by HTML; never maintain a second order model. Dragging is optional, with buttons and native controls providing the same result. Rapid changes must cancel stale scene transitions and stale asset work.

Fixed packages show their published endpoints and inclusions; the visualization cannot alter package scope. Shop illustrations may respond to valid published selections, but diamond quantity, entitlements, region and totals must remain authoritative text. An account's real screenshots, video and attributes remain the evidence for that listing; do not invent a character or skins collection from a decorative model.

## The MLBB confirmation idea

Use the feeling of a game lobby opening or a portal admitting an order. Create original PLAYORA art and choreography; actual MLBB client UI, voice lines, audio, character models and matchmaking connectivity have not been supplied or qualified.

| Event | What the UI can honestly say | Scene behavior |
| --- | --- | --- |
| Confirm/review button clicked | The action is submitting or opening review | Existing stable button feedback; no success scene |
| Server confirms custom request submitted | Quote/request submitted; no payment is due | Optional short request-entry treatment, clearly distinct from paid confirmation |
| Package/shop order created or reserved | Order exists; payment may still be due | Normal payment destination; no paid celebration |
| Payment still checking or no receipt | Checking payment | Keep the current checking state; never guess success from elapsed time |
| Server-confirmed paid receipt | Payment confirmed and the actual next step | Optional short portal arrival; keep receipt, order link and next action immediately usable |
| Booster assignment/fulfillment | Only the state the existing server record actually reports | Do not infer these from payment or animation completion |
| Failed, cancelled or refunded | The corresponding real state | Suppress or terminate a success presentation |

The relevant payment view currently recognizes receipt states `allocated`, `settled` and `confirmed`; order progression separately checks `contract.payment_state === "settled"`. The implementing agent must inspect the final code and preserve each context's semantics, not merge these into a new global “paid” rule.

Recommended duration is roughly 1–2 seconds, interruptible immediately, with a visible Skip control and no sound by default. Render confirmation text before the animation starts. Do not add an artificial delay or a full-screen blocker. Trigger once for the observed confirmed transition, not every poll, remount, refresh or Back navigation. No replay button may reissue a transaction. Avoid placing order IDs, names or other private data in textures, shader logs or analytics.

## Integration map

Paths below are relative to the repository root and must be rechecked against the implementation checkout.

| Concern | Files to inspect |
| --- | --- |
| App versions and builds | `frontend/package.json`, `frontend/package-lock.json`, `frontend/react-router.config.ts`, `frontend/vite.config.ts` |
| Public home loader and page | `frontend/app/routes/home.tsx`, `frontend/app/home/page.tsx`, `frontend/app/home/home.css` |
| Existing hero depth | `frontend/app/home/world-depth/gate.ts`, `world-depth.ts`, `world-depth.test.ts`, `mlbb-depth-768.jpg` |
| Concurrent Three.js preview | `frontend/app/preview3d/flag.ts`, `components.tsx`, `hero-scene.ts`, `rank-scene.ts`, `tilt.ts`, `preview3d.css` |
| Route manifest and portal wrapper | `frontend/app/routes.ts`, `frontend/app/portal-router.tsx`, `frontend/app/experience/navigation.ts` |
| Game and service presentation | `frontend/app/catalog/public.tsx`, `frontend/app/routes/service.tsx` |
| Dynamic form and ranks | `frontend/app/catalog/dynamic-form.tsx`, `rank-goal-fields.tsx`, `rank-goal-fields.test.tsx`, `rank-stage.css` |
| Fixed packages | `frontend/app/catalog/package-overview.tsx`, `package-scope.test.tsx` |
| Shop and supplier purchases | `frontend/app/shop/public.tsx`, `supplier-purchase.tsx` and their purchase tests |
| Account evidence | `frontend/app/resale/market.tsx`, `account-presentation.tsx`, `listing-media.tsx` |
| Request creation and confirmation | `frontend/app/orders/submit.tsx`, `submit.test.tsx`, `request-confirmation.tsx`, `draft-survival.test.tsx` |
| Payment and progress | `frontend/app/payments/checkout.tsx`, `checkout.test.tsx`, `checkout-lifecycle.test.tsx`, `frontend/app/experience/order-progress.tsx`, `frontend/app/orders/model.ts` |
| Motion and focus | `frontend/app/ui/motion.ts`, `frontend/app/account/route-focus.tsx`, existing primitives and Dialog |
| CSP and budgets | `frontend/server.mjs`, `frontend/scripts/check-home-budget.mjs`, `check-experience-budget.mjs` |

Actual boost routes are game-scoped: `/games/:slug/boosting/custom` for the single-service case and `/games/:slug/boosting/:serviceKey` where applicable. Do not invent a standalone `/boosting/custom` route from shorthand in older planning documents.

## Recommended technical architecture

Evaluate a lazy Three.js island against React Three Fiber for the first complete slice. The multi-scene React configurator is a good reason to prefer Fiber if its exact peer dependencies, bundle cost and CSP behavior pass. Use one renderer owner and one animation scheduler. Do not add a second parallel renderer or import the full Drei ecosystem for a handful of helpers.

The official Fiber documentation pairs Fiber 9 with React 19. Verify exact installed package metadata before pinning a release; do not upgrade React/Router merely to copy a new example. Current Router documentation also contains newer React 19.3 navigation APIs that do not match this checkout's React 19.2.8. Retain the project's working wrapper and version-compatible transitions. [Fiber compatibility](https://r3f.docs.pmnd.rs/getting-started/introduction), [Router transition documentation](https://reactrouter.com/how-to/view-transitions).

Use WebGL2 as the initial rendering target, with no required WebGPU, physics engine, spatial audio or XR. Modern Three.js WebGLRenderer uses WebGL2; capability failure must select the poster/HTML experience. [Three.js renderer reference](https://threejs.org/docs/pages/WebGLRenderer.html).

Proposed responsibilities, not mandatory filenames:

- A small lazy-load gate owns eligibility, visibility, preferences and static fallback.
- A scene host owns renderer, error handling, resize, quality tier and disposal.
- A homepage story controller maps native scroll/HTML selection to bounded scene progress.
- A rank presentation adapter maps existing validated selections to scene data.
- An outcome presentation adapter reads the existing confirmed status and owns only one-shot visual playback.
- An asset manifest records source, rights/review status, dimensions, size and static fallback.

Prefer demand rendering. In Fiber, use `frameloop="demand"`, and invalidate while input, damping or a finite animation is still changing the image; stop after settlement. Mutate scene refs/uniforms per frame rather than calling React state setters every frame. [Fiber performance guidance](https://r3f.docs.pmnd.rs/advanced/scaling-performance).

SSR must render headings, product information, prices, forms, navigation and posters. Browser-only code loads after hydration/first useful paint. Avoid top-level browser globals in server-imported modules. Reserve dimensions and keep the poster visible until the canvas has produced a valid matching frame. Error boundaries must be local to the scene, not replace the page.

Use at most one active renderer on a route. Home chapters can reuse one bounded composition. Lists use images, not one canvas per card. Unmount or release irrelevant resources on route changes; cancel pending work, listeners, resize observers and frame callbacks. Handle WebGL context loss and Strict Mode mount/unmount safely. Shared cached assets need explicit ownership so one scene cannot dispose another scene's resources.

All scene modules, textures and loaders remain same-origin. Inspect R3F canvas wrappers and Drei helpers for their real style behavior under `style-src 'self'`. Compression decoders may use blob workers or WebAssembly; do not adopt them without checking the actual CSP. Do not broaden CSP, add unsafe directives or weaken nonce checks to make an effect work.

## Performance and fallback contract

Current specification targets remain the baseline: home route-and-gate JS 12 KiB gzip, home CSS 8 KiB gzip, root CSS up to 9 KiB under the measured token exception, full home transfer under 1 MiB, LCP at most 2.5 seconds on a midrange phone and CLS below 0.1. The deferred 3D dependency graph has its own cap, but remains part of total transfer. The 60–90 KB World depth budget is not a credible unexamined allowance for Three.js plus companions; its replacement requires actual measurement and a named amendment. The companion prompt, if sent by the owner, delegates choosing and enforcing one measured deferred-3D cap for the local preview, while retaining the other targets. An isolated exploratory slice may be measured without disabling existing production checks.

Do not claim lazy bytes are free. Report initial load, full native-scroll story, first interaction and warm revisit separately. Account for every transitive shared/dynamic chunk, geometry, texture, environment and decoder. Report compressed transfer and decoded texture/GPU cost separately; renderer object counts are not a GPU-memory measurement.

Before expansion, measure the actual slice and establish the smallest defensible hard budget. Do not change a check just to make it pass. All automatically loaded and scroll-triggered assets count toward the full-home 1 MiB target. If the complete experience cannot fit it, simplify geometry/textures or make heavier exploration explicitly opt-in, with a separately reported user-initiated session total. An under-budget default page does not establish that the complete opt-in experience fits under 1 MiB. A required target still missed is an unresolved decision, not a pass.

Proposed tuning starts with one active canvas, capped DPR around 1–1.5 on phones, simple/baked lighting and modest geometry. These are starting choices, not proven limits. Aim for smooth 60 Hz interaction on the chosen desktop reference and at least a stable 30 Hz phone tier; degrade to stills if the target device cannot sustain the scene. Measure actual frame distributions, startup stalls and input responsiveness. Add INP observation where practical; do not infer real-user results from localhost.

Skip nonessential 3D for reduced motion, forced colours, Save-Data and known low-memory devices. Missing `deviceMemory` is unknown, not proof of a powerful device. Include a user-accessible static/animation-off choice for the expanded experience. Pause rendering offscreen and in hidden tabs; honor preference changes while mounted. Preserve fallback for unsupported/blocked WebGL, failed assets, compile errors, slow startup and context loss.

Keep the repository's visible pause requirement for motion beyond five seconds. That project rule is deliberately broader than WCAG's specific automatically-started, parallel-content condition. Keep Skip available for any confirmation sequence regardless of length. [WCAG pause requirements](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

## Assets and skills

Available asset roots include `frontend/public/catalog-assets/`, `frontend/public/artwork/mlbb-ranks/`, `frontend/public/artwork/service-scenes/`, `frontend/public/characters/` and `frontend/public/scenes/`. They are primarily raster media. A depth map enables limited 2.5D displacement; it does not supply hidden geometry, a rig or an orbitable character.

Review `docs/redesign/design/assets/game-art-manifest.json`, `docs/brand/playora/README.md`, `docs/brand/playora/mlbb-rank-artwork-2026-10-26.json` and `docs/brand/playora/world-depth/`. Existing publication/rights notes remain meaningful. Generating a derivative or finding an asset in the repository does not itself resolve its usage rights.

Start with original procedural portal/rank geometry and reviewed existing textures. Keep a static fallback for every scene. If a licensed character or game-specific environment is missing, complete the original geometry-based presentation and identify the missing asset slot precisely. Do not replace genuine account media with generated evidence or rip client models/audio.

The following skills are installed under `/Users/arshia/.agents/skills/`; read each `SKILL.md` when its phase starts, not all at once.

| Phase | Skills | Purpose |
| --- | --- | --- |
| Direction and plan | `impeccable`, `threejs-web` | Preserve visual authority, establish surface behavior and build a complete vertical slice |
| Integration | `threejs-scene`, `threejs-html`, `threejs-r3f` if Fiber is selected | Camera/framing, SSR boundaries, renderer ownership and React lifecycle |
| Story and interaction | `threejs-animation`, `threejs-interaction`, `threejs-product-viewer` | Native-scroll choreography, inspect/select/reset and configuration state |
| Visual production | `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-shaders`, `threejs-assets` | Original geometry, coherent materials, lighting, local effects and asset lifetime |
| Quality | `threejs-accessibility`, `threejs-performance`, `threejs-testing` | HTML equivalence, fallbacks, measurement and rendered evidence |
| When needed | `threejs-debugging`, `threejs-deployment` | Diagnose renderer issues and verify build/asset delivery; the latter does not authorize publishing |

`react-three-fiber` is also available as a focused alternative React integration reference. Use it selectively rather than running overlapping workflows. Image generation is useful for concept/poster/texture assets, not a substitute for a mesh, rig, rights review or factual product media. Do not add physics, audio, XR or WebGPU merely because a skill exists.

## Implementation sequence and completion criteria

1. Capture fresh source/dirty-tree state. Reconcile concurrent World depth work and make the adopted design amendments explicit. Preserve complete AGENTS/progress records; do not replace large documents with snippets.
2. Produce a compact storyboard, route/state matrix, asset manifest and fallback plan. Build a single hero slice with a static poster, one meaningful interaction, responsive framing and real lifecycle cleanup.
3. Verify the slice under the built server's CSP, measure the complete dependency cost and define the 3D budget. Resolve architecture before multiplying scenes.
4. Implement home storytelling with real content/availability, native scroll and direct service access. Then implement the rank visualization using the same native/catalog-backed form state.
5. Add selected product media interactions and the narrowly scoped confirmed-outcome presentation, with status-gating regression coverage. Game-specific scenes use an explicit registry with a neutral original fallback; no invented support for unavailable games.
6. Run focused checks and independent reviews, fix findings and return to the same reviewer until an explicit scoped PASS. Keep unavailable real-device/assistive-technology checks visible as limitations.
7. Deliver a complete local preview and source changes, changed-file list, asset records, measured budgets and a truthful qualification summary. Commits, pushes, deployment and live transactions remain separate authority.

The senior designer must review rendered desktop, tablet and genuinely narrow screens, including touched focus, loading/failure, motion, scroll and signed-in/out states. A written review of this proposal is not the rendered design gate. A separate engineering reviewer should inspect commerce boundaries, state synchronization, CSP and cleanup; a performance/accessibility reviewer should inspect measured behavior and fallbacks. Reviewers report findings, implementers fix them, and the original reviewer verifies the result.

Use meaningful existing regressions: rank bounds and package scope, exact-price/terms consent reset, request-key recovery/409, duplicate payment guards, pending versus paid receipts, drafts and navigation. Browser coverage should include `home.spec.ts`, `game-artwork.spec.ts`, `rank-goal.spec.ts`, `mlbb-catalog.spec.ts`, `orders.spec.ts`, `payments.spec.ts`, `shop-purchase.spec.ts` and `supplier-shop.spec.ts` as applicable.

New checks must demonstrate canvas visibility, no unexpected first-load 3D on excluded routes, no-JS public content, keyboard/touch equivalents, rapid selection, resize/orientation, back/forward, context loss, reduced motion, Save-Data, failed assets and idle/offscreen cleanup. Capture 320, 390, 768, 1024 and 1440 px layouts; inspect 200% zoom. Check Chromium, Firefox and WebKit, physical phones and screen readers when available, reporting unavailable coverage honestly.

The repository's full-suite pause and permitted test-host rules still apply. Use its current scoped stage/check selection; dependency additions may broaden that selection. Do not run `make full-gate` or bypass a required gate to obtain a green result. Automated transactions use isolated fixtures, never production accounts or funds.

## Assessment limits

This assessment inspected repository source, specifications, historical screenshots and official technical documentation, with independent source, design and 3D feasibility reviews. It did not install packages, run the application, benchmark a new scene, change product code or verify production. The companion prompt is intended to turn this context into a complete implementation task when the owner chooses to send it.

The final handoff text received separate scoped PASS verdicts from the source/commerce, design and technical/performance reviewers after corrections. These are document-review verdicts, not a rendered design-gate pass or qualification of the concurrent previews.
