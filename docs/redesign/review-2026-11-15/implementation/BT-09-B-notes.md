# BT-09 · Implementer B · notes (source only, not built)

20 November 2026. The parent asked for three things in source only, with no build until threejs's round-8 verdict arrives:
- BT-09 (staff apps);
- the eight round-8 fixes (`round-8-fixes.md`, F1–F8);
- A's handoff H-BT10a-1.

All three will go out in one build.

Every check below ran against dev servers, not a build:
- 5404: storefront, on fixture 8175;
- 5405: booster, on 8175;
- 5408: admin, on 8175;
- 5406: storefront, on my moments fixture 8176.

The review fixtures 8100 and 8101 and the previews 5301–5304 were not touched. Screens are in `BT-09-B/`: `before/` is the build-10.3 state, and `after/` is this source.

## 1. BT-09 items

| R | What changed | Where |
|---|---|---|
| R-019 | **Kept.** No 3D or decorative motion in either staff app. The booster record shows a 120 px progress bar, not the ladder. | — |
| R-082 sidebar | **Groups:** six collapsible groups (Work, People, Money, "Catalog & shop", Content, System) with 32 px headers. Each header is a button with `aria-expanded`/`aria-controls`. Only the group holding the current page opens, and the user can open others.<br>**Items:** 36 px.<br>**Collapse:** the collapse button moved into the header ("Collapse sidebar", `aria-pressed`).<br>**Overflow:** the rail fades at the top or bottom while it can scroll (`data-fade-top`/`-bottom`, from scroll and a ResizeObserver).<br>**Layout:** the list no longer stretches its rows (`align-content: start`), and the nav scrolls at 768–1023.<br>**⌘K:** still focuses "Find a module" (checked on 5408). | `admin/modules.ts`, `shell.tsx`, `shell.css` |
| R-083 overview | **Header:** no "Operations overview" h2. The page opens with "Refreshed 8 Nov, 13:59" and a "Refresh" text button.<br>**Alert:** failing background tasks are one alert block, shown only when there are any, with "Inspect and recover tasks →".<br>**Figures:** queue figures are whole-tile links. Each has a label, a count in `--fs-h2` (see §5, D1), and a sub-line (state · oldest age). The full text, including any held amount, is in `title`.<br>**Quiet queues:** queues with nothing in them sit in a disclosure.<br>**Lists:** at most 5 plain rows each. Sessions read absolute with a weekday ("Sat 15 Nov, 19:00", R-006's `session` style) and are never relative.<br>**Links:** jade footer links, "View all orders →" and "View staff calendars →". | `operations/overview.tsx`, `admin/operations.css` |
| R-084 content | **Order:** the h1 "Site content" comes first.<br>**Editor choice:** a segmented button group, "Editor" (`aria-pressed`), replaces the select. The policy note is help text under it.<br>**Record:** `RecordShell` is `bare`, with no back link.<br>**Primaries:** "Check current draft" is secondary, so the screen has one primary. | `site/editor.tsx`, `content-editor.css`, `catalog/form-rhythm.css` |
| R-085 finance | **Filters:** chips (`aria-pressed`) instead of nested cards.<br>**Rows:** payment attempts are plain rows.<br>**Copy:** each line is staff wording from a new `staffPaymentLine` with its own staff map ("Waiting for the customer to pay", "Underpaid · needs financial review"). It never uses the customer's "Contact support" or "Your checkout". | `payments/finance.tsx`, `model.ts`, `admin/admin.css` |
| R-086 reports | **Filter bar:** one 12-column bar labelled From, Until, Status and Search, with a help line and "Apply".<br>**Preview:** the table sits under it. | `reports/pages.tsx`, `admin/admin.css` |
| R-087 catalog | **Games table:** Game, Slug, Status and Revision. The Game button covers the row and is named "Edit {name}" or "View {name}".<br>**Phones:** card rows.<br>**Primaries:** at most one per page. | `catalog/admin.tsx`, `admin-workspace.css` |
| R-088 phones | **Below 768:** the shell marks the body `data-editor-locked`, and CSS hides every `[data-editor-region]` and `.record-sections`, so no inputs render.<br>**Notice card:** "Editing needs a larger screen. Open this page on a computer to make changes."<br>**Marked regions:** the editor lock, payment policy, wanted accounts, coupons, catalog, news and shop editors.<br>**Unchanged:** server permission checks and errors. Nothing is mutated. | `admin/shell.tsx`, `shell.css`, `editor-lock.tsx` and the editors |
| R-089 / R-091 tables | **`DataTable`:** takes a `card` (badge plus lines). Below 1024 those rows become a card list with one link per card, and the table is hidden.<br>**Orders cards:** three lines.<br>**Status:** the pill never truncates.<br>**Without a `card`:** tables keep the stacked label/value cards, now below 1024 (was 768). | `ui/data-table.tsx/.css`, `orders/admin-list.tsx` |
| R-090 orders table | **Template:** kept.<br>**Identity columns:** `IdentityRef` shows the 8-character reference in mono. It is a button: it copies the full ID, and its tooltip (the full ID) is its description, so a keyboard reaches it.<br>**Game column:** hidden by default and still in the column chooser.<br>**Growth:** from 1024 the table grows with the page, with no inner vertical scroll.<br>**From 1280:** no scroll box and a sticky header at `--header-h`. Cells wrap, except primary, numeric, pill and time cells.<br>**Return:** the return scroll anchors to the row or card that is shown. | `ui/identity-ref.tsx/.css`, `ui/data-table.css`, `orders/admin-list.tsx` |
| R-092 staff records | **Admin record:**<ul><li>no kicker, and no sticky status line;</li><li>status is the pill, the game and Refresh;</li><li>the compact banner has no steps and no update;</li><li>"Revision N", the steps and the latest update are in the history section;</li><li>"← Orders" only when the record wasn't opened from the list (the shell breadcrumb keeps the list's filters).</li></ul>**Booster record:** the pill, `service · game`, a 120 px progress bar with its %, and Refresh. The steps and latest update are in Progress.<br>**Staff copy:** "Nothing to do until the customer pays." and "You're working on this."<br>**Sections:** start at y ≈ 450 (admin) and 490 (booster) at 1440 × 900, so more than 400 px of each shows. | `orders/admin-workspace.tsx`, `order-status-banner.tsx` (`compact`), `order-clarity-admin.ts`, `order-clarity-booster.ts`, `fulfillment/booster-workspace.tsx`, `ui/record-shell.tsx` (`kicker`, `stickyStatus`), `orders/order-workspace.css` |
| R-093 booster cards | **Link:** one whole-card link. Its title is the service name through `serviceLabel` (`rank_boost` → "Rank boost"; a name such as "Ranked wins" is left as written).<br>**Card content:** a pill, then "game · mode · ref" with the ref in mono, the next step, progress, and the next session. Pay is plain champagne text ("USD 24.00 agreed", or "proposed · review it in Earnings"). | `fulfillment/booster-workspace.tsx`, `work-presentation.ts`, `booster.css` |
| R-094 booster Today | **Two columns from 1200:** "Needs you" and assigned work in the main column, with a rail holding Next session and Pay. One column below 1200, within the 1120 px workspace.<br>**Next session:** one block: the time (figures in mono), "game · Play together", and "View assignment".<br>**Rows:** the service title, then "status · game · ref".<br>**Earnings link:** plain.<br>**Calendar pills:** "Response needed" uses the amber `action` tone. | `fulfillment/booster-home.tsx`, `agenda.tsx`, `account/overview.css` (`:is(.customer-overview, .booster-home)`) |
| R-095 remove window | **Button:** "Remove window" is a 40 px secondary with rose (`--danger`) text.<br>**Popover:** it opens `role="alertdialog"` with "Remove this window? Sessions already confirmed stay." and "Keep" / "Remove". Focus goes to Keep.<br>**Closing:** Escape, Keep, a click outside or Tab away closes it, and focus returns to the button (`useDismiss`).<br>**Remove:** sends the same API call as before.<br>**Phones:** the popover opens from the button's start edge (45–357 px at 390; at 1440 it ends at the button's end). | `fulfillment/remove-window.tsx` (new), `calendar.tsx`, `booster.css` |
| R-096 wallet and earnings | **Wallet figures:** three, each with one line: "Ready to withdraw", "Held until your withdrawal is sent", and "Agreed pay, added when staff release it" (the old pending notice is now the third figure).<br>**Wallet rules:** behind "How pay works": the separate staff release, the hold taken on a withdrawal request, and its release if the withdrawal fails.<br>**Earnings:** one line, "The net pay you agreed for each piece of work", with "How pay works" holding the release rule and the final-pay rule (cancelled, refunded or reassigned orders: staff set final pay up to the agreed amount and say why). The admin earnings page keeps its sentence.<br>**Titles:** earnings titles read `serviceLabel(service) · game`.<br>**Accuracy:** every line matches the current hold, release and final-pay rules (AGENTS FLOW231, WALLET221/222). The wording goes to the copy review. | `wallet/booster.tsx`, `wallet.css`, `earnings/page.tsx`, `earnings.css` |

## 2. Round-8 fixes (F1–F8)

| # | Fix | Measured or checked |
|---|---|---|
| F1 account actions (3rd round) | **Cause:** the (0,3,0) rule that won is now `:where(.account-detail-help .catalog-actions) :is(.button, button)`, so the text-action rule applies.<br>**Style:** all three actions have no inline padding, weight 500, 44 px height and a 24 px gap.<br>**Layout:** the group wraps instead of stacking. The extra wrapper div is gone. | `BT-09-B/f1-measure.txt`, on 5404. Every label starts at the card's edge (x 0), with 0 px padding, weight 500 and 44 px height.<ul><li>1440/1280/1024: Refresh and Save on one row (Save at x 232 = 208 + 24), Ask below.</li><li>768: all three on one row.</li><li>390: Refresh, then Save and Ask.</li></ul> |
| F2 account total at 1024 | **One line:** the money slot is `nowrap`.<br>**Narrow summary:** the summary is an inline-size container. Under 420 px, "Total" sits above the figure.<br>**Size:** stays the summary's money token (`--fs-h2`, from the experience layer). No clamp, because the type-token rule (design-rules test) allows tokens only.<br>**Motion:** none; the amount is static. | 1440 and 768: side by side. 1100, 1024, 390 and 320: stacked. One line everywhere (strong 34–45 px tall). No sideways scroll. `after/total-1024.png`, `total-390.png`. |
| F3 one status | **Pill:** one, by the h1, coloured by whose move it is (`orderTone`, now shared from `orders/presentation.ts`).<br>**Banner chip:** the customer banner has no chip any more. Staff banners keep theirs.<br>**Steps:** the current step label keeps the track's weight. | Tests: `order-status-parts`, `workspace`. |
| F4 pill and meta by the h1 | **Header slot:** `PageHeader` has a `before` slot and an `afterSlot`, and `usePageHeaderAfter()` exposes the slot.<br>**Order page:** "← Order list" (keeping the list's search) sits above the h1. The record portals the pill and the "kind · game · ref (mono) · Copy" line into the slot, inside the header and before its rule.<br>**Sell page:** "← Selling" sits above the h1. | `after/f4-…-1440.png`, `-390.png`. |
| F5 "Latest update" | **Not changed, a fixture inconsistency.** On `…0004` the fixture's `assigned` event has version 3 while the order is at version 2. The backend writes an event at the order's version, so a real order can't have a newer event than itself. The client's revision guard (ignore events newer than the order) is correct, so the newest *valid* event is shown. A fixture whose `assigned` event is at version ≤ 2 would show it. | The parent confirmed it and fixed the fixture (`env/mock-api/private.mjs`; review fixtures restarted at 13:42). No client change. |
| F6 leave prompt | **Dialog:** the shared record-draft prompt is now the confirm `Dialog`: `role="alertdialog"`, small, focus on its heading, focus return, and Escape stays.<br>**Copy:** "Leave without saving these changes?" with the description in `--text-muted`.<br>**Buttons:** "Stay" is the jade primary. "Leave without saving" is secondary, with danger text.<br>**Sell page body:** "Your saved draft stays. Changes since your last save are lost." | Tests: `record-drafts`, `shop/delivery`, `finance-drafts`, `reviews/pages`. |
| F7 `/games` stale count (3rd round) | **Seed:** `loadFigureSeeds` drops a seed whose `stale_at` has passed and keeps the read time.<br>**Card:** `useFreshFigures` applies the same deadline as `useLiveFigures` (`useEvidenceClock`, which reads the read time until the clock starts). A stale count shows nothing.<br>**390:** "10+ items" is `nowrap`. | Tests: `game-cards` (stale), `discovery-loader.server`. |
| F7 addition (threejs) | **Labels:** each service label on a `/games` row is `nowrap`.<br>**Phones:** under 480 px the separate "Open →" column is hidden; the whole row was already the link. 480 is the media-scale step nearest the asked-for 500, since the breakpoint lint allows only 480/768/1024/1200/1280/1440. | At 390 and 479: "Open" hidden, and no label broken. At 480 and 768: "Open" shown. No sideways scroll. The 8175 fixture's figures are stale now, so no count shows: the F7 rule working. `after/games-390.png`. |
| F8 old `?section=` links and `_routes` | **Helper:** `orderSectionPath(id, section)` is used for the overview's Next session and In progress rows, wallet refunds, shop delivery, bookings and the wallet page.<br>**Legacy redirect:** drops `_routes`. | Route test; hrefs in `overview`, `bookings` and `wallet` tests. |

**Notes I took:**
- **Orders list:** when the title equals the kind (shop and account orders), the meta line drops the kind and starts with the game.
- **Next session:** no "All orders" header link.
- **"Latest update" chips:** now 13 px pills.
- **Account h1 at 1024 (uxpro N-8):** reproduced at 1024 and 1100 ("Mythic account" / "· Collector" / "collection"). The authored title's " · " is now joined to the word before it with a no-break space (`joinSeparators`, in `resale/account-presentation.tsx`), for the h1 and the card h3. The "·" never starts a line: it is measured at the end of line 1 at 1440, 1100, 1024 and 390, and on one line at 768. Joining both sides was tried and dropped, because it made one unbreakable chunk that split mid-word ("Collecto" / "r") in the 1024 column.

**Notes I left:**
- **Record tab weight:** the selected tab stays the solid jade pill. Changing it is a shared tab change across every record, so it is better done by itself.
- **Package mini track:** it stays as agreed under D2 (round-7 fix 6).
- **Sell form's two error styles (uxpro N-4):** left as R-081 agreed: a message under each field, plus a count line only at four or more failures.

**For A (uxpro N-1, the done step's check for one frame):** that is in A's files; it is listed in `round-8-fixes.md` for A.

## 3. H-BT10a-1 (from A)

1. **`root.tsx`:** no `ScenePreferenceControl`, `AscentStageContext`, `loadAscentStage` or footer `scenes` prop.
2. **`ui/site-chrome.tsx`:** the `scenes` prop and slot are gone.
3. **`identity/display-preferences.tsx`:** a "Motion" fieldset with the radios "Follow device" and "Reduce motion", on A's `useMotionSetting`/`setMotionSetting`. New test: `display-preferences.test.tsx`.
4. **Posters and preview pictures:** still copied into the storefront build. The parent's ruling was "Leave them public. Nothing is moved."

A was told that items 1–3 are in source.

## 3a. H-BT08-3 and H-BT10b-1 (from A, applied as written)

**H-BT08-3** (round 8, uxpro N-1: the done check showing for one frame):
- **`order-status-banner.tsx`:** the status card carries `data-moment-pending` beside `data-moment` and `data-moment-play`, and the `moment` prop type gains `pending`.
- **`customer-workspace.tsx`:** passes `activity.loading ? undefined : activity.error ? null : activity.events` to `useOrderMoment`, and passes `pending` to the banner.
- **A's side:** A's CSS holds the done check under `[data-moment-pending]`.
- **Checked on 5406** (my moments fixture), `…0007/progress` at 1440, with every attribute change and frame logged from document start:
  1. `pending, check opacity 0`;
  2. `completed, play, check 0`;
  3. `completed, play, check 1`.

  The check never shows before the moment is decided.

**H-BT10b-1** (the medallion review build only):
- **`root.tsx`:** wraps the app in `MedallionContext.Provider` with `loadMedallion`. That is the `import("./catalog/medallion")` loader when `VITE_REVIEW_MEDALLIONS === "1"`, and otherwise the constant `null`, so Vite drops the import.
- **`vite.config.ts`:** adds A's `threeShaderPrune()` for the flagged storefront build only.
- **One difference from the handoff's snippet:** A removed `scripts/three-shader-prune.d.mts`, and `scripts/` is in no tsconfig project, so a static import of the `.mjs` fails typecheck and lint. The config loads it with a typed top-level `await import()`, and only when the flag is set and the app is the storefront, so a normal build never reads the script. An async config callback was tried and dropped, because it lost the proxy callbacks' types.
- **Plugin lists checked with Vite's `loadConfigFromFile`:** no flag → no prune; flag + storefront → `three-shader-prune` last; flag + admin → no prune.

## 4. Checks (source, dev servers)

**New tests:**
- `fulfillment/remove-window` (in `calendar.test.tsx`): ask first, Escape and Keep cancel, focus returns, and Remove sends the same call.
- `wallet/booster.test.tsx`: one line per figure, and the "How pay works" disclosure.
- `fulfillment/work-presentation.test.ts`: `serviceLabel`.
- `fulfillment/booster-queue-cards.test.tsx`: R-093 cards.
- `fulfillment/agenda.test.tsx`: the Today block, and amber "Response needed".
- `operations/overview-alert.test.tsx`: the alert, at most 5 sessions, weekday session times, and no "Operations overview" h2.
- `ui/identity-ref.test.tsx`: keyboard tooltip and copy.
- `ui/data-table.test.tsx`: the card list.
- `payments/model.test.ts`: `staffPaymentLine`.
- `identity/display-preferences.test.tsx`: the Motion setting.
- `catalog/discovery-loader.server.test.ts`: F7.
- `resale/join-separators.test.ts`: N-8.
- `admin-workspace.test.tsx`: a back link only from outside the list.

**Updated for the agreed changes:**
- `shell` (R-088 notice, groups, collapse);
- `admin-list` (Game hidden);
- `order-clarity` (staff copy);
- `order-status-parts` (F3);
- `workspace` (F4, rendered with the route's page header);
- `site/editor` (segmented editor);
- `overview`;
- `reports`;
- `bookings`/`wallet` hrefs (F8);
- `record-drafts` and three users (F6);
- the routes tests (loader mocks).

**Gate:** see §6.

**Reported to A, now fixed by A:** during the first gate run, `npm run lint` crashed on A's new untracked `scripts/three-shader-prune.d.mts` (the typed rule `await-thenable` had no type information for it). By the second run A had fixed it, and the full `npm run lint` reaches every file.

**Fixture artifacts, not defects:**
- The 8175 fixture's `/admin/operations` withdrawals use random states ("succeeded", "running", "queued") and `oldest_at` after `observed_at`. The overview then shows five "Customer withdrawals · Processing · oldest 0 min" tiles. The real API returns only `pending` and `processing` (`backend/internal/operations/wallet.go`).
- The fixture gives earnings `service` as a key ("rank_boost"). The backend sends the name (`earnings_view.go`: `Service: service.Name`), and `serviceLabel` handles both.

## 5. Deviations and open items

- **D1:** R-083's figure is about 40 px, but the type scale has no 40 px token, so it is `--fs-h2` (32 px). The design-rules test allows type tokens only.
- **D2:** the package page shows the From/To rows at every desktop width. That is unchanged from round 7.
- **Orders table at 1024–1279:** every row shows with no inner vertical scroll, but the wide table still scrolls sideways there. The sticky header and no scroll box start at 1280.
- **Game column:** hidden by default in the admin orders table.
- **Needs the backend (§6.1), with fallbacks shipping until then:**
  - the R-090 customer and booster names;
  - the R-093 list-card public names and routes.

## 6. Gate on this source

**Final source run** (`run4`, after every change above except the F7 CSS addition):
- `npm run typecheck` 0, `npm run lint` 0 (ESLint and Stylelint, with no ignore pattern), `npm run format:check` 0;
- `npm test` 0: 397 files, 2,964 tests, route-coverage gate passed.

**After that run:** the F7 CSS addition passed Stylelint, `design-rules` and `game-cards` (83 tests). The build's own gate repeats everything.

**Earlier runs, kept:**
- run 1: 12 tests failed, all expectations of the old behaviour, now updated; lint crashed on A's `.d.mts`.
- run 2: 1 lint error and 1 warning in my new tests, now fixed.
- run 3: lint failed on a `vite.config.ts` edit in progress during the run.

**A's medallion flake:** not seen in runs 2–4.
