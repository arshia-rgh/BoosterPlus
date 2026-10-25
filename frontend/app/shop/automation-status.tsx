import type { PriceReview } from "./model";
import { availabilityLabel } from "../suppliers/status";
import { alertBody, shortTime } from "./price-format";

export function AutomationStatus({
  review,
  body = true,
}: {
  review: PriceReview;
  body?: boolean;
}) {
  const auto = review.automation;
  if (!auto) return null;
  const pending =
    ["unreleased", "availability_pending"].includes(auto.hold) &&
    auto.issue !== "check_failed";
  return (
    <div className="supplier-status">
      <p className="quiet">
        <strong>
          {pending
            ? "Availability check pending"
            : availabilityLabel(
                auto.availability,
                !!auto.last_success_at || auto.issue === "check_failed",
              )}
        </strong>
      </p>
      {body && <p>{alertBody(review)}</p>}
      <p className="quiet">
        {auto.last_success_at ? (
          <>
            {pending ? "Previous supplier check:" : "Last successful check:"}{" "}
            <time dateTime={auto.last_success_at}>
              {shortTime(auto.last_success_at)}
            </time>
            .
          </>
        ) : (
          "No successful check recorded yet."
        )}
        {review.state !== "archived" && auto.next_check_at && (
          <>
            {" "}
            Next retry:{" "}
            <time dateTime={auto.next_check_at}>
              {shortTime(auto.next_check_at)}
            </time>
            .
          </>
        )}
      </p>
    </div>
  );
}
