import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadCatalog } from "../catalog/loaders.server";
import { GameCatalog } from "../catalog/public";
export function meta(args: PublicMetaArgs = {}) {
  const t = metadataTranslator(args);
  return [
    ...publicPageMetadata(args),
    {
      title: t("pages.games", {
        defaultValue: "Games — PLAYORA",
      }),
    },
    {
      name: "description",
      content: t("games.description", {
        defaultValue:
          "Browse published games, custom boosting services and fixed packages.",
      }),
    },
  ];
}
export function loader({ request }: { request: Request }) {
  return loadCatalog(request);
}
export default GameCatalog;
