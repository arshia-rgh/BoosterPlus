import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadCatalog } from "../catalog/loaders.server";
import { GameCatalog } from "../catalog/public";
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
export function loader({ request }: { request: Request }) {
  return loadCatalog(request);
}
export default GameCatalog;
