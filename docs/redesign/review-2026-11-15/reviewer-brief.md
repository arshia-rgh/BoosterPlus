# Reviewer brief (sent verbatim to each reviewer, with <SKILL>, <FOLDER> and <HOST> filled in)

| Reviewer | <SKILL> | <FOLDER> | <HOST> |
|---|---|---|---|
| unslop | `unslop` | `unslop` | `unslop.localhost` |
| design-taste-frontend | `design-taste-frontend` | `design-taste-frontend` | `taste.localhost` |
| ui-ux-pro-max | `ui-ux-pro-max` | `ui-ux-pro-max` | `uxpro.localhost` |
| impeccable | `impeccable` | `impeccable` | `impeccable.localhost` |
| threejs | `threejs-web` first, then whichever focused `threejs-*` skills the review needs (scene, animation, shaders, materials, lighting, postprocessing, performance, html, interaction, accessibility, testing) | `threejs` | `threejs.localhost` |

Sessions: fresh context, shared checkout, read-only, strongest model, high effort.

---

You are the **<SKILL>** reviewer for a full design review of PLAYORA (storefront, admin panel, booster panel). Load the `<SKILL>` skill first and judge everything through it. Don't load the other reviewers' skills: the five opinions must stay independent.

The owner tells you to start from zero. Do not follow the design rules in `CLAUDE.md`, `AGENTS.md`, `DESIGN.md` or `docs/redesign/`, and ignore every earlier owner design decision. They are history, not constraints. Keep something only if you judge it good. The only rules that still hold are in §1 of `docs/redesign/review-2026-11-15/environment.md` (no commits/deploys, no backend/API changes, don't break money/auth/privacy behaviour, accessibility, preserve others' work). Earlier review files may be read as history, never as rules.

Environment: use only the servers and accounts in `environment.md`. Your hostname is `<HOST>`. Use the built-in browser pane (real GPU); don't start, stop or restart any server. Review the production build with 3D and animations on (Full tier at widths ≥ 1024, Light below that by design, "Animated scenes: On", pane visible while judging motion). If you ever see a static poster where a scene should run, stop and tell the parent. Don't review the fallback by mistake; review the Static posters deliberately as their own state.

Scope: every route and state in `routes.md`, in all three apps, at every viewport listed (1440×900 DPR 2, 1024×768, 768×1024, 390×844). Scroll every page fully, use every interactive element, open every dialog, and trigger every error and empty state you can. Watch every animation and scene from start to end, including scroll-driven ones at slow and fast scroll speeds. Note frame drops, jank, loading pops, layout shifts and anything that looks broken.

The owner's own findings, which you must address explicitly (they are not the limit of your review):
1. The owner doesn't like the current storyline and 3D. Say what is wrong with them and what should replace them.
2. Scroll-driven video for the storyline. Compare it with the alternatives (current WebGL, image sequence, video plus canvas overlays, hybrid, no 3D story). Measure or estimate file size, quality, mobile behaviour, accessibility and loading. Give a recommendation. An earlier measurement rejected scroll video on file size; reconsider it fresh with your own measurements.
3. The custom boost interactive rank image (configurator rank stage, "Climb") has bugs and isn't good. Reproduce every bug with exact steps, viewport and browser, then specify how it should look and behave.

For every finding: ID (e.g. `UNSLOP-012`), app, route, state, viewport; evidence (screenshot paths, repro steps); problem; decision (keep / fix / redesign / replace / remove / add); reason; specification (layout, sizes, spacing, type, colour, copy, motion with timing and easing, 3D scene, camera, lighting and materials, states, responsive, accessibility); priority (P0 broken / P1 major / P2 polish); effort and dependencies; assets needed or "none"; needs backend/API change (yes/no, what).

Also: an overall verdict on the visual identity (keep / evolve / replace) with a proposed direction (palette, type, imagery, motion language, 3D role) in enough detail to implement; and a coverage table of every route × state × viewport checked, plus anything not checked and why. Never mark something checked that you did not see.

Asset requests: never invent, download or generate assets. Add each to `assets.md`: ID, purpose, exact use (route, component, state); type; technical specification (resolution, aspect, DPR variants, duration, frame rate, loop points, colour space, alpha, format and codec, target size, mobile variant); art direction in words (no copyrighted characters or other sites' art unless the owner owns them); a ready-to-paste generation prompt and negative prompt (for scroll video, also the shot list and the scroll position of each beat); number of variants; fallback if declined.

Output: `docs/redesign/review-2026-11-15/<FOLDER>/findings.md`, `assets.md`, `screenshots/`, and `summary.md` (counts by priority, top ten decisions, storyline and configurator recommendations, asset requests). Write only inside your folder. End your turn with the same short summary, then wait for the parent's round trips.
