import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ProEarnings } from "../earnings/pro-earnings";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterEarnings", {
        defaultValue: "Your earnings — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("boosterEarnings.yourEarnings", {
        defaultValue: "Your earnings",
      })}
      capability="booster"
    >
      <ProEarnings />
    </Identity>
  );
}
