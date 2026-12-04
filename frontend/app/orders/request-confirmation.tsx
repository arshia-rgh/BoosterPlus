import type { ReactNode } from "react";
import { useI18n } from "../i18n/provider";
import type { Detail } from "./model";

// Confirmation follows the owned server record, never a redirect flag or estimate.
export default function RequestConfirmation({
  detail,
  moment,
}: {
  detail: Detail;
  /** The request-received moment region, last in the block (§10.4). */
  moment?: ReactNode;
}) {
  const { t } = useI18n("orders");
  const state = detail.order.state;
  if (
    detail.order.kind !== "custom" ||
    detail.contract ||
    !["submitted", "needs_information", "rejected"].includes(state)
  )
    return null;
  return (
    <section
      className="request-confirmation"
      aria-label={t("requestConfirmation.requestConfirmation", {
        defaultValue: "Request confirmation",
      })}
    >
      <p>
        <strong>
          {t("requestConfirmation.noPaymentIsDueForThisRequest", {
            defaultValue: "No payment is due for this request.",
          })}
        </strong>
        {state !== "rejected" && (
          <>
            {" "}
            {t("requestConfirmation.chooseBeforePaying", {
              defaultValue:
                "You choose whether to accept the final quote before paying.",
            })}
          </>
        )}
      </p>
      {moment}
    </section>
  );
}
