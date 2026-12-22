import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import "./finance.css";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { settingsSchema, type Settings } from "./model";
import PaymentPolicyEditor from "./policy-editor";

export default function PaymentPolicyWorkspace({
  active = true,
}: {
  active?: boolean;
}) {
  const { t } = useI18n("payments");
  const resource = useResource("/admin/finance/policy", settingsSchema);
  const [snapshot, setSnapshot] = useState<Settings | null>(null);
  if (resource.data && resource.data !== snapshot) setSnapshot(resource.data);
  if (denied(resource.error) && snapshot) setSnapshot(null);
  return (
    <>
      {(resource.loading || !!resource.error) && (
        <section
          hidden={!active}
          className="ui-card finance-card"
          aria-label={t("policyWorkspace.paymentPolicyStatus", {
            defaultValue: "Payment policy status",
          })}
        >
          {resource.error ? (
            <RegionError
              error={resource.error}
              message={t("policyWorkspace.paymentPolicyUnavailable", {
                defaultValue: "We couldn't load the payment policy.",
              })}
              retry={resource.reload}
              busy={resource.loading}
            />
          ) : (
            <p className="staff-panel-line finance-loading" role="status">
              <Icon name="hourglass-medium" />
              <span>
                {t("policyWorkspace.checkingPaymentPolicy", {
                  defaultValue: "Checking payment policy…",
                })}
              </span>
            </p>
          )}
        </section>
      )}
      {snapshot && !denied(resource.error) && (
        <PaymentPolicyEditor
          settings={snapshot}
          active={active}
          done={resource.reload}
          unavailable={resource.loading || !!resource.error}
        />
      )}
    </>
  );
}
