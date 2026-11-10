import { assert } from "../bin/safety.mjs";

// Missing fixtures fail prerequisites; an unauthorized screen never counts as
// a successful authenticated route rendering.
function required(data, key) {
  const value = data[key];
  assert(typeof value === "string" && value.length > 0, `Browser fixture ${key} is required`);
  return value;
}
function dynamicID(route, data) {
  const path = route.pattern;
  if (path.includes("/earnings/") || path.includes("/booster-earnings/")) return required(data, "booster_earning_id");
  if (path.includes("/finance/wallets/")) return required(data, "customer_user_id");
  if (path.includes("/discounts/requests/")) return required(data, "seller_discount_id");
  if (path.includes("/discounts/")) return required(data, "discount_id");
  if (path.includes("/reviews/")) return required(data, "review_id");
  if (path.includes("/news/")) return required(data, "news_id");
  if (path.includes("/shop/")) return required(data, "shop_product_id");
  if (path.includes("/accounts/")) return required(data, "listing_id");
  if (path.includes("/submissions/") || path.includes("/sell/")) return required(data, "submission_id");
  const booster = route.portal === "booster" || path.startsWith("/booster/");
  if (path.includes("/support/")) return required(data, booster ? "booster_conversation_id" : "conversation_id");
  if (path.includes("/orders/")) return required(data, booster ? "booster_order_id" : "order_id");
  throw new Error(`Unmapped source route parameter: ${route.portal} ${path}`);
}
function sessionFor(route, state, data) {
  const path = route.pattern;
  if (
    path.endsWith("/login") ||
    (path.startsWith("/booster") && route.portal === "customer") ||
    path === "/*" ||
    route.kind === "public"
  )
    return null;
  let email;
  if (route.portal === "booster") email = required(data, "booster_email");
  else if (route.portal === "customer") {
    if (path.startsWith("/reviews/")) email = required(data, "review_customer");
    else if (path.startsWith("/sell/")) email = required(data, "submission_customer");
    else if (path.startsWith("/orders/")) email = required(data, "order_customer");
    else if (path.startsWith("/support/")) email = required(data, "conversation_customer");
  }
  const selected = email
    ? state.identities.find((value) => value.email === email && value.portal === route.portal)
    : state.identities.find(
        (value) => value.role === (route.portal === "admin" ? "owner" : "customer") && !value.fixture_only,
      );
  assert(selected, "Required browser identity is absent");
  return selected;
}
export function routeCase(route, variant, catalog, state, config) {
  const data = catalog.browser_data;
  assert(data && catalog.games?.[0], "Dedicated browser fixtures are missing");
  const game = catalog.games[0];
  const replacements = {
    slug: game.slug,
    service: game.services?.[0]?.key,
    pack: game.packages?.[0]?.key,
    article: data.news_slug,
    kind: data.policy_kind,
  };
  let path =
    route.pattern
      .replace("/admin?", variant === "alias" ? "/admin" : "")
      .replace("/booster?", variant === "alias" ? "/booster" : "") || "/";
  path = path.replace(/:([a-z]+)/g, (_match, key) => {
    const value = key === "id" ? dynamicID(route, data) : replacements[key];
    assert(typeof value === "string" && value && !/[/?#]/.test(value), `Missing safe browser route parameter ${key}`);
    return encodeURIComponent(value);
  });
  if (path === "/*") path = "/loadtest-route-that-does-not-exist";
  const result = {
    id: `${route.portal}:${route.pattern}:${variant}`,
    portal: route.portal,
    path,
    status: path.includes("loadtest-route-that-does-not-exist") ? 404 : 200,
    kind: "html",
    identity: sessionFor(route, state, data),
    heading: route.heading ?? null,
    readOnlyUI: true,
  };
  if (route.pattern === "/games/:slug/news/sitemap.xml") result.kind = "news-sitemap";
  if (route.pattern === "/sitemap.xml") result.kind = "sitemap-index";
  if (route.pattern === "/sitemap-pages.xml") result.kind = "sitemap-pages";
  if (route.pattern === "/robots.txt") result.kind = "robots";
  if (route.pattern === "/availability/unsubscribe") {
    result.heading = null;
    result.expectedState = "invalid-unsubscribe-link";
  }
  if (route.pattern === "/accounts/:id") {
    result.kind = "redirect";
    result.status = 302;
    result.location = `${config.origins.customer}/games/${game.slug}/accounts/${data.listing_id}`;
  }
  if (variant === "alias") {
    result.kind = "redirect";
    result.status = 302;
    result.location = config.origins[route.portal] + (path.replace(/^\/(admin|booster)(?=\/|$)/, "") || "/");
  }
  if (route.portal === "customer" && route.pattern.startsWith("/booster")) {
    result.kind = "redirect";
    result.status = 302;
    result.location = config.origins.booster + (path.replace(/^\/booster(?=\/|$)/, "") || "/");
  }
  if (route.portal === "booster" && route.pattern.includes("/support/")) {
    result.clientPath = `/orders/${data.booster_order_id}`;
    result.heading = "Assigned order";
  }
  return result;
}
