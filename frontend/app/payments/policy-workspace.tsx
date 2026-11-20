import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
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
      <div hidden={!active}>
        <ErrorNotice error={resource.error} />
        {resource.loading && (
          <p role="status">
            {t("policyWorkspace.checkingPaymentPolicy", {
              defaultValue: "Checking payment policy…",
            })}
          </p>
        )}
        {!!resource.error && (
          <div className="admin-list-actions">
            <Action
              variant="secondary"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("policyWorkspace.tryPaymentPolicyAgain", {
                defaultValue: "Try payment policy again",
              })}
            </Action>
          </div>
        )}
      </div>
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
