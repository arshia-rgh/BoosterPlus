// Generate read-only functional cases from the current contract. All identifiers
// bind to real, dedicated synthetic fixtures; unknown resource bindings fail.
import { readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// These GETs depend on exact per-scenario state: a scanned video, short-lived
// session-bound grant or freshly imported/routed supplier offer. Their k6
// scenarios verify the bytes, ownership and business outcomes directly.
export const scenarioReads = new Set([
  "/api/v1/media/videos/{id}/status",
  "/api/v1/media/videos/{id}/content",
  "/api/v1/media/videos/{id}/stream",
  "/api/v1/admin/media/videos/{id}/status",
  "/api/v1/admin/media/videos/{id}/content",
  "/api/v1/videos/{id}",
  "/api/v1/admin/shop/products/{id}/routing",
  "/api/v1/admin/shop/products/{id}/routing/source",
]);
export async function makeObservations() {
  const spec = JSON.parse(await readFile(resolve(root, "../backend/api/openapi.json"), "utf8"));
  const cases = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    const operation = methods.get;
    if (!operation) continue;
    if (scenarioReads.has(path)) continue;
    if (/^\/api\/v1\/auth\/(?!portals\/)/.test(path) || path.endsWith("/google/callback")) continue;
    const item = {
      operationId: operation.operationId,
      method: "GET",
      path,
      status: 200,
      parameters: {},
      query: {},
      audience: "public",
      assertions: [],
      response_schema: operation.responses?.["200"]?.content?.["application/json"]?.schema ?? null,
    };
    const staff = path.startsWith("/api/v1/admin/") || path === "/api/v1/portal/admin";
    const booster = path.startsWith("/api/v1/booster/") || path === "/api/v1/portal/booster";
    const publicRead =
      /^\/health\//.test(path) ||
      /^\/api\/v1\/(?:status$|catalog\/|site\/|games\/|public\/|artwork\/|accounts(?:\/|$))/.test(path);
    item.audience = staff ? "owner" : booster ? "booster" : publicRead ? "public" : "customer";
    if (booster) item.email = "browser.booster_email";
    if (item.audience === "customer") item.email = "browser.order_customer";
    const params = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
    for (const param of params) {
      if (param === "slug") item.parameters.slug = "catalog.games.0.slug";
      else if (param === "portal") item.parameters.portal = "$portal";
      else if (param === "kind") item.parameters.kind = "$legal";
      else if (param === "label") item.parameters.label = "$marker";
      else if (param === "article") item.parameters.article = "browser.news_slug";
      else if (param === "connection") item.parameters.connection = "catalog.supplier_connection";
      else if (param === "staff") item.parameters.staff = "obs.booster_user_id";
      else if (param === "user") item.parameters.user = "obs.customer_user_id";
      else if (param === "entry")
        item.parameters.entry = booster ? "obs.booster_wallet_entry" : "obs.customer_wallet_entry";
      else if (param === "form") item.parameters.form = "obs.form_id";
      else if (param === "slot") item.parameters.slot = "obs.listing_slot";
      else if (param === "variant") item.parameters.variant = "catalog.artwork.0.variant";
      else if (param === "key") {
        item.parameters.key = "obs.order_request_key";
        item.email = "browser.order_customer";
      } else if (param === "id") {
        if (/\/(?:booster-earnings|earnings)\//.test(path)) item.parameters.id = "obs.booster_earning_id";
        else if (/\/seller-settlements\//.test(path)) item.parameters.id = "obs.seller_settlement_id";
        else if (/\/grants\//.test(path)) item.parameters.id = "obs.grant_id";
        else if (/\/artwork\//.test(path)) item.parameters.id = "catalog.artwork.0.id";
        else if (/\/media\//.test(path)) {
          item.parameters.id = staff ? "obs.admin_media_id" : "obs.media_id";
          if (!staff) item.email = "obs.media_customer";
        } else if (/\/catalog\/games\//.test(path)) item.parameters.id = "catalog.games.0.id";
        else if (/\/catalog\/coupons\//.test(path)) item.parameters.id = "obs.coupon_id";
        else if (/\/users\//.test(path)) item.parameters.id = "obs.customer_user_id";
        else if (/\/orders\//.test(path)) {
          item.parameters.id = path.endsWith("/shop/supplier")
            ? "obs.supplier_order_id"
            : path.includes("/shop") || path.endsWith("/wallet-refund")
              ? "obs.shop_order_id"
              : "browser.order_id";
          if (!staff) item.email = path.includes("/shop") ? "obs.shop_customer" : "browser.order_customer";
        } else if (/\/fulfillment\//.test(path)) {
          item.parameters.id = "obs.fulfillment_id";
          if (!staff && !booster) item.email = "obs.fulfillment_customer";
        } else if (/\/conversations\//.test(path)) {
          item.parameters.id = path.includes("/forms") ? "obs.form_conversation_id" : "browser.conversation_id";
          if (!staff) item.email = path.includes("/forms") ? "obs.form_customer" : "browser.conversation_customer";
        } else if (/\/submissions\//.test(path)) {
          item.parameters.id = "browser.submission_id";
          if (!staff) item.email = "browser.submission_customer";
        } else if (/\/reviews\//.test(path)) {
          item.parameters.id = "browser.review_id";
          if (!staff) item.email = "browser.review_customer";
        } else if (/\/seller-offers\//.test(path)) {
          item.parameters.id = "obs.seller_offer_id";
          if (!staff) item.email = "obs.seller_email";
        } else if (/\/account-listings\//.test(path) || /\/accounts\//.test(path))
          item.parameters.id = "obs.listing_id";
        else if (/\/account-orders\//.test(path)) {
          item.parameters.id = "obs.account_order_id";
          if (!staff) item.email = "obs.account_customer";
        } else if (/\/refunds\//.test(path)) {
          item.parameters.id = "obs.refund_id";
          if (!staff) item.email = "obs.refund_customer";
        } else if (/\/payouts\//.test(path)) {
          item.parameters.id = "obs.payout_id";
          if (!staff) item.email = "obs.payout_customer";
        } else if (/\/cases\//.test(path)) {
          item.parameters.id = "obs.case_id";
          if (!staff) item.email = "obs.case_customer";
        } else if (/\/jobs\//.test(path)) {
          item.parameters.id = "$job";
          item.discover = { path: "/api/v1/admin/jobs", property: "items.0.id" };
        } else if (/\/supplier-imports\//.test(path)) item.parameters.id = "obs.supplier_import_id";
        else if (/\/shop\/products\//.test(path) || /\/games\/\{slug\}\/shop\//.test(path))
          item.parameters.id = "browser.shop_product_id";
        else if (/\/news\//.test(path)) item.parameters.id = "browser.news_id";
        else if (/\/seller-discounts\//.test(path)) item.parameters.id = "browser.seller_discount_id";
        else if (/\/discounts\//.test(path)) item.parameters.id = "browser.discount_id";
        else throw new Error(`No real observation fixture binding for ${path}`);
      } else throw new Error(`Unknown observation path parameter ${param}`);
    }
    if (path.includes("/reviews") && !staff && !publicRead) item.email = "browser.review_customer";
    if (path.includes("/submissions") && !staff) item.email = "browser.submission_customer";
    if (path.includes("/conversations") && !staff)
      item.email = path.includes("/forms") ? "obs.form_customer" : "browser.conversation_customer";
    if (path.includes("/account-orders/")) item.parameters.id = "obs.account_order_id";
    if (path.includes("/media/") && path.endsWith("/content")) {
      item.prepare = "media-grant";
      item.binary = true;
    }
    if (path.includes("/artwork/") || path.includes("/accounts/{id}/images/")) item.binary = true;
    if (path.endsWith("/stream")) item.stream = true;
    if (path.includes("/accounts/{id}/images/")) item.query.release = "obs.listing_release_id";
    if (path === "/api/v1/admin/finance/reconciliation")
      item.query = { direction: "$incoming", payment_id: "obs.payment_id" };
    if (path === "/api/v1/admin/wanted-accounts") item.query.game = "catalog.games.0.id";
    if (path.endsWith("/shop/{id}/price"))
      item.query = { variant: "catalog.shop_products.0.variant", quantity: "$one" };
    if (path === "/api/v1/admin/discounts/effective")
      item.query = { kind: "$shop_product", ref: "browser.shop_product_id" };
    if (path === "/api/v1/admin/discounts/targets") item.query.kind = "$shop_product";
    if (path.endsWith("/wallet-funding")) {
      // The backend requires an unissued current agreement and contract ID;
      // the paid browser order cannot supply this preview.
      item.parameters.id = "obs.funding_order_id";
      item.query.contract_id = "obs.funding_contract_id";
    }
    if (path.includes("/auth/portals/")) item.portal_cases = ["customer", "admin", "booster"];
    // Assert identity/resource bindings where the contract exposes them directly.
    const definition = item.response_schema?.$ref
      ? spec.components.schemas[item.response_schema.$ref.split("/").at(-1)]
      : item.response_schema;
    if (item.parameters.id && path.endsWith("/{id}") && definition?.properties?.id)
      item.assertions.push({ field: "id", equals: item.parameters.id });
    if (item.parameters.form && definition?.properties?.id)
      item.assertions.push({ field: "id", equals: item.parameters.form });
    if (item.parameters.entry && definition?.properties?.id)
      item.assertions.push({ field: "id", equals: item.parameters.entry });
    if (item.parameters.user && definition?.properties?.person)
      item.assertions.push({ field: "person.id", equals: item.parameters.user });
    if (path.includes("/seller-settlements/"))
      item.assertions.push({ field: "transfer_id", equals: item.parameters.id });
    if (path === "/api/v1/me") item.assertions.push({ field: "id", equals: "$identity_id" });
    if (path.includes("/orders/{id}") && !path.includes("/shop") && definition?.properties?.order)
      item.assertions.push({ field: "order.id", equals: item.parameters.id });
    for (const parameter of operation.parameters ?? [])
      if (
        parameter.required &&
        parameter.in === "query" &&
        !item.query[parameter.name] &&
        item.prepare !== "media-grant"
      )
        throw new Error(`Missing required observation query ${path}: ${parameter.name}`);
    cases.push(item);
  }
  return {
    version: 1,
    description:
      "Authenticated functional GET observations. All cases use synthetic fixture ownership and validate the current response contract. Media grant POSTs are explicit isolated fixture preparation. OIDC callbacks remain in the real simulated protocol journey; legacy auth aliases are documented compatibility paths.",
    cases,
    schemas: spec.components.schemas,
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const current = await makeObservations(),
    destination = resolve(root, "config/api-observations.json");
  if (process.argv.includes("--write")) await writeFile(destination, JSON.stringify(current, null, 2) + "\n");
  else if (JSON.stringify(JSON.parse(await readFile(destination, "utf8"))) !== JSON.stringify(current))
    throw new Error("API observation bindings/contract drift; regenerate and review");
  console.log(`${current.cases.length} GET operation cases derived from the API contract`);
}
