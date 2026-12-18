import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { LocalTime } from "../ui/local-time";
import { useSearchParams } from "../portal-router";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { Action, ErrorNotice } from "../catalog/controls";
import type { z } from "../validation";
import { creditCategoryLabel, grantSchema, usd, uuid } from "./model";

export function GrantReceipt({
  grant,
}: {
  grant: z.infer<typeof grantSchema>;
}) {
  const { t, locale, i18n } = useI18n("wallet");
  return (
    <article className="wallet-record">
      <h3>
        {/* AB3 (D1): only the amounts take the money style. */}
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="grantReceipt.remainingOf"
          defaults="<money>{{amount}}</money> remaining of <money>{{amount1}}</money>"
          values={{
            amount: usd(grant.remaining_minor, locale),
            amount1: usd(grant.amount_minor, locale),
          }}
          components={{ money: <span className="money" /> }}
        />
      </h3>
      <p>
        {t("grantReceipt.forOneSharedAmountAcrossThese", {
          defaultValue:
            "For {{value}}. One shared amount across these categories.",
          value: grant.categories
            .map((category) => creditCategoryLabel(category, t))
            .join(", "),
        })}
      </p>
      {grant.remaining_minor === "0" && (
        <p>
          {t("grantReceipt.noSpendingCreditRemainsFromThisGrant", {
            defaultValue: "No spending credit remains from this grant.",
          })}
        </p>
      )}
      {grant.customer_message && <p>{grant.customer_message}</p>}
      <p>
        {t("grantReceipt.noExpiryCannotBeWithdrawn", {
          defaultValue: "No expiry · Cannot be withdrawn",
        })}
      </p>
      <time dateTime={grant.created_at}>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="grantReceipt.addedAt"
          defaults="Added <time/>"
          components={{ time: <LocalTime value={grant.created_at} /> }}
        />
      </time>
      <small>
        {t("grantReceipt.grantReference", {
          defaultValue: "Grant reference: {{id}}",
          id: grant.id,
        })}
      </small>
    </article>
  );
}
export default function SelectedGrant({
  endpoint,
  id,
  fallbackFocus,
}: {
  endpoint: string;
  id: string;
  fallbackFocus?: React.RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n("wallet");
  const [params, setParams] = useSearchParams();
  const resource = useResource(`${endpoint}/grants/${id}`, grantSchema);
  return (
    <WorkspaceDialog
      money
      open={
        !uuid.test(params.get("entry") ?? "") &&
        !["topup", "withdraw"].includes(params.get("action") ?? "")
      }
      title={t("grantReceipt.spendingCreditReceipt", {
        defaultValue: "Spending credit receipt",
      })}
      {...(fallbackFocus ? { fallbackFocus } : {})}
      onClose={() => {
        const next = new URLSearchParams(params);
        next.delete("grant");
        setParams(next);
      }}
    >
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("grantReceipt.loadingThisCreditReceipt", {
            defaultValue: "Loading this credit receipt…",
          })}
        </p>
      )}
      {resource.data && !resource.error && (
        <GrantReceipt grant={resource.data} />
      )}
      {!!resource.error && (
        <Action variant="primary" onClick={resource.reload}>
          {t("grantReceipt.checkThisCreditReceiptAgain", {
            defaultValue: "Check this credit receipt again",
          })}
        </Action>
      )}
    </WorkspaceDialog>
  );
}
