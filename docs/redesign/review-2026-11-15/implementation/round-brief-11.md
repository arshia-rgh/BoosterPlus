# Review round brief: round-10 re-checks and the final full pass

This round runs on **build 13**:
- the review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

**Both fixtures were restarted at 18:54 Tehran time** with the new backend fields, so your earlier state is reset; sign in again. On 5304 the order moments qualify until about 18:50 on 21 November.

**Reports:**
- `R10-B-notes.md` and `R10-B.md`;
- `BT-10b-A.md`, "Round 10" and the build-13 results;
- the fix list: `round-10-fixes.md`.

This is the last planned round. It has two parts.

## Part 1: re-check the round-10 items

| # | What changed | Raised by |
|---|---|---|
| H1 | **The admin phone lock.** Below 768, every create link and its `?new=1` panel is hidden, and so are the row-menu columns, review "Publish", the privacy hold form and calendar editing. `/admin/accounts/:id` is now an editor page. A locked editor hides its whole record content, so a `?section=` link shows nothing to edit.<br>A new check (`scripts/check-admin-phone-lock.mjs`) visits every admin route, record, section and create panel at 390. It fails on any visible control named Add, Create, New, Save, Edit, Delete, Remove, Hide, Move, Publish or Upload, on any row menu, and on inputs in a create panel. It passes on 80 routes, and it fails on build 12.<br>**Parent rulings:**<ul><li>the staff member's own `/admin/account/*` pages stay usable, because Preferences holds "Reduce motion";</li><li>notification titles ("New custom boost request…") are messages;</li><li>filters, lookups and message composers stay.</li></ul> | all five |
| H2 | **Coin context loss.** A copy canvas is hidden unless its endpoint is ready, and it is cleared on context loss. A's check requires 0 coin pixels and the endpoint box to match the flat page. Threejs notes N-1 to N-3 were also taken: no 2D flash on a re-attach; coins detach below 1024 and re-attach when wider; no coin load with Save-Data, forced colours or under 4 GB of memory. | threejs |
| H3 | **Backend fields** (`backend-fields.md`, owner-authorized):<ul><li>order titles come from `OrderSummary.title` ("Legend to Mythic · 25-star climb · account play", "514 Diamonds · Indonesia", the listing title);</li><li>the admin identity columns show names first ("Maya Lestari"), with the mono ref keeping its tooltip and copy;</li><li>booster cards, Today, the booster record and earnings show `service_name` and `rank_route` ("Epic III 3 stars → Mythic 0 stars").</li></ul>Fallbacks are unchanged when a field is absent. The fixture's shared "Starting/Target rank" now uses the same labels as the route. | parent |
| Turn | **The coin arrival turn**, new in this build. When you change a rank, the coin arriving at the new stop turns once, in 360 ms or less, from the old rank to the new one. There is no turn on first load and no 2D flash. A's frame-timing check fails if the turn doesn't run, if it runs longer than 360 ms plus a frame, if any frame gap exceeds 50 ms, or if a first load draws like a turn. | parent ruling (approved behaviour) |

## Part 2: the final full pass, the whole product

Go through every surface once more as one product, not batch by batch:
- **Public:** the home page, `/games`, the game hub, boosting, the configurator, packages, shop and shop items, accounts and account detail, news and articles, How it works, the sign-in pages.
- **Customer:** `/account`, orders, the order record and its moments (on 5304), messages, sell, wallet, preferences.
- **Admin:** 5302, sidebar, overview, every module.
- **Booster:** 5303, Today, assignments, calendar, wallet, earnings.

At four viewports (1440, 1024, 768, 390), with keyboard and reduced motion (the device setting and the Preferences setting).

**Check against:**
- `register.md`;
- every owner answer (D1–D17, OA-1, OA-2, the asset answers);
- `DESIGN.md` §15;
- the money rule: prices, totals and order states always come from real data and never move.

**Look especially for:**
- regressions in batches that closed earlier;
- inconsistencies between surfaces (type, spacing, buttons, pills, links, empty states);
- anything a customer, booster or staff member would trip on.

**Don't fail:**
- everything listed under "Don't fail" in round briefs 8, 9 and 10;
- the notes B left, with reasons in `R9-B-notes.md` and `R10-B-notes.md`;
- fixture artefacts.

## Where to write

Write `<folder>/review-round-11.md` in two parts:
1. **Part 1:** PASS or FAIL for H1, H2, H3 and the turn.
2. **Part 2:** any new FAIL, with the repro, the viewport, a screenshot and the fix. Mark each as P0 to P3. Keep notes separate.

End the file with one line: **AGREE** (the redesign is done, apart from notes) or **OBJECT** (with the FAILs that block agreement). For motion, use the liveness checks (`environment.md` §6), or headless GPU labelled as such (§10).
