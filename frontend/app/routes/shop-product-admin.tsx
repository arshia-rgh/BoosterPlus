import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ShopProductEditor } from "../shop/editor";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.shopProductAdmin", {
        defaultValue: "Shop product editor — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("shopProductAdmin.shopProductEditor", {
        defaultValue: "Shop product editor",
      })}
      capability="admin"
    >
      <ShopProductEditor />
    </Identity>
  );
}
