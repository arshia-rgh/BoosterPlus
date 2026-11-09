import { Link } from "../portal-router";
import type { CatalogFigures } from "./catalog-figures";
import { useEvidenceClock } from "./public-metrics";
import rainSmall from "./artwork/moonlit-rain-480.webp";
import rainMedium from "./artwork/moonlit-rain-800.webp";
import rainLarge from "./artwork/moonlit-rain-1200.webp";
import "./catalog-snapshot.css";

type SnapshotProps = {
  snapshot?: CatalogFigures | null | undefined;
  gameName?: string | undefined;
  loading?: boolean;
  failed?: boolean;
  retryAt?: number;
  retry?: () => void;
};

/** The smallest offer milestone worth showing; "1+" or "5+" undersell the catalog. */
const minimumOffers = 10;

function Threshold({ value }: { value: number }) {
  const number = value.toLocaleString("en-US");
  return (
    <>
      <span className="sr-only">At least {number}</span>
      <span aria-hidden="true">
        {number}
        <span className="snapshot-plus">+</span>
      </span>
    </>
  );
}

function Ornament() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 22 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path d="m1 8 5-1 5-5 5 5 5 1-5 1-5 5-5-5zM8 8l3-3 3 3-3 3z" />
    </svg>
  );
}

function offersOf(snapshot: CatalogFigures) {
  const floor = snapshot.offer_floor;
  return floor != null && floor >= minimumOffers ? floor : undefined;
}

/** Offers and support hours: the only two facts either panel shows. */
function Figures({ snapshot }: { snapshot: CatalogFigures }) {
  const offers = offersOf(snapshot);
  if (offers == null && !snapshot.support_24_7) return null;
  return (
    <dl className="snapshot-figures">
      {offers != null && (
        <div>
          <dt>Offers to explore</dt>
          <dd>
            <Threshold value={offers} />
          </dd>
        </div>
      )}
      {snapshot.support_24_7 && (
        <div>
          <dt>Support</dt>
          <dd>
            <span aria-hidden="true">24/7</span>
            <span className="sr-only">24 hours a day, seven days a week</span>
          </dd>
        </div>
      )}
    </dl>
  );
}

function CustomerActivity({
  activity,
}: {
  activity: NonNullable<CatalogFigures["activity"]>;
}) {
  return (
    <div className="snapshot-activity">
      <div>
        <h3>Customer activity</h3>
        <p>
          Across PLAYORA · Last {activity.window_days}{" "}
          {activity.window_days === 1 ? "day" : "days"}
        </p>
      </div>
      <dl>
        {activity.orders_floor != null && (
          <div>
            <dt>Orders completed</dt>
            <dd>
              <Threshold value={activity.orders_floor} />
            </dd>
          </div>
        )}
        {activity.customers_floor != null && (
          <div>
            <dt>Customers served</dt>
            <dd>
              <Threshold value={activity.customers_floor} />
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function CatalogSnapshot({
  snapshot,
  gameName,
  loading = false,
  failed = false,
  retryAt = 0,
  retry,
}: SnapshotProps) {
  const activityData = snapshot?.activity;
  const activity =
    !gameName &&
    (activityData?.orders_floor != null ||
      activityData?.customers_floor != null)
      ? activityData
      : undefined;
  const now = useEvidenceClock([
    snapshot?.stale_at ?? "",
    activity?.stale_at ?? "",
    retryAt ? new Date(retryAt).toISOString() : "",
  ]);
  const pending = (!snapshot && loading) || (!!snapshot && now === 0);
  const stale = !!snapshot && Date.parse(snapshot.stale_at) <= now;
  const activityStale = !!activity && Date.parse(activity.stale_at) <= now;
  const ready = !!snapshot && !pending && !failed && !stale;
  let message = "";
  if (failed || (!snapshot && !loading))
    message = "Catalog snapshot unavailable.";
  else if (pending) message = "Loading catalog snapshot…";
  else if (stale) message = "Catalog snapshot needs an update.";
  else if (!snapshot?.services.length)
    message = "No active game services at the moment.";
  const waiting = retryAt > now;
  if (waiting && message)
    message = `Refresh available at ${new Date(retryAt).toLocaleTimeString("en-GB", { timeZone: "UTC" })} UTC.`;

  const refresh = retry &&
    (failed || stale || activityStale || (!snapshot && !loading)) && (
      <button
        type="button"
        className="button compact snapshot-refresh"
        onClick={retry}
        disabled={loading || waiting}
      >
        Refresh snapshot
      </button>
    );
  if (gameName) {
    // Nothing worth a strip: the service cards below already say what is on offer.
    if (
      snapshot &&
      ready &&
      !message &&
      offersOf(snapshot) == null &&
      !snapshot.support_24_7
    )
      return null;
    return (
      <section
        className="snapshot-game"
        aria-labelledby="game-snapshot-title"
        aria-busy={loading}
      >
        <h2 id="game-snapshot-title">{gameName} at a glance</h2>
        {message ? (
          <div className="snapshot-message">
            <p role="status">{message}</p>
            {refresh}
          </div>
        ) : (
          snapshot && <Figures snapshot={snapshot} />
        )}
      </section>
    );
  }
  const offers = snapshot && offersOf(snapshot);
  // A numbers panel with no numbers is empty; published activity keeps it.
  if (
    snapshot &&
    ready &&
    !message &&
    offers == null &&
    !snapshot.support_24_7 &&
    !activity
  )
    return null;
  return (
    <section
      className="catalog-snapshot home-content-width"
      aria-labelledby="catalog-snapshot-title"
      aria-busy={loading}
    >
      <header className="snapshot-head">
        <p className="snapshot-kicker">
          <Ornament /> Across PLAYORA
        </p>
        <h2 id="catalog-snapshot-title">
          PLAYORA <em>in numbers.</em>
        </h2>
      </header>
      <div className="snapshot-band">
        <img
          className="snapshot-art"
          src={rainMedium}
          srcSet={`${rainSmall} 480w, ${rainMedium} 800w, ${rainLarge} 1200w`}
          sizes="(max-width: 1264px) calc(100vw - 32px), 1232px"
          alt=""
          loading="lazy"
          decoding="async"
          width={1200}
          height={675}
        />
        <div className="snapshot-band-body">
          {message ? (
            <div className="snapshot-message">
              <p role="status">{message}</p>
              {refresh}
            </div>
          ) : (
            snapshot && (
              <>
                {offers == null && (
                  <h3 className="snapshot-fallback">Explore the catalog</h3>
                )}
                <Figures snapshot={snapshot} />
              </>
            )
          )}
          {!message && (
            <Link className="snapshot-cta" to="/games">
              Explore games <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
      {activity && !pending && !failed && !activityStale && (
        <CustomerActivity activity={activity} />
      )}
      {activityStale && !pending && !failed && (
        <p className="snapshot-message" role="status">
          Customer activity needs an update.
        </p>
      )}
      {!message && refresh}
      <div className="snapshot-end" aria-hidden="true">
        <Ornament />
      </div>
    </section>
  );
}
