/**
 * Finance › Booster earnings (AdmFinBoosterEarnings board): every pay
 * agreement as a table, and whole-order totals when the list is scoped to one
 * order. Read-only; releases happen on the agreement page.
 */
import { useContext } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useTimeZone } from "../ui/format";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { AuthorizedIdentity } from "../identity/frame";
import { serviceTitle } from "../fulfillment/work-presentation";
import { financeViewLink } from "../payments/finance-views";
import { CardHead, CardLink, Pill, StaffFilters } from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import type { Translator } from "../i18n/runtime";
import { agreementState, earningsPageSchema, type Earnings } from "./model";
import { payChip, payStatus } from "./page";
import "../payments/finance.css";

const path = "/admin/finance/booster-earnings";

/** The board's status pill: agreement state, with release folded in. */
export function statusPill(item: Earnings, t: Translator): [ListTone, string] {
  const state = item.agreement.state;
  if (state === "declined") return ["problem", agreementState(state, t)];
  if (state === "cancelled" || state === "superseded")
    return ["closed", agreementState(state, t)];
  if (item.released) return ["done", agreementState("accepted", t)];
  if (state === "accepted" || item.accepted_agreement)
    return [
      "action",
      t("earnings:copy.agreedNotYetReleased", {
        defaultValue: "Agreed, not yet released",
      }),
    ];
  return ["working", agreementState("proposed", t)];
}

const turnTones: Record<string, ListTone> = {
  "Your turn": "done",
};

export function StaffEarningsList() {
  const [params] = useSearchParams();
  return <StaffEarningsView key={params.toString()} />;
}

function StaffEarningsView() {
  const { t, i18n, locale, formatMoney, formatNumber } = useI18n("earnings");
  const timeZone = useTimeZone();
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  const [params, setParams] = useSearchParams();
  const order = params.get("order_id") ?? "";
  const after = params.get("after") ?? "";
  const query = new URLSearchParams({
    after,
    ...(order
      ? { order_id: order }
      : {
          state: params.get("state") ?? "",
          user_id: params.get("user_id") ?? "",
        }),
  });
  const resource = useResource(
    `${path}?${query.toString()}`,
    earningsPageSchema,
  );
  useRefreshOnReturn(resource.reload);
  const page = (value: string) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set("after", value);
      else next.delete("after");
      return next;
    });
  };
  const data = resource.error ? undefined : resource.data;
  // One order's rows share one purchase, so its funding is said once below.
  const funding = order ? data?.earnings[0]?.credit_funding : undefined;
  const heads = [
    t("staffList.agreementColumn", { defaultValue: "Agreement" }),
    t("staffList.boosterColumn", { defaultValue: "Booster" }),
    t("staffList.orderColumn", { defaultValue: "Order" }),
    t("staffList.agreedNetColumn", { defaultValue: "Agreed net" }),
    t("staffList.statusColumn", { defaultValue: "Status" }),
    t("staffList.turnColumn", { defaultValue: "Turn" }),
  ];
  const refresh = (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      data-size="sm"
      disabled={resource.loading}
      onClick={resource.reload}
    >
      {t("staffList.refreshAgreements", {
        defaultValue: "Refresh agreements",
      })}
    </button>
  );
  return (
    <>
      <section
        className="ui-card finance-card"
        aria-labelledby="finance-earnings-heading"
      >
        <CardHead
          id="finance-earnings-heading"
          title={t("earnings:page.payAgreements", {
            defaultValue: "Pay agreements",
          })}
          note={t("earnings:page.agreementStaff", {
            defaultValue:
              "Each agreement records the net USD for the booster’s share of the work. Approved completion and wallet release are separate steps.",
          })}
        >
          {order && refresh}
        </CardHead>
        {!order && (
          <div className="finance-filters finance-filter-row">
            <StaffFilters
              label={t("page.filterBoosterEarnings", {
                defaultValue: "Filter booster earnings",
              })}
              search={{
                key: "user_id",
                id: true,
                label: t("earnings:copy.boosterID", {
                  defaultValue: "Booster ID",
                }),
                placeholder: t("staffList.fullBoosterID", {
                  defaultValue: "Full booster ID",
                }),
                value: params.get("user_id") ?? "",
              }}
              selects={[
                {
                  key: "state",
                  label: t("earnings:copy.earningsStatus", {
                    defaultValue: "Earnings status",
                  }),
                  value: params.get("state") ?? "",
                  options: [
                    ["", t("staffList.all", { defaultValue: "All" })],
                    [
                      "unreleased",
                      t("earnings:copy.agreedNotYetReleased", {
                        defaultValue: "Agreed, not yet released",
                      }),
                    ],
                    [
                      "owner",
                      t("earnings:payChip.ownerTurn", {
                        defaultValue: "Owner's turn",
                      }),
                    ],
                    ["proposed", agreementState("proposed", t)],
                    ["accepted", agreementState("accepted", t)],
                    ["declined", agreementState("declined", t)],
                    ["cancelled", agreementState("cancelled", t)],
                    [
                      "released",
                      t("earnings:copy.releasedClosed", {
                        defaultValue: "Released / closed",
                      }),
                    ],
                  ],
                },
              ]}
              apply={(key, value) => {
                setParams((previous) => {
                  const next = new URLSearchParams(previous);
                  next.delete("after");
                  if (value) next.set(key, value);
                  else next.delete(key);
                  return next;
                });
              }}
            />
            {refresh}
          </div>
        )}
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("staffList.agreementsCouldNotLoad", {
              defaultValue: "We couldn't load the booster agreements.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !data ? (
          <p className="staff-panel-line finance-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("page.loadingEarnings", { defaultValue: "Loading earnings…" })}
            </span>
          </p>
        ) : (
          <>
            {/* A filtered page can be empty while later pages are not. */}
            {!data.earnings.length ? (
              !data.next && (
                <p className="staff-panel-line">
                  {t("page.noPayAgreementsInThisViewWork", {
                    defaultValue:
                      "No pay agreements in this view. Work assigned before earnings agreements were introduced does not create an inferred balance.",
                  })}
                </p>
              )
            ) : (
              <div className="staff-table-wrap">
                <table className="staff-t finance-t">
                  <caption className="visually-hidden">
                    {t("earnings:page.payAgreements", {
                      defaultValue: "Pay agreements",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {heads.map((head, index) => (
                        <th
                          key={head}
                          scope="col"
                          data-w={["22", "18", "14", "16", "16", "14"].at(
                            index,
                          )}
                          data-end={index === 3 ? "" : undefined}
                        >
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.earnings.map((item) => {
                      const [tone, status] = statusPill(item, t);
                      const turn = payStatus(
                        item,
                        true,
                        timeZone,
                        t,
                        locale,
                        owner,
                      );
                      const agreed =
                        item.released?.net_minor ??
                        item.accepted_agreement?.net_minor ??
                        (item.agreement.state === "accepted"
                          ? item.agreement.net_minor
                          : undefined);
                      return (
                        <tr key={item.id}>
                          <td data-label={heads[0]}>
                            <div className="finance-cell">
                              <Link
                                to={`${path}/${item.id}`}
                                state={{ earningsSearch: params.toString() }}
                              >
                                {t("earnings:page.agreementReference", {
                                  defaultValue: "Agreement {{id}}",
                                  id: item.id.slice(0, 8),
                                })}
                              </Link>
                              <span className="staff-small staff-subtle">
                                {serviceTitle(item, t)} · {item.game}
                              </span>
                              {!item.current && (
                                <span className="staff-small staff-subtle">
                                  {t("earnings:copy.previousAssignmentShare", {
                                    defaultValue: "Previous assignment share",
                                  })}
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label={heads[1]}>
                            <div className="finance-cell">
                              <span id={`booster-${item.id}`}>
                                {item.booster_name ||
                                  t("earnings:copy.booster", {
                                    defaultValue: "Booster",
                                  })}
                              </span>
                              {item.booster_id && (
                                <Link
                                  to={`/admin/finance/wallets/${item.booster_id}`}
                                  id={`wallet-${item.id}`}
                                  aria-labelledby={`wallet-${item.id} booster-${item.id}`}
                                  className="staff-link staff-small"
                                >
                                  {t("page.wallet", { defaultValue: "Wallet" })}
                                </Link>
                              )}
                            </div>
                          </td>
                          <td data-label={heads[2]}>
                            <div className="finance-cell">
                              <Link
                                to={`/admin/orders/${item.order_id}`}
                                className="finance-nowrap"
                              >
                                {t("staffList.orderReference", {
                                  defaultValue: "Order {{id}}",
                                  id: item.order_id.slice(0, 8),
                                })}
                              </Link>
                              {!order && item.credit_funding && (
                                <span className="staff-small staff-subtle credit-mark">
                                  {item.credit_funding.cash_minor === "0"
                                    ? t("credit.customerPaidFully", {
                                        defaultValue:
                                          "Customer paid fully with spending credit",
                                      })
                                    : t("credit.customerPaidPartly", {
                                        defaultValue:
                                          "Customer paid partly with spending credit",
                                      })}
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label={heads[3]} data-end="">
                            <div className="finance-cell">
                              {/* Q6: a proposal is never shown as agreed. */}
                              {agreed !== undefined ? (
                                <span className="staff-money">
                                  {formatMoney(agreed)}
                                </span>
                              ) : (
                                item.agreement.state !== "proposed" && (
                                  <span className="staff-subtle">—</span>
                                )
                              )}
                              {item.agreement.state === "proposed" && (
                                <span className="staff-small staff-subtle">
                                  <Trans
                                    i18n={i18n}
                                    t={t}
                                    i18nKey={
                                      agreed === undefined
                                        ? "staffList.proposedAmount"
                                        : "earnings:page.proposedRevision"
                                    }
                                    defaults={
                                      agreed === undefined
                                        ? "Proposed: <money>{{amount}}</money> net"
                                        : "Proposed revision: <money>{{amount}}</money> net"
                                    }
                                    values={{
                                      amount: formatMoney(
                                        item.agreement.net_minor,
                                      ),
                                    }}
                                    components={{
                                      money: <span className="staff-money" />,
                                    }}
                                  />
                                </span>
                              )}
                              {item.final && (
                                <span className="staff-small staff-subtle">
                                  <Trans
                                    i18n={i18n}
                                    t={t}
                                    i18nKey="earnings:page.finalPay"
                                    defaults={
                                      "Final pay\u00a0· <money>{{amount}}</money>"
                                    }
                                    values={{
                                      amount: formatMoney(
                                        item.agreement.net_minor,
                                      ),
                                    }}
                                    components={{
                                      money: <span className="staff-money" />,
                                    }}
                                  />
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label={heads[4]}>
                            <Pill tone={tone}>{status}</Pill>
                          </td>
                          <td data-label={heads[5]}>
                            <Pill tone={turnTones[turn.chip] ?? "closed"}>
                              {payChip(turn.chip, t)}
                            </Pill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {/* Kept on an empty later page so staff can return to the first. */}
            {(after || data.next) && (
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
                  {t("page.firstAgreements", {
                    defaultValue: "First agreements",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!data.next}
                  onClick={() => {
                    page(data.next);
                  }}
                >
                  {t("page.moreAgreements", {
                    defaultValue: "More agreements",
                  })}
                  <Icon name="arrow-right" size="sm" directional />
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {/* Totals exist only for one order (the API returns them then). */}
      {order && data && (
        <section
          className="ui-card finance-card"
          aria-labelledby="finance-order-pay-heading"
        >
          <CardHead
            id="finance-order-pay-heading"
            title={t("page.wholeOrderBoosterPay", {
              defaultValue: "Whole-order booster pay",
            })}
            note={
              data.totals
                ? t("earnings:page.assignmentTotals", {
                    defaultValue:
                      "{{countLabel}} assignment shares · Totals cover the whole order, including shares on other pages. Unaccepted proposals are excluded.",
                    countLabel: formatNumber(data.totals.assignments),
                  })
                : undefined
            }
          >
            <CardLink to={`/admin/orders/${order}`}>
              {t("page.openSourceOrder", {
                defaultValue: "Open source order",
              })}
            </CardLink>
            <CardLink to={financeViewLink("booster-earnings", params)}>
              {t("page.viewAllEarnings", {
                defaultValue: "View all earnings",
              })}
            </CardLink>
          </CardHead>
          {funding && (
            <p className="staff-small finance-plain">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="credit.customerPaidWith"
                defaults="The customer paid with <money>{{credit}}</money> spending credit and <money>{{cash}}</money> cash."
                values={{
                  credit: formatMoney(funding.credit_minor),
                  cash: formatMoney(funding.cash_minor),
                }}
                components={{ money: <span className="staff-money" /> }}
              />
            </p>
          )}
          {data.totals ? (
            <dl className="staff-kpis">
              {(
                [
                  [
                    t("page.acceptedNetAcrossAllShares", {
                      defaultValue: "Accepted net across all shares",
                    }),
                    data.totals.agreed_minor,
                  ],
                  [
                    t("page.releasedToWallets", {
                      defaultValue: "Released to wallets",
                    }),
                    data.totals.released_minor,
                  ],
                  [
                    t("page.agreedNotYetReleased", {
                      defaultValue: "Agreed, not yet released",
                    }),
                    data.totals.pending_minor,
                  ],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="staff-kpi">
                  <dt className="staff-kpi-label">{label}</dt>
                  <dd className="staff-kpi-value staff-money">
                    {formatMoney(value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="staff-panel-line" role="status">
              {t("page.orderTotalsAreUnavailableRefreshTheEarnings", {
                defaultValue:
                  "Order totals are unavailable. Refresh the earnings review.",
              })}
            </p>
          )}
        </section>
      )}
    </>
  );
}
