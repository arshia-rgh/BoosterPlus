@AGENTS.md

## Design specification

- `DESIGN.md` (repository root) is the implementation-ready design specification for the approved redesign, Direction C "Portal". Read it before any UI, styling, layout, motion or component work, and follow its tokens and rules.
- Version 2 (27 November 2026) describes the redesign as shipped in build 30, after the 15–27 November review (`docs/redesign/review-2026-11-15/`); version 1 is kept in `docs/redesign/review-2026-11-15/retired/DESIGN-2026-11-15.md`. The audit invariants in `docs/redesign/00-audit.md` §5 and the repository rules in `AGENTS.md` take precedence over it.
- Its §15 lists design decisions still awaiting owner approval; do not treat the provisional rules there as approved.
- Approval of the design does not authorize implementation or deployment.

## Ponytail

- Use ponytail mode (the `ponytail:ponytail` skill, level full) for coding work: the smallest change that fully solves the task, ending each reply with what was skipped or not checked and any risk.
- It works inside `AGENTS.md`, `DESIGN.md` and the review gates. It never removes a required check, test, review round, owner decision, security or privacy rule, or anything the owner asked for.
