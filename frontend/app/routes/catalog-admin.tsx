import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import CatalogAdmin from "../catalog/admin";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.catalogAdmin", {
        defaultValue: "Catalog editor — PLAYORA",
      }),
    },
  ];
}
export default function CatalogEditor() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("catalogAdmin.catalogEditor", {
        defaultValue: "Catalog editor",
      })}
      capability="admin"
    >
      <CatalogAdmin />
    </Identity>
  );
}
