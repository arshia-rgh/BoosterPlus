import { caseKindLabel, staffCaseChip } from "./case-labels";
import { paymentStateLabel } from "./labels";
import { paymentIssueLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { caseQueueSchema, outgoingQueueSchema } from "./cases-model";
export default function CaseQueue() {
  const { t } = useI18n("payments");
  const [params, setParams] = useSearchParams();
  const after = params.get("casesAfter") ?? "";
  const setAfter = (after: string) => {
    setParams({ ...Object.fromEntries(params), casesAfter: after });
  };
  const resource = useResource(
    `/admin/cases?after=${encodeURIComponent(after)}`,
    caseQueueSchema,
  );
  const outgoingAfter = params.get("outgoingAfter") ?? "";
  const setOutgoingAfter = (after: string) => {
    setParams({ ...Object.fromEntries(params), outgoingAfter: after });
  };
  const outgoing = useResource(
    `/admin/finance/outgoing?after=${encodeURIComponent(outgoingAfter)}`,
    outgoingQueueSchema,
  );
  return (
    <section className="catalog-section">
      <h2>
        {t("caseQueue.openServiceCases", {
          defaultValue: "Open service cases",
        })}
      </h2>
      <ErrorNotice error={resource.error} />
      <Action variant="secondary" onClick={resource.reload}>
        {t("caseQueue.refreshCaseQueue", {
          defaultValue: "Refresh case queue",
        })}
      </Action>
      {resource.data?.cases.length === 0 && (
        <p>{t("caseQueue.noOpenCases", { defaultValue: "No open cases." })}</p>
      )}
      {resource.data?.cases.map((record) => (
        <article key={record.id}>
          <Link
            to={`/admin/orders/${record.order_id}?section=payment`}
            state={{
              // Finance views are paths now; the return keeps this view.
              financeSearch: new URLSearchParams({
                ...Object.fromEntries(params),
                view: "cases",
              }).toString(),
            }}
          >
            {t("caseQueue.order", {
              defaultValue: "{{value}} · Order {{value1}}",
              value: caseKindLabel(record.kind, t),
              value1: record.order_id.slice(0, 8),
            })}
          </Link>
          <p>
            {staffCaseChip(record.state, t)} ·{" "}
            <LocalTime value={record.updated_at} />
          </p>
        </article>
      ))}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("caseQueue.firstCases", { defaultValue: "First cases" })}
        </Action>
      )}
      {resource.data?.next && (
        <Action
          onClick={() => {
            setAfter(resource.data?.next ?? "");
          }}
        >
          {t("caseQueue.moreCases", { defaultValue: "More cases" })}
        </Action>
      )}
      <h3>
        {t("caseQueue.outgoingExceptions", {
          defaultValue: "Outgoing exceptions",
        })}
      </h3>
      <p>
        {t("caseQueue.automaticProviderTransfersProviderObservationsCannot", {
          defaultValue:
            "Automatic provider transfers: {{value}}. Provider observations cannot create an approval.",
          value: outgoing.data
            ? outgoing.data.enabled
              ? t("caseQueue.enabled", { defaultValue: "enabled" })
              : t("caseQueue.paused", { defaultValue: "paused" })
            : t("caseQueue.statusUnavailable", {
                defaultValue: "status unavailable",
              }),
        })}
      </p>
      <ErrorNotice error={outgoing.error} />
      <Action variant="secondary" onClick={outgoing.reload}>
        {t("caseQueue.refreshOutgoingExceptions", {
          defaultValue: "Refresh outgoing exceptions",
        })}
      </Action>
      {outgoing.data?.records.length === 0 && (
        <p>
          {t("caseQueue.noOutgoingExceptionsRecorded", {
            defaultValue: "No outgoing exceptions recorded.",
          })}
        </p>
      )}
      {outgoing.data?.records.map((record) => (
        <article key={record.id}>
          <Link
            to={`/admin/finance/reconcile?${new URLSearchParams({ ...Object.fromEntries(params), direction: "outgoing", reference: record.payment_id }).toString()}`}
          >
            {t("caseQueue.inspectProviderTransfer", {
              defaultValue: "Inspect provider transfer {{paymentId}}",
              paymentId: record.payment_id,
            })}
          </Link>
          <p>
            {paymentIssueLabel(record.issue, t)} ·{" "}
            {paymentStateLabel(record.state, t)} ·{" "}
            <LocalTime value={record.checked_at} />
          </p>
        </article>
      ))}
      {outgoingAfter && (
        <Action
          onClick={() => {
            setOutgoingAfter("");
          }}
        >
          {t("caseQueue.firstOutgoingExceptions", {
            defaultValue: "First outgoing exceptions",
          })}
        </Action>
      )}
      {outgoing.data?.next && (
        <Action
          onClick={() => {
            setOutgoingAfter(outgoing.data?.next ?? "");
          }}
        >
          {t("caseQueue.moreOutgoingExceptions", {
            defaultValue: "More outgoing exceptions",
          })}
        </Action>
      )}
    </section>
  );
}
