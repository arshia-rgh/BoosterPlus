import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadOffering } from "../catalog/loaders.server";
import { PackagePage } from "../catalog/public";
export function meta(args: PublicMetaArgs = {}) {
  return [...publicPageMetadata(args), { title: "Fixed package — PLAYORA" }];
}
export function loader({
  params,
}: {
  params: Record<string, string | undefined>;
}) {
  return loadOffering(params.slug, params.pack, "package");
}
export default PackagePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
