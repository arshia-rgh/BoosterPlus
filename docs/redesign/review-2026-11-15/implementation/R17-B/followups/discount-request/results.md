# X8 · Phone discount request decisions

The original pending, unreserved seller request exposed Approve, Reject, the seller reason field and final Reject request control to both owner and administrator at 390 and 767 px. Its phone Decision section now uses the existing PhoneEditNote and edit-entry styling. The status, pricing table, consent, buyer preview, reservation explanation and any saved seller reason remain outside those hidden regions. Desktop approval and rejection follow the existing eligibility checks.

## Checks

- From the repository root, `node docs/redesign/review-2026-11-15/implementation/R17-B/followups/discount-request/decision.mjs 5402 build20` exited 1 after 10 rows. The four phone rows failed and six desktop/tablet rows passed. The runner opened the reason field by keyboard and recorded the enabled final button. No decision was submitted. See `build20.log` and the role-specific screenshots.
- From `frontend`, `node_modules/.bin/vitest run --maxWorkers=1 app/discounts/seller-requests.test.tsx app/routes/discounts-admin.test.tsx` passed 9/9 in `focused.log`. The tests cover reserved and pending eligibility, decision writes through a mock, the visibility of the saved reason, and the closed record.
- The full phone scanner now visits the known pending request directly and requires its Waiting for review and Published · not reserved labels. It opens Reject if a phone presents the control and checks its exposed fields.

## Combined candidate 1

On combined candidate 1, `decision.mjs 5442 scratch1` passed all 10 role/width combinations. Both roles read the pending status, listing state and USD 35.50 / USD 64.00 buyer figures at 390 and 767. The reason field and both decisions were absent on phones. At 768, 1024 and 1440 both roles retained eligible controls and could keyboard-open Reject. No write was attempted. See `scratch1.log` and the role-specific screenshots.

The shared full phone sweep passed all 268 routes on 5442. The pending request was checked even though the generic list discovery reported no link. See the sibling `suppliers/scratch1-full-phone-lock.log`.
