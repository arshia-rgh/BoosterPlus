import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { EarningsDetail } from "../earnings/page";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterEarning", {
        defaultValue: "Pay agreement — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("boosterEarning.payAgreement", {
        defaultValue: "Pay agreement",
      })}
      capability="booster"
    >
      <EarningsDetail />
    </Identity>
  );
}
