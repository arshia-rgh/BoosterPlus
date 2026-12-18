import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Notifications from "../support/notifications";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.notifications", {
        defaultValue: "Account activity — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      afterSlot
      title={t("notifications.accountActivity", {
        defaultValue: "Account activity",
      })}
      capability="account"
    >
      <Notifications />
    </Identity>
  );
}
