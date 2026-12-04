import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { SubmissionDetail } from "../submissions/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.submission", {
        defaultValue: "Account submission — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("submission.accountSubmission", {
        defaultValue: "Account submission",
      })}
      capability="account"
    >
      <SubmissionDetail />
    </Identity>
  );
}
