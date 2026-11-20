import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ReviewList } from "../reviews/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.reviews", {
        defaultValue: "Your purchase reviews — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("reviews.yourPurchaseReviews", {
        defaultValue: "Your purchase reviews",
      })}
      capability="account"
    >
      <ReviewList />
    </Identity>
  );
}
