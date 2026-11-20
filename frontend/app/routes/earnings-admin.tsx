import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import { EarningsDetail } from "../earnings/page";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("earningsAdmin.boosterPayAgreement", {
        defaultValue: "Booster pay agreement",
      })}
      capability="admin"
    >
      <EarningsDetail admin />
    </Identity>
  );
}
