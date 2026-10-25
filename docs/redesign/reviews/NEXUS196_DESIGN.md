# NEXUS196 — supplier metadata correction

26 October 2026. Independent senior designer: `/root/nexus_metadata_design`.
Scope: changed supplier library/status cards, automatic price/availability notices, approved draft progress and corresponding product-list badges. No customer layout change.

## Decisions and rounds

1. Remove Released/Unreleased/Waiting for release as product status. Lead with real availability. Approved drafts say “Approved for automatic publication after checks pass.” Completed publications say “Published automatically after checks passed.” Preserve controls, timestamps and genuine requirements/staff-paused/failure priorities.
2. Code and first rendered review: desktop/390/320 layouts passed; correct a historical metadata timestamp falsely producing “Couldn’t check availability”. Pending states now say “Availability check pending” with “Previous supplier check”. Actual unavailable approved drafts must say they stay private, with two-check recovery before publication; published products retain resume wording.
3. Final rendered review: **PASS**, no remaining actionable scoped findings. Independently inspected final 320/390/768/1440 supplier lists, library cards and approved-pending/unavailable/recovering/check-failed editors. Wrapping, control spacing, hierarchy and meaningful actions are preserved. No local tests or live mutations performed by reviewer.

## Evidence and limitations

Private server fixture evidence: `.cache/nexus196/front1/` and `front2/` (also `/srv/playora-qualification/nexus196/`). First round: 22 browser cases; second: eight affected/new browser cases, 31 component cases, types and lint passed. Original evidence retained. This is fixture/browser evidence, not a claim of production timing or actual customer transaction testing.

Deprecated API aliases may remain inert for already-open admin tabs. The updated UI ignores them; they do not read supplier metadata or grant publication authority.
