# ui-ux-pro-max · Review round 37 · build 40

28 November 2026. Build 40 on `uxpro.localhost`.

**Served manifests** (`review-round-37/candidate.mjs`), matching the brief:
- storefront and moments `2e85f476`;
- admin `18c1fb1b`;
- booster `ede9a1ca`.

**Ground rules kept:** read-only, no server touched, no GPU. Every non-GET was aborted except the fixture's email sign-in (code `000000`) for one real return.

**Evidence:** everything is in `review-round-37/`:
- `focus/r37.mjs` (links, sweep, returns, staff);
- `focus/revlink.mjs`;
- `focus/cls37.mjs`;
- the section, weight and regression probes;
- logs in `runs-log/`.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · AK1, shop delivery (my round-36 F-1) | **PASS** | On `/orders/54cdc1db…/delivery` and `/orders/cdebd876…/delivery` at 1440 and 390, "View delivery proof in Messages" links to `/orders/{id}/messages?channel=support`.<br>Clicking it lands there with "Messages" as the current section tab and the private support chat shown: "Messages for this order", "Private: only you and PLAYORA support can read this.", the thread, and the composer with Send message.<br>My first read sampled before the private thread loaded; a second look confirmed it shows. |
| 2 · shared chat from Progress | **PASS** | On 208636ff, a211eed5 and 3cd72184 at 1440 and 390, "Open the shared chat" links to `/orders/{id}/messages?channel=coordination`. It lands with Messages current, "Shared chat" as `aria-current="true"`, and the chat and composer shown. |
| 3 · customer audience toggle | **PASS** | On 208636ff and 3cd72184 at 1440 and 390, the audience links are `…/messages?channel=support` and `…/messages?channel=coordination`.<br>Each switch keeps the `/orders/{id}/messages` path with no `?section=`. The chosen audience is `aria-current="true"`, and the section tab stays `"page"`. |
| 4 · sign-in return with a channel | **PASS** | **Signed in:**<br>• `…/messages?channel=coordination` and `…/messages?channel=support` return to that chat;<br>• `channel=bogus`, a duplicated channel, `%73upport`, `/progress?channel=…` and `/help?channel=…` return to the plain path, with the channel dropped;<br>• a stray `section=messages` is stripped;<br>• `//evil…`, absolute, traversal, `/admin/orders/…` and `/booster/orders/…` go to `/account`.<br>**One real sign-in** through the login page to `…/messages?channel=coordination` lands in the shared chat with Messages current and the composer shown. |
| 5 · staff links unchanged | **PASS** | Admin order records use `?section=history`, `overview`, `request`, `quote`, `fulfillment`, `messages` (with `&channel=support` or `coordination`) and `payment`. The booster record uses `?section=progress`, `overview` and `messages`. |

**Customer-wide `?section=` sweep** (134 customer pages, every order section, disclosures open):
- **By design:** the remaining `?section=` links are the `/sell/{id}` and `/reviews/{id}` record tabs. Those records use query sections, and `portalReturn` accepts them for `/sell`.
- **One order link:** see F-1.

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 220 page-views (14 admin and 6 customer records, every tab, 1440 and 768): 0 axe violations, 0 look differences. |
| Weights | No author weight above 600 in any of 131 served stylesheets. Everything computing above 600 is default-bolder `strong`. |
| Regression probe vs build 39 | Only the news list's relative date (26 → 27 Nov, inside the version-string context my money probe flags) and known 0.0001–0.0003 shifts. |
| Money | Champagne and tabular. |
| Jade sweep | 371 route-views, 0 hits. |
| AF2 | Unchanged at four widths. |
| D7 tables | Pass. |
| CLS on changed routes | 0 on 24 cold loads: the shared and support chats on 208636ff, the support chat and delivery on 54cdc1db, each at 1440 and 390. |

## Findings

| ID | Repro | Fix | Severity |
|---|---|---|---|
| **F-1** · the review record's order link loses its anchor | On `/reviews/730280b5…` (customer), "Edit or withdraw from your purchase" links to `/orders/{id}?section=progress#purchase-review`. The route redirects to `/orders/{id}/progress` and drops `#purchase-review`, so the page opens at the top with focus on the h1. The purchase-review card is about 1,592 px down at 1440 and 1,950 px at 390, out of view. It lands on the right section but loses the place. Build 40's sweep covered links built on the *current* path; this one is built on another record. | Link to `orderSectionPath(id, "progress") + "#purchase-review"` (path form), so the hash survives. | P3 |

**AGREE:** my round-36 F-1 is fixed, every re-check passes, and the smoke is clean. F-1 above is P3 and doesn't block.
