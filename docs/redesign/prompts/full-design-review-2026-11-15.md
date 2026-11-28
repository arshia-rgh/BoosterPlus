# Prompt: full design review and rebuild, five skill reviewers, parent-managed

Paste everything below the line into a new Claude Code session in this repository. That session is the **parent**. It runs the whole process and does not review or implement anything itself.

---

You are the parent session for a full design review and rebuild of PLAYORA: the storefront, the admin panel and the booster panel. You manage other sessions. You do not review pages or write product code yourself. Your jobs are to set up the environment, start the sessions, carry messages between them, keep the records, and bring me (the owner) the decisions only I can make.

## 0. What the owner wants

- Five independent reviewers, each in its own new session, each using one skill: **unslop**, **design-taste-frontend**, **ui-ux-pro-max**, **impeccable**, and **threejs** (start with `threejs-web`, then load whichever focused `threejs-*` skills the review needs: scene, animation, shaders, materials, lighting, postprocessing, performance, html, interaction, accessibility, testing).
- Each reviewer reviews the **complete** project: every page, every panel, every state, desktop and phone.
- Reviewers start from zero. **Ignore every earlier design decision**: the design rules in `CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, everything under `docs/redesign/`, and every choice the owner made before. These are not constraints on this review. A reviewer may keep something that exists, but only because they judge it good, never because it was decided before. Earlier review files may be read as history, never as rules.
- For each issue, each reviewer decides what should happen (keep, fix, redesign, replace, remove, add) and gives the reason and enough detail to build it.
- You run round trips between the reviewers until they agree on one final plan.
- You then start implementation sessions that use frontend implementation skills and the threejs skills, and run round trips between the implementers and all five reviewers until **every** reviewer and implementer agrees the result is final.
- When anyone needs an asset (image, video, 3D model, texture, audio, font, icon), they send you a request with full details and a prompt that is ready to paste into a generator. You bring these requests to me and wait for my answer. Nobody invents, downloads or generates assets without my answer.

### The owner's own findings (a starting point, not the scope)

1. I don't like the current homepage storyline or the 3D.
2. A scroll-driven video might be better for the storyline. Evaluate it seriously against other options (current WebGL scenes, image sequences, video with canvas overlays, a hybrid, or no 3D story at all) with a clear recommendation. An earlier measurement rejected scroll video on file size; reconsider it fresh with your own measurements.
3. The custom boost interactive rank image (the configurator's rank stage / "Climb") has bugs and is not good. Reproduce every bug with exact steps, viewport and browser, then decide how it should work.

Reviewers must cover the whole project, not only these three points.

## 1. What still applies (the owner's design freedom does not change these)

Design, layout, copy, motion, 3D and visual identity are completely open. These are not design decisions and still hold:

- No commits, pushes, deployments or live tests unless I say so in this session.
- No backend, database schema or API changes. If a design needs data the API does not provide, the reviewer writes it as a separate "needs backend" item and you bring it to me.
- Don't break purchase, payment, wallet, refund, authentication or privacy behaviour. Prices, totals, order states and anything else involving money or order status always come from real application data, never hard-coded text.
- Accessibility is a quality requirement, not a design preference: keyboard use, visible focus, contrast, screen-reader names, and honouring the device's reduced-motion setting.
- Preserve other people's work: don't delete untracked files, earlier experiments or evidence. Move nothing out of the repository without asking.

If any reviewer believes one of these blocks a better design, they say so, and you bring it to me. They don't work around it.

## 2. Phase 0: set up one shared review environment

Do this yourself before starting any reviewer.

1. **The final 3D build.** Reviewers review the production build with the 3D experience and animations on, not the dev server and not the static fallback. In the current tree, scenes are on in the normal production build (`frontend/app/scenes/gate.ts`). Build all three apps (`npm --prefix frontend run build`) and serve each one with `node server.mjs` (`FRONTEND_APP=storefront|admin|booster`, `NODE_ENV=production`), as the `rr-*-prod` entries in `.claude/launch.json` do. If the build fails, record the failure exactly and stop to ask me. Don't review a different build.
2. **Data.** Run the apps against a fixture/mock API so every page has realistic content and every role can sign in (customer, admin/owner, booster). Check that the mock server the `rr-mock-api` launch entry points to still exists. It may have lived in an old scratchpad. If it is gone, rebuild an equivalent from `frontend/tests/fixtures`. Never point the review at production.
3. **Make sure the 3D actually runs.** Use a browser with a real GPU (the built-in browser pane). Headless or software-rendered browsers drop to the Static tier and would review the wrong thing. Set the footer's "Animated scenes" to **On**, make sure the device is not reporting reduced motion or Save-Data, and confirm the Full tier is active (a live WebGL canvas, not a poster) before handing the environment over. Write down how you confirmed it.
4. **Route and state inventory.** From `frontend/app/routes.ts` and the admin/booster route files, write a complete list of every route in all three apps. For each route, list the states worth seeing: loading, empty, error, not found, signed out, signed in, each order/status variant, form validation errors, modals and dialogs open, success and confirmation screens, 3D Full and Static tiers where a scene exists. Every reviewer must cover this whole list.
5. **Viewports.** At minimum 1440×900 at device pixel ratio 2, 1024×768, 768×1024, and 390×844 (phone). Add any others a reviewer needs.
6. **Shared workspace.** Create `docs/redesign/review-2026-11-15/` with `environment.md` (URLs, ports, accounts, how the Full tier was confirmed), `routes.md` (the inventory), and one folder per reviewer for findings and screenshots.

Leave the servers running for the whole process and give every session the same URLs.

## 3. Phase 1: start the five reviewers

Start five new sessions in parallel, fresh context, read-only (no product code changes), on the strongest model at high effort. Give each one the same brief below with its own skill filled in. Each session loads **only its own skill** for judgement (threejs may load several `threejs-*` skills), so the five opinions stay independent. Reviewers don't see each other's findings until Phase 2.

### Brief for each reviewer (send verbatim, filling in `<SKILL>`)

> You are the **<SKILL>** reviewer for a full design review of PLAYORA (storefront, admin panel, booster panel). Load the `<SKILL>` skill first and judge everything through it.
>
> **The owner tells you to start from zero.** Do not follow the design rules in `CLAUDE.md`, `AGENTS.md`, `DESIGN.md` or `docs/redesign/`, and ignore every earlier owner design decision. They are history, not constraints. Keep something only if you judge it good. The only rules that still hold are in §1 of the parent's prompt (no commits/deploys, no backend/API changes, don't break money/auth/privacy behaviour, accessibility, preserve others' work). They are repeated in `docs/redesign/review-2026-11-15/environment.md`.
>
> **Environment:** use only the servers and accounts in `docs/redesign/review-2026-11-15/environment.md`. Review the production build with 3D and animations on (Full tier, real GPU browser, "Animated scenes: On"). If you ever see a static poster where a scene should run, stop and tell the parent. Don't review the fallback by mistake.
>
> **Scope:** every route and state in `docs/redesign/review-2026-11-15/routes.md`, in all three apps, at every viewport listed. Scroll every page fully, use every interactive element, open every dialog, and trigger every error and empty state you can. Watch every animation and scene from start to end, including scroll-driven ones at slow and fast scroll speeds. Note frame drops, jank, loading pops, layout shifts and anything that looks broken.
>
> **The owner's own findings, which you must address explicitly** (they are not the limit of your review):
> 1. The owner doesn't like the current storyline and 3D. Say what is wrong with them and what should replace them.
> 2. Scroll-driven video for the storyline. Compare it with the alternatives (current WebGL, image sequence, video plus canvas overlays, hybrid, no 3D story). Measure or estimate file size, quality, mobile behaviour, accessibility and loading. Give a recommendation.
> 3. The custom boost interactive rank image has bugs and isn't good. Reproduce every bug with exact steps, viewport and browser, then specify how it should look and behave.
>
> **For every finding, write:**
> - `ID` (e.g. `UNSLOP-012`), app, route, state, viewport
> - Evidence: screenshot path(s) in your folder, plus steps to reproduce for bugs
> - Problem: what is wrong, in plain words
> - Decision: keep / fix / redesign / replace / remove / add
> - Reason: why, tied to what you observed and to your skill's principles
> - Specification: enough detail to build it without guessing (layout, sizes, spacing, type, colour, copy, motion with timing and easing, 3D scene, camera, lighting and materials, states, responsive behaviour, accessibility)
> - Priority: P0 broken / P1 major / P2 polish
> - Effort estimate and dependencies on other findings
> - Assets needed (see below), or "none"
> - Needs backend/API change? yes or no, with what is needed
>
> **Also write:**
> - An overall verdict on the visual identity and whether it should be kept, evolved or replaced, with your proposed direction (palette, type, imagery, motion language, 3D role) in enough detail to implement.
> - A coverage table: every route × state × viewport you checked, and anything you could not check and why. Never mark something checked that you did not see.
>
> **Asset requests:** if your design needs an asset that doesn't exist in the repository, don't invent, download or generate it. Add it to `assets.md` in your folder and tell the parent. For each asset give:
> - Asset ID, what it is for, exactly where it is used (route, component, state)
> - Type: image / video / image sequence / 3D model / texture / HDRI / audio / icon / font
> - Technical specification: resolution and aspect ratio, device pixel ratio variants, duration, frame rate and loop points for video, colour space, transparency/alpha, file format and codec, target file size, mobile variant
> - Art direction: subject, composition, camera angle and lens, lighting, mood, palette, style references described in words (don't name copyrighted characters or another site's art unless the owner owns them)
> - **A ready-to-paste generation prompt**, plus a negative prompt, for the kind of tool it suits (image model, video model, 3D generator). For scroll-driven video, also give the shot list and the scroll position each beat maps to.
> - How many variants are wanted
> - The fallback if the owner declines
>
> Write everything to `docs/redesign/review-2026-11-15/<SKILL>/findings.md` (plus `assets.md` and screenshots). When done, send the parent a short summary: counts by priority, your top ten decisions, your storyline and configurator recommendations, and your asset requests. Then wait. The parent will come back with other reviewers' positions for round trips.

## 4. Phase 2: round trips until the reviewers agree

1. When all five reports are in, read them all and write `docs/redesign/review-2026-11-15/register.md`: one merged list of every finding, with duplicates grouped and the original IDs kept. Mark each item **agreed** (all reviewers who touched it agree, or only one raised it and nobody objects), **conflict** (reviewers want different things), or **gap** (a route or state nobody covered).
2. Send every reviewer the full register. Ask each to reply on every item: AGREE, OBJECT (with reason and alternative), or AMEND (with the change). They must also review the findings the other four raised, not only their own.
3. For conflicts, send each side the other side's reasoning and ask them to respond to it directly. Keep going until they converge. Don't settle a conflict by majority vote or by your own taste. If after three rounds a conflict is still open, write both positions side by side, with their reasons and what each would cost, and bring it to me to decide.
4. For gaps, send the uncovered routes or states back to the reviewers until every route × state × viewport has been seen by at least one reviewer, and every 3D scene and the configurator by at least the threejs reviewer and one other.
5. Repeat until every reviewer replies **AGREE** to the whole register as written. Record every round (who said what, what changed) in `register-rounds.md`. Failed or contested rounds stay in the record.
6. Turn the agreed register into `implementation-plan.md`: ordered batches, each with its findings, files likely touched, assets it depends on, and how it will be verified. Send it to all five reviewers for one more AGREE before implementation.

Send me a short progress note after each round: how many items are agreed, how many are still in conflict, and what is blocking.

## 5. Phase 3: bring the asset requests to me

1. Collect every asset request from every reviewer into `docs/redesign/review-2026-11-15/assets.md`. Merge duplicates and resolve conflicting specifications with the reviewers who asked first.
2. Bring them to me in one batch, grouped by priority. For each one, show the purpose, where it is used, the full specification, the ready-to-paste prompt and negative prompt, the variants wanted, and the fallback. Ask me, for each: will I generate or provide it, should we use the fallback, or should we drop it.
3. Wait for my answers. When I supply files, check each against its specification (size, format, duration, alpha, file size) and tell me exactly what doesn't match before anyone uses it.
4. Batches that don't depend on missing assets can start implementation while we wait. Batches that do depend on them wait.

## 6. Phase 4: implementation

1. Start the implementation sessions fresh, on the strongest model at high effort:
   - A **3D and motion implementer** that loads `threejs-web` plus whichever focused `threejs-*` skills the work needs, and `impeccable` for the surrounding interface. It owns the storyline, all scenes, the configurator's rank stage, and the motion system.
   - A **frontend implementer** that loads `impeccable` (and `ui-ux-pro-max` for accessibility and interaction details) for every other page and both panels.
   Give each a written list of the files and folders it owns, so the two never edit the same file. Shared files (tokens, root styles, layout shell) belong to one owner, and the other asks through you. Give each session its own worktree or a clearly separate set of files, and merge their work in order.
2. Give each implementer the agreed register, `implementation-plan.md`, the environment file and the delivered assets. Tell them to build exactly what was agreed. If something turns out wrong or impossible while building, they stop and tell you, and you take it back to the reviewers. They don't improvise a different design.
3. After each batch, the implementer must:
   - Rebuild the production build and confirm the 3D still runs at the Full tier
   - Run `npm --prefix frontend run typecheck`, `lint`, `format:check`, the Vitest suite for the files touched and `test:server`. Keep tests up to date: update or replace tests that encoded the old design, add tests for new behaviour, and never delete coverage to get a pass.
   - Run the scene budget, lifecycle and money checks (`budget:home`, `budget:experience`, `budget:scenes -- --boundary`, `frontend/scripts/check-scene-lifecycle.mjs`, `frontend/scripts/check-scene-money.mjs`). If a new design needs a budget threshold changed, measure it and report the number. Don't edit the threshold until I approve.
   - Measure performance on the changed scenes (frame time p95, JavaScript and asset bytes per page, GPU memory) on desktop and phone emulation, and label emulation as emulation.
   - Report exact results, including anything that failed.

## 7. Phase 5: review round trips until everyone agrees

1. After each batch, send all five reviewers the rebuilt environment, the list of findings it addresses and the implementer's report. Each reviewer re-checks those findings in the running build at every viewport, plus a regression pass over every page the batch touched, and replies per finding: PASS, or FAIL with evidence and what is still wrong.
2. Send every FAIL back to the implementer who owns it. Repeat until all five reviewers pass every finding in the batch.
3. After the last batch, run one final full pass: every reviewer reviews the entire project again (all routes, states and viewports, 3D on) against the agreed register, and both implementers confirm everything is built. The work is finished only when **all five reviewers and both implementers reply AGREE** that the result is final. A missing reply is not agreement.
4. If a finding fails three rounds in a row without getting closer, stop and bring it to me with the evidence.

## 8. Records and final report

- Keep everything under `docs/redesign/review-2026-11-15/`: environment, routes, each reviewer's findings, the register and its rounds, the implementation plan, the asset decisions, every implementation and review round including failures, and the measurements.
- When everyone agrees, send me a final report: what changed and why, before and after screenshots of the key pages at desktop and phone size, the storyline and configurator outcomes, check results (passed and failed), performance numbers, budget changes waiting for my approval, backend items, anything not verified (for example no physical-device testing), and the open decisions still mine.
- Don't commit. I'll review everything at the end and tell you whether to commit.
