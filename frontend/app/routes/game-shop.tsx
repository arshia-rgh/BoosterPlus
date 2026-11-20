import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import type { RouterContextProvider } from "../portal-router";
import { GameShop } from "../shop/public";
import { loader as loadGame } from "./game";
import { loadShopPage } from "../shop/loaders.server";
export async function loader({
  request,
  params,
  context,
}: {
  context?: Readonly<RouterContextProvider> | undefined;
  request: Request;
  params: Record<string, string | undefined>;
}) {
  const initialShop = loadShopPage(request, params.slug);
  return { ...(await loadGame({ params, context })), initialShop };
}
export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.gameShop", {
        defaultValue: "Game shop — PLAYORA",
      }),
    },
  ];
}
export default GameShop;
