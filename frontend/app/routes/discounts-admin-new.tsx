import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { NewDiscount } from "../discounts/record";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.discountsAdminNew", {
        defaultValue: "New discount — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("discountsAdminNew.newDiscount", {
        defaultValue: "New discount",
      })}
      capability="admin"
    >
      <NewDiscount />
    </Identity>
  );
}
