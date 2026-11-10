import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadOffering } from "../catalog/loaders.server";
import { ServicePage } from "../catalog/public";
export function meta(args: PublicMetaArgs = {}) {
  return [...publicPageMetadata(args), { title: "Custom boosting — PLAYORA" }];
}
export function loader({
  params,
}: {
  params: Record<string, string | undefined>;
}) {
  return loadOffering(params.slug, params.service, "service");
}
export default ServicePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
