import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { DiscountRecord } from "../discounts/record";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.discountsAdminRecord", {
        defaultValue: "Discount — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("discountsAdminRecord.discount", { defaultValue: "Discount" })}
      capability="admin"
    >
      <DiscountRecord />
    </Identity>
  );
}
