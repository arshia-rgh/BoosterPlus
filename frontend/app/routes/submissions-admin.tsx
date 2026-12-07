import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import AdminSubmissionList from "../submissions/admin-list";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.submissionsAdmin", {
        defaultValue: "Submissions — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("submissionsAdmin.submissions", { defaultValue: "Submissions" })}
      capability="admin"
    >
      <AdminSubmissionList />
    </Identity>
  );
}
