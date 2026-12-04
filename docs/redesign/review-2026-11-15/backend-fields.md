# Backend fields for the redesign (15 November 2026)

This covers the needs-backend items in `implementation-plan.md` §6.1: R-075/R-076, R-090, R-093 and R-020. The owner authorized these changes (`owner-answers.md`, "Backend changes"). Nothing was committed, pushed or deployed, and no live tests ran.

**Schema:** no change and no migration. Every field is derived from columns that already exist.
**Money, order states, purchase, payment, wallet, refund and auth behaviour:** unchanged. The new fields are read-only projections.
**Contract:** additive only. Every new property is optional in OpenAPI, so existing frontend code and test fixtures keep type-checking.

## Fields

| Field | Type | Endpoints | Who gets it | How it is derived |
|---|---|---|---|---|
| `OrderSummary.title` | string, optional, 1–200 chars | `GET /api/v1/orders`, `GET /api/v1/orders/{id}` (`order.title`), the account overview (`attention`, `active`), and the same summary on admin order reads | The order's customer, and staff on admin endpoints | Read only from the order's own immutable snapshots, never a current catalog or listing (rules below). Whitespace is normalized and the text is capped at 200 characters. Omitted when the snapshot has no usable name. |
| `OrderSummary.staff.customer_name` | string, optional, ≤ 100 | `GET /api/v1/admin/orders` only | Admin portal (`admin` capability, rechecked live) | The customer's `display_name`, whitespace normalized. Omitted when empty, including erased accounts (erasure clears the name). |
| `OrderSummary.staff.assigned_name` | string, optional, ≤ 100 | `GET /api/v1/admin/orders` only | Admin portal | The assigned person's `staff_alias`, or their `display_name` if there is no alias. This is the rule the admin wallet views already use. The assignee is the fulfillment booster, or for shop orders the staff delivery assignee. Omitted when nobody is assigned or the person has no name. |
| `FulfillmentView.service_name` | string, optional in the contract, always sent | Booster and admin assignment reads: list and record (`/api/v1/booster/fulfillment…`, `/api/v1/admin/fulfillment…`) | Booster (own assignments only, as today) and admin | The public service `name` from the order's immutable catalog snapshot. |
| `FulfillmentView.rank_route` | `RankRoute`, optional | Same as above | Same as above | See "Rank route" below. |
| `EarningsView.service_name` | string, optional in the contract, always sent | Booster and admin earnings, list and record | Booster (own earnings) and admin | Same as `FulfillmentView.service_name`. |
| `EarningsView.rank_route` | `RankRoute`, optional | Same as above | Same as above | Same as `FulfillmentView.rank_route`. |

New schemas: `RankRoute { from, to }` and `RankRouteEnd { rank, label, units?, units_display? }`.

### How `title` is derived

| Order kind | Source (immutable, captured when the order was placed) | Example |
|---|---|---|
| `custom` | `orders.snapshot` (the catalog release): the service `name` | "Custom rank boost" |
| `package` | `orders.snapshot`: package `name` · variant `name` (a variant that repeats the package name is not doubled). Falls back to the service name if the package is missing from the snapshot. | "Legend to Mythic · Standard" |
| `shop` | `orders.shop_snapshot`: product `title` · variant `label`. A variant label alone is never used. | "514 Diamonds · Global" |
| `account` | `orders.account_snapshot`: the reviewed public listing `title` | "Mythic account, 120 skins" |

These are the same snapshot sources the wallet activity titles already use (`internal/payments/wallet_titles.go`), without the game name or reference. For custom boosts the accepted contract carries no product name (its `scope` is free staff text), so the catalog snapshot captured at submission is the authoritative name. Nothing reads a current catalog or listing, so a later rename cannot change what an old order says.

Cost: the list query now also selects the two small shop and account snapshots. A second bounded query (at most 50 rows, by ID) loads the catalog snapshot only for custom and package rows on the page. Shop and account rows don't load it.

### Rank route

`catalog.RankRouteFor` uses the service's first `progression` rule (`from`, `to`, `from_units`, `to_units`) and the order's answers. For assignments these are the answers `shared` already uses, including any later fulfillment details. Package presets are merged into the stored answers when the order is placed, so packages get a route too.

- **Privacy gate:** a rank or unit field is read only if the release lists it in `fulfillment.share_fields`. That is the same policy that decides what boosters see in `shared` today. A route therefore exposes nothing a booster couldn't already see on the record.
- **Both ends required:** if either rank is unshared, unanswered, malformed, or an option without a public label (retired or unlabelled), there is no `rank_route`.
- **Units:** included only when the unit field is shared and holds a valid integer string (up to 6 digits). Otherwise the route keeps its ranks and drops the units.
- **Format:** `rank` is the option key, which the public catalog and `shared[].value` already expose; the frontend needs it to pick the emblem. `label` is the public name, never a key. `units_display` uses the same formatter as `shared` ("3 stars").

### Finding: `service` was already the name

In the real backend, `FulfillmentView.service` and `EarningsView.service` already carry the public service **name** (`service.Name`), not the key. The "Mobile Legends · rank_boost" in R-093 comes from the review fixture: `docs/redesign/review-2026-11-15/env/mock-api/gen.mjs` returns `"rank_boost"` for any field called `service`. `service_name` makes the meaning explicit in the contract, with the same value. Implementers should read `service_name`, and the fixture should return the name. I didn't change the fixture, because it's outside this session's files.

## R-020: signed-out estimate

**Answer: it works for signed-out visitors.** `POST /api/v1/catalog/games/{slug}/estimate` is registered with `Protect("")`, which needs no capability. A visitor with no session gets an estimate as long as the request carries:
- the anonymous browser cookie, which any earlier API response sets (for example `GET /api/v1/auth/session`);
- the matching `X-Csrf-Token` from that same response;
- a same-origin `Origin` header, and no cross-site `Sec-Fetch-Site`;
- `Content-Type: application/json`, a body under 256 KiB, the current `release_id`, and a service that is available (not paused).

The test that confirms it is the existing integration test `TestPricingReleaseAndTransport`. It bootstraps only an anonymous browser cookie and CSRF token, with no sign-in, and checks:
- 200 with the priced amount;
- 403 for a foreign Origin, and for the admin preview;
- 409 or 422 for a stale release, unknown properties, two documents or an oversized body;
- 409 after a new publication or a pause.

It **passed** on 15 November against the local TiDB. I changed nothing there.

**Rate limits: there are none specific to this route.** Unlike coupon checks (`ProtectRate`, 30 per minute) and discovery (60 per minute), the estimate route uses plain `Protect`, and the production gateway (`production/gateway/Caddyfile`) has no rate limiting. The only bounds are the 256 KiB body limit and the CSRF/Origin checks. It isn't broken, so I left it alone; see owner question 1.

R-044 (whether the endpoint prices an empty goal) was not part of this task and was not tested.

## Tests added

| File | Kind | Covers |
|---|---|---|
| `backend/internal/catalog/route_test.go` | unit, race | Route with public labels and units, and its exact JSON. Share-policy gate: private units dropped, an unshared rank gives no route, no policy gives no route. Missing, empty, retired, unlabelled and malformed ranks; no progression rule; malformed or numeric units keep the ranks; services without unit fields. |
| `backend/internal/orders/title_test.go` (external `orders_test` package, so it builds snapshots from the real `catalog.Release`, `shop.Purchase` and `resale.PublicListing` types and catches JSON tag drift) | unit, race | Every kind's title. Variant dedupe. Unknown variant, missing package and unknown service fallbacks. Missing or malformed snapshots give no title. A shop order is never named from its variant alone or from the game. 200-character cap. `title` omitted from JSON when empty. Customer lists never query names (run on a Store with no database). Empty names not serialized. A customer summary carries no `staff` block. |
| `backend/internal/orders/export_test.go` | test helper | Exposes the unexported projections to the external test package. |
| `backend/internal/fulfillment/names_test.go` | unit, race | `projectView` for booster and admin audiences: `service_name`, `rank_route`, exact JSON, and no customer ID, `customer_*` fields or unshared order notes. Unshared ranks and missing answers give no route. Earnings JSON with no buyer fields. |
| `backend/internal/integration/design_fields_test.go`, `TestRedesignListFieldsRespectPortals` | TiDB integration, race | A real published catalog with a progression rule, and real custom and paid package orders. **Customer:** list, record and overview titles, and the customer list JSON holds no names or `staff`. **Admin:** normalized `customer_name` and `assigned_name`; an unassigned request names nobody; an empty display name leaves only the ID. **Booster:** the assignment list and earnings list carry `service_name` and the exact route; booster JSON holds no buyer ID, email, `customer_name` or unshared customer note; booster earnings carry no `booster_name`. Another booster sees nothing. |

## Checks run (15 November 2026, local Mac)

| Check | Result |
|---|---|
| `golangci-lint fmt --diff` (gofmt, gci) | pass |
| `go mod tidy -diff` | pass |
| `go vet ./...` | pass |
| `golangci-lint config verify` and `run --build-tags=integration,browsertest ./...` | pass (0 issues). The first focused run found one errcheck issue (an unchecked type assertion in `title.go`), which I fixed. The touched packages, including the new integration file, were re-linted afterwards: 0 issues. |
| `gosec -tests -tags=integration,browsertest ./...` | pass, then re-run on the touched packages with the new integration file: pass |
| `govulncheck` (live database `vuln.go.dev`) | pass: 0 vulnerabilities affect the code. It still reports one advisory in a required module that isn't called; that's GO-2026-5932 in the unimported `x/crypto/openpgp` package, already recorded in `AGENTS.md`, not a new finding. |
| `go mod verify` | pass |
| `go test -race -count=1 ./...` (all backend unit tests) | pass |
| Build: `cmd/server`, `cmd/worker`, `cmd/cli` | pass |
| `scripts/check-generated.sh` (Ent generated code unchanged) | pass |
| TiDB integration, race: `TestRedesignListFieldsRespectPortals`, `TestPricingReleaseAndTransport` | pass |
| TiDB integration, race: 53 existing tests in the order, order-list, overview, admin queue and completion, fulfillment, booster, earnings, final-pay, clarity, query-audit and shop-catalog files | **52 pass, 1 fail.** `TestOrderStageCouponValidation` fails: coupon `SAVE50` priced 100 where the test expects 50, with a `-1` coupon line. It fails **the same way on the untouched `HEAD` source** (`git archive HEAD` copy in the scratchpad, same database), so it was already failing and isn't caused by these changes. It's in coupon pricing, which this work doesn't touch. Not investigated or fixed (out of scope). |
| `npm --prefix frontend run contract:check` | Failed before regeneration (stale types, as expected), then **pass** after `contract:generate` |
| `npm --prefix frontend run typecheck` (all three apps) | pass |
| `prettier --check frontend/contracts/openapi.json` | pass |
| `backend/api/openapi.json` and `frontend/contracts/openapi.json` identical (`cmp`) | pass |

The integration tests ran against this repository's own dev TiDB container (`boosterplus-tidb-1`, v8.5.8, `127.0.0.1:14000`). Each test creates a random `boosterplus_test_*` schema and drops it afterwards. The full `make test-integration` suite was not run. It needs the private storage credentials and the scanner fixture, and the owner's focused-check policy applies. Nothing ran on the server, and there was no browser, real-TiKV or production qualification.

## Files changed

- `backend/internal/catalog/route.go` (new), `route_test.go` (new)
- `backend/internal/orders/title.go` (new), `title_test.go` (new), `export_test.go` (new), `model.go`, `store.go`, `list_context.go`
- `backend/internal/fulfillment/model.go`, `store.go`, `earnings_model.go`, `earnings_view.go`, `names_test.go` (new)
- `backend/internal/integration/design_fields_test.go` (new)
- `backend/api/openapi.json`, `frontend/contracts/openapi.json` (identical), `frontend/app/api/schema.d.ts` (generated)

## For the owner

1. **Estimate rate limit (R-020).** The public estimate has no per-route rate limit. Coupon checks have 30 per minute and discovery has 60 per minute. Should it get one, for example `ProtectRate("", "catalog-estimate", 60, time.Minute, …)`? That's a one-line backend change with no schema impact. The redesign's live hero estimate (R-020/D5) would send roughly one request per ladder change, so a limit needs headroom. Not changed, because it isn't broken.
2. **No schema question.** Every field was derivable from existing columns, so no migration is proposed.

## For the frontend implementers

- **R-076/R-075/R-077:** use `order.title` when present. When it's absent (old or unusual snapshots), keep the planned fallback: kind and game, never an invented name.
- **R-090:** show `staff.customer_name` and `staff.assigned_name`, falling back to the ID reference when absent.
- **R-093:** use `service_name` and `rank_route` (`from.label`, `from.units_display` → `to.label`; `rank` picks the emblem). With no `rank_route`, show no route; don't rebuild one from `shared`, which follows the same share policy anyway.
- The review fixture under `env/mock-api/` doesn't emit these fields. Its owner needs to add them.

# Remaining backend items (23 November 2026)

The owner extended the 15 November authorization to the two open items (`owner-answers.md`, "Remaining backend items"). Nothing was committed, pushed or deployed, and no live tests ran. The same rules hold: no schema change or migration, every field is a read-only projection of existing columns, and money, order state, purchase, payment, wallet, refund, auth and privacy behaviour are unchanged. Every OpenAPI change is additive and optional.

## Item 1: fixed packages named "Custom rank boost"

**Cause.** `FulfillmentView.service_name` and `EarningsView.service_name` came from the catalog service's `name`. A fixed package belongs to a service (in MLBB, the custom rank boost service), so every package assignment and earning was named after that service.

**Fix.** `service_name` now names the work with the same rules as `OrderSummary.title` (`internal/orders/title.go`). `orders.Title` is a new one-line export of `orderTitle`, and `fulfillment.workName` uses it, falling back to the service name.

| Order kind | `service_name` | Example |
|---|---|---|
| `package` | package `name` · variant `name` from `orders.snapshot`. A variant that repeats the package name is not doubled. An unknown variant gives the package name. A package that's missing from the snapshot, or belongs to another service, gives the service name. | "Legend to Mythic · Standard" |
| `custom` | the service `name` (unchanged) | "Custom rank boost" |

- **Snapshot only.** It reads only the order's own immutable `snapshot` and its `package_key`/`variant_key`, never a current catalog, so a later rename can't change an old order's name.
- **Rank route** is unchanged.
- **`service`** keeps the catalog service name in both views.

**Contract choice: change the value of `service_name`; add no field.**
- `service_name` was added on 15 November, has never been deployed, and exists only for the redesign, so its meaning can still be set. The redesign surfaces already read it. Booster Today, the assignment record and both earnings lists then need no code change, only the regenerated contract.
- The deployed `service` field keeps its value, so nothing live changes meaning.
- The OpenAPI description of both `service_name` properties now states the rule. The type stays an optional string, so the change is additive.

**Admin order record's Service row.** `frontend/app/orders/admin-workspace.tsx:257` reads `service?.name`, where `service` is looked up in `detail.offer.configuration.services`, the order's own catalog snapshot. That is the catalog service, so a package shows "Custom rank boost". No backend change is needed: `GET /api/v1/admin/orders/{id}` already returns `order.title` (15 November, the same `summary()` as the customer detail), which is "package · variant" for packages. The fix is frontend only: show `detail.order.title`, falling back to `service?.name`, then to the kind.

## Item 2: customer name on the admin alerts read

| Field | Type | Endpoint | Who gets it | Derivation |
|---|---|---|---|---|
| `StaffAvailability.customer_name` | string, optional, ≤ 100 | `GET /api/v1/admin/availability` (frontend `/admin/alerts`) | Admin portal only. `StaffList` runs in `AuthorizedTransaction(…, "admin", …)`, so the capability is rechecked live on every page. | The subscriber's `display_name`, whitespace normalized: the same rule as `OrderSummary.staff.customer_name`. Omitted when empty, including erased accounts (privacy erasure sets `display_name` to ""). `display_name` is capped at 100 in the schema. |

- **Cost.** One more bounded query per page: at most 50 distinct user IDs, selecting only `id` and `display_name`, inside the same read transaction.
- **Privacy.** No email, role or account state is read or returned. `user_id` stays the reference.

## Tests added or changed

| File | Kind | Covers |
|---|---|---|
| `backend/internal/fulfillment/names_test.go`, `TestWorkNameUsesThePackageFromTheSnapshot` | unit, race | Through `projectView` and `workName`: package · variant; no doubled name; unknown variant gives the package; a package of another service or missing from the snapshot gives the service name; custom keeps the service name; an unknown kind falls back. In every case `service` keeps the service name and the rank route is unchanged. |
| same file, `TestWorkNameReadsOnlyTheOrderSnapshot` | unit, race | A service definition renamed outside the snapshot can't rename a package order. |
| `backend/internal/integration/design_fields_test.go`, `TestRedesignListFieldsRespectPortals` (changed) | TiDB integration, race | The real paid package order is now named "Synthetic package · Synthetic variant" on the admin assignment, the booster assignment list, and the booster and admin earnings lists, while `service` stays "Synthetic boost". The earlier assertions expected the service name there and were updated. |
| same file, `TestAdminAlertsNameTheCustomer` (new) | TiDB integration, race | A real subscription. The admin page carries `customer_name` "Alert Buyer", normalized from "  Alert \t Buyer ", with the `user_id` reference and no email. A customer is refused (`ErrForbidden`). After the erasure write (empty display name and alias, `…@deleted.invalid` email), the name is absent and `customer_name` isn't serialized. |

## Checks run (23 November 2026, local Mac)

| Check | Result |
|---|---|
| `golangci-lint fmt --diff` (pinned `.tools` v2.14.0) | pass (empty diff) |
| `go vet ./...`, and `go vet -tags=integration` on the touched packages | pass |
| `golangci-lint config verify`; `run --build-tags=integration,browsertest` on `internal/fulfillment`, `availability`, `orders` and `integration` | pass, 0 issues. The system `golangci-lint` (built with Go 1.26) refuses the Go 1.27.4 module; the pinned `.tools` binary was used. |
| `gosec -quiet -tests -tags=integration,browsertest -exclude-generated` on the same packages | pass (exit 0, no findings) |
| `govulncheck ./...` | pass: 0 vulnerabilities affect the code. The same one uncalled advisory in a required module is still reported (GO-2026-5932, already recorded). |
| `go mod verify`; build of `cmd/...` | pass |
| `go test -race -count=1` for `internal/fulfillment`, `availability`, `orders`, `catalog` | pass |
| TiDB integration, race (`boosterplus-tidb-1`, `127.0.0.1:14000`, random `boosterplus_test_*` schema per test, dropped by the existing `testDB` helper) | **27 of 27 pass** in 188 s: every test in `booster_earnings`, `booster_final_pay`, `booster_pagination`, `fulfillment_http`, `fulfillment_loading`, `fulfillment`, `design_fields` (including the new `TestAdminAlertsNameTheCustomer`), `availability` and `admin_completion`. An earlier, narrower run of the redesign, alerts, availability and admin-completion tests also passed. |

Frontend contract, after the parent's go-ahead once implementer B's build 16 run had finished:

| Check | Result |
|---|---|
| Copy `backend/api/openapi.json` to `frontend/contracts/openapi.json`; `cmp` | identical |
| `prettier --check frontend/contracts/openapi.json` | pass |
| `npm --prefix frontend run contract:generate` (regenerates `frontend/app/api/schema.d.ts`) | pass; `customer_name?: string` is on `StaffAvailability`, and the `service_name` descriptions are updated |
| `npm --prefix frontend run contract:check` | pass |
| `npm --prefix frontend run typecheck` (react-router typegen for storefront, admin and booster, then `tsc --noEmit`) | pass, exit 0 |

No other frontend file was touched, and `env/mock-api/` was left to the parent. Not run: the full backend unit suite, the full integration suite (`make test-integration`), frontend unit or browser tests, and any server, real-TiKV or production qualification.

## Files changed

- `backend/internal/orders/title.go` (exports `Title`)
- `backend/internal/fulfillment/model.go` (`workName`, `ServiceName` comment), `store.go`, `earnings_view.go`, `names_test.go`
- `backend/internal/availability/administration.go` (`CustomerName`, `customerNames`)
- `backend/internal/integration/design_fields_test.go`
- `backend/api/openapi.json`: the `service_name` description in `FulfillmentView` and `EarningsView`, and the new optional `customer_name` in `StaffAvailability`

- `frontend/contracts/openapi.json` (identical copy) and `frontend/app/api/schema.d.ts` (generated), after the parent's go-ahead

## Fixture fields for the parent (`env/mock-api/`, not edited here)

- **`staff.mjs:43` (`o.h3.service_name`)** and **`private.mjs:555` (`GET /api/v1/fulfillment/{id}`)** now return `serviceName(world.mlbb, o.summary.service)` for every order. For `kind === "package"` they should return the package name · variant name, with the same no-doubling and fallback rules; the order's existing `title`, if the fixture already builds it, is exactly this value. Custom orders keep the service name. Earnings items take the same value from their `order`.
- **`GET /api/v1/admin/availability`:** each `subscriptions[]` item gets an optional `customer_name`, for example "Maya Lestari" for Maya's subscription. Omit it for one erased or nameless subscriber, to show the fallback to `user_id`. After the contract is regenerated, check that `gen.mjs:258` doesn't fill `customer_name` with a made-up name for that subscriber.

## For implementer B

- **Alerts card** (`frontend/app/admin/directories.tsx`): add `customer_name: z.string().optional()` to `alertsSchema`. Show the name, with the existing `IdentityRef kind="Customer"` reference as fallback, or beside it.
- **Admin order record Service row** (`orders/admin-workspace.tsx:257`): `detail.order.title ?? service?.name ?? orderKind(detail.order.kind)`.
- **Booster Today, assignment record, booster and admin earnings:** no code change. They already read `service_name`, which now carries the package name.

# Featured offer plate fields (27 November 2026)

The owner said "let the backend session do the backend things". This closes AF2 in `implementation/final-report.md`: the featured plate (`frontend/app/catalog/featured-plate.tsx`) reads ranks and amounts from offer titles because promotion items carried no plate data. Nothing was committed, pushed or deployed, and no live tests ran.

- **Schema:** no change and no migration. Every field is read from data the promotion already points to.
- **Behaviour:** money, order state, purchase, payment, auth and privacy behaviour are unchanged. Promotion visibility, prices, discounts, coupons and limits are untouched.
- **Contract:** additive. Three optional properties on the commerce branch of `CatalogPromotionView`; the news branch is unchanged.

## Fields

All three are on each `DiscoveryView.promotions[]` item (`GET /api/v1/catalog/games/{slug}/discovery`, plus the homepage and hub reads that reuse it). They are public, like the rest of the discovery read.

| Field | Type | Offers | Source | Left out when |
|---|---|---|---|---|
| `rank_route` | `RankRoute` (the same `{from, to}` shape as `FulfillmentView.rank_route`) | `package` | The variant's `preset_answers` in the current published release. The service's first progression rule picks the from and to fields, and the labels come from the public rank options. These are the same answers and labels the package page's ladder reads. | The variant has no preset; either end is unanswered, retired or has no public label; or the package's service has no progression rule. |
| `account_rank` | string, ≤ 80 | `account` | The `rank` the listing's current published release shows on its detail page, with whitespace normalized. | It's empty. |
| `skin_count` | integer, 0–10,000 | `account` | The listing's explicit public `skin_count` from the same release. | The listing publishes no total. |

**Derivation and privacy:**
- **Package route.** It uses the new `catalog.PresetRankRoute`, which is `RankRouteFor` without the fulfillment share policy. The public catalog already publishes preset answers: the package page reads them for its ladder, and the discovery release carries them. So no field is exposed that a visitor couldn't already see. Units are included when the preset sets them, for example `3 stars`.
- **Account rank and skins.** One extra bounded read per account offer, `account_listing_releases.data` by the listing's current release ID. Only `rank` and `skin_count` are read from it; description, terms, region, media, seller, cost and commission data aren't returned. `skin_count` is the listing's own total, never a sum of skin groups, following TOTAL228.
- **Never authored.** None of these fields can be set on the promotion itself, and nothing is inferred from the title.

**Shop amount: not added.** No shop table defines a structured amount. Product releases, stock and the public identity (a digest) have none. The backend itself derives diamonds from the published title, for shop sort order (`internal/shop/browse_order.go`, `productDiamonds`). Moving that title rule into this read would only relocate title parsing, so shop offers get no new field. A real amount would need a catalog or schema decision from the owner. The frontend keeps `itemAmount(title)` for shop plates, or the kind word.

## Tests

| File | Kind | Covers |
|---|---|---|
| `backend/internal/catalog/route_test.go`, `TestPresetRankRouteReadsPublishedPresetAnswers` | unit, race | A preset route is built without any share policy, and the fulfillment route still refuses one. Unlabelled and unanswered ends give no route. |
| same file, `TestAccountPlateReadsOnlyPublishedFacts` | unit, race | The rank is whitespace normalized. Non-string, over-long, negative, over-limit, fractional and string `skin_count` values are dropped. An explicit 0 is kept. |
| same file, `TestPromotionPlateFieldsAreOmittedWhenEmpty` | unit, race | None of the three fields is serialized when empty. |
| `backend/internal/integration/design_fields_test.go`, `TestFeaturedPlateFieldsComeFromPublishedData` (new) | TiDB integration, race | **package:** a real published release with a progression rule and preset answers. The live discovery read returns the exact route `Legend II 3 stars → Mythic` and no account fields. **account:** a real published listing with rank "  Mythical   Glory " and 42 skins. The read returns `account_rank` "Mythical Glory" and `skin_count` 42, and the JSON doesn't contain the listing's description, region, sale terms, transfer requirements or the buyer's email. After republishing without a total, `skin_count` is gone. |

The new integration test's first run failed. The account fixture's accounts-only game has no boost service, which caused an index panic; the case was split into two fixtures. A planned extra "package with no preset" republish step was also dropped, because catalog validation refused that configuration; the unit test covers that case instead. Neither was a product failure.

## Checks run (27 November 2026, local Mac)

| Check | Result |
|---|---|
| `golangci-lint fmt --diff` (pinned `.tools`) | pass (empty diff) |
| `go vet ./...`, and `go vet -tags=integration` on the integration package | pass |
| `golangci-lint run --build-tags=integration,browsertest` on `internal/catalog` and `internal/integration` | The first run found 1 errcheck issue: an unchecked type assertion on the listing's `rank`. It was fixed with a checked assertion, and the rerun passed with 0 issues. |
| `gosec -quiet -tests -tags=integration,browsertest -exclude-generated` on the same packages | pass (exit 0) |
| `govulncheck ./...` | **Not run.** `vuln.go.dev` returned HTTP 403 twice, so this is blocked, not passed. No dependencies changed in this work. |
| `go test -race -count=1` for `internal/catalog`, `fulfillment`, `resale` | pass |
| Build: `cmd/...` | pass |
| TiDB integration, race (`boosterplus-tidb-1`, random `boosterplus_test_*` schema per test, dropped by `testDB`) | **17 of 17 pass** in 98 s: every test in `discovery_test.go`, `featured_limit_test.go`, `shop_promotion_test.go`, `catalog_placeholder_test.go` and `design_fields_test.go` (including the new `TestFeaturedPlateFieldsComeFromPublishedData`, both subtests), plus `TestArticlePromotionAndSitemapOnlyUseCurrentPublication`. |
| `backend/api/openapi.json` copied to `frontend/contracts/openapi.json`; `cmp` | identical |
| `prettier --check frontend/contracts/openapi.json` | pass |
| `npm run contract:generate`, then `contract:check` | pass |
| `npm run typecheck` (storefront, admin and booster typegen, then `tsc --noEmit`) | pass, exit 0 |

Not run: `govulncheck` (blocked, see above), the full backend unit suite, the full integration suite, frontend unit or browser tests, and any server, real-TiKV or production qualification.

## Files changed

- `backend/internal/catalog/route.go` (`PresetRankRoute`; the share policy is now a parameter of the shared route code), `route_test.go`
- `backend/internal/catalog/promotions.go` (three `PromotionView` fields), `promotion_projection.go` (package route, `accountPlate`)
- `backend/internal/integration/design_fields_test.go`
- `backend/api/openapi.json`, `frontend/contracts/openapi.json` (identical copy) and `frontend/app/api/schema.d.ts` (regenerated)

## Fixture values (`env/mock-api/world.mjs`, the `promo(...)` list; not edited here)

- **`season-start` (package `legend_to_mythic` / `standard`):** add `rank_route` built from that variant's `preset_answers` with the same labels its package page shows. For a Legend V → Mythic preset with no units, that would be `{ from: { rank: "<legend key>", label: "Legend V" }, to: { rank: "<mythic key>", label: "Mythic" } }`, using the fixture's real option keys. Add `units` and `units_display` only if the preset sets star fields. The existing `rankRoute(world.mlbb, service, answers)` helper in `staff.mjs` gives the right shape if it is given the preset answers.
- **`collector-account`:** `account_rank: world.accounts[1].product.rank`, plus `skin_count: world.accounts[1].product.skin_count` only when that listing defines it.
- **`weekly-pass` (shop):** no new field.
- **Fallback case:** keep at least one offer without these fields, so the kind-word fallback stays exercised.

## For implementer B (`frontend/app/catalog/featured-plate.tsx`)

- **Package:** when `offer.rank_route` is present, use `rank_route.from.label` and `rank_route.to.label` (with `rankArtwork(slug, label)`) instead of `titleRanks()`. Without it, show the kind word; don't fall back to parsing the title.
- **Account:** when `offer.account_rank` is present, show `rankArtwork(slug, offer.account_rank)`, and `offer.skin_count` when it is defined. A rank label with no emblem art keeps the kind word.
- **Shop:** unchanged (`itemAmount(title)` or the kind word); there is no backend amount.
- `titleRanks()` can then be removed if nothing else uses it.
