/**
 * Finance › Booster pay agreement (AdmFinAgreement board), staff side. The
 * pay actions, dialogs and revision history are the shared ones in
 * earnings/page.tsx; this module only lays them out as the board does.
 */
import { useContext, useEffect, useRef } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Link, useParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { AuthorizedIdentity } from "../identity/frame";
import { MoneyPage } from "../identity/shown-user";
import { useTimeZone, formatDate } from "../ui/format";
import { RecordReturn } from "../ui/record-return";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { Note, type NoteTone } from "../ui/note";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { PhoneEditNote } from "../ui/editor-lock";
import { eventNote } from "../i18n/event-note";
import {
  CreditApprovalLines,
  CreditFundingPanel,
} from "../payments/credit-funding";
import { financeViewPath } from "../payments/finance-views";
import { CardHead, CardLink, Pill } from "../admin/staff-page";
import {
  declinedLine,
  earningsPageSchema,
  earningsSchema,
  historyLabel,
  finalAgain,
  ownerApproves,
  type Earnings,
} from "./model";
import { AgreementActions, orderStateLabel, payStatus } from "./page";
import { agreedPay, alias, finalPayCause } from "./final-pay";
import AgreementHistory from "./history";
import { statusPill } from "./staff-list";
import "../payments/finance.css";
import "./earnings.css";

const path = "/admin/finance/booster-earnings";

/** The state note's tone: staff's turn reads as information, waits warn. */
function noteTone(chip: string, released: boolean): NoteTone {
  if (released || chip === "Done") return "neutral";
  if (chip === "Your turn") return "info";
  return chip === "Waiting" || chip === "Owner's turn" ? "warning" : "neutral";
}

export function StaffAgreement() {
  const { t, i18n, locale, formatMoney } = useI18n("earnings");
  const id = useParams().id ?? "";
  const resource = useResource(`${path}/${id}`, earningsSchema);
  const timeZone = useTimeZone();
  const item = resource.error ? null : resource.data;
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  const status = item
    ? payStatus(item, true, timeZone, t, locale, owner)
    : null;
  // The owner's approval and the payout are one step, recorded together.
  const approval = item?.credit_funding?.approval;
  const date = (value: string | null | undefined) =>
    value ? formatDate(value, { style: "date", timeZone, locale }) : null;
  const name = item ? alias(item, t) : "";
  // Q6: only accepted (or final) pay is agreed; a proposal never is.
  const agreed = !item
    ? ""
    : item.final && item.final_from_minor
      ? item.final_from_minor
      : agreedPay(item);
  const accepted = item
    ? date(item.accepted_agreement?.accepted_at ?? item.agreement.accepted_at)
    : null;
  return (
    <div className="staff-page finance-page">
      <MoneyPage />
      <div className="finance-toolbar">
        <RecordReturn to={financeViewPath("booster-earnings")}>
          <Icon name="arrow-left" directional />
          {t("earnings:page.backStaff", { defaultValue: "Booster pay" })}
        </RecordReturn>
        <div className="finance-actions">
          {item && (
            <Link to={`/admin/orders/${item.order_id}`}>
              {t("page.openSourceOrder", {
                defaultValue: "Open source order",
              })}
            </Link>
          )}
          {item && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("staffAgreement.refreshAgreement", {
                defaultValue: "Refresh agreement",
              })}
            </button>
          )}
        </div>
      </div>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("staffAgreement.agreementCouldNotLoad", {
            defaultValue: "We couldn't load the agreement.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : !item || !status ? (
        <p className="staff-panel-line finance-loading" role="status">
          <Icon name="hourglass-medium" />
          <span>{t("page.loadingPay", { defaultValue: "Loading pay…" })}</span>
        </p>
      ) : (
        <>
          <Note
            tone={
              finalAgain(item)
                ? "warning"
                : noteTone(status.chip, !!item.released)
            }
            title={status.title}
            {...(item.release_blocks.includes("service_review_open") &&
            // The final-pay panel links to the case itself.
            !finalPayCause(item)
              ? {
                  action: (
                    <Link
                      to={`/admin/orders/${item.order_id}?section=payment`}
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                    >
                      {t("staffAgreement.openCase", {
                        defaultValue: "Open case",
                      })}
                    </Link>
                  ),
                }
              : {})}
          >
            {status.line}
          </Note>
          <section
            className="ui-card finance-card"
            aria-labelledby="finance-agreement-heading"
          >
            <CardHead
              id="finance-agreement-heading"
              title={
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="staffAgreement.title"
                  defaults={"{{name}}\u00a0· Agreement <code>{{id}}</code>"}
                  values={{ name, id: item.id.slice(0, 8) }}
                  components={{
                    code: <bdi dir="ltr" className="staff-mono" />,
                  }}
                />
              }
            />
            <dl className="staff-facts staff-facts-4">
              <div>
                <dt>
                  {t("earnings:copy.booster", { defaultValue: "Booster" })}
                </dt>
                <dd>{name}</dd>
              </div>
              <div>
                <dt>{t("staffList.orderColumn", { defaultValue: "Order" })}</dt>
                <dd>
                  <Link to={`/admin/orders/${item.order_id}`}>
                    {t("earnings:page.orderReference", {
                      defaultValue: "Order {{id}}",
                      id: item.order_id.slice(0, 8),
                    })}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>
                  {t("earnings:copy.agreedPay", { defaultValue: "Agreed pay" })}
                </dt>
                <dd>
                  {/* Q6: a proposal is never shown as agreed pay. */}
                  {agreed ? (
                    <span className="staff-money">{formatMoney(agreed)}</span>
                  ) : (
                    <span className="staff-subtle">
                      {t("staffAgreement.notSet", { defaultValue: "Not set" })}
                    </span>
                  )}
                  {item.agreement.state === "proposed" && (
                    <span className="staff-small staff-subtle finance-plain">
                      {" "}
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey={
                          agreed
                            ? "earnings:page.proposedRevision"
                            : "staffList.proposedAmount"
                        }
                        defaults={
                          agreed
                            ? "Proposed revision: <money>{{amount}}</money> net"
                            : "Proposed: <money>{{amount}}</money> net"
                        }
                        values={{
                          amount: formatMoney(item.agreement.net_minor),
                        }}
                        components={{ money: <span className="staff-money" /> }}
                      />
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {t("earnings:copy.finalPay", { defaultValue: "Final pay" })}
                </dt>
                <dd>
                  {item.final && !finalAgain(item) ? (
                    <span className="staff-money">
                      {formatMoney(item.agreement.net_minor)}
                    </span>
                  ) : (
                    <span className="staff-subtle">
                      {t("staffAgreement.notSet", { defaultValue: "Not set" })}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t("page.paidOut", { defaultValue: "Paid out" })}</dt>
                <dd>
                  {item.released ? (
                    <span className="staff-money">
                      {formatMoney(item.released.net_minor)}
                    </span>
                  ) : (
                    <span className="staff-subtle">
                      {t("staffAgreement.notPaidYet", {
                        defaultValue: "Not paid yet",
                      })}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {t("page.orderStatus", { defaultValue: "Order status" })}
                </dt>
                <dd>{orderStateLabel(item.order_state, t)}</dd>
              </div>
              <div>
                <dt>{t("page.acceptedOn", { defaultValue: "Accepted on" })}</dt>
                <dd>
                  {accepted ?? (
                    <span className="staff-subtle">
                      {t("earnings:copy.notYet", { defaultValue: "Not yet" })}
                    </span>
                  )}
                </dd>
              </div>
              {item.booster_id && (
                <div>
                  <dt>
                    {t("staffAgreement.boosterWallet", {
                      defaultValue: "{{name}}'s wallet",
                      name,
                    })}
                  </dt>
                  <dd>
                    <Link to={`/admin/finance/wallets/${item.booster_id}`}>
                      {t("staffAgreement.openWallet", {
                        defaultValue: "Open wallet",
                      })}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
            {item.agreement.state === "declined" && (
              <p className="staff-small finance-plain">
                {declinedLine(item, true, t)}
              </p>
            )}
            {item.credit_funding && (
              <CreditFundingPanel
                funding={item.credit_funding}
                booster={name}
              />
            )}
            <Disclosure
              className="order-detail-disclosure finance-panel"
              summary={t("earnings:copy.workAndPayTerms", {
                defaultValue: "Work and pay terms",
              })}
            >
              <p className="payment-policy">
                {(item.accepted_agreement ?? item.agreement).terms}
              </p>
              {item.accepted_agreement &&
                item.agreement.id !== item.accepted_agreement.id && (
                  <>
                    <h3 className="staff-h4">
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="earnings:page.newOffer"
                        defaults="New offer · <money>{{amount}}</money>"
                        values={{
                          amount: formatMoney(item.agreement.net_minor),
                        }}
                        components={{ money: <span className="staff-money" /> }}
                      />
                    </h3>
                    <p className="payment-policy">{item.agreement.terms}</p>
                  </>
                )}
            </Disclosure>
          </section>
          <div className="finance-split">
            {/* Not a region: AgreementActions already renders the "Pay actions" one. */}
            <div className="ui-card finance-card">
              <CardHead
                id="finance-pay-actions-heading"
                title={t("staffAgreement.payActions", {
                  defaultValue: "Pay actions",
                })}
              />
              {item.released ? (
                <p className="staff-small staff-muted finance-plain">
                  {item.released.net_minor === "0" ? (
                    status.line
                  ) : (
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="staffAgreement.paidOn"
                      defaults="Paid <money>{{amount}}</money> on <time/>."
                      values={{ amount: formatMoney(item.released.net_minor) }}
                      components={{
                        money: <span className="staff-money" />,
                        time: (
                          <LocalTime
                            value={item.released.released_at}
                            style="date"
                          />
                        ),
                      }}
                    />
                  )}
                </p>
              ) : (
                <>
                  <PhoneEditNote />
                  <div data-edit-entry="">
                    <AgreementActions
                      key={`${item.id}:${String(item.version)}`}
                      item={item}
                      admin
                      owner={owner}
                      reload={resource.reload}
                    />
                  </div>
                  {ownerApproves(item) &&
                    !owner &&
                    !finalAgain(item) &&
                    (item.final || item.release_eligible) && (
                      // Beside "Change final pay" there; phones hide the actions.
                      <p
                        className="staff-small finance-plain"
                        data-phone-only={item.final ? "" : undefined}
                      >
                        {t("credit.onlyTheOwner", {
                          defaultValue: "Only the owner can approve this pay.",
                        })}
                      </p>
                    )}
                </>
              )}
              <p className="staff-small staff-subtle finance-plain">
                {t("staffAgreement.completionApprovalDoesNotRelease", {
                  defaultValue:
                    "Completion approval does not release funds automatically.",
                })}
              </p>
            </div>
            <section
              className="ui-card finance-card"
              aria-labelledby="finance-pay-history-heading"
            >
              <CardHead
                id="finance-pay-history-heading"
                title={t("earnings:copy.history", { defaultValue: "History" })}
                note={
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="earnings:page.referenceId"
                    defaults="Reference <id/>"
                    components={{
                      id: (
                        <bdi dir="ltr" className="staff-mono">
                          {item.id}
                        </bdi>
                      ),
                    }}
                  />
                }
              />
              <AgreementHistory
                key={`${item.id}:${String(item.version)}`}
                endpoint={`${path}/${item.id}`}
                agreements={item.agreements}
                next={item.agreements_next}
              />
              {item.history.length > 0 && (
                <Disclosure
                  className="order-detail-disclosure finance-panel"
                  summary={t("staffAgreement.events", {
                    defaultValue: "Events",
                  })}
                >
                  <div className="pay-events">
                    {finalAgain(item) && item.final_refund_at && (
                      <RefundEvent
                        minor={item.agreement.net_minor}
                        at={item.final_refund_at}
                      />
                    )}
                    {item.history.map((event) =>
                      event.final ? (
                        <FinalEvent
                          key={event.id}
                          change={event.final}
                          at={event.created_at}
                        />
                      ) : (
                        <div className="finance-cell" key={event.id}>
                          {approval && event.action === "released" ? (
                            <>
                              <strong>
                                {t("credit.approvedAndPaid", {
                                  defaultValue:
                                    "Approved by the owner and paid",
                                })}
                              </strong>
                              <CreditApprovalLines approval={approval} />
                            </>
                          ) : (
                            <>
                              <strong>
                                {historyLabel(event.action, true, t)}
                              </strong>
                              <span dir="auto" className="staff-small">
                                {eventNote(
                                  "pay",
                                  event.action,
                                  event.detail,
                                  t,
                                  locale,
                                )}
                              </span>
                              <span className="staff-small staff-subtle">
                                <LocalTime value={event.created_at} />
                              </span>
                            </>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                </Disclosure>
              )}
            </section>
          </div>
          <OrderPay item={item} />
        </>
      )}
    </div>
  );
}

/** One decision about the final pay, after the refund that ended the last one. */
function FinalEvent({
  change,
  at,
}: {
  change: NonNullable<Earnings["history"][number]["final"]>;
  at: string;
}) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  // Without a refund, the same amount follows one that was cancelled.
  const [key, text] =
    change.refund_at || change.from_minor === change.net_minor
      ? ([
          "earnings:finalEvent.again",
          "Final pay set again to <money>{{amount}}</money>",
        ] as const)
      : change.from_minor
        ? ([
            "earnings:finalEvent.changed",
            "Final pay changed from <money>{{from}}</money> to <money>{{amount}}</money>",
          ] as const)
        : ([
            "earnings:finalEvent.set",
            "Final pay set to <money>{{amount}}</money>",
          ] as const);
  return (
    <>
      <div className="finance-cell">
        <strong>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey={key}
            defaults={text}
            values={{
              amount: formatMoney(change.net_minor),
              from: formatMoney(change.from_minor ?? "0"),
            }}
            components={{ money: <span className="staff-money" /> }}
          />
        </strong>
        <CreditApprovalLines
          approval={{ name: change.name, reason: change.reason, at }}
        />
      </div>
      {change.refund_at && change.from_minor && (
        <RefundEvent minor={change.from_minor} at={change.refund_at} />
      )}
    </>
  );
}

function RefundEvent({ minor, at }: { minor: string; at: string }) {
  const { t, formatMoney } = useI18n("earnings");
  return (
    <div className="finance-cell">
      <strong>
        {t("earnings:finalEvent.refund", {
          defaultValue: "Another refund for the customer",
        })}
      </strong>
      <span className="staff-small">
        {t("earnings:finalEvent.noLongerCounts", {
          defaultValue: "The final pay of {{amount}} no longer counts.",
          amount: formatMoney(minor),
        })}
      </span>
      <span className="staff-small staff-subtle">
        <LocalTime value={at} />
      </span>
    </div>
  );
}

/** The board's "All booster pay for this order": the order-scoped list. */
function OrderPay({ item }: { item: Earnings }) {
  const { t, formatMoney } = useI18n("earnings");
  const order = new URLSearchParams({ after: "", order_id: item.order_id });
  const resource = useResource(
    `${path}?${order.toString()}`,
    earningsPageSchema,
  );
  // This list has its own request: read it again whenever the agreement was.
  const { reload } = resource;
  const shown = useRef(item);
  useEffect(() => {
    if (shown.current === item) return;
    shown.current = item;
    reload();
  }, [item, reload]);
  const rows = resource.error ? undefined : resource.data?.earnings;
  const heads = [
    t("staffList.agreementColumn", { defaultValue: "Agreement" }),
    t("staffList.boosterColumn", { defaultValue: "Booster" }),
    t("staffList.agreedNetColumn", { defaultValue: "Agreed net" }),
    t("staffList.statusColumn", { defaultValue: "Status" }),
    t("page.paidOut", { defaultValue: "Paid out" }),
  ];
  return (
    <section
      className="ui-card finance-card"
      aria-labelledby="finance-order-pay-heading"
    >
      <CardHead
        id="finance-order-pay-heading"
        title={t("page.allBoosterPayForThisOrder", {
          defaultValue: "All booster pay for this order",
        })}
      >
        <CardLink
          to={`${financeViewPath("booster-earnings")}?order_id=${item.order_id}`}
        >
          {t("staffAgreement.orderTotals", { defaultValue: "Order totals" })}
        </CardLink>
      </CardHead>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("staffAgreement.orderPayCouldNotLoad", {
            defaultValue: "We couldn't load the booster pay for this order.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : !rows ? (
        <p className="staff-panel-line finance-loading" role="status">
          <Icon name="hourglass-medium" />
          <span>
            {t("page.loadingEarnings", { defaultValue: "Loading earnings…" })}
          </span>
        </p>
      ) : (
        <div className="staff-table-wrap">
          <table className="staff-t finance-t">
            <caption className="visually-hidden">
              {t("page.allBoosterPayForThisOrder", {
                defaultValue: "All booster pay for this order",
              })}
            </caption>
            <thead>
              <tr>
                {heads.map((head, index) => (
                  <th
                    key={head}
                    scope="col"
                    data-w={["22", "22", "18", "18", "18"].at(index)}
                    data-end={index === 2 || index === 4 ? "" : undefined}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const [tone, label] = statusPill(row, t);
                const agreed =
                  row.released?.net_minor ??
                  row.accepted_agreement?.net_minor ??
                  (row.agreement.state === "accepted"
                    ? row.agreement.net_minor
                    : undefined);
                return (
                  <tr key={row.id}>
                    <td data-label={heads[0]}>
                      {row.id === item.id ? (
                        <bdi
                          dir="ltr"
                          className="staff-mono"
                          aria-current="page"
                        >
                          {row.id.slice(0, 8)}
                        </bdi>
                      ) : (
                        <Link to={`${path}/${row.id}`} className="staff-mono">
                          {row.id.slice(0, 8)}
                        </Link>
                      )}
                    </td>
                    <td data-label={heads[1]}>{alias(row, t)}</td>
                    <td data-label={heads[2]} data-end="">
                      {agreed === undefined ? (
                        <span className="staff-subtle">—</span>
                      ) : (
                        <span className="staff-money">
                          {formatMoney(agreed)}
                        </span>
                      )}
                    </td>
                    <td data-label={heads[3]}>
                      <Pill tone={tone}>{label}</Pill>
                    </td>
                    <td data-label={heads[4]} data-end="">
                      {row.released ? (
                        <span className="staff-money">
                          {formatMoney(row.released.net_minor)}
                        </span>
                      ) : (
                        <span className="staff-subtle">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
