import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import ShopQueue, { ShopQueueLead } from "../shop/queue";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.shopOrdersAdmin", {
        defaultValue: "Shop deliveries — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("shopOrdersAdmin.shopDeliveries", {
        defaultValue: "Shop deliveries",
      })}
      capability="admin"
      afterSlot
      lead={<ShopQueueLead />}
    >
      <ShopQueue />
    </Identity>
  );
}
