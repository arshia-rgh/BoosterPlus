# X11 · Retention policy arrival on the privacy page

On frozen build 20, the authenticated retention policy read inserted a disclosure above Maya’s deletion notice and existing requests. At 768 × 1024 the notice moved from y=648.3125 to 711.703125, the requests heading from y=695.5 to 758.890625, and the first request from y=745.5 to 808.890625. The export form stayed still. The same 63.390625 px movement occurred at 390, 1024 and 1440.

The privacy page now renders its ordinary disclosure while the read is pending. The panel explains the pending read when opened. Its open state persists as the published label, retention text, backup policy and minimum days arrive. Deletion eligibility still comes from the policy response.

## Frozen build and source checks

- From the repository root, run `node docs/redesign/review-2026-11-15/implementation/R17-B/followups/privacy/privacy-layout.mjs 5401 build20 held`. All four geometry checks failed on the original response. See `build20-held.log` and both 768 px screenshots.
- The same command with `cold` ran two groups of five ordinary, fresh, signed-in browser contexts at each width, 40 loads in total, with no browser request interception. At 768 each group recorded four CLS values of 0.00567 and one of 0.01984. Across all widths, 35/40 cold loads attributed movement to the request controls. See `build20-cold.log`.
- From `frontend`, `node_modules/.bin/vitest run --maxWorkers=1 app/privacy/pages.test.tsx` passed 3/3. An open pending disclosure kept the same button and expanded state when an enabled policy arrived. Its content and deletion action then became available. The existing owner action/version confirmation and erasure cancellation guards also passed. ESLint completed without findings. See `focused.log` and `lint.log`.

## Combined candidate 2

At `5451`, the same `held`, `cold` and `states` commands with evidence tag `scratch2` all exited 0. The delayed notice, Your requests heading, first request and download form moved 0 px at 390, 768, 1024 and 1440. Every one of the 40 ordinary loads recorded CLS 0, including both five-load groups at 768. The loaded disclosure exposed the fixture's policy text, backup policy and actual published minimum days. A 503 left deletion unavailable and showed the read error. A fresh read recovered, and a disclosure opened while waiting stayed open as its content arrived. No export or deletion request was submitted. See `scratch2-held.log`, `scratch2-cold.log`, `scratch2-states.log` and the 768 px screenshots.

`node_modules/.bin/tsc --noEmit --incremental false`, Prettier and ESLint passed.
