import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { AdminReviewList } from "../reviews/admin";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.reviewsAdmin", {
        defaultValue: "Reviews — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("reviewsAdmin.reviews", { defaultValue: "Reviews" })}
      capability="admin"
      afterSlot
    >
      <AdminReviewList />
    </Identity>
  );
}
