import type { ReactNode } from "react";
import { useI18n } from "../i18n/provider";
import { StepList, type StepBack } from "../orders/purchase-steps";

export type ShopStep = "options" | "delivery" | "review";

/** Canvas ShopProduct: Options · Delivery · Review (payment is the next page). */
export function ShopSteps({
  current,
  back,
}: {
  current: ShopStep;
  /** Completed steps the flow can return to with its draft kept (§6.5). */
  back?: Partial<Record<"options" | "delivery", StepBack>> | undefined;
}) {
  const { t } = useI18n("shop");
  const labels = {
    options: t("steps.options", { defaultValue: "Options" }),
    delivery: t("steps.delivery", { defaultValue: "Delivery" }),
    review: t("steps.review", { defaultValue: "Review" }),
  };
  return (
    <StepList
      name={t("steps.checkoutSteps", { defaultValue: "Checkout steps" })}
      labels={[labels.options, labels.delivery, labels.review]}
      current={
        current === "options"
          ? labels.options
          : current === "delivery"
            ? labels.delivery
            : labels.review
      }
      back={
        back && {
          [labels.options]: back.options,
          [labels.delivery]: back.delivery,
        }
      }
    />
  );
}

/** The review step's Detail / Value table (canvas ShopProduct, Review). */
export function ShopReviewTable({
  rows,
}: {
  rows: readonly { label: string; value: ReactNode; mono?: boolean }[];
}) {
  const { t } = useI18n("shop");
  const detail = t("review.detail", { defaultValue: "Detail" }),
    value = t("review.value", { defaultValue: "Value" });
  return (
    <table className="shop-review-table">
      <thead>
        <tr>
          <th scope="col">{detail}</th>
          <th scope="col">{value}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" data-label={detail}>
              {row.label}
            </th>
            <td data-label={value}>
              {row.mono ? (
                <bdi className="shop-mono" dir="ltr">
                  {row.value}
                </bdi>
              ) : (
                row.value
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The review's "What happens next": the money facts before consent. */
export function ShopNextSteps({ steps }: { steps: readonly string[] }) {
  const { t } = useI18n("shop");
  return (
    <section className="shop-next" aria-labelledby="shop-next-title">
      <h3 id="shop-next-title" className="shop-label">
        {t("review.whatHappensNext", { defaultValue: "What happens next" })}
      </h3>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
}
