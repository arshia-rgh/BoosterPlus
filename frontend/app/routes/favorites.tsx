import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Favorites from "../orders/favorites";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.favorites", {
        defaultValue: "Saved items — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("favorites.savedItems", { defaultValue: "Saved items" })}
      capability="account"
    >
      <Favorites />
    </Identity>
  );
}
