import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ReviewDetail } from "../reviews/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.review", {
        defaultValue: "Purchase review history — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("review.purchaseReviewHistory", {
        defaultValue: "Purchase review history",
      })}
      capability="account"
    >
      <ReviewDetail />
    </Identity>
  );
}
