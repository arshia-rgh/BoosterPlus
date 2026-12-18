import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Notifications from "../support/notifications";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.notificationsBooster", {
        defaultValue: "Activity — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      afterSlot
      title={t("notificationsBooster.activity", { defaultValue: "Activity" })}
      capability="booster"
    >
      <Notifications />
    </Identity>
  );
}
