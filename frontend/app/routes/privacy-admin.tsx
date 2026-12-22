import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import Privacy, { OwnerPill } from "../privacy/pages";
import { SettingsCrumbs } from "../identity/settings-tab";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("privacyAdmin.privacy", { defaultValue: "Privacy" })}
      capability="owner"
      before={
        <SettingsCrumbs
          parent={{
            label: t("admin:copy.admin", { defaultValue: "Admin" }),
            href: "/admin",
          }}
          current={t("privacyAdmin.privacy", { defaultValue: "Privacy" })}
        />
      }
      action={<OwnerPill />}
    >
      <Privacy admin />
    </Identity>
  );
}
