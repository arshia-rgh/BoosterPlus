import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { NewProductLink, ShopProducts, ShopProductsLead } from "../shop/list";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.shopAdmin", {
        defaultValue: "Shop products — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("shopAdmin.shopProducts", { defaultValue: "Shop products" })}
      capability="admin"
      action={<NewProductLink />}
      afterSlot
      lead={<ShopProductsLead />}
    >
      <ShopProducts />
    </Identity>
  );
}
