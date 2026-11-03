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

const serviceLabels = {
  boost: "Boosting",
  accounts: "accounts",
  shop: "in-game shopping",
  news: "news & guides",
} as const;
const list = new Intl.ListFormat("en", { style: "long", type: "conjunction" });
const fullDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
});
const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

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

function SnapshotDate({
  value,
  compact = false,
}: {
  value: string;
  compact?: boolean;
}) {
  const at = Date.parse(value);
  return Number.isFinite(at) ? (
    <time dateTime={value}>{(compact ? shortDate : fullDate).format(at)}</time>
  ) : null;
}

function GameFigures({ snapshot }: { snapshot: CatalogFigures }) {
  return (
    <dl className="snapshot-game-values">
      {snapshot.offer_floor != null && (
        <div>
          <dt>Offers to explore</dt>
          <dd>
            <Threshold value={snapshot.offer_floor} />
          </dd>
        </div>
      )}
      {snapshot.region_floor != null && (
        <div>
          <dt>Shop regions</dt>
          <dd>
            <Threshold value={snapshot.region_floor} />
          </dd>
        </div>
      )}
      <div>
        <dt>Service types</dt>
        <dd>{snapshot.services.length}</dd>
      </div>
    </dl>
  );
}

function CatalogFeature({ snapshot }: { snapshot: CatalogFigures }) {
  return (
    <div className="snapshot-feature">
      <img
        className="snapshot-art"
        src={rainMedium}
        srcSet={`${rainSmall} 480w, ${rainMedium} 800w, ${rainLarge} 1200w`}
        sizes="(max-width: 620px) calc(100vw - 32px), (max-width: 700px) calc(100vw - 64px), (max-width: 1264px) calc(58vw - 37px), 696px"
        alt=""
        loading="lazy"
        decoding="async"
        width={1200}
        height={675}
      />
      <div className="snapshot-field">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="m16.5 7.5-3 6-6 3 3-6z" />
        </svg>
        The catalog
      </div>
      <div className="snapshot-lead">
        {snapshot.offer_floor != null && (
          <strong className="snapshot-lead-number">
            <Threshold value={snapshot.offer_floor} />
          </strong>
        )}
        <h3>
          {snapshot.offer_floor != null
            ? "Offers to explore"
            : "Explore the catalog"}
        </h3>
        <p>
          {snapshot.offer_floor != null
            ? "Published listings across the PLAYORA catalog."
            : "Find the available services for your game."}
        </p>
        <Link to="/games">
          Explore games <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}

function PlatformFacts({ snapshot }: { snapshot: CatalogFigures }) {
  const services = list.format(
    snapshot.services.map((service) => {
      // eslint-disable-next-line security/detect-object-injection -- Validated service keys index the closed label map.
      return serviceLabels[service];
    }),
  );
  const regions = list.format(snapshot.region_examples);
  return (
    <div className="snapshot-book">
      <h3 className="snapshot-category">Around the platform</h3>
      <dl className="snapshot-facts">
        {snapshot.region_floor != null && (
          <div>
            <dt>Shop regions</dt>
            <dd className="snapshot-value">
              <Threshold value={snapshot.region_floor} />
            </dd>
            <dd className="snapshot-caption">
              {regions
                ? `Browse regional selections such as ${regions}. Global listings are separate.`
                : "Regional selections, excluding Global listings."}
            </dd>
          </div>
        )}
        <div>
          <dt>Game service types</dt>
          <dd className="snapshot-value">{snapshot.services.length}</dd>
          <dd className="snapshot-caption">
            {services.charAt(0).toUpperCase() + services.slice(1)}.
          </dd>
        </div>
        {snapshot.support_24_7 && (
          <div>
            <dt>Support hours</dt>
            <dd className="snapshot-value">
              <span aria-hidden="true">24/7</span>
              <span className="sr-only">24 hours a day, seven days a week</span>
            </dd>
            <dd className="snapshot-caption">
              Get help with your order or account any day of the week.
            </dd>
          </div>
        )}
      </dl>
    </div>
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
    return (
      <section
        className="snapshot-game"
        aria-labelledby="game-snapshot-title"
        aria-busy={loading}
      >
        <header>
          <p className="snapshot-kicker">Game snapshot</p>
          <h2 id="game-snapshot-title">{gameName} at a glance</h2>
          {ready && (
            <p className="snapshot-game-date">
              Current catalog · <SnapshotDate value={snapshot.as_of} compact />
            </p>
          )}
        </header>
        {message ? (
          <div className="snapshot-message">
            <p role="status">{message}</p>
            {refresh}
          </div>
        ) : (
          snapshot && <GameFigures snapshot={snapshot} />
        )}
      </section>
    );
  }
  return (
    <section
      className="catalog-snapshot home-content-width"
      aria-labelledby="catalog-snapshot-title"
      aria-busy={loading}
    >
      <header className="snapshot-head">
        <div>
          <p className="snapshot-kicker">
            <Ornament /> Across PLAYORA
          </p>
          <h2 id="catalog-snapshot-title">
            PLAYORA <em>in numbers.</em>
          </h2>
        </div>
        {ready && (
          <p className="snapshot-edition">
            Catalog snapshot <SnapshotDate value={snapshot.as_of} />
          </p>
        )}
      </header>
      {message ? (
        <div className="snapshot-message">
          <p role="status">{message}</p>
        </div>
      ) : (
        snapshot && (
          <div className="snapshot-spread">
            <CatalogFeature snapshot={snapshot} />
            <PlatformFacts snapshot={snapshot} />
          </div>
        )
      )}
      {activity && !pending && !failed && !activityStale && (
        <CustomerActivity activity={activity} />
      )}
      {activityStale && !pending && !failed && (
        <p className="snapshot-message" role="status">
          Customer activity needs an update.
        </p>
      )}
      {refresh}
      <div className="snapshot-end" aria-hidden="true">
        <Ornament />
      </div>
    </section>
  );
}
