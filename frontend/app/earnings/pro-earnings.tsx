import { Trans } from "react-i18next";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { useListRetry } from "../ui/list-retry";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RegionError } from "../ui/feedback";
import { ListPill, type ListTone } from "../ui/list-rows";
import { useTimeZone } from "../ui/format";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { serviceTitle } from "../fulfillment/work-presentation";
import { separator } from "../ui/separators";
import { LedgerCard, LedgerTable, WalletHead } from "../wallet/ledger";
import { earningsPageSchema, type Earnings } from "./model";
import { orderStateLabel, payChip, payStatus } from "./page";
import "../ui/primitives/segmented-control.css";

const views = ["", "proposed", "unreleased", "released"] as const;
type View = (typeof views)[number];

/** On hold is the booster's move (amber); working is info; ended neutral. */
export function orderTone(state: string): ListTone {
  if (state === "on_hold") return "action";
  if (state === "in_progress") return "working";
  return "closed";
}

/** The pay a row shows: the final, released or agreed figure, else the offer. */
function payFigure(item: Earnings) {
  if (item.released) return item.released.net_minor;
  if (item.final) return item.agreement.net_minor;
  return (
    item.accepted_agreement?.net_minor ??
    (item.agreement.state === "accepted" ? item.agreement.net_minor : "")
  );
}

/**
 * Your earnings (board ProEarnings, card #569): the pay rules, a status
 * filter kept in the URL, and one table row per pay agreement.
 */
export function ProEarnings() {
  // Not keyed by the query: a remount would drop focus from the pressed filter.
  return <ProEarningsView />;
}

function ProEarningsView() {
  const { t, i18n, formatMoney } = useI18n("earnings");
  const timeZone = useTimeZone();
  const [params, setParams] = useSearchParams();
  const raw = params.get("state") ?? "";
  const state: View = (views as readonly string[]).includes(raw)
    ? (raw as View)
    : "";
  const after = params.get("after") ?? "";
  const query = new URLSearchParams({ after, state });
  const resource = useResource(
    "/booster/earnings?" + query.toString(),
    earningsPageSchema,
  );
  const { region, retry } = useListRetry<HTMLDivElement>(
    query.toString(),
    resource,
  );
  useRefreshOnReturn(resource.reload);
  const columns = {
    agreement: t("canvas.columnAgreement", { defaultValue: "Agreement" }),
    order: t("canvas.columnOrder", { defaultValue: "Order" }),
    pay: t("canvas.columnPay", { defaultValue: "Pay" }),
    status: t("canvas.columnStatus", { defaultValue: "Status" }),
    turn: t("canvas.columnTurn", { defaultValue: "Turn" }),
  };
  const labels = new Map<View, string>([
    ["", t("canvas.filterAll", { defaultValue: "All agreements" })],
    [
      "proposed",
      t("canvas.filterProposed", {
        defaultValue: "Awaiting acceptance",
      }),
    ],
    [
      "unreleased",
      t("earnings:copy.agreedNotYetReleased", {
        defaultValue: "Agreed, not yet released",
      }),
    ],
    [
      "released",
      t("earnings:copy.releasedClosed", { defaultValue: "Released / closed" }),
    ],
  ]);
  function go(next: { state?: View; after?: string }) {
    setParams((kept) => {
      const value = next.state ?? state;
      if (value) kept.set("state", value);
      else kept.delete("state");
      if (next.after) kept.set("after", next.after);
      else kept.delete("after");
      return kept;
    });
  }
  const data = resource.data;
  return (
    <div className="wl-page" ref={region}>
      <WalletHead
        title={t("canvas.yourEarnings", { defaultValue: "Your earnings" })}
        lead={t("earnings:page.netPayYouAgreedForEachPieceOfWork", {
          defaultValue: "The net pay you agreed for each piece of work.",
        })}
        actions={
          <Link className="btn" data-variant="secondary" to="/booster/wallet">
            <Icon name="wallet" />
            {t("page.openEarningsWallet", {
              defaultValue: "Open earnings wallet",
            })}
          </Link>
        }
      />
      <LedgerCard
        title={t("earnings:page.howPayWorks", {
          defaultValue: "How pay works",
        })}
      >
        <p className="wl-text">
          {t("earnings:page.payRulesAgreedPay", {
            defaultValue:
              "Each assignment has a pay you agreed to, in net USD. When the work is accepted, staff approve a separate release, and only then does that pay reach your wallet.",
          })}
        </p>
        <p className="wl-text">
          {t("earnings:page.payRulesFinalPay", {
            defaultValue:
              "If an order is cancelled, refunded or reassigned, staff set your final pay, up to the amount you agreed, and tell you the amount and why.",
          })}
        </p>
      </LedgerCard>
      <SegmentedControl
        label={t("earnings:copy.earningsStatus", {
          defaultValue: "Earnings status",
        })}
        options={views.map((value) => ({
          value,
          label: labels.get(value) ?? value,
        }))}
        value={state}
        onChange={(value) => {
          go({ state: value });
        }}
      />
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("page.yourEarningsCouldntLoad", {
            defaultValue: "Your earnings couldn’t load.",
          })}
          retry={retry}
          busy={resource.loading}
        />
      )}
      {resource.loading && !data && (
        <p role="status" className="wl-muted">
          {t("page.loadingEarnings", { defaultValue: "Loading earnings…" })}
        </p>
      )}
      {data && !resource.error && (
        <>
          {data.earnings.length ? (
            <LedgerTable
              label={t("earnings:page.payAgreements", {
                defaultValue: "Pay agreements",
              })}
            >
              <thead>
                <tr>
                  <th scope="col" data-w="22" data-primary>
                    {columns.agreement}
                  </th>
                  <th scope="col" data-w="20">
                    {columns.order}
                  </th>
                  <th scope="col" data-w="20" data-numeric>
                    {columns.pay}
                  </th>
                  <th scope="col" data-w="20">
                    {columns.status}
                  </th>
                  <th scope="col" data-w="18">
                    {columns.turn}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.earnings.map((item) => {
                  const figure = payFigure(item);
                  const chip = payStatus(item, false, timeZone, t).chip;
                  return (
                    <tr key={item.id}>
                      <td data-primary>
                        <span className="wl-cell">
                          <Link
                            data-list-result
                            className="data-table-row-link wl-ref"
                            to={"/booster/earnings/" + item.id}
                          >
                            {t("earnings:page.agreementReference", {
                              defaultValue: "Agreement {{id}}",
                              id: item.id.slice(0, 8),
                            })}
                          </Link>
                          <span className="wl-subtle">
                            {serviceTitle(item, t)}
                            {separator}
                            {item.game}
                          </span>
                        </span>
                      </td>
                      <td data-label={columns.order}>
                        <Link
                          className="wl-ref"
                          to={"/booster/orders/" + item.order_id}
                        >
                          {item.order_id.slice(0, 8)}
                        </Link>
                      </td>
                      <td data-label={columns.pay} data-numeric>
                        <span className="wl-cell">
                          {item.final ? (
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="earnings:canvas.finalNet"
                              defaults="<money>{{amount}}</money> <quiet>final pay</quiet>"
                              values={{ amount: formatMoney(figure) }}
                              components={{
                                money: <span className="money" />,
                                quiet: <span className="wl-subtle" />,
                              }}
                            />
                          ) : figure ? (
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="earnings:canvas.agreedNet"
                              defaults="<money>{{amount}}</money> <quiet>agreed net</quiet>"
                              values={{ amount: formatMoney(figure) }}
                              components={{
                                money: <span className="money" />,
                                quiet: <span className="wl-subtle" />,
                              }}
                            />
                          ) : (
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="earnings:canvas.proposedNet"
                              defaults="<money>{{amount}}</money> <quiet>proposed net</quiet>"
                              values={{
                                amount: formatMoney(item.agreement.net_minor),
                              }}
                              components={{
                                money: <span className="money" />,
                                quiet: <span className="wl-subtle" />,
                              }}
                            />
                          )}
                          {item.accepted_agreement &&
                            item.agreement.state === "proposed" && (
                              <span className="wl-subtle">
                                <Trans
                                  i18n={i18n}
                                  t={t}
                                  i18nKey="earnings:page.proposedRevision"
                                  defaults="Proposed revision: <money>{{amount}}</money> net"
                                  values={{
                                    amount: formatMoney(
                                      item.agreement.net_minor,
                                    ),
                                  }}
                                  components={{ money: <span /> }}
                                />
                              </span>
                            )}
                        </span>
                      </td>
                      <td data-label={columns.status}>
                        <ListPill tone={orderTone(item.order_state)}>
                          {orderStateLabel(item.order_state, t)}
                        </ListPill>
                      </td>
                      <td data-label={columns.turn}>
                        <ListPill
                          tone={chip === "Your turn" ? "done" : "closed"}
                        >
                          {payChip(chip, t)}
                        </ListPill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </LedgerTable>
          ) : (
            <p data-list-result tabIndex={-1} className="wl-muted">
              {t("page.noPayAgreementsInThisViewWork", {
                defaultValue:
                  "No pay agreements in this view. Work assigned before earnings agreements were introduced does not create an inferred balance.",
              })}
            </p>
          )}
          {/* No pager when there is no other page to reach. */}
          {(after || data.next) && (
            <nav
              className="wl-pager"
              aria-label={t("page.earningsPages", {
                defaultValue: "Earnings pages",
              })}
            >
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={!after}
                onClick={() => {
                  go({ after: "" });
                }}
              >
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
                  go({ after: data.next });
                }}
              >
                {t("page.moreAgreements", { defaultValue: "More agreements" })}
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
