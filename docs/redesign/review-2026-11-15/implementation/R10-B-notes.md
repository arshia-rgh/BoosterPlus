# Round 10 · Implementer B · notes (source only, not built)

20 November 2026. This covers `round-10-fixes.md` H1, the R-088 phone lock on its third round. Checks ran on my admin dev server (5408, fixture 8175).

## H1 · what was still missing, and the fix

I swept every admin route at 390 × 844. It found more than the three items named.

| Gap | Fix | Where |
|---|---|---|
| `/admin/shop` "New product draft", and its `?new=1` panel with live inputs | The link, and the `shop-create` panel, are `data-edit-entry`. | `shop/list.tsx` |
| `/admin/discounts` "New discount" | The link is `data-edit-entry`. | `discounts/admin-list.tsx` |
| Row menus ("…") on tables without a card: discounts, shop, media, alerts, accounts, reviews and support | The row-menu column (its header and cells) is `data-edit-entry`. On a phone the row's own link remains. | `ui/data-table.tsx` |
| `/admin/accounts/:id`, the account listing editor (Add, Remove, Move, Save, Publish and inputs in every section) | It is now an editor page (`isEditorPath`), with the notice card. | `admin/shell.tsx` |
| A direct `?section=` link into a locked editor (the news "Publish saved revision now", the account images, terms and publication sections) | On a locked editor the whole `.record-content` is hidden as well as the forms and tabs. The record's header and the notice card remain. | `admin/shell.css` |
| Review moderation ("Publish customer review") | The "Publication decision" section is `data-edit-entry`. | `reviews/pages.tsx` |
| Privacy owner actions ("Place owner hold" form) | The admin action form is `data-edit-entry`. The customer's own "Cancel deletion request" is unchanged. | `privacy/pages.tsx` |
| The calendar with a person chosen ("Remove window", "Edit profile", "Add availability") | `data-edit-entry`. The rule is the admin shell's, so the booster's own calendar is unchanged. | `fulfillment/calendar.tsx` |
| `/admin/jobs` named a task "Publish a reviewed scheduled article" | Renamed to "Scheduled article publication": a task's name, not an action. | `operations/model.ts` |

The rule itself is unchanged from round 9: `.admin-body [data-edit-entry]` is hidden below 768, in the overrides layer, in plain CSS.

## The test: `scripts/check-admin-phone-lock.mjs`

**Why a check script:** the sweep needs the review fixture's sign-in, as A's lifecycle and money checks do, so it is a check script that runs in §4. The e2e suite runs on its own backend fixtures. Usage: `node scripts/check-admin-phone-lock.mjs <admin origin>`.

**Routes:**
- read from `admin-app/routes.ts`, so a new admin page is covered without editing the script;
- each `:id` route is opened with the first record linked from its list;
- every record section is visited;
- the finance views come from the finance page's own navigation;
- the `?new=1` panels (shop, accounts, news);
- the calendar with a person chosen.

**It fails on:**
- any visible control whose name starts with Add, Create, New, Save, Edit, Delete, Remove, Hide, Move, Publish or Upload (the name may come from an icon's `aria-label`);
- any visible row menu;
- any input in a `?new=1` panel outside search and filters.

**Allowed, stated in the script:**
- **The person's own `/admin/account/*` pages.** Profile, sessions, recovery codes and preferences stay usable on a phone in every app, and Preferences holds the "Reduce motion" accessibility setting.
- **Notification titles** ("New custom boost request …"), which are messages.
- **Search and filter fields, lookups (finance "Find provider record"), and conversation composers.**

**Result:**
- On this source: **PASS, 80 admin routes at 390 × 844.** Every `:id` route found a record.
- **Negative run:** on build 12 (the 5402 preview) it **fails** where the reviewers did, and also finds the row menus on media, alerts, accounts, reviews and support.

**Unit tests:**
- `admin/phone-lock.test.ts`: the round-10 markers and the `.record-content` rule;
- `admin/shell.test.tsx`: `isEditorPath` includes `/admin/accounts/:id` and not `/admin/account/*`.

## For the parent

- **Account pages:** the `/admin/account/*` exclusion is my call. If the owner wants a phone to lock those too, the Motion setting needs to stay reachable some other way.
- **Submission decisions and order sections:** they keep their decision and message forms on a phone. They have no control named with an editing verb, and R-088 is about editors.

## H3 · reading the backend's redesign fields

Each field is read when present, and today's fallback is kept when it's absent (`backend-fields.md`).

| Field | Read in | Fallback |
|---|---|---|
| `OrderSummary.title` | `productName` (`orders/product-names.ts`), so the customer list (R-076), the overview rows (R-075) and the record's h1 (R-077) all take it first. The catalog is fetched only for orders that arrive without a title. The admin orders table's Product column uses it too. | The catalog's package or service name, then the kind ("Shop purchase"). A blank title counts as none. |
| `staff.customer_name`, `staff.assigned_name` | `IdentityRef` takes a `name`, shown first. The mono reference follows, keeping its keyboard tooltip (the full ID) and copy, and is named "Customer Maya Lestari, reference c0ffee00, copy full ID". Used in the admin orders table's Customer and Assigned columns and the phone card. These fields are rendered in the admin build only. | The reference alone. |
| `service_name` (assignments and earnings) | `serviceTitle()` in `fulfillment/work-presentation.ts`: booster cards (R-093), the Today rows, the booster record, the earnings list and record titles. | `serviceLabel(service)`. |
| `rank_route` (assignments and earnings) | `routeLine()`, for example "Epic III 3 stars → Mythic 0 stars": a line on each booster card, beside the booster record's status, and under each earnings title. | No route line. It is never rebuilt from `shared`. |

**Schemas:** `orders/model.ts` (`title`, the staff names), `fulfillment/model.ts` (`rankRouteSchema`, `service_name`, `rank_route`) and `earnings/model.ts`. All of these fields are optional.

**Tests:**
- `product-names.test.ts`: the title first, and a blank title ignored;
- `work-presentation.test.ts`: `serviceTitle` and `routeLine`;
- `identity-ref.test.tsx`: the name first, with its accessible name and tooltip.

### Fixture: `R10-B/mock-api-h3.diff`

A unified diff of `env/mock-api/private.mjs` and `staff.mjs` (138 lines). `git apply --check` passes against the current source.

**Derivation, following `backend-fields.md`:**
- **`title`:**
  - custom → the service's name ("Custom rank boost");
  - package → "package · variant", with no doubling ("Legend to Mythic · 25-star climb · account play"); an unknown variant keeps the package name ("New season boosting");
  - shop → its product · variant ("514 Diamonds · Indonesia");
  - account → its listing title.
- **Admin `customer_name`:** the customer's `display_name`.
- **Admin `assigned_name`:** the booster's alias ("Kairo", "Vexa"), only when someone is assigned.
- **Assignments and earnings:**
  - `service_name`: the service's public name;
  - `rank_route`: from the order's answers through the progression rule and the release's `ranks` labels ("Epic III", "Mythic"), with `units_display` "3 stars" (or "1 star").
- **Customer reads:** no `staff` block.

**How 8175 and 8176 run it:** from a scratchpad copy, with a copy-only `MOCK_REPO` override for the repository path. That override is not in the diff, and 8100 and 8101 were not touched.

**Fixture value worth knowing:** `shared` says "Legend II · 3★" for `option_17`, while the release's label is "Epic III". The route uses the release, as the backend does. So on `…0005` the card's route ("Epic III 3 stars → Mythic 0 stars") and the record's shared "Starting rank" ("Legend II · 3★") disagree. The `shared` display string is the fixture's own value, and fixing it is outside this diff.
