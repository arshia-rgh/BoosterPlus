import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import Directory from "../admin/directory";
import { useLocation } from "../portal-router";
export default function Page() {
  const { t } = useI18n("admin");
  const booster = useLocation().pathname.endsWith("/boosters");
  return (
    <Identity
      title={
        booster
          ? t("copy.boosters", { defaultValue: "Boosters" })
          : t("copy.staff", { defaultValue: "Staff" })
      }
      capability="admin"
    >
      <Directory audience={booster ? "booster" : "admin"} />
    </Identity>
  );
}
