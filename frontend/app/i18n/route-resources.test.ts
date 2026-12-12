import { createTranslator } from "./runtime";
import { expect, it } from "vitest";
import { loadRequestI18n, routeNamespaces } from "./request.server";
import { shouldRevalidateLocale } from "./locale";

it("keeps public discovery free of unrelated staff and financial catalogs", async () => {
  const home = await loadRequestI18n(new Request("https://playora.test/fr"));
  const t = createTranslator("fr", home.resources, "account");
  expect(t("walletHeader.openWallet")).toBe("Ouvrir le portefeuille");
  expect(Object.keys(home.resources)).toEqual(["en", "fr"]);
  expect(home.resources.fr).toHaveProperty("home");
  for (const ns of [
    "admin",
    "catalogAdmin",
    "suppliers",
    "wallet",
    "reports",
    "operations",
    "discounts",
  ])
    expect(home.resources.fr).not.toHaveProperty(ns);
  expect(routeNamespaces("/games/mlbb/news/article", "customer")).toContain(
    "news",
  );
  expect(routeNamespaces("/games/mlbb/news/article", "customer")).not.toContain(
    "shop",
  );
});
it.each([
  ["/", "/_.data"],
  ["/account/", "/account/_.data"],
  ["/games/mlbb/", "/games/mlbb/_.data"],
])(
  "keeps the %s catalogs when switching languages",
  (documentPath, dataPath) => {
    expect(routeNamespaces(dataPath, "customer")).toEqual(
      routeNamespaces(documentPath, "customer"),
    );
  },
);
it("loads full transaction and staff contexts only on their routes", () => {
  expect(routeNamespaces("/account", "customer")).toEqual(
    expect.arrayContaining(["orders", "wallet", "payments", "submissions"]),
  );
  expect(routeNamespaces("/orders/order-id/payment", "customer")).toEqual(
    expect.arrayContaining([
      "orders",
      "payments",
      "wallet",
      "support",
      "reviews",
      "server",
    ]),
  );
  expect(routeNamespaces("/shop/suppliers", "admin")).toEqual(
    expect.arrayContaining(["admin", "suppliers", "shop", "server"]),
  );
  expect(routeNamespaces("/admin/catalog", "admin")).toContain("catalogAdmin");
  // #527: a customer's profile labels their orders, chats and sales.
  expect(routeNamespaces("/admin/customers/c1", "admin")).toEqual(
    expect.arrayContaining(["wallet", "orders", "support", "submissions"]),
  );
  expect(routeNamespaces("/admin/customers", "admin")).not.toContain("orders");
  expect(routeNamespaces("/calendar", "booster")).toContain("fulfillment");
  expect(routeNamespaces("/booster/calendar", "customer")).toContain(
    "fulfillment",
  );
  expect(routeNamespaces("/booster/calendar", "customer")).not.toContain(
    "admin",
  );
});
it.each(["/games/test", "/favorites"])(
  "loads the translated favorites actions for %s",
  async (path) => {
    const data = await loadRequestI18n(
      new Request("https://playora.test/fr" + path),
    );
    const t = createTranslator("fr", data.resources, "catalog");
    expect(t("favorites.saveGameToFavorites")).toBe(
      "Ajouter le jeu aux favoris",
    );
    expect(data.resources.fr).not.toHaveProperty("orders");
  },
);
it("revalidates resources on route and language changes, preserving record query changes", () => {
  const currentUrl = new URL("https://playora.test/games?lang=fr");
  expect(
    shouldRevalidateLocale({
      currentUrl,
      nextUrl: new URL("/account/wallet?lang=fr", currentUrl),
    }),
  ).toBe(true);
  expect(
    shouldRevalidateLocale({
      currentUrl,
      nextUrl: new URL("/games?lang=ar", currentUrl),
    }),
  ).toBe(true);
  expect(
    shouldRevalidateLocale({
      currentUrl,
      nextUrl: new URL("/games?lang=fr&sort=name", currentUrl),
    }),
  ).toBe(false);
});

it.each([
  ["customer", "/CoNtACT/_.data", "/contact"],
  ["customer", "/%63ontact", "/contact"],
  ["customer", "/%62OOSTER/waLLet", "/booster/wallet"],
  ["admin", "/%61dmin/CoNTENT.data", "/content"],
  ["booster", "/BoOsTeR/CalenDar", "/calendar"],
] as const)(
  "loads the same catalogs for equivalent %s routes %s and %s",
  (portal, path, canonical) => {
    expect(routeNamespaces(path, portal)).toEqual(
      routeNamespaces(canonical, portal),
    );
  },
);
it.each([
  ["admin", "/admin", ["operations"]],
  ["admin", "/content", ["catalogAdmin"]],
  ["admin", "/finance/seller-payouts", ["resale"]],
  ["admin", "/submissions/record", ["support", "payments", "experience"]],
  ["admin", "/shop/product", ["resale"]],
  ["admin", "/catalog", ["resale", "experience"]],
  ["customer", "/support/record", ["resale"]],
  ["admin", "/support/record", ["resale"]],
  ["booster", "/wallet", ["privacy"]],
  ["customer", "/booster/wallet", ["privacy"]],
  ["booster", "/orders/record", ["resale", "experience"]],
  ["customer", "/sell/record", ["experience"]],
] as const)(
  "includes the translations used by embedded %s components on %s",
  (portal, path, expected) => {
    expect(routeNamespaces(path, portal)).toEqual(
      expect.arrayContaining([...expected]),
    );
  },
);

it("reads the storefront language from the path; staff hosts keep the query", async () => {
  const fr = await loadRequestI18n(
    new Request("https://playora.test/fr/games"),
  );
  expect([fr.locale, fr.pathMode]).toEqual(["fr", true]);
  const english = await loadRequestI18n(
    new Request("https://playora.test/games?lang=fr", {
      headers: { cookie: "playora_locale=ar", "accept-language": "ja" },
    }),
  );
  expect([english.locale, english.suggestion]).toEqual(["en", null]);
  const staff = await loadRequestI18n(
    new Request("https://pro.playora.test/orders?lang=fr"),
    "booster",
  );
  expect([staff.locale, staff.pathMode]).toEqual(["fr", false]);
});

it("offers a first visitor their browser language once, in that language", async () => {
  const first = await loadRequestI18n(
    new Request("https://playora.test/games", {
      headers: { "accept-language": "ru-RU,ru;q=0.9,en;q=0.5" },
    }),
  );
  expect(first.locale).toBe("en");
  expect(first.suggestion).toEqual({
    locale: "ru",
    label: "Язык",
    message: "Эта страница доступна на русском языке.",
    accept: "Перейти на русский",
    keep: "Оставить английский",
  });
  const kept = await loadRequestI18n(
    new Request("https://playora.test/games", {
      headers: { "accept-language": "ru", cookie: "playora_locale=en" },
    }),
  );
  expect(kept.suggestion).toBeNull();
});
