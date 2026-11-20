import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import Privacy from "../privacy/pages";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("privacyAdmin.privacy", { defaultValue: "Privacy" })}
      capability="owner"
    >
      <Privacy admin />
    </Identity>
  );
}
