import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import Directory, { DirectoryLead } from "../admin/directory";
import { useLocation } from "../portal-router";
export default function Page() {
  const { t } = useI18n("ui");
  const booster = useLocation().pathname.endsWith("/boosters");
  return (
    <Identity
      title={
        booster
          ? t("workspaceNavigation.boosters", { defaultValue: "Boosters" })
          : t("workspaceNavigation.staff", { defaultValue: "Staff" })
      }
      capability="admin"
      afterSlot
      lead={<DirectoryLead audience={booster ? "booster" : "admin"} />}
    >
      <Directory audience={booster ? "booster" : "admin"} />
    </Identity>
  );
}
