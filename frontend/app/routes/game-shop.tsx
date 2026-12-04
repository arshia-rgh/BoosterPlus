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
  const shop = loadShopPage(request, params.slug);
  // Round 7 (CLS): a grid streamed in after first paint replaced its
  // one-row skeleton and pushed the featured row and FAQ down. The first
  // products are waited for up to 1.5 s, as the other server reads are, so
  // they are in the first HTML; a slower read still streams behind the
  // skeleton.
  const pending = Symbol("pending");
  const [game, settled] = await Promise.all([
    loadGame({ params, context, request }),
    Promise.race([
      shop,
      new Promise<typeof pending>((resolve) => {
        setTimeout(() => {
          resolve(pending);
        }, 1500);
      }),
    ]),
  ]);
  return { ...game, initialShop: settled === pending ? shop : settled };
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
