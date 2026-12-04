import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { SellerRequestReview } from "../discounts/seller-requests";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.discountsAdminRequest", {
        defaultValue: "Seller discount request — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("discountsAdminRequest.sellerDiscountRequest", {
        defaultValue: "Seller discount request",
      })}
      capability="admin"
    >
      <SellerRequestReview />
    </Identity>
  );
}
