# NEXUS191 independent design review

Reviewer: `/root/discount190_design`. Date: 25 October 2026. Scope: the existing admin supplier-library purchasing control, extended from Sandbox to live Nexus enable/pause. Preserve the compact green/champagne summary, owner-only access, normal recent verification, other supplier settings and all delivered discount work. No purchase, funding, message or publication test is part of this review.

## Decisions

- Keep the existing summary layout. No new dashboard, custom confirmation dialog or balance requirement for enabling. The owner's request expressly permits enabling before they fund Nexus.
- Production state: `Live purchasing enabled` or `New live purchases paused`. Production action: `Enable live purchases` or `Pause new live purchases`.
- Quiet financial notice: `Live purchases spend your Nexus balance. Fund Nexus before accepting customer orders.` This describes the real consequence without claiming the balance was checked, funded or sufficient, and without promising automatic retries for unfunded orders.
- Keep `Existing deliveries continue to update while paused.` The control affects new purchases; it must not imply cancellation of existing deliveries.
- Sandbox retains explicit Sandbox status/action language and its isolated-test explanation. The surrounding supplier environment and connection heading remain visible.
- Owners receive the action through the existing versioned `post` and normal verification flow. Other staff see the status and relevant explanation only. Do not create another consent/security workflow.
- Missing configuration or a current catalog may prevent enabling only. **Pause remains available when a previously enabled connection loses configuration or catalog readiness.** Busy state still disables repeat clicks and retains the existing lock.
- While saving, keep the last confirmed status and use `Enabling…` or `Pausing…` on the disabled action. Refresh from the server after success; failures keep the error and allow retry through the existing error/verification behavior.
- When enabling is unavailable, show the applicable quiet reason: `Nexus is not configured.` or `Import the catalog before enabling purchases.` Do not present a disabled unexplained action.

## Review requirements

Inspect current-source rendered production paused/enabled, Sandbox and ordinary-admin views at representative desktop and narrow widths. Include disabled-enable reason, error/busy state and keyboard focus without broadening this change into a full-site audit. Focused server component/fixture evidence should preserve normal owner verification and show pause is still available with missing configuration. No local automated tests or live mutations by this reviewer.

## Round 1 — scoped rendered PASS

Reviewed `frontend/app/suppliers/purchasing.tsx` and the server-generated captures in `.cache/nexus191/evidence/browser1/`. Independently inspected production paused at 1440/320, production enabled with configuration unavailable at 1440/390, and Sandbox at 320. The supplied set also contains the complementary 390/320 production captures and unchanged supplier-library/error examples.

- The connection name, live state and financial notice are easy to identify. The notice explains spending and funding without pretending a balance check occurred. The existing green summary panel and action styling are preserved.
- At 320/390, the status, complete funding notice and enable/pause actions wrap naturally without clipping. The production controls remain distinct from Sandbox.
- Pause remains visibly available when configuration is missing. The separate catalog-import action is correctly unavailable in that example; it does not disable the emergency pause action.
- Source retains owner-only controls, the revisioned mutation and shared verification path, busy labels, duplicate-submit lock, last confirmed state and normal error behavior. Disabled enable reasons are present. Other staff keep the status/notice without the mutation action.
- The reviewed `front1-browser.log` reports four focused scenarios passed, including enable/pause state changes, responsive overflow and accessibility assertions. `front1-components.log` reports 16 cases passed across the purchasing control and supplier library. Read-only staff, missing setup, denied mutation and duplicate-submit behavior are supported by those component cases and source inspection; this review does not claim separate browser screenshots for each of those states or a new live MFA session.

**Verdict: PASS for the scoped purchasing-control design and rendered presentation.** No concrete visual or interaction correction is required. This is design approval, not activation or release qualification. The original `front1-lint.log` contains four test-code lint errors; root reports local corrections and a server rerun pending. Those remain recorded and must be resolved for normal qualification, but do not change the reviewed product presentation.

No local application tests, live purchasing, funding, publication or messages were performed by this reviewer. All captures use isolated synthetic fixtures. Preserve prior evidence and unrelated work.

Qualification follow-up recorded by the implementation agent: the four test-only lint diagnostics were corrected. Server round2 passed formatting, types, lint and all seven purchasing component cases (`.cache/nexus191/evidence/front2-state.json`). The original failed lint evidence remains. No reviewed product presentation changed after the rendered PASS.
