import type { ReactNode } from "react";
import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import type { PublicProduct } from "./model";

/** The product's own terms, shown in the consent box (§6.9). */
export function ShopTerms({
  policy,
  children,
}: {
  policy: PublicProduct["definition"]["policy"];
  children?: ReactNode;
}) {
  const { t } = useI18n("shop");
  return (
    <>
      <h3>{t("public.deliveryTerms", { defaultValue: "Delivery terms" })}</h3>
      <p className="payment-policy">
        <OwnedTerm value={policy.delivery_terms} />
      </p>
      <h3>{t("public.cancellation", { defaultValue: "Cancellation" })}</h3>
      <p className="payment-policy">
        <OwnedTerm value={policy.cancellation_terms} />
      </p>
      <h3>{t("public.refunds", { defaultValue: "Refunds" })}</h3>
      <p className="payment-policy">
        <OwnedTerm value={policy.refund_terms} />
      </p>
      <h3>{t("public.fees", { defaultValue: "Fees" })}</h3>
      <p className="payment-policy">
        <OwnedTerm value={policy.fees} />
      </p>
      {children}
    </>
  );
}
