import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import ContentEditor from "../site/editor";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("contentAdmin.siteContent", { defaultValue: "Site content" })}
      capability="admin"
      afterSlot
    >
      <ContentEditor />
    </Identity>
  );
}
