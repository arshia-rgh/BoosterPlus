import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { SubmissionList } from "../submissions/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.submissions", {
        defaultValue: "Selling — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("submissions.selling", { defaultValue: "Selling" })}
      capability="account"
    >
      <SubmissionList />
    </Identity>
  );
}
