// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
// Test-only fixture (card #480): the real homepage hero for Mobile Legends,
// live or greyed, in English or Arabic, under a box the header's height.
// No network, no account data. ?lang=ar&state=live|shop|closed
// Card #463: ?game=valorant&state=accounts|closed is VALORANT's greyed tool
// with its full stage (two radio cards, ranks, RR, region).
// Card #461: ?game=dota-2&state=live|names|blank, the medal board on a
// fixture catalog (blank: nothing published), in any ?lang.
// Card #464: ?game=wild-rift for Wild Rift's thumb climb.
// Card #462: &game=league-of-legends for League of Legends' ranked column.
// Card #465: ?game=world-of-warcraft&state=live|news|closed, on its fixture.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import {
  configurationSchema,
  emptyField,
  type Field,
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
import { wildRiftRelease } from "../wild-rift-catalog/release";
import lol from "../lol-catalog/configuration.json";
import wowPrepared from "../wow-catalog/configuration.json";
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
const valorant = query.get("game") === "valorant";
const dota = query.get("game") === "dota-2";
const league = query.get("game") === "league-of-legends";
const wow = query.get("game") === "world-of-warcraft";
if (locale !== "en") await import("../../../app/i18n/locale-scripts.css");
// Card #465: a stand-in panorama (artwork/portal/wow-standin-*, AVIF only,
// test-only, never shipped) until the owner's picture arrives.
if (query.get("art") === "standin") wowStage.art = "wow-standin";
document.documentElement.lang = locale;
document.documentElement.dir = arabic ? "rtl" : "ltr";

const release = (
  league
    ? { id: "release-2", slug: "league-of-legends", configuration: lol }
    : {
        id: "release-1",
        slug: "mobile-legends",
        configuration: configurationSchema.parse(prepared.configuration),
      }
) as Release;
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
const selected = game(
  release.slug,
  league ? "League of Legends" : "Mobile Legends",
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
const field = (key: string, type: string, extra: Partial<Field>) =>
  ({
    ...emptyField(key),
    label: key,
    type,
    stage: "estimate",
    ...extra,
  }) as Field;
const tiers = ["Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond"];
const ranks = {
  key: "ranks",
  label: "Ranks",
  kind: "rank",
  options: [
    ...[...tiers, "Ascendant", "Immortal"].flatMap((tier) =>
      [1, 2, 3].map((division) => ({
        key: `${tier}${String(division)}`,
        label: `${tier} ${String(division)}`,
        units: 100,
      })),
    ),
    { key: "Radiant", label: "Radiant", units: 0 },
  ],
};
const regions = {
  key: "regions",
  label: "Regions",
  kind: "select",
  options: ["Europe", "North America"].map((label) => ({
    key: label,
    label,
    units: 0,
  })),
};
const valorantView = {
  slug: "valorant",
  config: { references: [ranks, regions] as never },
  services: (
    [
      ["rank_boost", "Rank boost"],
      ["duo_boost", "Duo rank boost (play with a booster)"],
    ] as const
  ).map(([key, name]) => ({
    key,
    name,
    description: "",
    evaluator: "pricing-v1",
    fields: [
      field("from_rank", "rank", { reference: "ranks" }),
      field("from_units", "integer", { unit: "RR", min: "0", max: "100" }),
      field("to_rank", "rank", { reference: "ranks" }),
      field("Region", "select", { reference: "regions" }),
    ],
    rules: [
      {
        key: "climb",
        kind: "progression" as const,
        message: "",
        from: "from_rank",
        to: "to_rank",
        from_units: "from_units",
        to_units: "",
      },
    ],
  })),
};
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
    wildRift ? wr : wow ? wowGame : selected,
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
    game(
      "valorant",
      "VALORANT",
      valorant && state === "accounts"
        ? ["paused", "off", "active", "off"]
        : valorant
          ? ["paused", "off", "off", "off"]
          : ["off", "off", "off", "off"],
    ),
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
        heroClimb:
          state === "live" && !league && !wow && !valorant
            ? (heroClimbFor(release) ?? null)
            : null,
        toolView: valorant
          ? valorantView
          : wow
            ? toolViewFor(wowRelease)
            : state === "live" && !league
              ? null
              : toolViewFor(release),
        // As the loader's ?game=: a paused game is not the lead.
        homeGame: {
          slug: valorant
            ? "valorant"
            : wow
              ? "world-of-warcraft"
              : release.slug,
          services: [],
        },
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
