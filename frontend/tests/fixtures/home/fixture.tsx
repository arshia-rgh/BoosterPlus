// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
// Test-only fixture (card #559): the real homepage on a synthetic catalog,
// because the browser environment publishes no game with a rank progression.
// Mobile Legends is open (the prepared MLBB catalog), Dota 2 is not open and
// World of Warcraft is paused. `?game=` selects as the loader does, `?lang=`
// picks the language and `?priced` lets the ranks alone price the climb
// (R-044). `?games=none` lists no game and `?games=new` one without a short
// name (card #810). `?footer` adds the site footer (card #639). "Build this climb"
// lands on the real configurator. No network:
// the spec answers every API read.
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  useLoaderData,
} from "react-router";
import { configurationSchema, type Release } from "../../../app/catalog/model";
import { activeServices, type Game } from "../../../app/catalog/game-state";
import { GameShell } from "../../../app/catalog/game-shell";
import { ServicePage } from "../../../app/catalog/public";
import { StaffSlotsContext } from "../../../app/portal/staff-slots";
import { staffSlots } from "../../../app/admin/staff-slots";
import { HomePage, type HomeData } from "../../../app/home/page";
import { SiteFooter } from "../../../app/ui/site-chrome";
import { homeLadder } from "../../../app/home/ladder.server";
import { selectedHomeGame, serviceState } from "../../../app/home/home-games";
import { defaultHome } from "../../../app/site/content";
import { I18nProvider } from "../../../app/i18n/provider";
import { loadResources } from "../../../app/i18n/runtime";
import type { Locale } from "../../../app/i18n/locale";
import prepared from "../mlbb-catalog/configuration.json";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/experience/experience.css";
import "../../../app/catalog/service-tiles.css";

const query = new URLSearchParams(location.search);
const locale = (query.get("lang") ?? "en") as Locale;
if (locale !== "en") await import("../../../app/i18n/locale-scripts.css");
document.documentElement.lang = locale;
document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";

const configuration = configurationSchema.parse(prepared.configuration);
if (query.has("priced"))
  for (const service of configuration.services)
    for (const field of service.fields)
      if (
        field.stage === "estimate" &&
        field.type !== "rank" &&
        !field.key.endsWith("_units") &&
        field.default === undefined
      )
        field.required = false;
const release: Release = {
  id: "release-1",
  game_id: "game-mlbb",
  slug: "mobile-legends",
  version: 1,
  paused: false,
  created_at: "2026-12-01T00:00:00Z",
  configuration,
};
const services = ["boost", "shop", "accounts", "news"] as const;
const game = (
  slug: string,
  name: string,
  state: "active" | "off",
  paused = false,
): Game => ({
  id: `game-${slug}`,
  slug,
  name,
  description: "",
  asset: "",
  asset_alt: "",
  paused,
  published: true,
  archived: false,
  revision: 1,
  art_approved: true,
  intake_enabled: true,
  capabilities: services.map((service) => ({
    service,
    state,
    description: "",
    reason: "",
  })),
});
const catalog = {
  next: "",
  games: [
    game("mobile-legends", "Mobile Legends", "active"),
    game("dota-2", "Dota 2", "off"),
    game("world-of-warcraft", "World of Warcraft", "off", true),
  ],
};
if (query.get("games") === "none") catalog.games = [];
if (query.get("games") === "new")
  catalog.games = [game("new-game", "Mobile Legends", "off")];

/** As routes/home.tsx: the selected game, its ladder and its services. */
function homeData(request: Request): HomeData {
  const selected = selectedHomeGame(
    catalog,
    new URL(request.url).searchParams.get("game"),
  );
  if (!selected)
    return {
      ...defaultHome,
      defaultContent: true,
      catalog,
      ladder: null,
      offers: null,
      priced: null,
      homeGame: null,
    };
  const own = selected.slug === release.slug ? release : null;
  return {
    ...defaultHome,
    defaultContent: true,
    catalog,
    ladder: homeLadder(
      selected.slug,
      own,
      serviceState(selected, "boost") === "active",
    ),
    offers: null,
    priced: null,
    homeGame: { slug: selected.slug, services: activeServices(selected) },
  };
}
function Home() {
  return (
    <>
      <HomePage loaderData={useLoaderData<HomeData>()} />
      {query.has("footer") && <SiteFooter />}
    </>
  );
}
function Elsewhere() {
  return (
    <main id="main">
      <h1>Elsewhere</h1>
    </main>
  );
}
const router = createBrowserRouter([
  { path: "/", loader: ({ request }) => homeData(request), Component: Home },
  {
    path: "/games/:slug",
    element: (
      <GameShell release={release}>
        <Outlet />
      </GameShell>
    ),
    children: [
      {
        path: "boosting/:service",
        loader: () => release,
        Component: ServicePage,
      },
    ],
  },
  { path: "*", Component: Elsewhere },
]);
const resources = await loadResources(locale, [
  "home",
  "catalog",
  "common",
  "experience",
  "ui",
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <I18nProvider locale={locale} resources={resources}>
    <StaffSlotsContext value={staffSlots}>
      <RouterProvider router={router} />
    </StaffSlotsContext>
  </I18nProvider>,
);
