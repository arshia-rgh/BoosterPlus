import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import { MediaDirectory } from "../admin/directories";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("mediaAdmin.media", { defaultValue: "Media" })}
      capability="admin"
    >
      <MediaDirectory />
    </Identity>
  );
}
