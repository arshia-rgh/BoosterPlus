# X4 · Leaving Wanted accounts

On frozen build 20, a delayed catalog read replaced a pending Submissions navigation with the first game's Wanted URL. This reproduced with both Enter and a pointer click at 1024 and 1440 px. The browser waited for the destination's module request before releasing the catalog and held the module until the response finished. All four failed. The focused regression reproduced the same cancellation with a pending route loader.

Automatic first-game selection now waits for the router to be idle. Explicit game changes still push a history entry. The first game's automatic selection still replaces the current entry.

## Checks

From this directory, run the probes from the repository root using their project-relative paths.

- `node …/wanted-navigation.mjs 5402 baseline` exited 1. The four original traces and headings are in `build20-race.log`.
- `node …/wanted-defaults.mjs 5402` passed both direct-load and 503/retry controls in `build20-defaults-3.log`. The fixture returns multiple games sharing one slug. The normal filter case supplements the real HTTP response with a second distinct, browser-local game. It verifies selection, browser Back/Forward, bookmarking and replace semantics. Initial versions assumed distinct slugs and failed. Both original logs are retained.
- From `frontend`, `node_modules/.bin/vitest run app/resale/wanted.test.tsx` failed on original source. `node_modules/.bin/vitest run --maxWorkers=1 app/resale/wanted.test.tsx app/routes/resale.test.tsx` then passed 10/10, including public wanted content. See `focused-baseline.log` and `focused.log`.

The existing generated route types and source passed `node_modules/.bin/tsc --noEmit --incremental false` from `frontend` (exit 0, `tsc.log`). Focused ESLint initially flagged two void-expression arrows in the new test. They now use braces. The error and clean rerun are recorded in the sibling `listing-availability/lint*.log` files.

## Combined candidate 1

On combined candidate 1, `wanted-navigation.mjs 5442` passed all four held navigations and four corresponding browser Back/Forward round trips. The user reached Submissions and its actual heading. `wanted-defaults.mjs 5442` passed direct default with the same history length, explicit selection, Back/Forward, a bookmark and keyboard retry after 503. See `scratch1-race.log` and `scratch1-defaults.log`.
