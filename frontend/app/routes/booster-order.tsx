import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { BoosterOrder } from "../fulfillment/booster-workspace";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterOrder", {
        defaultValue: "Assigned order — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("boosterOrder.assignedOrder", {
        defaultValue: "Assigned order",
      })}
      capability="booster"
    >
      <BoosterOrder />
    </Identity>
  );
}
