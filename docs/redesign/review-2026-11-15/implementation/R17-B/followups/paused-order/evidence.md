# X5 · Paused order next action

Maya’s paid order `3cd72184` has an open dispute and a fulfillment response that separately requests the access form. Payment, Progress, Overview and Help share the customer order banner. The case read now counts toward the existing initial loading gate for a paused order or a credential step. A new revision invalidates the previous decision. If the read fails, the banner explains that the help request status could not load and offers Help. An open case selects the case action. A confirmed empty list or a list of closed cases permits the existing work action.

| Check | Frozen build 20 | Private candidate on 5441 |
| --- | --- | --- |
| 390 px Payment and Progress, ordinary and held open case | Both showed Open form before Open Help. CLS 0.01994 in each visit. | Only Open Help after the read. CLS 0. |
| 390 px Payment and Progress, 503 | Open form stayed visible. | The load failure and Open Help appeared. No sign-in request. |
| 768 px Help, three ordinary and two held reads | Two held visits exposed Open form and recorded CLS 0.04925. The three ordinary visits showed the final state immediately. | All five showed the open-case message without a duplicate Help link. CLS 0. |
| 1440 px Overview, three ordinary and two held reads | Both held visits exposed Open form and recorded CLS 0.01108. The three ordinary visits showed the final state immediately. | All five showed the open-case message and Open Help. CLS 0. |
| Empty and closed case lists on both credential-eligible views | Open form after resolution. | Open form after resolution. Held empty and closed reads first kept the checking state. |
| Ordinary adjacent fixture records | Closed completed customer order, no active-case action. | Completed order retained its finished state. The live queued, case-free order retained its scheduling step. |

The first frozen harness attempt recorded the ordinary Payment issue, then stopped on an events URL matcher that did not account for its query. The corrected frozen run contains 13 observations. The extra geometry run contains 10. On 5441, 34 targeted visits passed, followed by six visits using the fixture’s own per-session error and empty-list modes. For the eligible closed-case branch, the browser replaced only the paused fixture case’s state with closed. The only seeded credential-eligible work record has an open case. [Frozen attempt](baseline20/observations.jsonl) · [Corrected baseline](baseline20-2/observations.jsonl) · [Frozen geometry](frozen20-geometry/observations.jsonl) · [Candidate](scratch5441/observations.jsonl) · [Fixture scenarios](scratch5441-fixture/observations.jsonl)

Both new regressions failed on the original source. The three affected test files subsequently passed 198 cases. The first two ESLint runs caught test callback syntax and the third passed, as did the storefront TypeScript check. [Original failures](red.log) · [Final focused suite](focused-3.log) · [Initial lint output](eslint-1.log) · [Second lint output](eslint-2.log)

From the repository root, run the retained probe against an authorized local build and give each attempt a new directory name.

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/paused-order
node "$D/banner.mjs" 5401 new-frozen-geometry baseline geometry
node "$D/banner.mjs" 5441 new-candidate candidate
cd frontend
./node_modules/.bin/vitest run app/orders/plain-words.test.tsx app/orders/workspace.test.tsx app/orders/order-clarity.test.ts
./node_modules/.bin/eslint app/orders/plain-words.test.tsx app/orders/customer-workspace.tsx app/orders/order-clarity-customer.ts app/orders/order-clarity-shared.ts app/payments/case-state.ts
./node_modules/.bin/tsc --noEmit -p tsconfig.json
```
