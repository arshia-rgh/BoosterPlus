import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import CustomerProfile from "../admin/customer-profile";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("customerAdmin.customerProfile", {
        defaultValue: "Customer profile",
      })}
      capability="admin"
    >
      <CustomerProfile />
    </Identity>
  );
}
