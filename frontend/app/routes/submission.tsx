import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { SaleHead, SellerRecord } from "../submissions/seller-record";
import SubmissionWorkspace from "../submissions/workspace";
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
      <SubmissionWorkspace record={SellerRecord} head={SaleHead} />
    </Identity>
  );
}
