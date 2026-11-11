import type { RouterContextProvider } from "react-router";
import { configuredPublicOrigin } from "../brand/origin.server";
export { gameMetadata as meta } from "../catalog/metadata";
import { loadGame } from "../catalog/loaders.server";
import { GamePage } from "../catalog/public";
export async function loader({
  params,
  context,
}: {
  context?: Readonly<RouterContextProvider> | undefined;
  params: Record<string, string | undefined>;
}) {
  return {
    ...(await loadGame(params.slug, context)),
    public_origin: configuredPublicOrigin(),
  };
}
export default GamePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
