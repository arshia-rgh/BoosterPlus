// Same stylesheet order as the app roots: tokens.css declares the cascade
// layer order, so it loads before any component stylesheet.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Every app root loads the site chrome, which holds the global icon sizes.
import "../../../app/ui/site-chrome.css";
import { AccountMarket } from "../../../app/resale/market";
import { NewsIndex } from "../../../app/news/public";
import { ListFilters } from "../../../app/ui/list-filters";
import {
  BoostingPage,
  GamePage,
  GameCatalog,
} from "../../../app/catalog/public";
import { configurationSchema } from "../../../app/catalog/model";
import catalog from "../mlbb-catalog/configuration167.json";
import account from "../readability/account.json";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { GameShop } from "../../../app/shop/public";
import { publicPageSchema } from "../../../app/shop/model";
import { supplierProduct, customerSession } from "../supplier-shop/data";
import "../../../app/styles.css";
import "../../../app/experience/experience.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/forms.css";

document.body.dataset.portal = "customer";
const products = [
  ["55 Diamonds · Global", "Global", "Diamonds", "110"],
  ["275 Diamonds · Global", "Global", "Diamonds", "520"],
  ["5 Diamonds · Indonesia", "Indonesia", "Diamonds", "100"],
  ["50 Diamonds · Indonesia", "Indonesia", "Diamonds", "105"],
  ["Weekly Diamond Pass · Global", "Global", "Passes", "150"],
  ["Elite Bundle · Indonesia", "Indonesia", "Bundles", "700"],
].map(([title = "", region = "", category = "", price = ""], i) => {
  const product = supplierProduct("id");
  product.id = `product-${String(i)}`;
  product.supplier_available = false;
  product.definition.title = title;
  product.definition.category = category;
  product.definition.description = `${title}. Instant top-up.`;
  // Item art, so cards show (and load) a picture. 275 Diamonds keeps only
  // the shared game key art, which a card replaces with its amount tile
  // (DESIGN §6.7 ShopItemCard).
  product.definition.asset =
    i === 1
      ? "/catalog-assets/game-mlbb-640.jpg"
      : "/catalog-assets/mlbb-legend-climb.webp";
  product.definition.asset_alt = "Mobile Legends artwork";
  for (const variant of product.definition.variants) {
    variant.region = region;
    variant.unit_amount_minor = price;
  }
  return product;
});
const reviewProducts = [
  "50 + 5 Diamonds · Indonesia — first top-up bonus",
  "Monthly Diamond Pass · Türkiye (30 days)",
  "Elite Bundle",
].map((title, i) => {
  const product = supplierProduct("id");
  product.id = `review-${String(i)}`;
  product.definition.title = title;
  product.definition.asset = "/catalog-assets/mlbb-mythic-climb.webp";
  product.definition.description =
    "Bonus applies to eligible first top-ups only. Review this condition before ordering.";
  product.supplier_available = false;
  for (const v of product.definition.variants)
    v.region = i === 0 ? "Indonesia" : i === 1 ? "Türkiye" : "Global";
  if (i === 2) {
    delete product.definition.supplier;
    product.definition.policy.delivery_min_hours = 2;
    product.definition.policy.delivery_max_hours = 24;
    const v = product.definition.variants[0];
    if (v)
      product.definition.variants.push({
        ...v,
        key: "regional",
        region: "Indonesia",
      });
  }
  return product;
});
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
    location.origin,
  );
  if (!url.pathname.startsWith("/api/v1/")) return originalFetch(input, init);
  if (init?.method && init.method !== "GET")
    throw new Error("Read-only fixture");
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  if (url.pathname.endsWith("/filters"))
    return reply({
      regions: ["Global", "Indonesia"],
      categories: ["Bundles", "Diamonds", "Passes"],
    });
  if (url.pathname.endsWith("/accounts/games"))
    return reply({
      games: [{ slug: "mobile-legends", name: "Mobile Legends" }],
      next: "",
    });
  if (url.pathname === "/api/v1/accounts")
    return reply({
      items: url.searchParams.get("search")
        ? []
        : [{ ...account, images: ["/catalog-assets/game-mlbb-640.jpg"] }],
      next: "",
    });
  if (url.pathname.endsWith("/auth/session"))
    return reply({ ...customerSession, user: null, capabilities: [] });
  if (url.pathname.endsWith("/shop")) {
    document.body.dataset.shopReads = String(
      Number(document.body.dataset.shopReads ?? "0") + 1,
    );
    const q = url.searchParams;
    if (q.get("q") === "error")
      return reply({ code: "service_unavailable" }, 503);
    if (q.get("q") === "loading")
      await new Promise((resolve) => setTimeout(resolve, 1500));
    const region = q.get("region");
    let selected =
      q.get("q") === "review-cases"
        ? reviewProducts
        : products.filter(
            (p) =>
              (!region || p.definition.variants[0]?.region === region) &&
              (!q.get("category") ||
                p.definition.category === q.get("category")) &&
              (!q.get("q") ||
                ["loading", "error"].includes(q.get("q") ?? "") ||
                p.definition.title
                  .toLowerCase()
                  .includes((q.get("q") ?? "").toLowerCase())),
          );
    // Fixture responses illustrate the API contract; backend regressions prove ordering.
    if (q.get("sort")?.startsWith("price"))
      selected = [...selected].sort(
        (a, b) =>
          (Number(a.definition.variants[0]?.unit_amount_minor) -
            Number(b.definition.variants[0]?.unit_amount_minor)) *
          (q.get("sort") === "price_desc" ? -1 : 1),
      );
    if (q.get("sort") === "diamonds_desc")
      selected = [
        products[1],
        products[0],
        products[3],
        products[2],
        products[4],
        products[5],
      ].filter(
        (p): p is (typeof products)[number] => !!p && selected.includes(p),
      );
    if (q.get("q") === "responsive-cases" && responsiveProduct)
      selected = [responsiveProduct];
    return reply({
      items: q.has("after") ? selected.slice(3) : selected.slice(0, 3),
      next: !q.has("after") && selected.length > 3 ? "fixture-next" : "",
    });
  }
  const product = [
    ...products,
    ...reviewProducts,
    ...(responsiveProduct ? [responsiveProduct] : []),
  ].find((p) => url.pathname.endsWith("/" + p.id));
  if (product) return reply(product);
  return reply({ code: "not_found" }, 404);
};
// An item with uploaded artwork (responsive renditions), listed for
// ?q=responsive-cases and opened at /games/example/shop/product-responsive.
const responsiveSample = products.at(0);
const responsiveProduct = responsiveSample && {
  ...responsiveSample,
  id: "product-responsive",
  definition: {
    ...responsiveSample.definition,
    asset: "/api/v1/artwork/11111111-1111-4111-8111-111111111111/wide",
  },
};
const release = {
  slug: "example",
  paused: false,
  configuration: {
    discovery: { capabilities: [{ service: "shop", state: "active" }] },
  },
};
function View({ detail = false }: { detail?: boolean }) {
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">PLAYORA · Shop</p>
        <h1>Mobile Legends</h1>
      </header>
      <GameShop detail={detail} />
    </main>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <div className="experience">
    <RouterProvider
      router={createBrowserRouter([
        { path: "/accounts", element: <AccountMarket /> },
        {
          path: "/games",
          loader: () => ({ games: [], next: "" }),
          element: <GameCatalog />,
        },
        {
          // The filter window the staff lists share.
          path: "/list-filters",
          element: (
            <main className="page">
              <h1>Reviews</h1>
              <ListFilters
                title="Filter reviews"
                values={{ status: "", sort: "" }}
                fields={["status", "sort"].map((key) => ({
                  key,
                  label: key === "status" ? "Review status" : "Sort reviews",
                  options: [
                    ["", "All"],
                    ["pending", "Pending"],
                  ],
                }))}
                apply={() => undefined}
              />
            </main>
          ),
        },
        {
          path: "/games/example/news",
          loader: () => ({ slug: "example", page: { items: [], next: "" } }),
          element: (
            <main className="page">
              <h1>Mobile Legends</h1>
              <NewsIndex />
            </main>
          ),
        },
        {
          path: "/games/example",
          loader: () => ({
            ...release,
            id: "synthetic",
            game_id: "synthetic",
            version: 1,
            created_at: "2026-10-23T00:00:00Z",
            configuration: configurationSchema.parse(catalog.configuration),
          }),
          element: (
            <main className="page">
              <h1>Mobile Legends</h1>
              <GamePage />
            </main>
          ),
        },
        {
          // D8: the boosting path, as routes/game-boosting.tsx renders it.
          path: "/games/example/boosting",
          loader: () => ({
            ...release,
            id: "synthetic",
            game_id: "synthetic",
            version: 1,
            created_at: "2026-10-23T00:00:00Z",
            configuration: configurationSchema.parse(catalog.configuration),
          }),
          element: (
            <main className="page">
              <h1>Mobile Legends</h1>
              <BoostingPage />
            </main>
          ),
        },
        {
          path: "/games/example/shop",
          loader: ({ request }) => {
            const query = new URL(request.url).searchParams;
            if (!query.has("stream")) return release;
            const path = `/games/example/shop?${query.toString()}`;
            const initialShop = window
              .fetch("/api/v1" + path)
              .then(async (response) =>
                response.ok
                  ? {
                      path,
                      data: publicPageSchema.parse(await response.json()),
                    }
                  : null,
              );
            return { ...release, initialShop };
          },
          element: <View />,
        },
        {
          path: "/games/example/shop/:id",
          loader: () => release,
          element: <View detail />,
        },
      ])}
    />
  </div>,
);
