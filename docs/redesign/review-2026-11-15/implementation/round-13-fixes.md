# Round 13 fixes (build 16)

**Round 13 verdicts on build 15:**

| Reviewer | Verdict | Blocking item |
|---|---|---|
| ui-ux-pro-max | AGREE | none |
| design-taste-frontend | AGREE | none |
| impeccable | OBJECT | P2 F1 |
| unslop | OBJECT | P2 R1 |
| threejs | paused (L4 FAIL = M1) | nothing new; Part 2 sweep moves to round 14 |

All five passed L1–L10, apart from route focus on admin records (below). Read `<folder>/review-round-13.md` for repros and screenshots.

The rules are unchanged:
- no backend, schema or API change;
- no commit, push, deploy or live test;
- no budget change;
- money always from real data, and it never moves.

B owns all items. B fixes them in source with tests. Before building 16, check this file for anything threejs adds, then run all of §4.

| # | Item | Fix and acceptance | Found by |
|---|---|---|---|
| M1 | **P2, blocks. Admin route focus ends on `<body>`.** After opening any admin record from a list, by click or Enter, `document.activeElement` is `BODY`. All eight types are affected: order, account listing, shop product, news article, submission, review, discount and support conversation. Moving between admin lists (Orders → Messages, Orders ↔ Calendar) does the same. The booster and customer records hand focus to the h1 correctly. | The reviewers traced three possible causes. Find which ones are real, and fix the root cause once, in shared code:<ul><li>**impeccable F1:** `.admin-body` is removed and remounted about 4 ms after route focus lands. `admin/shell.tsx` renders a different `admin-entry` tree on `!authorized` during a session re-read. Keep the shell mounted while a re-read is pending.</li><li>**ui-ux-pro-max F-1:** `admin-app/root.tsx` uses `AccountRouteFocus`, which focuses `main h1` without `tabindex="-1"`, then stops watching. The storefront and booster roots use the shared `ui/route-focus.tsx` `RouteFocus`.</li><li>**unslop R1:** `useOwnPageHeading` (`ui/page-header.tsx`) only hands focus over while it's still on the old h1. It should also hand over when focus is on `<body>` because that h1 just went.</li></ul>**Acceptance:**<ul><li>At 1440 and 390, `document.activeElement` is the record's visible h1 after opening each of the eight admin record types, and after one list-to-list move from the sidebar.</li><li>The seller discount request too, if it can be reached.</li><li>Storefront and booster are unchanged.</li><li>A test where the record's read resolves after route focus has already landed.</li><li>If the shell no longer remounts, nothing held in `.admin-body` resets on navigation.</li></ul> | impeccable F1, unslop R1, ui-ux-pro-max F-1, taste note 1 |
| M2 | **P3. The admin account listing shifts 0.0115 at 768** (`/admin/accounts/5eed3820…?section=details`, cold load). Two blocks move down 72 px at about 93 ms. | Reserve that section's height, as L3 did for the other records.<br>**Acceptance:** cold-load CLS ≤ 0.01 at all four widths, two loads each. Add the route to the CLS table. | impeccable F2 |
| M3 | **P3. Review records use the full UUID as their h1**, for example "Review 730280b5-4e7a-4000-8000-000000000001", admin and customer. | Use the 8-character reference, as the other records do ("Account sale 6008cc5b"). Keep the full ID in the meta line. The document title follows the h1. | impeccable F3 |
| M4 | **P3. The quoted order's headline price is jade.** On `…0002` (`869e825c`), the Overview's "Current quote · revision 1" shows "USD 62.50" in `p.package-price`, `rgb(127, 235, 182)`. | Champagne (D1), as on other money values. The value and its source are unchanged. Check other `package-price` uses that show money in the workspace. | taste N1 |

## Still for the owner, not in this build

These stay in `final-report.md`:
- the "Custom rank boost" name on fixed packages;
- the device, screen-reader and trackpad pass.

## Re-check (round 14)

All five reviewers give PASS or FAIL for M1–M4 on build 16, plus a regression check on admin navigation (shell, lists, records), the review records and the customer quoted order. Everything else is AGREED.

## Added for build 17: the backend items (owner, 23 November)

The owner extended backend authorization (`owner-answers.md`, "Remaining backend items"). impl-backend did the backend part and regenerated the contract (`backend-fields.md`, 23 November section). B wires two things, and round 14 runs once, on build 17, covering M1–M4 and these two items.

| # | Item | Fix and acceptance |
|---|---|---|
| M5 | **Fixed packages are called "Custom rank boost"** on booster Today, the booster assignment record, booster and admin earnings, and the admin order record's Service row. | Booster and earnings screens need no code change, because `service_name` now carries "package · variant". The admin order record's Service row (`orders/admin-workspace.tsx:257`) becomes `detail.order.title ?? service?.name ?? orderKind(kind)`.<br>**Acceptance:** on the fixture, a package order shows its package name on all five surfaces, and a custom order still shows "Custom rank boost". |
| M6 | **The admin alerts card shows only a customer reference.** | Add `customer_name: z.string().optional()` to `alertsSchema` (`admin/directories.tsx`). Show the name, with the existing `IdentityRef kind="Customer"` reference as the fallback when it is absent.<br>**Acceptance:** the card at 390 and the table at 1440 show the name, with the reference still reachable. No sideways scroll at 390 (J3). |

The fixture is updated by the parent: `env/mock-api/private.mjs` `workName`. Alerts names come from the schema generator.
