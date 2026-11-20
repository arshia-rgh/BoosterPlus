import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Coupons from "../catalog/coupons";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.couponAdmin", {
        defaultValue: "Coupons — PLAYORA",
      }),
    },
  ];
}
export default function CouponAdmin() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("couponAdmin.coupons", { defaultValue: "Coupons" })}
      capability="admin"
    >
      <Coupons />
    </Identity>
  );
}
