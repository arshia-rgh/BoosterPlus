import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import { Customers } from "../admin/administration";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("customersAdmin.customers", { defaultValue: "Customers" })}
      capability="admin"
      afterSlot
    >
      <Customers />
    </Identity>
  );
}
