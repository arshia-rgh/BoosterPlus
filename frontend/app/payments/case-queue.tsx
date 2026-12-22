/**
 * Finance › Refunds (AdmFinRefunds board): open service cases, what a
 * refund restores, and outgoing provider exceptions. Refunds are decided in
 * the order (Payment & cases); this view only lists and links.
 */
import { useState, type ReactNode } from "react";
import { caseKindLabel, staffCaseChip } from "./case-labels";
import { useI18n } from "../i18n/provider";
import { paymentIssueWords, paymentStateWords } from "./labels";
import { Link, useSearchParams } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { useResource } from "../orders/resource";
import { caseQueueSchema, outgoingQueueSchema } from "./cases-model";
import { CardHead, Pill } from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { financeViewLink } from "./finance-views";
import "./finance.css";

const caseTones: Record<string, ListTone> = {
  awaiting_customer: "closed",
  decided: "working",
  appealed: "action",
  closed: "closed",
};

/** The board's two-button pager; the first button is off on page one. */
function Pager({
  after,
  next,
  page,
  first,
  more,
}: {
  after: string;
  next: string;
  page: (after: string) => void;
  first: string;
  more: string;
}) {
  if (!after && !next) return null;
  return (
    <div className="staff-pager">
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        disabled={!after}
        onClick={() => {
          page("");
        }}
      >
        <Icon name="arrow-left" size="sm" directional />
        {first}
      </button>
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        disabled={!next}
        onClick={() => {
          page(next);
        }}
      >
        {more}
        <Icon name="arrow-right" size="sm" directional />
      </button>
    </div>
  );
}

function Body({
  resource,
  count,
  loading,
  failed,
  empty,
  children,
  pager,
}: {
  resource: { error: unknown; loading: boolean; reload: () => void };
  count: number | undefined;
  loading: string;
  failed: string;
  empty: string;
  children: ReactNode;
  pager: ReactNode;
}) {
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={failed}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (count === undefined)
    return (
      <p className="staff-panel-line finance-loading" role="status">
        <Icon name="hourglass-medium" />
        <span>{loading}</span>
      </p>
    );
  // The pager stays on an empty later page so staff can return to the first.
  if (!count)
    return (
      <>
        <p className="staff-panel-line">{empty}</p>
        {pager}
      </>
    );
  return (
    <>
      {children}
      {pager}
    </>
  );
}

function Refresh({
  busy,
  reload,
  label,
}: {
  busy: boolean;
  reload: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      data-size="sm"
      disabled={busy}
      onClick={reload}
    >
      {label}
    </button>
  );
}

export default function CaseQueue() {
  const { t } = useI18n("payments");
  const [params, setParams] = useSearchParams();
  function page(key: string, value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }
  const after = params.get("casesAfter") ?? "";
  const resource = useResource(
    `/admin/cases?after=${encodeURIComponent(after)}`,
    caseQueueSchema,
  );
  // The cards below wait for the first answer: the list used to push them down.
  const [answered, setAnswered] = useState(false);
  if (!answered && (resource.data || resource.error)) setAnswered(true);
  const outgoingAfter = params.get("outgoingAfter") ?? "";
  const outgoing = useResource(
    `/admin/finance/outgoing?after=${encodeURIComponent(outgoingAfter)}`,
    outgoingQueueSchema,
  );
  // The order page returns here with this view's own pages.
  const financeSearch = new URLSearchParams({
    ...Object.fromEntries(params),
    view: "cases",
  }).toString();
  const caseHeads = [
    t("caseQueue.caseColumn", { defaultValue: "Case" }),
    t("caseQueue.problemColumn", { defaultValue: "Problem" }),
    t("caseQueue.caseStateColumn", { defaultValue: "Case state" }),
    t("caseQueue.openedColumn", { defaultValue: "Opened" }),
  ];
  const outgoingHeads = [
    t("caseQueue.providerTransferColumn", {
      defaultValue: "Provider transfer",
    }),
    t("caseQueue.stateColumn", { defaultValue: "State" }),
    t("caseQueue.recordedColumn", { defaultValue: "Recorded" }),
  ];
  const actions = t("caseQueue.actionsColumn", { defaultValue: "Actions" });
  const cases = resource.error ? undefined : resource.data?.cases;
  const records = outgoing.error ? undefined : outgoing.data?.records;
  const automatic = outgoing.data
    ? outgoing.data.enabled
      ? t("caseQueue.enabled", { defaultValue: "enabled" })
      : t("caseQueue.paused", { defaultValue: "paused" })
    : t("caseQueue.statusUnavailable", {
        defaultValue: "status unavailable",
      });
  return (
    <>
      <section
        className="ui-card finance-card"
        aria-labelledby="finance-cases-heading"
      >
        <CardHead
          id="finance-cases-heading"
          title={t("caseQueue.openServiceCases", {
            defaultValue: "Open service cases",
          })}
        >
          <Refresh
            busy={resource.loading}
            reload={resource.reload}
            label={t("caseQueue.refreshCases", {
              defaultValue: "Refresh cases",
            })}
          />
        </CardHead>
        <Body
          pager={
            <Pager
              after={after}
              next={resource.data?.next ?? ""}
              page={(value) => {
                page("casesAfter", value);
              }}
              first={t("caseQueue.firstCases", { defaultValue: "First cases" })}
              more={t("caseQueue.moreCases", { defaultValue: "More cases" })}
            />
          }
          resource={resource}
          count={cases?.length}
          failed={t("caseQueue.casesCouldNotLoad", {
            defaultValue: "We couldn't load the refund cases.",
          })}
          loading={t("caseQueue.loadingServiceCases", {
            defaultValue: "Loading service cases…",
          })}
          empty={t("caseQueue.noOpenCases", { defaultValue: "No open cases." })}
        >
          <div className="staff-table-wrap">
            <table className="staff-t finance-t">
              <caption className="visually-hidden">
                {t("caseQueue.openServiceCases", {
                  defaultValue: "Open service cases",
                })}
              </caption>
              <thead>
                <tr>
                  {caseHeads.map((head, index) => (
                    <th
                      key={head}
                      scope="col"
                      data-w={["18", "26", "18", "16"].at(index)}
                    >
                      {head}
                    </th>
                  ))}
                  <th scope="col" data-w="22" data-end="">
                    <span className="visually-hidden">{actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {cases?.map((record) => {
                  const to = `/admin/orders/${record.order_id}?section=payment`;
                  return (
                    <tr key={record.id}>
                      <td data-label={caseHeads[0]}>
                        <Link to={to} state={{ financeSearch }}>
                          {/* One inline run, so the link draws one underline. */}
                          <span id={`case-order-${record.id}`}>
                            {t("caseQueue.orderLabel", {
                              defaultValue: "Order",
                            })}{" "}
                            <bdi dir="ltr" className="staff-mono">
                              {record.order_id.slice(0, 8)}
                            </bdi>
                          </span>
                        </Link>
                      </td>
                      <td data-label={caseHeads[1]}>
                        {caseKindLabel(record.kind, t)}
                      </td>
                      <td data-label={caseHeads[2]}>
                        <Pill tone={caseTones[record.state] ?? "action"}>
                          {staffCaseChip(record.state, t)}
                        </Pill>
                      </td>
                      <td data-label={caseHeads[3]}>
                        <span className="staff-small staff-subtle staff-num">
                          <LocalTime value={record.created_at} />
                        </span>
                      </td>
                      <td data-label="" data-end="">
                        <Link
                          to={to}
                          state={{ financeSearch }}
                          id={`case-open-${record.id}`}
                          aria-labelledby={`case-open-${record.id} case-order-${record.id}`}
                          className="btn"
                          data-variant="secondary"
                          data-size="sm"
                        >
                          {t("caseQueue.openCaseInOrder", {
                            defaultValue: "Open case in order",
                          })}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Body>
      </section>
      {answered && (
        <>
          {/* Explanation only: no page-wide refund totals exist (card #570, Q1). */}
          <section
            className="ui-card finance-card"
            aria-labelledby="finance-refund-sources-heading"
          >
            <CardHead
              id="finance-refund-sources-heading"
              title={t("refunds.refundSources", {
                defaultValue: "Refund sources",
              })}
              note={t("caseQueue.aRefundRestoresTheOriginalSource", {
                defaultValue:
                  "A refund restores the original cash or credit source.",
              })}
            />
            <p className="staff-small staff-subtle finance-plain">
              {t("caseQueue.creditKeepsItsRestrictions", {
                defaultValue:
                  "Spending credit keeps its original category restrictions and cannot be withdrawn.",
              })}
            </p>
            <p className="staff-small staff-subtle finance-plain">
              {t("caseQueue.refundsAreDecidedInTheOrder", {
                defaultValue:
                  "Refunds are decided in the order: Payment & cases → Review wallet refund → Approval reason → Approve the reviewed refund.",
              })}
            </p>
          </section>
          <section
            className="ui-card finance-card"
            aria-labelledby="finance-outgoing-heading"
          >
            <CardHead
              id="finance-outgoing-heading"
              title={t("caseQueue.outgoingExceptions", {
                defaultValue: "Outgoing exceptions",
              })}
            >
              <Refresh
                busy={outgoing.loading}
                reload={outgoing.reload}
                label={t("caseQueue.refreshOutgoingExceptions", {
                  defaultValue: "Refresh outgoing exceptions",
                })}
              />
            </CardHead>
            <p className="finance-claimed">
              <Pill tone={outgoing.data?.enabled ? "action" : "closed"}>
                {/* Sentence case on its own (DESIGN §3.6); `automatic` is mid-sentence. */}
                {outgoing.data
                  ? outgoing.data.enabled
                    ? t("caseQueue.pillEnabled", { defaultValue: "Enabled" })
                    : t("caseQueue.pillPaused", { defaultValue: "Paused" })
                  : t("caseQueue.pillUnavailable", {
                      defaultValue: "Status unavailable",
                    })}
              </Pill>
              <span className="staff-small staff-muted">
                {t(
                  "caseQueue.automaticProviderTransfersProviderObservationsCannot",
                  {
                    defaultValue:
                      "Automatic provider transfers: {{value}}. Provider observations cannot create an approval.",
                    value: automatic,
                  },
                )}
              </span>
            </p>
            <Body
              pager={
                <Pager
                  after={outgoingAfter}
                  next={outgoing.data?.next ?? ""}
                  page={(value) => {
                    page("outgoingAfter", value);
                  }}
                  first={t("caseQueue.firstOutgoingExceptions", {
                    defaultValue: "First outgoing exceptions",
                  })}
                  more={t("caseQueue.moreOutgoingExceptions", {
                    defaultValue: "More outgoing exceptions",
                  })}
                />
              }
              resource={outgoing}
              count={records?.length}
              failed={t("caseQueue.outgoingCouldNotLoad", {
                defaultValue: "We couldn't load the outgoing exceptions.",
              })}
              loading={t("caseQueue.loadingOutgoingExceptions", {
                defaultValue: "Loading outgoing exceptions…",
              })}
              empty={t("caseQueue.noOutgoingExceptionsRecorded", {
                defaultValue: "No outgoing exceptions recorded.",
              })}
            >
              <div className="staff-table-wrap">
                <table className="staff-t finance-t">
                  <caption className="visually-hidden">
                    {t("caseQueue.outgoingExceptions", {
                      defaultValue: "Outgoing exceptions",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {outgoingHeads.map((head, index) => (
                        <th
                          key={head}
                          scope="col"
                          data-w={["36", "28", "16"].at(index)}
                        >
                          {head}
                        </th>
                      ))}
                      <th scope="col" data-w="22" data-end="">
                        <span className="visually-hidden">{actions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {records?.map((record) => {
                      const to = financeViewLink("reconcile", params, {
                        direction: "outgoing",
                        reference: record.payment_id,
                      });
                      const issue = record.issue.trim()
                        ? paymentIssueWords(record.issue, t)
                        : "";
                      const state = record.state.trim()
                        ? paymentStateWords(record.state, t)
                        : "";
                      return (
                        <tr key={record.id}>
                          <td data-label={outgoingHeads[0]}>
                            <Link to={to} id={`outgoing-${record.id}`}>
                              {t("caseQueue.inspectProviderTransfer", {
                                defaultValue:
                                  "Inspect provider transfer {{paymentId}}",
                                paymentId: record.payment_id,
                              })}
                            </Link>
                          </td>
                          <td data-label={outgoingHeads[1]}>
                            <div className="finance-cell">
                              <span>
                                <Pill tone="action">{issue || state}</Pill>
                              </span>
                              {issue && state && (
                                <span className="staff-small staff-subtle">
                                  {state}
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label={outgoingHeads[2]}>
                            <span className="staff-small staff-subtle staff-num">
                              {Number.isNaN(Date.parse(record.checked_at)) ? (
                                "—"
                              ) : (
                                <LocalTime value={record.checked_at} />
                              )}
                            </span>
                          </td>
                          <td data-label="" data-end="">
                            <Link
                              to={to}
                              id={`outgoing-open-${record.id}`}
                              aria-labelledby={`outgoing-open-${record.id} outgoing-${record.id}`}
                              className="staff-link"
                            >
                              {t("caseQueue.openReconciliation", {
                                defaultValue: "Open reconciliation",
                              })}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Body>
          </section>
        </>
      )}
    </>
  );
}
