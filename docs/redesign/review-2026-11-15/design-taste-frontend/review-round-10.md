# design-taste-frontend · Review round 10, build 12 (20 November 2026)

**What I checked:** build 12 against `implementation/round-brief-10.md`, `round-9-fixes.md`, `R9-B-notes.md` and `BT-10b-A.md`.

**Servers:** `taste.localhost` 5301–5304; the fixtures were not restarted.

**Viewports:** 1440×900 at DPR 2, 1280×800, 1024×768, 768×1024 and 390×844 at DPR 2.

**Keyboard and reduced motion:** checked on every changed item. Reduced motion was checked with both the device setting and the "Reduce motion" setting.

**Motion and 3D evidence (headless GPU, checks passed, per `environment.md` §10):**
- `visibilityState` visible;
- rAF 121 in 2 s;
- `document.timeline` advanced 1,000 ms in 1 s;
- a test IntersectionObserver fired;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.

**Evidence:**
- scripts in `measurements/r10-*.mjs`;
- raw output in `r10/*.json`;
- screenshots in `r10/`.

**Not failed, per the brief:**
- the missing coin turn;
- the round 9 §5 list;
- the notes B left, fixture artefacts included.

## Verdict per item

### Round-9 fixes

| # | Verdict | Summary |
|---|---|---|
| **G1** R-088 phone lock (mine) | **FAIL** (narrow) | Catalog, coupons, wanted accounts, accounts, staff, news, content and media are clean at 390. But **`/admin/shop` still shows "New product draft"** and **`/admin/discounts` still shows a jade "New discount"** in the header. |
| **G2** R-090 return (mine) | **PASS** | At 1440, 1280, 1024 and 390, browser Back and the breadcrumb both put the row back exactly where it was (for example `scrollY` 735, row top 256), clear of the sticky header (bottom 64, or 56 on phones). Focus is on the row's link, with no ring after a mouse click. |
| G3 leave prompt on phones | **PASS** | At 390 it is a bottom sheet, 201 px tall at y 643–844, with 44 px buttons. Focus is on the heading and the page shows above it (`r10/g3-390.png`). |
| G8 "Reduce motion" stops everything | **PASS** | With the setting on and the device not reducing, the hub after a scroll shows 0 running animations (the `header-edge` is gone), link transitions at 0.00001 s and `scroll-behavior: auto`. |
| G4–G7 | not fully re-checked | These were raised by other reviewers. In passing: the `/admin/discounts` cards at 390 still carry a "…" row menu, which G6 says card lists no longer render (`r10/g1_admin_discounts-390.png`). |

### BT-10b · the 3D endpoint coins

| Item | Verdict | Summary |
|---|---|---|
| Look | **PASS** (note) | At rest the coin face matches the flat emblem. The darker plate sits inside the existing ring and doesn't read as a heavy disc beside the other eight stops (`r10/coin-home-1440.png`; A's `medallion-room.png` against `flat.png`). See note 1. |
| Tier matrix | **PASS** | Coins at 1440 and 1024 with a fine pointer. None at 768 or 390, with touch, or under reduced motion (device or setting). Save-Data: see note 2. |
| Routes | **PASS** | 2 canvases on home, on the package From/To rows (56 px), and on the configurator once both endpoints are picked. 0 on the hub, the boosting list and the order record. The medallion chunk is fetched only where coins show. |
| Load order | **PASS** | LCP 44–80 ms. `gate-*.js` and `medallion-*.js` start about 500–590 ms after navigation. |
| Performance | **PASS** | 78 draw calls to settle, then **0 draws over the next 2 s at rest** on every coin route. One renderer. |
| Context loss | **PASS** | After `WEBGL_lose_context` on both canvases, the flat emblems become visible again and the ladder looks unchanged (`r10/coin-home-afterloss-1440.png`). |
| Goal change | **PASS** | The coin re-attaches to the new stop (Epic → Mythical Glory) and draws at once. The turn is due next build. |
| Money | **PASS** | 0 animations on the configurator's money slots after picking endpoints and after a goal change. This matches A's money check. |
| Keyboard and screen reader | **PASS** | Both canvases are `aria-hidden`, and the endpoint names are unchanged ("Epic V ★0", "Legend V ★0", "From …", "To …"). |
| Staff apps | **PASS** | 0 canvases and no medallion, three or gate requests on the admin and booster order records. |

## FAIL detail

### F-1 · G1 (R-088): two create buttons still show on phones

- **Repro:** sign in as owner on 5302 at 390×844 and open:
  - `/admin/shop`, which shows "New product draft" (`a.ui-button`, `href="/admin/shop?new=1"`, 179 px wide at y 149);
  - `/admin/discounts`, which shows "New discount" (`a.ui-button`, jade fill, `href="/admin/discounts/new"`, 145 px wide at y 106), screenshot `r10/g1_admin_discounts-390.png`.
- **Why it fails:** G1's own rule is that below 768 every add and create control is hidden. These two are `a.ui-button` links in the page header, which the CSS rule doesn't catch, presumably because it targets buttons or editor classes rather than header action links. On discounts it is also the page's jade primary, right above a list the phone can't edit.
- **Fix:** add the page-header action slot to the same phone-lock rule, or mark these two links with the lock's attribute. Then check every `/admin/*` header action against the rule, not only the editor bodies.
- **Acceptance:** at 390, `/admin/shop` and `/admin/discounts` show no create action. A sweep of all `/admin/*` pages at 390 finds no visible control whose label starts with Add, Create, New, Save, Edit, Delete, Remove, Hide, Move, Publish or Upload.

## Notes (not failures)

1. **The coins are invisible at rest, which is right, and makes the next build matter.**
   - The face, colour and plate match the flat emblem so closely that A's side-by-side screenshots are hard to tell apart at 1440.
   - That meets "face equals flat" and "not heavy". It also means today's build spends about 118 KB (deferred) and a WebGL context to draw what the 2D emblem already shows.
   - The value the owner chose is the turn on arrival.
   - When it lands, check:
     - it plays once per change;
     - it lasts no more than 360 ms;
     - it does not play at load;
     - it is skipped under reduced motion;
     - nothing near the price moves.
2. **Save-Data** couldn't be emulated in this headless run. The gate's Save-Data branch is covered by A's unit tests, not by an observation of mine.
3. **The medallion-slot shell** (`medallion-slot-*.js`) loads on every storefront route at every width, including phones and reduced motion. It's tiny and needed to decide, but if it can live inside the route chunks that host a ladder, other pages skip a request.
4. **Discount cards** show "Up to 40%" in champagne. A percentage isn't a money amount; champagne should stay for amounts. Not part of this round's items.

## One line per item

- G1 R-088 phone lock: FAIL, narrow (`/admin/shop` "New product draft" and `/admin/discounts` "New discount" still visible at 390; extend the rule to header action links)
- G2 R-090 return to row: PASS
- G3 leave prompt bottom sheet: PASS
- G8 "Reduce motion" stops all motion: PASS
- G4–G7: not fully re-checked (raised by others; discount cards still show a "…" menu, against G6)
- BT-10b look: PASS
- BT-10b tier matrix: PASS (Save-Data not observed)
- BT-10b routes: PASS
- BT-10b load after LCP: PASS
- BT-10b no draws at rest, one renderer: PASS
- BT-10b context loss restores flat emblems: PASS
- BT-10b goal change re-attaches: PASS (turn due next build)
- BT-10b money: PASS
- BT-10b keyboard and screen reader: PASS
- BT-10b staff apps without 3D: PASS
