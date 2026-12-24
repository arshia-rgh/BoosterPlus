import { useEffect, useRef } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { Link, useLocation } from "../portal-router";
import { RegionError } from "../ui/feedback";
import { ListPill } from "../ui/list-rows";
import { LocalTime } from "../ui/local-time";
import { orderReviewSchema } from "./model";
import { customerState } from "./parts";
import { ReviewStars } from "./stars";
import "./order-card.css";

/** The order's review card (canvas board OrderDetail, Help): the review this
    purchase has, or when and where to write one. */
export default function OrderReviewCard({
  orderID,
  state,
  anchored,
}: {
  orderID: string;
  state: string;
  /** The record is on screen, so a #purchase-review arrival can land. */
  anchored: boolean;
}) {
  const { t, i18n } = useI18n("reviews");
  const resource = useResource(
    `/orders/${encodeURIComponent(orderID)}/review`,
    orderReviewSchema,
  );
  const value = resource.data;
  // Help stays mounted: completing the order opens the review.
  const { reload } = resource;
  const read = useRef(state);
  useEffect(() => {
    if (read.current === state) return;
    read.current = state;
    reload();
  }, [state, reload]);
  // Opening Help takes the focus before this card has loaded, so a
  // #purchase-review arrival is finished here.
  const section = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const arrived = anchored && !!value && hash === "#purchase-review";
  useEffect(() => {
    if (!arrived || !section.current) return;
    if (typeof section.current.scrollIntoView === "function")
      section.current.scrollIntoView({ block: "start" });
    section.current.focus({ preventScroll: true });
  }, [arrived]);
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={t("pages.couldNotLoadThisReview", {
          defaultValue: "We couldn’t load this review.",
        })}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (!value) return null;
  const card = {
    ref: section,
    className: "ui-card review-order-card",
    id: anchored ? "purchase-review" : undefined,
    tabIndex: -1,
    "aria-labelledby": "purchase-review-title",
  };
  if (value.review) {
    const review = value.review.review;
    const [label, tone] = customerState(review.state, t, !value.eligible);
    return (
      <section {...card}>
        <div className="review-order-head">
          <h2 id="purchase-review-title" className="op-card-title">
            {t("form.yourPurchaseReview", {
              defaultValue: "Your purchase review",
            })}
          </h2>
          <ListPill tone={tone}>{label}</ListPill>
        </div>
        <ReviewStars rating={review.rating} all />
        <p className="op-small op-muted">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="orderCard.sentOn"
            defaults="Sent <time/>"
            components={{
              time: <LocalTime value={review.created_at} style="date" />,
            }}
          />
        </p>
        <Link
          className="btn"
          data-variant="secondary"
          data-size="sm"
          to={`/reviews/${review.id}`}
          state={{ reviewOrder: orderID }}
          onClick={() => {
            // The review page's form loads beside that page, not after it. A
            // task later: the page's own file goes first.
            setTimeout(() => {
              import("./form").catch(() => undefined);
            });
          }}
        >
          {t("orderCard.openReview", { defaultValue: "Open review" })}
        </Link>
      </section>
    );
  }
  const completed = state === "completed";
  // Nothing to invite: the order ended without a purchase, or takes no review.
  if (
    !value.policy ||
    (completed
      ? !value.eligible
      : ["cancelled", "rejected", "expired"].includes(state))
  )
    return null;
  return (
    <section {...card}>
      <h2 id="purchase-review-title" className="op-card-title">
        {t("mine.reviewThisPurchase", { defaultValue: "Review this purchase" })}
      </h2>
      <p className="op-small op-muted">
        {completed
          ? t("orderCard.tellOtherPlayers", {
              defaultValue: "Tell other players how it went.",
            })
          : t("orderCard.available", {
              defaultValue:
                "You can write a review once this order is paid and complete.",
            })}
      </p>
      {completed && (
        <Link
          className="btn"
          data-variant="secondary"
          data-size="sm"
          to={`/reviews/new?order=${encodeURIComponent(orderID)}`}
        >
          {t("orderCard.writeAReview", { defaultValue: "Write a review" })}
        </Link>
      )}
    </section>
  );
}
