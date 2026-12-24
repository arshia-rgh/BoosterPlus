import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import type { RouterContextProvider } from "../portal-router";
import { loadOffering } from "../catalog/loaders.server";
import { PackagePage } from "../catalog/public";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.package", {
        defaultValue: "Fixed package — PLAYORA",
      }),
    },
  ];
}
export function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider>;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  return loadOffering(params.slug, params.pack, "package", request, context);
}
export default PackagePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
