import { useI18n } from "../i18n/provider";
import { useCallback, useState } from "react";
import { ListSkeleton } from "../ui/list-rows";
import { Link } from "../portal-router";
import { RegionError } from "../ui/feedback";
import { Skeleton } from "../ui/primitives";
import { useResource } from "../orders/resource";
import { listingSchema, type Work } from "./model";
import { serviceTitle, workNextStep, workStatus } from "./work-presentation";
import Agenda from "./agenda";
import { useWalletBalance } from "../wallet/balance";
import "../account/overview.css";

/** Work that waits on the booster: opening it is the next step. */
const needsBooster = (item: Work) =>
  !item.completion_pending && ["queued", "on_hold"].includes(item.state);

function WorkRow({ item, action }: { item: Work; action?: string }) {
  const { t } = useI18n("fulfillment");
  return (
    <li>
      <Link
        className="overview-row"
        to={`/booster/orders/${item.order_id}`}
        state={{ assignmentOrigin: "overview" }}
        aria-label={t("fulfillment:sentences.viewAssignment", {
          defaultValue: "View assignment {{order_id}} · {{game}}",
          order_id: item.order_id,
          game: item.game,
        })}
      >
        {/* R-094: the service as the title, then status (or the next
            step), game and reference; the action word, if any. */}
        <span className="overview-row-text">
          <strong>{serviceTitle(item, t)}</strong>
          <small>
            {action ? workNextStep(item, t) : workStatus(item, t)} · {item.game}{" "}
            · <span className="mono">{item.order_id.slice(0, 8)}</span>
          </small>
        </span>
        {action ? (
          <span
            className="btn overview-row-action"
            data-variant="secondary"
            data-size="sm"
            aria-hidden="true"
          >
            {action}
          </span>
        ) : (
          <span aria-hidden="true" className="overview-chevron">
            ›
          </span>
        )}
      </Link>
    </li>
  );
}

/**
 * Booster home (04 §13.1): the next session, what needs the booster, up to
 * five assigned orders and agreed pay with a link to Earnings. No wallet
 * card on this page; the wallet has its own destination.
 */
export default function BoosterHome() {
  const { t, formatMoney } = useI18n("fulfillment");
  const work = useResource("/booster/fulfillment?state=active", listingSchema);
  const wallet = useWalletBalance(true);
  const items = work.data?.items ?? [];
  const needs = items.filter(needsBooster);
  const assigned = items.filter((item) => !needsBooster(item)).slice(0, 5);
  // R-007: one placeholder until the work list and pay have answered; the
  // sections render (hidden) meanwhile so every request starts at once and
  // nothing shown early is pushed down later.
  const [agendaSettled, setAgendaSettled] = useState(false);
  const agendaReady = useCallback(() => {
    setAgendaSettled(true);
  }, []);
  const settled =
    agendaSettled &&
    (!!work.data || !!work.error) &&
    (!!wallet.data || !!wallet.error);
  return (
    <div className="booster-home">
      {!settled && (
        <ListSkeleton
          label={t("fulfillment:boosterHome.loadingToday", {
            defaultValue: "Loading Today…",
          })}
          variant="cards"
        />
      )}
      {/* R-094: from 1200 two columns, 8/12 "Needs you" and assigned work
          beside 4/12 for the next session and pay, within 1120 px. */}
      <div className="overview-layout" hidden={!settled}>
        <div className="overview-main">
          {!!needs.length && (
            <section className="account-panel attention-panel">
              <div className="account-panel-heading overview-panel-heading">
                <h2>
                  {t("boosterHome.needsYou", { defaultValue: "Needs you" })}
                </h2>
              </div>
              <ul className="overview-list">
                {needs.map((item) => (
                  <WorkRow
                    key={item.order_id}
                    item={item}
                    action={t("fulfillment:copy.openOrder", {
                      defaultValue: "Open order",
                    })}
                  />
                ))}
              </ul>
            </section>
          )}
          <section className="account-panel">
            <div className="account-panel-heading overview-panel-heading">
              <h2>
                {t("boosterHome.assignedOrders", {
                  defaultValue: "Assigned orders",
                })}
              </h2>
              <Link to="/booster/orders">
                {t("boosterHome.allOrders", { defaultValue: "All orders" })}
              </Link>
            </div>
            {/* Skeleton while loading (§8.5); one PanelState if it fails. */}
            {!work.data &&
              (work.loading ? (
                <Skeleton
                  label={t("boosterHome.loadingYourAssignedOrders", {
                    defaultValue: "Loading your assigned orders…",
                  })}
                  lines={3}
                />
              ) : (
                <RegionError
                  error={work.error}
                  message={t("fulfillment:boosterHome.loadOrders", {
                    defaultValue: "We couldn’t load your assigned orders.",
                  })}
                  retry={work.reload}
                />
              ))}
            {!!work.data && !!work.error && (
              <RegionError
                error={work.error}
                message={t("fulfillment:boosterHome.refreshOrders", {
                  defaultValue: "We couldn’t refresh your assigned orders.",
                })}
                retry={work.reload}
                busy={work.loading}
              />
            )}
            {work.data && !items.length && (
              <p>
                {t("fulfillment:boosterHome.noneActive", {
                  defaultValue: "No active assignments.",
                })}{" "}
                <Link to="/booster/calendar">
                  {t("boosterHome.keepYourAvailabilityCurrent", {
                    defaultValue: "Keep your availability current",
                  })}
                </Link>
                .
              </p>
            )}
            {!!assigned.length && (
              <ul className="overview-list">
                {assigned.map((item) => (
                  <WorkRow key={item.order_id} item={item} />
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside
          className="overview-rail"
          aria-label={t("fulfillment:boosterHome.nextSessionAndPay", {
            defaultValue: "Next session and pay",
          })}
        >
          <Agenda compact onSettled={agendaReady} />
          <section className="account-panel booster-pay">
            <div className="account-panel-heading overview-panel-heading">
              <h2>{t("boosterHome.pay", { defaultValue: "Pay" })}</h2>
              <Link to="/booster/earnings">
                {t("boosterHome.earnings", { defaultValue: "Earnings" })}
              </Link>
            </div>
            {/* Agreed pay awaiting release: the API has no monthly figure. */}
            {wallet.data ? (
              <p className="booster-pay-figure">
                <span className="booster-pay-amount">
                  {formatMoney(wallet.data.pending_earnings_minor)}
                </span>{" "}
                {t("fulfillment:boosterHome.awaitingRelease", {
                  defaultValue: "agreed, awaiting release",
                })}
              </p>
            ) : wallet.error && !wallet.loading ? (
              <RegionError
                error={wallet.error}
                message={t("fulfillment:boosterHome.loadPay", {
                  defaultValue: "We couldn’t load your pay.",
                })}
                retry={wallet.reload}
              />
            ) : (
              <Skeleton
                label={t("boosterHome.loadingPay", {
                  defaultValue: "Loading pay…",
                })}
                lines={1}
              />
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
