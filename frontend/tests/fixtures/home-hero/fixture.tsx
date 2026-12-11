// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
// Test-only fixture (card #480): the real homepage hero for Mobile Legends,
// live or greyed, in English or Arabic, under a box the header's height.
// No network, no account data. ?lang=ar&state=live|shop|closed
// Card #461: ?game=dota-2&state=live|names|blank, the medal board on a
// fixture catalog (blank: nothing published), in any ?lang.
// Card #464: ?game=wild-rift for Wild Rift's thumb climb.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import {
  configurationSchema,
  type Listing,
  type Release,
} from "../../../app/catalog/model";
import { I18nProvider } from "../../../app/i18n/provider";
import { loadResources } from "../../../app/i18n/runtime";
import { heroClimbFor } from "../../../app/home/hero-climb";
import { HomePage } from "../../../app/home/page";
import { toolViewFor } from "../../../app/home/tool-view";
import { defaultHome } from "../../../app/site/content";
import prepared from "../mlbb-catalog/configuration.json";
import { wildRiftRelease } from "../wild-rift-catalog/release";
import { medalView } from "../home-dota/medals";
import type { Locale } from "../../../app/i18n/locale";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/site-chrome.css";
import "./fixture.css";

const query = new URLSearchParams(location.search);
const locale = (query.get("lang") ?? "en") as Locale;
const arabic = locale === "ar";
const state = query.get("state") ?? "live";
const wildRift = query.get("game") === "wild-rift";
const dota = query.get("game") === "dota-2";
if (locale !== "en") await import("../../../app/i18n/locale-scripts.css");
document.documentElement.lang = locale;
document.documentElement.dir = arabic ? "rtl" : "ltr";

const release = {
  id: "release-1",
  slug: "mobile-legends",
  configuration: configurationSchema.parse(prepared.configuration),
} as Release;
const services = ["boost", "shop", "accounts", "news"] as const;
const game = (slug: string, name: string, states: string[]) => ({
  id: slug,
  slug,
  name,
  description: "",
  asset: `/catalog-assets/game-${slug}-1536.jpg`,
  asset_alt: "",
  paused: false,
  published: true,
  archived: false,
  revision: 1,
  intake_enabled: true,
  capabilities: services.map((service, index) => ({
    service,
    state: states[index] as "active" | "paused" | "off",
    description: "",
    reason: "",
  })),
});
const mlbb = game(
  "mobile-legends",
  "Mobile Legends",
  state === "live"
    ? ["active", "active", "active", "active"]
    : state === "shop"
      ? ["paused", "active", "active", "active"]
      : ["paused", "off", "off", "off"],
);
// Wild Rift sells boosting and accounts; "shop" here means accounts open.
const wr = {
  ...game(
    "wild-rift",
    "Wild Rift",
    state === "live"
      ? ["active", "off", "active", "off"]
      : state === "shop"
        ? ["paused", "off", "active", "off"]
        : ["paused", "off", "off", "off"],
  ),
  art_approved: true,
};
const catalog = {
  next: "",
  games: [
    wildRift ? wr : mlbb,
    game(
      "dota-2",
      "Dota 2",
      !dota
        ? ["paused", "off", "off", "off"]
        : state === "live"
          ? ["active", "off", "active", "off"]
          : state === "names"
            ? ["paused", "off", "active", "off"]
            : ["paused", "off", "off", "off"],
    ),
    game("valorant", "VALORANT", ["off", "off", "off", "off"]),
  ],
} as Listing;
const data = dota
  ? {
      ...defaultHome,
      catalog,
      heroClimb: null,
      toolView: state === "blank" ? null : medalView(),
      homeGame: { slug: "dota-2", services: [] },
    }
  : wildRift
    ? {
        ...defaultHome,
        catalog,
        // As the loader: the climb while boosting is active, else the view.
        heroClimb:
          state === "live" ? (heroClimbFor(wildRiftRelease) ?? null) : null,
        toolView: state === "live" ? null : toolViewFor(wildRiftRelease),
        homeGame: { slug: "wild-rift", services: [] },
      }
    : {
        ...defaultHome,
        catalog,
        heroClimb: state === "live" ? (heroClimbFor(release) ?? null) : null,
        toolView: state === "live" ? null : toolViewFor(release),
        // As the loader's ?game=: a paused game is not the lead.
        homeGame: { slug: "mobile-legends", services: [] },
      };
const resources = await loadResources(locale, [
  "home",
  "catalog",
  "common",
  "experience",
]);

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <I18nProvider locale={locale} resources={resources}>
    <RouterProvider
      router={createBrowserRouter([
        {
          path: "*",
          element: (
            <>
              <div className="fixture-header" />
              <HomePage loaderData={data} />
            </>
          ),
        },
      ])}
    />
  </I18nProvider>,
);
