import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { GameAccounts } from "../catalog/game-accounts";
import { loader as gameLoader } from "./game";
import { loadListingsSeed } from "../resale/listings-loader.server";
import type { RouterContextProvider } from "../portal-router";
export async function loader(args: {
  context?: Readonly<RouterContextProvider> | undefined;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  // Round 7: the first page of listings is in the first HTML (CLS).
  const [game, initialListings] = await Promise.all([
    gameLoader(args),
    loadListingsSeed(args.request, args.params.slug),
  ]);
  return { ...game, initialListings };
}
export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.gameAccounts", {
        defaultValue: "Game accounts — PLAYORA",
      }),
    },
  ];
}
export default GameAccounts;
