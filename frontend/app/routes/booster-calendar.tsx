import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { BoosterCalendar } from "../fulfillment/calendar";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterCalendar", {
        defaultValue: "Your staff calendar — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("boosterCalendar.yourStaffCalendar", {
        defaultValue: "Your staff calendar",
      })}
      capability="booster"
    >
      <BoosterCalendar />
    </Identity>
  );
}
