import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import { AlertDirectory } from "../admin/directories";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("alertsAdmin.alerts", { defaultValue: "Alerts" })}
      capability="admin"
    >
      <AlertDirectory />
    </Identity>
  );
}
