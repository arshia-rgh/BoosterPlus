import {
  availableNamespaces,
  createTranslator,
  loadResources,
} from "./runtime";
import {
  browserLocale,
  DEFAULT_LOCALE,
  localePrefix,
  pathLocale,
  resolveLocale,
  savedLocale,
  usesPathLocale,
} from "./locale";
import type { Portal } from "../identity/portal";

// Shared navigation, verification, field controls and metadata appear in every app.
const base = ["common", "ui", "identity", "metadata", "account", "catalog"];
const media = ["artwork", "media"];
const transaction = [
  "orders",
  "fulfillment",
  "payments",
  "wallet",
  "support",
  "reviews",
  "shop",
  "resale",
  "submissions",
  "availability",
  "experience",
  ...media,
  "server",
];

/** Explicit route families keep unrelated catalogs out of initial HTML and hydration. */
export function routeNamespaces(pathname: string, portal: Portal): string[] {
  // React Router appends _.data to trailing slashes and .data to other paths.
  let path = pathname.replace(/(?:\/_)?\.data$/, "").replace(/\/$/, "") || "/";
  // Route literals match case-insensitively after decoding. Keep encoded slashes inside their segment.
  try {
    path = decodeURI(path);
  } catch {
    // The router also matches the raw path if the percent encoding is malformed.
  }
  path = path.toLowerCase();
  if (path === "/_root") path = "/";
  const mirroredBooster =
    portal === "customer" && /^\/booster(?:\/|$)/.test(path);
  const workspace = mirroredBooster ? "booster" : portal;
  if (workspace !== "customer")
    path =
      path.replace(
        workspace === "admin" ? /^\/admin(?=\/|$)/ : /^\/booster(?=\/|$)/,
        "",
      ) || "/";
  const parts = path.split("/").filter(Boolean),
    first = parts[0] ?? "";
  let selected: string[] = [];
  if (workspace === "admin") {
    const areas: Record<string, string[]> = {
      "": ["operations"],
      login: ["server"],
      account: ["server"],
      customers: ["wallet", "payments", "server"],
      team: ["fulfillment", "earnings", "server"],
      media,
      alerts: ["availability", "server"],
      content: ["site", "catalogAdmin", ...media, "server"],
      privacy: ["privacy", "server"],
      accounts: [
        "resale",
        "submissions",
        "discounts",
        "shop",
        ...media,
        "server",
      ],
      "wanted-accounts": ["resale", "submissions", "server"],
      finance: [
        "resale",
        "wallet",
        "payments",
        "earnings",
        "orders",
        "fulfillment",
        "support",
        ...media,
        "server",
      ],
      reports: ["reports", "server"],
      jobs: ["operations"],
      reviews: ["reviews", "server"],
      news: ["news", ...media, "server"],
      shop: [
        "resale",
        "shop",
        "suppliers",
        "discounts",
        "orders",
        "payments",
        "support",
        ...media,
        "server",
      ],
      catalog: [
        "catalogAdmin",
        "discounts",
        "resale",
        "experience",
        ...media,
        "server",
      ],
      coupons: ["catalogAdmin", "server"],
      discounts: ["discounts", "server"],
      submissions: [
        "submissions",
        "resale",
        "shop",
        "support",
        "payments",
        "experience",
        ...media,
        "server",
      ],
      orders: [...transaction, "earnings", "catalogAdmin"],
      notifications: ["support"],
      support: ["support", "resale", ...media, "server"],
      calendar: ["fulfillment", "earnings", "server"],
    };
    selected = ["admin", ...(new Map(Object.entries(areas)).get(first) ?? [])];
  } else if (workspace === "booster") {
    const areas: Record<string, string[]> = {
      "": ["fulfillment", "earnings", "orders"],
      login: ["server"],
      account: ["server"],
      calendar: ["fulfillment", "earnings", "orders", "server"],
      wallet: ["wallet", "payments", "earnings", "privacy", "server"],
      earnings: ["earnings", "fulfillment", "orders", "payments", "server"],
      orders: [
        "experience",
        "resale",
        "orders",
        "fulfillment",
        "earnings",
        "support",
        "reviews",
        ...media,
        "server",
      ],
      notifications: ["support"],
      support: ["support", "resale", ...media, "server"],
    };
    selected = new Map(Object.entries(areas)).get(first) ?? [];
  } else if (!first) {
    selected = ["home", "reviews", "experience", "artwork"];
  } else if (["terms", "policies", "contact", "how-it-works"].includes(first)) {
    selected = ["site"];
  } else if (first === "games") {
    const section = parts[2];
    if (section === "news")
      selected = ["news", ...media, "experience", "availability"];
    else if (section === "reviews")
      selected = ["reviews", "availability", "experience"];
    else if (!section)
      selected = ["shop", "resale", "availability", "experience", "artwork"];
    else selected = transaction;
  } else {
    const areas: Record<string, string[]> = {
      accounts: transaction,
      availability: ["availability", "server"],
      reviews: ["reviews", "server"],
      login: ["server"],
      sell: [
        "experience",
        "submissions",
        "resale",
        "wallet",
        "payments",
        "support",
        ...media,
        "server",
      ],
      orders: transaction,
      favorites: ["shop", "resale", "availability", "artwork"],
      support: ["support", "resale", ...media, "server"],
      notifications: ["support"],
      privacy: ["privacy", "server"],
      account: !parts[1]
        ? ["orders", "wallet", "payments", "submissions", "server"]
        : parts[1] === "wallet"
          ? ["wallet", "payments", "server"]
          : ["server"],
    };
    selected = new Map(Object.entries(areas)).get(first) ?? [];
  }
  return [
    ...new Set([
      ...base,
      ...selected,
      ...(selected.some((ns) =>
        ["orders", "earnings", "fulfillment"].includes(ns),
      )
        ? ["eventNotes"]
        : []),
      ...(selected.includes("server") ? ["server-extra"] : []),
      ...(selected.some((ns) => ["shop", "reviews", "orders"].includes(ns))
        ? ["terms"]
        : []),
      ...(selected.some((ns) =>
        ["resale", "submissions", "discounts"].includes(ns),
      )
        ? ["seller-buyer-terms"]
        : []),
    ]),
  ];
}

/** Kept for callers that inspect an entire portal, not used for page hydration. */
export function portalNamespaces(
  portal: Portal,
  available = availableNamespaces(),
) {
  const excluded =
    portal === "customer"
      ? ["admin", "operations", "reports", "suppliers", "catalogAdmin"]
      : portal === "booster"
        ? [
            "admin",
            "home",
            "operations",
            "reports",
            "suppliers",
            "catalogAdmin",
          ]
        : [];
  return available.filter((namespace) => !excluded.includes(namespace));
}

export async function loadRequestI18n(
  request: Request,
  portal: Portal = "customer",
) {
  const pathname = new URL(request.url).pathname;
  const pathMode = usesPathLocale(pathname, portal);
  const locale = resolveLocale(request, pathMode);
  const namespaces = routeNamespaces(
    pathMode ? pathname.slice(localePrefix(locale).length) || "/" : pathname,
    portal,
  );
  return {
    locale,
    pathMode,
    resources: await loadResources(locale, namespaces),
    suggestion: pathMode ? await languageSuggestion(request, pathname) : null,
  };
}

/** A first visit to an English page whose browser prefers another language gets one quiet offer, in that language. */
async function languageSuggestion(request: Request, pathname: string) {
  if (pathLocale(pathname) || savedLocale(request)) return null;
  const locale = browserLocale(request);
  if (locale === DEFAULT_LOCALE) return null;
  const t = createTranslator(
    locale,
    await loadResources(locale, ["common"]),
    "common",
  );
  const label = t("language"),
    message = t("languageSuggest"),
    accept = t("languageSwitch"),
    keep = t("languageKeep");
  return label && message && accept && keep
    ? { locale, label, message, accept, keep }
    : null;
}
