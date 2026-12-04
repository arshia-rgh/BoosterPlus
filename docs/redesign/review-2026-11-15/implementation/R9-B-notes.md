# Round 9 · Implementer B · notes (source only, not built)

20 November 2026. These are `round-9-fixes.md` G1–G8 in source, with no build until threejs's verdict and the owner's medallion decision are in (both now are: OA-2 "Ship 3D coins"). BT-10b step 2 goes into the same build once A's handoff for the root and Vite wiring arrives.

Checks ran against my dev servers (5404 storefront, 5405 booster and 5408 admin, on fixture 8175). The review servers and their fixtures were not touched. Screens and probes are in the session scratchpad (`r9/`).

## 1. Required fixes

| # | Fix | Where | Checked |
|---|---|---|---|
| G1 · R-088 phone lock | **Marker:** below 768 the admin offers no way into editing, on any page, not only the editor paths. Every add, create, save, move, hide and delete control is marked `data-edit-entry`, and one CSS rule hides it below 768. The rule is in the overrides layer, so a component's own `display` (a button's grid) can't bring it back. It is plain CSS, so nothing flashes before the shell knows the width.<br>**Marked:**<ul><li>the catalog's "Create a game draft" form;</li><li>"Save product draft";</li><li>"Add a PLAYORA account" and its `?new=1` panel;</li><li>"New article draft" and its panel (unslop's note);</li><li>"Add staff access";</li><li>"Add wanted account", its form, and each card's Move, Edit, Hide and Delete and the delete confirm;</li><li>"New coupon" and each "Edit CODE".</li></ul>**Coupons "View":** coupons have no read-only record page, so each "Edit CODE" has a phone-only "View CODE" disclosure (`data-phone-only`, hidden from 768). It shows the coupon's terms read-only: name, status and revision, discount, minimum and maximum, limits, games, services, packages, categories, and when it runs.<br>**Not hidden:** "Reload catalogs" (it re-reads, it doesn't edit), search, filters and refresh.<br>**Wanted-account cards:** they already show everything, so they need no "View". | `admin/shell.css`, `catalog/admin.tsx`, `coupons.tsx`, `shop/editor.tsx`, `resale/inventory.tsx`, `wanted-admin.tsx`, `news/list.tsx`, `admin/directory.tsx` | At 390 on catalog, coupons, wanted accounts, accounts, staff, news and a shop product: 0 edit, add or save controls, 0 disabled controls and 0 inputs besides search and filters. The four editor pages show the notice card, and coupons show "View CODE". At 1024 all are unchanged. |
| G2 · R-090 return | **Save:** opening a row saves its id and the row's place on screen (`getBoundingClientRect().top`).<br>**Restore:** back on the list, once the rows have rendered, a frame after the router's scroll restoration, it scrolls the row back to that place (`scrollBy`), and focuses the row's link with `preventScroll`.<br>**Fallback:** if that place no longer fits (under the sticky header, or past the bottom), the row is centred below the header.<br>**Once per visit:** a later poll or refresh never moves the page. | `orders/admin-list.tsx` (`restoreRow`, exported for its test) | Through Back and through the sidebar (the breadcrumb "← Orders" at 390), the row returns at the same `top` with focus on its link: 1440 766→766, 1024 656→656, 390 682→682. |
| G3 · F6 on phones | Below 480 a confirm (`role="alertdialog"`) is an auto-height bottom sheet, like the rank sheet, not the full-height sheet. Its content sits at the top and the buttons keep the 44 px control height. | `ui/leave-prompt.css` | 390: the sheet is 201 px (643–844), with "Stay" 77 × 44 and "Leave without saving" 201 × 44, and the page shows above it. 768 and 1440: the 420 px dialog. Escape stays on the page at each width. Focus is on the heading. |
| G4 · R-091 cards | **Shop deliveries:** the order link, the status pill, then "game · delivery · who holds it", then "total · updated" (the total only when agreed).<br>**Submissions:** the title, the pill, then "game · updated".<br>**Directory** (customers, boosters, staff): the name, a state pill only for an erased or suspended account, then "email · role · authenticator", with only the facts that have a value.<br>**Every card:** `DataTable` drops empty card lines. | `shop/queue.tsx`, `submissions/admin-list.tsx`, `admin/directory.tsx`, `ui/data-table.tsx` | At 768 and 390: cards, not label/value stacks, with one link each, no empty rows and no sideways scroll. Shop card 102 px at 768 (was 269), submissions 76, customers 76. |
| G5 · R-092 sticky tabs | **Shared rule:** `.record-shell .record-sticky-context` is sticky at `--header-h` with the page ground behind it, in both staff apps. The old admin rule stuck at `top: 0`, under the header. Short screens (under 600 px tall) keep it in the flow.<br>**Phones:** the tabs are one scrolling row, so the bar stays one line; the shell already centres the current tab. | `ui/workspace.css` | Admin record: top 64 at 1440, 56 at 390. Booster record: 64 and 56, with the bar 69 px tall at 390 (it was 118 px when the tabs wrapped). |
| G6 · threejs F-2 | **One link per card:** the card list no longer renders the row menu; tables from 1024 keep it. That covers the admin orders, customers and every other card list (taste's note 3 too). | `ui/data-table.tsx` | Orders cards have 1 link, plus the customer reference's copy button, which is not a destination. |
| G7 · threejs F-3 | **Staff chip:** on a staff record the banner chip shows only when it names a turn (it ends in "turn"). "Finished", "Closed", "Paused" and "In progress" repeated the pill.<br>**CSS:** the now-unused `data-neutral` style is removed. | `orders/order-status-banner.tsx`, `order-workspace.css` | `…0016` and `…0015`: no chip. Booster `…0004`: "Your turn". Admin `…0011`: "Customer's turn". |
| G8 · threejs F-4 (B's side) | **CSS:** each device-only `@media (prefers-reduced-motion: reduce)` block is followed by the same rules under `:where(html[data-motion="reduce"])`, which adds no specificity (`html:where(…)` in immersive-card, to keep its `html` specificity). There are 12 blocks:<ul><li>admin.css, experience.css;</li><li>media/slot.css, media/viewer.css;</li><li>orders/order-workspace.css (×2);</li><li>styles.css, submissions/sell.css, support/chat.css;</li><li>ui/immersive-card.css, ui/list-rows.css, ui/loading.css.</li></ul>**`header-edge`:** gated on `html:not([data-motion="reduce"])`.<br>**Durations:** the literal ones are on tokens. The loader orbit is `calc(var(--dur-slow) * 10)`, still 2.8 s; the viewer's 150 ms fade and 120 ms zoom are `--dur-fast` (140 ms). So the setting's zeroed tokens stop them too, and loading.css no longer needs its token-values exemption.<br>**JS:** `resale/wanted.tsx` and the chat's `toBottom` use A's `motionReduced()`. (A's side: `ui/reduced-motion.ts` is now the only reader of the device setting. `MotionRoot`, `motion.ts` and `scenes/gate.ts` listen through it, and A's guard `ui/motion-guard.test.ts` passes on this CSS, `site-chrome.css` included.)<br>**A's part:** the guard test. | the files listed | 5404, with the device at no-preference and the setting on: header-edge has 0 animations, "Wanted accounts ↓" jumps (2 distinct `scrollY` values, against 37 frames with the setting off), and the viewer has no animation and a 0 s image transition. With the setting off, all animate as before. |

## 2. Notes

**Taken:**
- **Orders table at 1024 (impeccable):** the sideways scroll box clips `overflow-y`, so only the sideways scroll remains.
- **IdentityRef copy (impeccable, uxpro N-2):** a polite status line now says "Customer ID copied." (or the kind's own name).
- **R-086 status options (impeccable):** in words ("Needs information"), not keys.
- **R-086 before Apply (taste note 2):** "Choose a report and its filters, then Apply to preview up to 100 records."
- **R-083 tiles (taste note 1):** the state is in the label, "Customer withdrawals · awaiting" or "· processing", and the sub-line is the oldest request's age.
- **Motion (uxpro N-4):** "Applies at once." under the Motion fieldset, since it needs no Save.
- **Booster card pay (uxpro N-5, impeccable):** the figures are in mono.

**Left:**
- **The selected tab's jade pill (taste note 4):** a shared tab change, still better done once everywhere.
- **"Add availability" as the primary (impeccable, R-095 note):** a separate change to the availability editor.
- **Rail badges over icons in the collapsed rail at 768 (impeccable):** left for a sidebar pass.
- **Booster "View assignment …?section=sessions" (impeccable, unslop):** booster records have no section-path routes, so this needs a booster route change, not an F8 link fix.
- **Remove window, click outside (unslop):** focus goes to where the pointer went, which is ordinary pointer behaviour. Escape and Keep return focus, and that is the R-095 wording I'll keep.
- **Payment segment at 40% in view (threejs N-1):** A's call.

**Fixture artifacts, not client defects:**
- The booster header chip (USD 125.00) disagrees with the wallet (89.99) because two fixture endpoints disagree (unslop).
- The earnings row reads "proposed net" next to "Agreed".
- Agenda order ids match no order.
- The `/admin` tiles link to `/games/mobile-legends`.
- The coupon fixture's values are random ("Mobile Legends" as a minimum subtotal).

## 3. Tests

**New:**
- `orders/restore-row.test.ts`: G2, where the row fits, the centred case, and no row.
- `admin/phone-lock.test.ts`: the G1 CSS, and the markers on every named entry.
- `catalog/coupons.test.tsx`: the markers, and the read-only "View" facts.
- `ui/round9-css.test.ts`: G3 and G5.
- `order-status-parts.test.tsx`: G7.
- `ui/identity-ref.test.tsx`: the copy announcement.
- `reports/status-label.test.ts`.
- `ui/data-table.test.tsx`: one link per card, the table keeping its menu, empty lines dropped.

**Updated:**
- `admin-list` (the restore uses `scrollBy`, and focus is checked);
- `directory` (the table's link, since jsdom also renders the cards);
- `overview` (tile labels);
- `booster-queue-cards` (mono pay).

**Gate:** see §4.

## 4. Gate on this source

**First run (`gate-r9`):**
- `npm test`: 401 files / 2,980 tests, with the coverage gate.
- Typecheck failed on my G7 test: a loop of plain strings where the type is `TurnChip`.
- Lint failed for three reasons:
  - a non-null assertion in `restore-row.test`;
  - a non-literal `readFileSync` warning in `phone-lock.test`;
  - ESLint linting the minified files in `frontend/build-review-medallions/`. Its ignore list covered only `build/**`; Prettier's `build` pattern already skips the folder.
- All fixed.

**Tooling change:** `build-review-medallions/**` is added to `eslint.config.js`'s ignores, beside `build/**`, because the parent keeps that folder on disk. `npm run lint` then exits 0 on the whole frontend.

**Final gate:** runs once A's BT-10b step-2 handoff is in source, and is recorded in the build report.
