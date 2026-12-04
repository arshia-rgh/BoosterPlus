@AGENTS.md

## Localization policy

Follow [docs/internationalization.md](docs/internationalization.md). Every new
or changed application-owned user-facing string must use localization, including
accessibility labels, validation, errors, notifications, loading and empty states.
Update all seven catalogs (`en`, `ar`, `fr`, `id`, `ja`, `zh-Hans`, `ru`) together.
English is the source and fallback; Chinese means Simplified Chinese. Use the
established namespaces, stable meaningful keys, complete messages, named
placeholders and locale-aware plurals. Never use copied English as a translation.

Use the shared locale-aware date, time, number, percentage and currency
formatters, preserving actual currencies, exact amounts and intended timezones.
Keep components compatible with Arabic RTL, mixed scripts and longer text.
Preserve user/third-party content and identifiers. Run the guide's localization
checks and relevant behavioral/layout checks before marking work complete, and
update the guide when architecture or conventions change. Record native-speaker
review needs. Scheduled emails remain English by explicit owner decision.

The current owner-authorized i18n work stays exclusively on `feat/playora-i18n`
in its separate worktree. Do not modify the original checkout, integrate into
main, push, deploy or publish. Follow the current task-specific authority in
AGENTS.md rather than its historical main-only instructions.

## Design specification

- `DESIGN.md` (repository root) is the implementation-ready design specification for the approved redesign, Direction C "Portal". Read it before any UI, styling, layout, motion or component work, and follow its tokens and rules.
- Version 2 (27 November 2026) describes the redesign as shipped in build 30, after the 15–27 November review (`docs/redesign/review-2026-11-15/`); version 1 is kept in `docs/redesign/review-2026-11-15/retired/DESIGN-2026-11-15.md`. The audit invariants in `docs/redesign/00-audit.md` §5 and the repository rules in `AGENTS.md` take precedence over it.
- Its §15 lists design decisions still awaiting owner approval; do not treat the provisional rules there as approved.
- Approval of the design does not authorize implementation or deployment.

## Ponytail

- Use ponytail mode (the `ponytail:ponytail` skill, level full) for coding work: the smallest change that fully solves the task, ending each reply with what was skipped or not checked and any risk.
- It works inside `AGENTS.md`, `DESIGN.md` and the review gates. It never removes a required check, test, review round, owner decision, security or privacy rule, or anything the owner asked for.
