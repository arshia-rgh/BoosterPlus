import { Link } from "../portal-router";
import { countOf, type LiveFigures } from "./live-figures";
import rainSmall from "./artwork/moonlit-rain-480.webp";
import rainMedium from "./artwork/moonlit-rain-800.webp";
import rainLarge from "./artwork/moonlit-rain-1200.webp";
import "./catalog-snapshot.css";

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

/** Offers and support hours, as large figures on the artwork band. */
function Figures({ figures }: { figures: LiveFigures }) {
  const products = countOf(figures.offer_floor);
  if (products == null && !figures.support_24_7) return null;
  return (
    <dl className="snapshot-figures">
      {products != null && (
        <div>
          <dt>Products</dt>
          <dd>
            <Threshold value={products} />
          </dd>
        </div>
      )}
      {figures.support_24_7 && (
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

/**
 * The two provable facts as one quiet line in the homepage hero. The line
 * keeps its height while empty, so the hero never moves when figures arrive.
 */
export function HeroFigures({ figures }: { figures: LiveFigures | null }) {
  const products = countOf(figures?.offer_floor);
  const support = figures?.support_24_7 ?? false;
  return (
    <p className="hero-figures">
      {(products != null || support) && (
        <span className="hero-figures-list">
          {products != null && (
            <span>
              <span className="sr-only">
                At least {products.toLocaleString("en-US")} products
              </span>
              <span aria-hidden="true">
                <b>{products.toLocaleString("en-US")}+</b> products
              </span>
            </span>
          )}
          {support && (
            <span>
              <span className="sr-only">
                Support 24 hours a day, seven days a week
              </span>
              <span aria-hidden="true">
                <b>24/7</b> support
              </span>
            </span>
          )}
        </span>
      )}
    </p>
  );
}

function CustomerActivity({
  activity,
}: {
  activity: NonNullable<LiveFigures["activity"]>;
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

/**
 * The homepage numbers band. It appears only while customer activity is
 * published; with just offers and support hours the hero line is enough.
 */
export function CatalogSnapshot({ figures }: { figures: LiveFigures }) {
  const activity = figures.activity;
  if (!activity) return null;
  return (
    <section
      className="catalog-snapshot home-content-width"
      aria-labelledby="catalog-snapshot-title"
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
          <Figures figures={figures} />
          <Link className="snapshot-cta" to="/games">
            Explore games <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
      <CustomerActivity activity={activity} />
      <div className="snapshot-end" aria-hidden="true">
        <Ornament />
      </div>
    </section>
  );
}
