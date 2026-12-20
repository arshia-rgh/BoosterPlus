import { ListSkeleton, StaffRefresh } from "../ui/list-rows";
import { joinSeparators, separator } from "../ui/separators";
import { caseKindLabel, staffCaseChip } from "./case-labels";
import { useI18n } from "../i18n/provider";
import { paymentIssueWords, paymentStateWords } from "./labels";
import { Link, useSearchParams } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { caseQueueSchema, outgoingQueueSchema } from "./cases-model";
/**
 * AB1: issue and state in sentence case; an empty part (such as a missing
 * check time) drops its separator instead of leaving a trailing "·".
 */
export function OutgoingLine({
  record,
}: {
  record: { issue: string; state: string; checked_at: string };
}) {
  const { t } = useI18n("payments");
  // A missing or unreadable check time is left out with its separator.
  const checked = !Number.isNaN(Date.parse(record.checked_at));
  const issue = record.issue.trim() ? paymentIssueWords(record.issue, t) : "";
  const state = record.state.trim() ? paymentStateWords(record.state, t) : "";
  const text = joinSeparators(
    issue && state
      ? t("caseQueue.issueAndState", {
          defaultValue: "{{issue}} · {{state}}",
          issue,
          state,
        })
      : issue || state,
  );
  return (
    <p>
      {text}
      {text && checked && separator}
      {checked && <LocalTime value={record.checked_at} />}
    </p>
  );
}
export default function CaseQueue() {
  const { t } = useI18n("payments");
  const [params, setParams] = useSearchParams();
  const after = params.get("casesAfter") ?? "";
  const setAfter = (after: string) => {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      casesAfter: after,
    }));
  };
  const resource = useResource(
    `/admin/cases?after=${encodeURIComponent(after)}`,
    caseQueueSchema,
  );
  const outgoingAfter = params.get("outgoingAfter") ?? "";
  const setOutgoingAfter = (after: string) => {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      outgoingAfter: after,
    }));
  };
  const outgoing = useResource(
    `/admin/finance/outgoing?after=${encodeURIComponent(outgoingAfter)}`,
    outgoingQueueSchema,
  );
  // Round 12 (L3): one skeleton until both first reads answer, and nothing
  // below it painted. The case list used to arrive and push "Outgoing
  // exceptions" down after first paint (CLS 0.02–0.04).
  const settled =
    (!!resource.data || !!resource.error) &&
    (!!outgoing.data || !!outgoing.error);
  if (!settled)
    return (
      <section className="catalog-section">
        <h2>
          {t("caseQueue.openServiceCases", {
            defaultValue: "Open service cases",
          })}
        </h2>
        <ListSkeleton
          label={t("caseQueue.loadingServiceCases", {
            defaultValue: "Loading service cases…",
          })}
          variant="rows"
        />
      </section>
    );
  return (
    <section className="catalog-section">
      <h2>
        {t("caseQueue.openServiceCases", {
          defaultValue: "Open service cases",
        })}
      </h2>
      <ErrorNotice error={resource.error} />
      <StaffRefresh
        loading={resource.loading}
        requestedAt={resource.requestedAt}
        reload={resource.reload}
      />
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
            {/* AB1: plain words, never a raw key. */}
            {caseKindLabel(record.kind, t)}
            {separator}
            {t("caseQueue.orderReference", {
              defaultValue: "Order {{id}}",
              id: record.order_id.slice(0, 8),
            })}
          </Link>
          <p>
            {staffCaseChip(record.state, t)}
            {separator}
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
      <StaffRefresh
        loading={outgoing.loading}
        requestedAt={outgoing.requestedAt}
        reload={outgoing.reload}
      />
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
          <OutgoingLine record={record} />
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
