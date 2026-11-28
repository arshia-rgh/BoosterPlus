import { ForecastRange } from "./forecast";
import { LocalTime } from "../ui/local-time";
import type { Work } from "./model";

/** Reported progress and delivery timing. Status lives in the order banner. */
export function WorkSummary({
  work,
  customer = false,
}: {
  work: Work;
  /** R-077: the customer reads plain words, not the staff explanation. */
  customer?: boolean;
}) {
  return (
    <div className="work-summary">
      <p className="work-progress-label">
        Reported progress: <strong>{work.progress}%</strong>
      </p>
      <progress
        className="work-progress"
        value={work.progress}
        max={100}
        aria-label="Reported progress"
      />
      {work.forecast && (
        <>
          <ForecastRange forecast={work.forecast} />
          {work.forecast_review && (
            <p role="status">
              {customer
                ? "Your booster’s schedule changed. We’ll confirm a new finish date."
                : "Delivery forecast needs review: execution or assigned capacity changed. The previous range is retained for reference."}
            </p>
          )}
        </>
      )}
      {!work.forecast && work.estimated_start && work.estimated_finish && (
        <p>
          Current delivery estimate: <LocalTime value={work.estimated_start} />{" "}
          – <LocalTime value={work.estimated_finish} />. This does not change
          the accepted agreement.
        </p>
      )}
    </div>
  );
}
