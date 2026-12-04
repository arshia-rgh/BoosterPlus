# Split sign-in: review round instructions

Review the implementation of SPEC.md (owner request in BRIEF.md) with your own skill. Read:
- `build-1/` for the captures: customer, admin and pro at 1440, 1024, 900 and 390; Arabic at 1440; 200% text; the admin authenticator step; the motion filmstrip at 0–1,200 ms;
- `build-1/NOTES.md` for the deviations from the spec;
- the code diff: `git diff -- frontend/app/identity DESIGN.md frontend/tests` and `frontend/tests/e2e/sign-in-split.spec.ts`. Only those files belong to this change.

You may render more yourself, for example with Playwright against the e2e fixtures or a scratch build in your own temp folder. Do not write into `frontend/build`. Do not edit application code, and do not commit.

Write your verdict to `<your-reviewer-name>/round-N.md` in this folder. Start it with **PASS** or **FAIL**, then list the findings as P0–P3, each with where it is and the fix. Judge the six NOTES.md deviations explicitly. Reply to the coordinator with your verdict and the P0/P1 count.

## Round 2 (build-2)

Check that the round-1 findings are fixed. `build-2/NOTES.md` lists the five changes, and `build-2/` holds the captures. Look for any regression they introduced. Write `<reviewer>/round-2.md`, beginning with PASS or FAIL.
