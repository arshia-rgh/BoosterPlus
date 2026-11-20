import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadCatalog } from "../catalog/loaders.server";
import { GameCatalog } from "../catalog/public";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.games", {
        defaultValue: "Games — PLAYORA",
      }),
    },
    {
      name: "description",
      content:
        "Browse published games, custom boosting services and fixed packages.",
    },
  ];
}
export function loader({ request }: { request: Request }) {
  return loadCatalog(request);
}
export default GameCatalog;
