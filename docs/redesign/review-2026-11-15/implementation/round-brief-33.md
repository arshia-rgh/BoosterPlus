# Round 33 brief · build 36

28 November 2026. A very short round. Build 36 is build 35 plus one product change: the order-record heading look (round 32, impeccable). Everything else is test-only. Record: `R28-B-build36.md`.

## Build

The review servers were restarted on build 36 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-4518ceb7` | `root-Bf1fyo_a` |
| 5302 admin | `manifest-991eb904` | `root-F4j2xstW` |
| 5303 booster | `manifest-57a257bc` | `root-C7oQplLL` |

## Part 1 · Re-check

On the customer order record (`/orders/{id}/progress` and `/delivery`, on an order whose review has a PLAYORA response), "PLAYORA response" is back to its build-33 look:
- 16 px, with its old line height and margins;
- axe `heading-order` is still clean.

## Part 2 · Smoke

Short: customer order records otherwise unchanged, money champagne, jade-on-state 0.

**Reviewers whose round 32 was partial** (threejs, ui-ux-pro-max, impeccable): if you can, also finish your round-32 open items on build 36. These are the restore notice and order-section returns, and the regression smoke. Build 36 differs from 35 only in this one rule.

## Known, don't fail

Everything recorded in rounds 28–32.

## Where to write

Write `<your folder>/review-round-33.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
