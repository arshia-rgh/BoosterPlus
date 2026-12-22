import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import { StaffAgreement } from "../earnings/staff-agreement";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("earningsAdmin.boosterPayAgreement", {
        defaultValue: "Booster pay agreement",
      })}
      capability="admin"
    >
      <StaffAgreement />
    </Identity>
  );
}
