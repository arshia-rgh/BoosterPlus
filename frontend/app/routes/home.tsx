import { homeTitle, homeDescription, shareMetadata } from "../brand/share";
import { configuredPublicOrigin } from "../brand/origin.server";
import { loadHome } from "../site/loaders.server";
import { loadAllGames, loadGame } from "../catalog/loaders.server";
import { HomePage } from "../home/page";
import { LanguageSuggestion } from "../i18n/language-suggestion";
import { defaultHome } from "../site/content";
import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { heroClimbFor } from "../home/hero-climb";
import { toolViewFor } from "../home/tool-view";
import { hasTool, preloadModule, preloadTool } from "../home/slot";
import { toolAssets } from "../home/tool-assets.server";
import { activeServices } from "../catalog/game-state";
import { selectedHomeGame, serviceState } from "../home/home-games";
import { firstShopPage, pricedItems } from "../home/priced.server";

export function meta({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData?: Awaited<ReturnType<typeof loader>>;
} = {}) {
  const t = metadataTranslator(args);
  const title = t("home.title", { defaultValue: homeTitle });
  const description = t("home.description", { defaultValue: homeDescription });
  const links = publicPageMetadata(args, {
    origin: data?.shareOrigin ?? null,
    path: "/",
  });
  const canonical = links.find(
    (link) => "rel" in link && link.rel === "canonical",
  );
  return [
    { title },
    ...shareMetadata(data?.shareOrigin ?? null, {
      title,
      description,
      ...(canonical && "href" in canonical ? { url: canonical.href } : {}),
      imageAlt: t("home.shareImageAlt", {
        defaultValue:
          "A heap of cyan-blue gems beside a dark game account card, with a thin line of jade light, on a dark green background",
      }),
    }),
    ...links,
    {
      name: "description",
      content: description,
    },
  ];
}
export async function loader({ request }: { request: Request }) {
  const [content, catalog] = await Promise.all([
    loadHome(),
    loadAllGames().catch(() => null),
  ]);
  // Card #456: `?game=` names the stage when it is a listed game; otherwise
  // the lead game. Its release is read in every state, then cut down on the
  // server: the priced climb (BT-05, R-032) only while boosting is active,
  // else a tool view with no price in it.
  const key = new URL(request.url).searchParams.get("game");
  const game = selectedHomeGame(catalog, key);
  const boost = game ? serviceState(game, "boost") : "off";
  const shop = game ? serviceState(game, "shop") : "off";
  const [release, products, tool] = await Promise.all([
    // Card #466: only a valid `?game=` is counted, on the server.
    game
      ? loadGame(game.slug, undefined, key === game.slug).catch(() => null)
      : null,
    // Card #384: the priced band's shop items, read only while it is open.
    game && shop === "active" ? firstShopPage(request, game.slug) : [],
    // The selected tool (or the shared greyed frame) renders in the first
    // HTML without suspending.
    game && preloadTool(game.slug),
    game && boost !== "active" && preloadModule("frame"),
  ]);
  // Card #461: only a tool that reads the priced climb gets it; the others
  // read the tool view, with the service's other estimate-stage fields.
  const heroClimb =
    release &&
    boost === "active" &&
    // A tool chunk that failed to load keeps the climb, as before card #461.
    (!tool || ("readsClimb" in tool && tool.readsClimb))
      ? (heroClimbFor(release) ?? null)
      : null;
  return {
    ...content,
    defaultContent: content === defaultHome,
    catalog,
    heroClimb,
    toolView: release && !heroClimb ? toolViewFor(release) : null,
    // Card #384: real prices below the hero, for active services only.
    priced: game
      ? pricedItems(game.slug, release, products, {
          boost: boost === "active",
          shop: shop === "active",
        })
      : null,
    // The header's service links on `/` (none without a game).
    homeGame: game ? { slug: game.slug, services: activeServices(game) } : null,
    // The selected tool's built chunks (modulepreloaded) and its own
    // stylesheet, all in the first HTML.
    toolAssets: game
      ? toolAssets([
          ...(hasTool(game.slug)
            ? [`app/home/tools/tool-${game.slug}.tsx`]
            : []),
          // Only a tool whose Greyed never falls back to the shared frame
          // leaves it out (Mobile Legends falls back without ranks).
          ...(boost !== "active" &&
          !(tool && "ownsGreyed" in tool && tool.ownsGreyed)
            ? ["app/home/greyed-frame.tsx"]
            : []),
        ])
      : [],
    shareOrigin: configuredPublicOrigin(),
  };
}
export default function Home(props: Parameters<typeof HomePage>[0]) {
  return (
    <>
      <LanguageSuggestion />
      <HomePage {...props} />
    </>
  );
}
