# Round 14 build · Implementer B · notes (M5, M6)

23 November 2026. Build 17 carries build 16 (M1–M4, `R13-B-notes.md`) plus M5 and M6 below. Build 16 never went to the reviewers. Results on build 17 are in `R14-B.md`.

**The backend part is impl-backend's, authorized by the owner:**
- `service_name` on booster work and earnings now carries "package · variant";
- `customer_name` is added to the staff availability response;
- the regenerated `frontend/contracts/openapi.json` and `app/api/schema.d.ts`.

I changed neither. The parent updated the fixture (`env/mock-api/private.mjs` `workName`). I restarted my fixture 8175 to pick it up before building.

## M5 · fixed packages were called "Custom rank boost"

- **Booster Today, the booster assignment record, booster earnings and admin booster earnings:** no code change. They show `service_name`, which now names the package.
- **The admin order record's Service row** (`orders/admin-workspace.tsx`): it now shows `detail.order.title ?? service?.name ?? orderKind(kind)`. That is the product the customer bought, then the catalog service, then the kind.
- **Tests:** `orders/admin-workspace.test.tsx`:
  - "names what was bought in the Service row": a titled order shows its title;
  - "keeps the catalog service as the Service row when the order has no title".
- **In the build** (`R14-B/scripts/m5m6.mjs`), on all five surfaces:
  - package order `208636ff` reads "Mythic to Honor · 25-star climb · account play";
  - custom order `a211eed5` still reads "Custom rank boost".

## M6 · the admin alerts card showed only a customer reference

- **Schema** (`admin/directories.tsx`): `alertsSchema` gains `customer_name: z.string().optional().catch(undefined)`. A malformed name is dropped rather than failing the page, as in J1.
- **Display:** the table's Customer cell and the phone card pass it to `IdentityRef` as `name`. The name shows first, and the 8-character reference keeps its tooltip and copy button. With no name, the reference alone shows, as before.
- **Test:** `admin/directories.test.tsx`, "names the customer on alerts…": a named row shows the name and the reference, an unnamed row shows the reference only, and the table names the customer too.
- **In the build:** at 1440 (table) and 390 (cards), 3 of the 5 fixture rows are named and all 5 keep their reference. There is no sideways scroll at 390 (J3).
