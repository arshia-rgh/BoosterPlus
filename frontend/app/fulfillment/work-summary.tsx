import { ForecastRange } from "./forecast";
import type { Work } from "./model";

/** Reported progress and delivery timing. Status lives in the order banner. */
export function WorkSummary({ work }: { work: Work }) {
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
              Delivery forecast needs review: execution or assigned capacity
              changed. The previous range is retained for reference.
            </p>
          )}
        </>
      )}
      {!work.forecast && work.estimated_start && work.estimated_finish && (
        <p>
          Current delivery estimate:{" "}
          {new Date(work.estimated_start).toLocaleString()} –{" "}
          {new Date(work.estimated_finish).toLocaleString()}. This does not
          change the accepted agreement.
        </p>
      )}
    </div>
  );
}
