import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import BoosterHome from "../fulfillment/booster-home";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.boosterHome", {
        defaultValue: "Today — PLAYORA",
      }),
    },
  ];
}
/** Booster home (04 §13.1): h1 "Today". */
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("boosterHome.today", { defaultValue: "Today" })}
      capability="booster"
    >
      <BoosterHome />
    </Identity>
  );
}
