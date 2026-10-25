import type { PriceReview } from "./model";
import { releaseLabel, availabilityLabel } from "../suppliers/status";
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
  return (
    <div className="supplier-status">
      <p className="quiet">
        <strong>{releaseLabel(auto.release)}</strong>
        {" · "}
        {availabilityLabel(auto.availability, true)}
      </p>
      {body && <p>{alertBody(review)}</p>}
      <p className="quiet">
        {auto.last_success_at ? (
          <>
            Last successful check:{" "}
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
