import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadReviews } from "../reviews/loaders.server";
import PublicReviews from "../reviews/public";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.gameReviews", {
        defaultValue: "Customer reviews — PLAYORA",
      }),
    },
  ];
}
export function loader({
  params,
  request,
}: {
  params: Record<string, string | undefined>;
  request: Request;
}) {
  return loadReviews(params.slug, request);
}
export default PublicReviews;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
