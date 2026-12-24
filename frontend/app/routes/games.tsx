import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadCatalog } from "../catalog/loaders.server";
import { gameGroups } from "../catalog/game-state";
import { loadFigureSeeds } from "../catalog/discovery-loader.server";
import { GameCatalog } from "../catalog/game-pages";
export function meta(args: PublicMetaArgs = {}) {
  const t = metadataTranslator(args);
  return [
    ...publicPageMetadata(args),
    {
      title: t("pages.games", {
        defaultValue: "Games — PLAYORA",
      }),
    },
    {
      name: "description",
      content: t("games.description", {
        defaultValue:
          "Browse PLAYORA games, custom boosts and fixed rank packages.",
      }),
    },
  ];
}
export async function loader({ request }: { request: Request }) {
  const listing = await loadCatalog(request);
  // Round 7: each live game's service counts are in the first HTML. Only live
  // games show them, and each read counts towards the visitor's limit (#317).
  const figures = await loadFigureSeeds(
    request,
    gameGroups(listing).open.map((game) => game.slug),
  );
  return { ...listing, figures };
}
export default GameCatalog;
