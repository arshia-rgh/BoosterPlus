import { useRef, useState } from "react";
import { Trans } from "react-i18next";
import { customSteps, packageSteps } from "../experience/order-progress";
import { useI18n } from "../i18n/provider";
import { OwnedHeaderNote, useOwnPageHeading } from "../ui/page-header";
import { GameTag } from "../ui/primitives/surfaces";
import { ListPill } from "../ui/list-rows";
import { OfferArt, useNavGames } from "../account/offer-art";
import { OrderBackLink } from "./back-link";
import { orderStatusName, type Detail } from "./model";
import { orderTone } from "./presentation";
import "../ui/primitives/surfaces.css";
import "./order-page.css";

/**
 * The order board's header (card #566): back to Orders, the order's art,
 * the product as the page's h1, its reference, game and status, and the
 * total on the end. It takes over the route's h1 in the same place.
 */
export function OrderHead({
  detail,
  product,
  rank,
  owns = true,
}: {
  detail: Detail;
  product: string;
  /** Hidden while access is checked: the route keeps its own h1 then. */
  owns?: boolean;
  /** A boost's goal rank draws its emblem; otherwise the game's art. */
  rank: string | undefined;
}) {
  const { t, i18n, formatMoney } = useI18n("orders");
  const heading = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(owns, heading);
  const games = useNavGames();
  const [copied, setCopied] = useState("");
  const { order } = detail;
  // The agreed price once there is one; before that only a quote still on
  // offer.
  const contract =
    detail.contract?.payment_state === "retired" ? undefined : detail.contract;
  const price =
    contract?.data ??
    (order.state === "quoted" ? detail.quote?.data : undefined);
  async function copyReference() {
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(
        t("customerWorkspace.referenceCopied", {
          defaultValue: "Reference copied.",
        }),
      );
    } catch {
      setCopied(
        t("customerWorkspace.copyFailedFullReference", {
          defaultValue: "Couldn’t copy. The full reference is {{id}}.",
          id: order.id,
        }),
      );
    }
  }
  return (
    <>
      <header className="page-heading op-head op-order-head">
        <div className="page-heading-before">
          <OrderBackLink />
        </div>
        <div className="op-order-top">
          <div className="op-order-title">
            <OfferArt
              slug={order.slug}
              approved={games.get(order.slug)?.art}
              rank={rank}
              size="item"
            />
            <div className="op-order-name">
              {/* bdi, so the title keeps the page's alignment in Arabic. */}
              <h1 ref={heading} tabIndex={-1}>
                <bdi>{product}</bdi>
              </h1>
              <p className="op-order-meta">
                <span>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="list.orderReference"
                    defaults="Order <id>{{id}}</id>"
                    values={{ id: order.id.slice(0, 8) }}
                    components={{
                      id: <bdi className="mono" title={order.id} />,
                    }}
                  />
                </span>
                <button
                  type="button"
                  className="ui-link op-copy"
                  onClick={() => void copyReference()}
                >
                  {t("customerWorkspace.copyOrderReference", {
                    defaultValue: "Copy order reference",
                  })}
                </button>
                <GameTag game={order.slug}>{order.game_name}</GameTag>
                <ListPill tone={orderTone(order)}>
                  {orderStatusName(order, t)}
                </ListPill>
                <span className="op-copied" role="status">
                  {copied}
                </span>
              </p>
            </div>
          </div>
          {price && (
            <p className="op-order-total">
              <span>
                {t("customerWorkspace.total", { defaultValue: "Total" })}
              </span>
              <strong className="money" data-money-slot>
                {formatMoney(price.amount_minor, price.currency)}
              </strong>
            </p>
          )}
        </div>
      </header>
      <OwnedHeaderNote />
    </>
  );
}

/**
 * The order's four numbered steps (canvas OrderDetail): finished steps are
 * ringed, the step under way is filled. `reached` is orderStep's index of
 * the last step reached; a reached "In progress" is still under way, and
 * so is a custom boost's reached "Paid" until it is completed (card #645).
 */
export function OrderTrack({
  reached,
  custom,
}: {
  reached: number;
  custom: boolean;
}) {
  const { t } = useI18n("experience");
  const steps = custom ? customSteps : packageSteps;
  const labels = new Map<string, string>([
    ["ordered", t("experience:copy.ordered", { defaultValue: "Ordered" })],
    ["paid", t("experience:copy.paid", { defaultValue: "Paid" })],
    [
      "in-progress",
      t("experience:copy.inProgress", { defaultValue: "In progress" }),
    ],
    ["done", t("experience:copy.done", { defaultValue: "Done" })],
    [
      "requested",
      t("experience:copy.requested", { defaultValue: "Requested" }),
    ],
    [
      "price-accepted",
      t("experience:copy.priceAccepted", { defaultValue: "Price accepted" }),
    ],
  ]);
  // The finished order has every step done; otherwise one step is under way.
  // A custom boost has no "In progress" step, so a reached Paid stays under
  // way until the order is completed (card #645).
  const on =
    reached === steps.length - 1
      ? -1
      : steps.at(reached) === "in-progress" ||
          (custom && steps.at(reached) === "paid")
        ? reached
        : reached + 1;
  return (
    <ol
      className="op-steps"
      aria-label={t("orderProgress.orderSteps", {
        defaultValue: "Order steps",
      })}
    >
      {steps.map((key, index) => {
        const state =
          index === on ? "on" : on === -1 || index < on ? "done" : "todo";
        return (
          <li
            key={key}
            data-step={key}
            data-state={state}
            // DESIGN §6.5: the filled step under way is the current one.
            aria-current={state === "on" ? "step" : undefined}
          >
            <span className="op-step-dot" aria-hidden="true">
              {index + 1}
            </span>
            <span className="op-step-label">{labels.get(key)}</span>
            {state !== "on" && (
              <span className="visually-hidden">
                {state === "done"
                  ? t("orderProgress.stepCompleted", {
                      defaultValue: "Completed",
                    })
                  : t("orderProgress.stepNotStarted", {
                      defaultValue: "Not started",
                    })}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
