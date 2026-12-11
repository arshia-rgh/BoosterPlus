// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
// Test-only fixture (card #480): the real homepage hero for Mobile Legends,
// live or greyed, in English or Arabic, under a box the header's height.
// No network, no account data. ?lang=ar&state=live|shop|closed; card #465
// adds ?game=world-of-warcraft&state=live|news|closed, on its fixture.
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
import { stage as wowStage } from "../../../app/home/stages/world-of-warcraft";
import { toolViewFor } from "../../../app/home/tool-view";
import { defaultHome } from "../../../app/site/content";
import prepared from "../mlbb-catalog/configuration.json";
import wowPrepared from "../wow-catalog/configuration.json";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/site-chrome.css";
import "./fixture.css";

const query = new URLSearchParams(location.search);
const arabic = query.get("lang") === "ar";
const state = query.get("state") ?? "live";
const wow = query.get("game") === "world-of-warcraft";
if (arabic) await import("../../../app/i18n/locale-scripts.css");
// Card #465: a stand-in panorama (artwork/portal/wow-standin-*, AVIF only,
// test-only, never shipped) until the owner's picture arrives.
if (query.get("art") === "standin") wowStage.art = "wow-standin";
document.documentElement.lang = arabic ? "ar" : "en";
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
const wowRelease = {
  id: "release-2",
  slug: "world-of-warcraft",
  configuration: configurationSchema.parse(wowPrepared.configuration),
} as Release;
const wowGame = game(
  "world-of-warcraft",
  "World of Warcraft",
  state === "live"
    ? ["active", "off", "off", "off"]
    : state === "news"
      ? ["paused", "off", "off", "active"]
      : ["paused", "off", "off", "off"],
);
const catalog = {
  next: "",
  games: [
    wow ? wowGame : mlbb,
    game("dota-2", "Dota 2", ["paused", "off", "off", "off"]),
    game("valorant", "VALORANT", ["off", "off", "off", "off"]),
  ],
} as Listing;
const data = {
  ...defaultHome,
  catalog,
  heroClimb: !wow && state === "live" ? (heroClimbFor(release) ?? null) : null,
  toolView: wow
    ? toolViewFor(wowRelease)
    : state === "live"
      ? null
      : toolViewFor(release),
  // As the loader's ?game=: a paused game is not the lead.
  homeGame: {
    slug: wow ? "world-of-warcraft" : "mobile-legends",
    services: [],
  },
};
const resources = await loadResources(arabic ? "ar" : "en", [
  "home",
  "catalog",
  "common",
  "experience",
]);

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <I18nProvider locale={arabic ? "ar" : "en"} resources={resources}>
    <RouterProvider
      router={createBrowserRouter([
        {
          path: "*",
          element: (
            <>
              <div className="fixture-header">
                {/* Card #465: says so on screen, so nobody takes it for the
                    real homepage picture. */}
                {query.get("art") === "standin" &&
                  "Test page: the WoW picture is a stand-in for the motion only."}
              </div>
              <HomePage loaderData={data} />
            </>
          ),
        },
      ])}
    />
  </I18nProvider>,
);
