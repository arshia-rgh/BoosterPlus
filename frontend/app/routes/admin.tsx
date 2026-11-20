import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import Administration from "../admin/administration";
export default function Admin() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("admin.overview", { defaultValue: "Overview" })}
      capability="admin"
    >
      <Administration />
    </Identity>
  );
}
