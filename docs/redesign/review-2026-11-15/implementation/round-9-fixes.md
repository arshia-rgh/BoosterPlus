# Round 9 fixes

Sources: `design-taste-frontend/`, `unslop/`, `impeccable/` and `ui-ux-pro-max/review-round-9.md`. Threejs added F-1 to F-4 (folded in below). Read the reviews for repros and screenshots.

All ten round-8 fixes (F1–F8, A1, A2) and BT-10a passed for every reviewer that checked them, except F6 on phones (G3 below).

## Required (FAIL)

| # | Item | Fix | Failed by |
|---|---|---|---|
| G1 | **R-088 phone editor lock is incomplete.** Below 768 these still render editing controls under the notice card:<ul><li>`/admin/catalog`: the "Create a game draft" form, "Create draft" and "Reload catalogs";</li><li>`/admin/coupons`: "New coupon", plus enabled "Edit …" buttons that do nothing;</li><li>`/admin/wanted-accounts`: "Add wanted account", plus 25 disabled Move, Edit, Hide and Delete buttons;</li><li>`/admin/shop/:id`: "Save product draft";</li><li>`/admin/accounts`: "Add a PLAYORA account";</li><li>`/admin/team/staff`: "Add staff access".</li></ul> | Mark these action groups as `[data-editor-region]`, or hide them under `body[data-editor-locked]`.<br>Below 768, a card's "Edit X" becomes a secondary "View X" link to the read-only record. Never render a disabled or dead edit control.<br>Search and list filters stay. Server checks are unchanged. | taste, impeccable, uxpro, threejs F-1 |
| G2 | **R-090: returning to `/admin/orders` doesn't restore your place.** After Back or the breadcrumb, the row lands about 360 px away, clipped at the bottom edge, with focus on `<body>`. | Store the list's scroll offset (or the row's viewport offset) with the return state, and restore it once the rows have rendered. If the list changed, centre the row, allowing for the sticky header.<br>Move focus to the row's order link. | taste, unslop, impeccable |
| G3 | **F6 leave prompt on phones** (its second round). Below 768 the confirm dialog takes the full-screen sheet rule: at 390 the buttons are 258 px tall, and the sentence floats mid-screen. | Exempt the small confirm dialog from the phone full-screen sheet. Use auto height, with content at the top; on phones it may sit at the bottom as an auto-height sheet, like the rank sheet.<br>Buttons keep the 44 px control height. | unslop |
| G4 | **R-091: other wide tables below 1024 are label/value stacks, not cards.** `/admin/shop/orders` (269 px cards with seven rows), `/admin/submissions` and `/admin/customers` (an empty "Account" row). | Give these `DataTable`s a `card`: title, status pill, total or key figure, and updated, with one link per card.<br>Drop rows whose value is empty. | impeccable |
| G5 | **R-092: the record section tabs aren't sticky.** On `/booster/orders/:id` they scroll off. On admin they pass under the header. | `position: sticky; top: var(--header-h)` on the record's section nav, with the page ground behind it. `RecordShell` is shared by both apps. | impeccable |
| G6 | **R-089 / R-091: admin order cards hold three links** ("Order …", "Check payment", "Customer's orders"). | One link per card, to the record; the next action is already on the record's banner. If the shortcuts must stay, put them in a single "More" menu. | threejs F-2 |
| G7 | **R-092: the admin record repeats its status** ("Completed" pill plus a "Finished" chip; "Expired" plus "Closed"). | Apply round 8's F3 rule to the staff banner: show the chip only when it names a turn. | threejs F-3 |
| G8 | **BT-10a: "Reduce motion" leaves motion that only the device setting stops** (P2). With the setting on and the device at no-preference: smooth scroll on "Wanted accounts ↓", the media viewer fade and zoom, and the `header-edge` scroll animation still run. In source: the loader ring and the chat `toBottom` smooth scroll. | **CSS:** pair every `@media (prefers-reduced-motion: reduce)` block with the same rules under `html[data-motion="reduce"]`, and move literal durations (2.8 s, 150 ms, 120 ms) onto tokens. Gate `header-edge` on `html:not([data-motion="reduce"])`.<br>**JS:** replace `matchMedia("(prefers-reduced-motion: reduce)")` in `resale/wanted.tsx` and `support/thread.tsx` with `motionReduced()` or `useMotionPreference()`.<br>**Guard:** add a test that fails on `prefers-reduced-motion` outside `ui/motion.ts` and `ui/reduced-motion.ts` unless paired. The full list of files is in threejs F-4. | threejs F-4 |

## Notes: your call

- `/admin/orders` at 1024: the sideways scroll box also overflows vertically by 2 px. Clip `overflow-y` so only the sideways scroll remains (impeccable).
- `IdentityRef` copy doesn't announce anything. Match the customer Copy button's "Reference copied." status line (impeccable).
- Threejs N-1: at 40% in view mid-fill the payment segment snaps back to empty while partly on screen. A softer rule leaves a started fill alone until the step is fully out of view, and only refuses the flag (A's call).
- Read the other notes in each review and say which you take.

## Process

- **Owner OA-2: "Ship 3D coins."** BT-10b step 2 goes into the same build: the procedural darker-plate coins with room lighting in the normal build (no flag), Full tier only, on the home hero, the configurator and the package page. No glTF and no asset 5 or 6. R-018 (three ≤ 130 KB gz) and D10 caps unchanged. The scene-budget check's normal mode allows Three.js only in the medallion graph within those caps, and the lifecycle check switches to the medallion routes (no 3D anywhere else; 0 canvases in staff apps).
- G1–G8 and BT-10b step 2 go into one build. G8 is shared: B owns most of the CSS files; A owns `ui/motion.ts` and the guard test.
- G3 (F6) is on its second round. G1 and G2 were each raised by three reviewers.
