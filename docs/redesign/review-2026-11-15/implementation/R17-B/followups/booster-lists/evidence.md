# X12 · Booster list retry

The isolated fixture returned 503 for the assignments and earnings list reads. All eight frozen visits at 390, 768, 1024 and 1440 px showed an error without a retry control. The assigned-work query retained the Mobile search and In progress filter. [Baseline requests and controls](baseline20/rows.jsonl)

Both lists now retry the current resource from their own error region. An explicit retry returns focus to the button after another failure. On success it moves focus to the first recovered record, or the empty message for an empty result. The focus target is scrolled into view. A filter change or a user who has already moved focus cancels the pending focus transfer.

Both focused regression cases failed on the original source because Try again was missing. Eight focused tests subsequently passed, including ordinary paging, retained filters and empty-state recovery. The first lint run found ref access and callback declaration issues. The corrected files passed lint and storefront TypeScript checking. [Red run](red.log) · [Focused tests](focused-1.log) · [First lint output](eslint-1.log)

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/booster-lists
node "$D/recovery.mjs" 5403 new-baseline baseline
cd frontend
./node_modules/.bin/vitest run app/fulfillment/{booster-queue,booster-queue-cards}.test.tsx app/earnings/history.test.tsx
./node_modules/.bin/eslint app/ui/list-retry.ts app/fulfillment/{booster-workspace,booster-queue.test}.tsx app/earnings/page.tsx
```

## Combined private candidate on 5453

Both lists passed at all four widths. Every run started with a scoped fixture 503. Tab reached Try again, Enter repeated the failed read, and focus returned to the enabled retry. After the isolated fixture recovered, a pointer click at 390 and 1024 or Space at 768 and 1440 returned the original list. All three reads in each run used identical query strings. Focus landed on the first recovered record link, which passed the viewport hit test. [Eight traces](scratch5453/rows.jsonl) · [Run result](scratch5453/result.json)

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/booster-lists
node "$D/recovery.mjs" 5453 fresh-candidate candidate
```
