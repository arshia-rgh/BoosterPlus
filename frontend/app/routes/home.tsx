import { useLoaderData } from "../portal-router";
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
import { activeServices } from "../catalog/game-state";
import { loadDiscoverySeed } from "../catalog/discovery-loader.server";
import { selectedHomeGame, serviceState } from "../home/home-games";
import { firstShopPage, pricedItems } from "../home/priced.server";
import { homeLadder } from "../home/ladder.server";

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
    loadHome(request),
    loadAllGames(request).catch(() => null),
  ]);
  // Card #456: `?game=` names the selected game when it is a listed game;
  // otherwise the lead game. Its release is read in every state: the climb
  // band shows its ranks greyed while boosting is not active (card #559).
  const key = new URL(request.url).searchParams.get("game");
  const game = selectedHomeGame(catalog, key);
  const boost = game ? serviceState(game, "boost") : "off";
  const shop = game ? serviceState(game, "shop") : "off";
  const services = game ? activeServices(game) : [];
  const [release, products, offers] = await Promise.all([
    // Card #466: only a valid `?game=` is counted, on the server.
    game
      ? loadGame(game.slug, request, undefined, key === game.slug).catch(
          () => null,
        )
      : null,
    // Card #384: the offers band's shop items, read only while it is open.
    game && shop === "active" ? firstShopPage(request, game.slug) : [],
    // Card #493: curated offers in the first HTML, so nothing swaps in.
    game && services.length ? loadDiscoverySeed(request, game.slug) : null,
  ]);
  return {
    ...content,
    defaultContent: content === defaultHome,
    catalog,
    ladder: game ? homeLadder(game.slug, release, boost === "active") : null,
    offers,
    // Card #384: real prices, for active services only.
    priced: game
      ? pricedItems(game.slug, release, products, {
          boost: boost === "active",
          shop: shop === "active",
        })
      : null,
    // The header's service links on `/` (none without a game).
    homeGame: game ? { slug: game.slug, services } : null,
    shareOrigin: configuredPublicOrigin(),
  };
}
export default function Home() {
  // Read from the route, as the other routes do: the development launcher
  // renders the route component without props.
  const data = useLoaderData<typeof loader>();
  return (
    <>
      <LanguageSuggestion />
      <HomePage loaderData={data} />
    </>
  );
}
