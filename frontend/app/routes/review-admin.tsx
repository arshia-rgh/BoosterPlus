import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { AdminReviewRecord } from "../reviews/admin";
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
      title={t("reviewAdmin.moderatePurchaseReview", {
        defaultValue: "Moderate purchase review",
      })}
      capability="admin"
      afterSlot
    >
      <AdminReviewRecord />
    </Identity>
  );
}
