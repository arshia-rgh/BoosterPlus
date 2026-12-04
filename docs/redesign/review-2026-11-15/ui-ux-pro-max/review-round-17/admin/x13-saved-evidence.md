# X13 · Build 20 saved captures

Two UI UX Pro Max captures show both parent-list affordances on the same record. These were taken during the build-20 review. The dedicated timing slot precluded a new browser run.

| Record | Width | Observed placement |
| --- | --- | --- |
| News article `5eed8606` | 390 px | The phone parent link reads “News.” Below it, the editor notice separates it from the content return “← Back to articles.” [Phone screenshot](../runs/article-discount/attempt-2/article-390.png) |
| Booster pay agreement `5eed1405` | 1440 px | “Booster earnings” appears in the breadcrumb trail, partly clipped by the sticky header at the captured scroll position. “← Booster pay” appears inside the card. The accessibility tree places the latter in `main` with destination `/admin/finance/booster-earnings`. [Desktop screenshot](../runs/accessibility/attempt-1/admin-pay-1440.png) · [Main accessibility tree](../runs/accessibility/attempt-1/admin-pay-1440.aria.txt) |

Unslop recorded the seven-family result at 390 and 1440 px, including matches between the breadcrumb destination and the additional record link. Their seven families were account listings, booster pay, news articles, shop products, discounts, submissions and support threads. Filtered-entry behavior remains unverified by this supplement. [Unslop’s per-record observations](../../../unslop/screenshots/r17/admin/contextual-links20/rows.jsonl)
