import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { orderReviewSchema } from "./model";

/** Dispatched by the review section after a review is saved or withdrawn. */
export const reviewChangedEvent = "playora:review-changed";

/**
 * Round 11 (J7): whether a finished order already has a review the customer
 * can see (anything but withdrawn), so the status card never asks for one
 * that exists. `settled` is false until the first read answers; a failed
 * read settles as "unknown" (`reviewed` undefined).
 */
export function useOrderReviewed(orderID: string, enabled: boolean) {
  const [state, setState] = useState<{
    id: string;
    reviewed: boolean | undefined;
    eligible?: boolean;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void get(
      `/orders/${encodeURIComponent(orderID)}/review`,
      orderReviewSchema,
    ).then(
      (value) => {
        if (!active) return;
        const review = value.review?.review;
        setState({
          id: orderID,
          reviewed: !!review && review.state !== "withdrawn",
          eligible: value.eligible,
        });
      },
      () => {
        if (active) setState({ id: orderID, reviewed: undefined });
      },
    );
    return () => {
      active = false;
    };
  }, [orderID, enabled, revision]);
  useEffect(() => {
    if (!enabled) return;
    const changed = () => {
      setRevision((value) => value + 1);
    };
    window.addEventListener(reviewChangedEvent, changed);
    return () => {
      window.removeEventListener(reviewChangedEvent, changed);
    };
  }, [enabled]);
  const current = state?.id === orderID ? state : null;
  return {
    reviewed: enabled ? current?.reviewed : undefined,
    /** False when the purchase takes no review (or none any more). */
    reviewable: enabled ? current?.eligible : undefined,
    settled: !enabled || current !== null,
  };
}
