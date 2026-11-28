# Round 31 brief · build 34

27 November 2026. Build 34 is build 33 plus the last fixes found by the repository suite and round 30. Every reviewer and A agreed on build 33. Notes: `R28-B/e2e/changes.md` ("Build 34") and `defects.md`.

## Build

The review servers were restarted on build 34 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-47abc5c5` | `root-Bf1fyo_a` |
| 5302 admin | `manifest-c9d8176f` | `root-F4j2xstW` |
| 5303 booster | `manifest-46b94d92` | `root-C7oQplLL` |

## Part 1 · The fixes

| ID | Where | Check |
|---|---|---|
| D15 | Sign-in return | From "Sign in to continue" on the custom boost, sign-in returns to `/games/{slug}/boosting/custom?step=review` with the draft intact. Other returns are still restricted to the allowed customer routes. |
| D16 | Purchase review on short phones | Below 600 px tall, the pay footer scrolls with the dialog. At 320×450 with 100% and 200% text, the consent checkbox is reachable and not covered. At 320×800 the footer is unchanged and sticky, and D8 holds. |
| D17 | Admin person wallet | The header shows "… · Manage access" for customers and boosters (staff with access permission only). It opens the access record; check it at 768. |
| D2 misses | /admin/jobs task detail, attempts, /admin/content | axe `heading-order` clean, unchanged look |
| Five axe hits | `/account/wallet` credit summary; `/reviews/{id}` and `/admin/reviews/{id}`; `/sell/{id}` discount card; `/admin/finance/wallet-activity` | axe `heading-order` and `landmark-unique` clean, unchanged look |
| Discount badge (§6.6) | Every discount tag: accounts list, cards, package tiles, shop prices, admin discounts, order rows | `--money` text on `--surface-3`, `--radius-xs`, `--fs-micro`. No champagne fill. |
| Seller-discount chip | `/sell/{id}` percentage choices | The pressed state is the jade selection treatment (`--action` border on `--surface-3`), and the figure is in body text. No champagne. |

## Part 2 · Regression smoke

- money: unchanged and champagne;
- jade on state elements: 0 (the chip is a selection control, so jade there is correct);
- AF2 plates and the moments: unchanged;
- CLS: 0 on the changed routes;
- D7 tables from build 33 still pass.

## Known, don't fail

All the recorded follow-ups from rounds 28–30:
- load shifts: the hub count line, the wallet chip, and admin list toolbars and cells;
- D11's repeated paused notes;
- the admin overview at 390;
- the order composer and "Report a problem" leave guard;
- the discounts "·" line start;
- the catalog editor's non-sticky games header;
- the orders Product column width.

Fixture limits are unchanged.

## Where to write

Write `<your folder>/review-round-31.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
