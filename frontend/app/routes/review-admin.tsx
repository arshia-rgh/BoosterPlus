import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ReviewDetail } from "../reviews/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.reviewAdmin", {
        defaultValue: "Moderate purchase review — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("reviewAdmin.moderatePurchaseReview", {
        defaultValue: "Moderate purchase review",
      })}
      capability="admin"
    >
      <ReviewDetail admin />
    </Identity>
  );
}
