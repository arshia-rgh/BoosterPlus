import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import {
  AdminSubmissionRecord,
  SubmissionActions,
} from "../submissions/admin-record";
import SubmissionWorkspace from "../submissions/workspace";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.submissionAdmin", {
        defaultValue: "Review account submission — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      afterSlot
      title={t("submissionAdmin.reviewAccountSubmission", {
        defaultValue: "Review account submission",
      })}
      capability="admin"
    >
      <SubmissionWorkspace
        admin
        record={AdminSubmissionRecord}
        actions={SubmissionActions}
      />
    </Identity>
  );
}
