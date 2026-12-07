import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { BoosterQueue } from "../fulfillment/booster-workspace";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterOrders", {
        defaultValue: "Assigned work — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("boosterOrders.assignedWork", { defaultValue: "Assigned work" })}
      capability="booster"
    >
      <BoosterQueue />
    </Identity>
  );
}
