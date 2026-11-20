import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { AdminCalendar } from "../fulfillment/calendar";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.adminCalendar", {
        defaultValue: "Calendar — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("adminCalendar.calendar", { defaultValue: "Calendar" })}
      capability="admin"
    >
      <AdminCalendar />
    </Identity>
  );
}
