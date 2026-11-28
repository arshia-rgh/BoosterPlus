import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadCatalog } from "../catalog/loaders.server";
import { loadFigureSeeds } from "../catalog/discovery-loader.server";
import { GameCatalog } from "../catalog/game-pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    { title: "Games — PLAYORA" },
    {
      name: "description",
      content: "Browse PLAYORA games, custom boosts and fixed rank packages.",
    },
  ];
}
export async function loader({ request }: { request: Request }) {
  const listing = await loadCatalog(request);
  // Round 7: each live game's service counts are in the first HTML.
  const figures = await loadFigureSeeds(
    request,
    listing.games.map((game) => game.slug),
  );
  return { ...listing, figures };
}
export default GameCatalog;
