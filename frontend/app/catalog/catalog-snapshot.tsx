import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { Icon } from "../ui/icon";
import { Link } from "../portal-router";
import { countOf, type LiveFigures } from "./live-figures";
import rainSmall from "./artwork/moonlit-rain-480.webp";
import rainMedium from "./artwork/moonlit-rain-800.webp";
import rainLarge from "./artwork/moonlit-rain-1200.webp";
import "./catalog-snapshot.css";

function Threshold({ value }: { value: number }) {
  const { t, formatNumber } = useI18n("catalog");
  const number = formatNumber(value);
  return (
    <>
      <span className="sr-only">
        {t("catalogSnapshot.atLeast", {
          defaultValue: "At least {{amount}}",
          amount: number,
        })}
      </span>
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
  const { t } = useI18n("catalog");
  const products = countOf(figures.offer_floor);
  if (products == null && !figures.support_24_7) return null;
  return (
    <dl className="snapshot-figures">
      {products != null && (
        <div>
          <dt>{t("catalogSnapshot.products", { defaultValue: "Products" })}</dt>
          <dd>
            <Threshold value={products} />
          </dd>
        </div>
      )}
      {figures.support_24_7 && (
        <div>
          <dt>{t("catalogSnapshot.support", { defaultValue: "Support" })}</dt>
          <dd>
            <span aria-hidden="true">24/7</span>
            <span className="sr-only">
              {t("catalogSnapshot.24HoursADaySevenDaysA", {
                defaultValue: "24 hours a day, seven days a week",
              })}
            </span>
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
  const { t, i18n, formatNumber } = useI18n("catalog");
  const products = countOf(figures?.offer_floor);
  const support = figures?.support_24_7 ?? false;
  return (
    <p className="hero-figures">
      {(products != null || support) && (
        <span className="hero-figures-list">
          {products != null && (
            <span>
              <span className="sr-only">
                {t("catalogSnapshot.atLeastProducts", {
                  defaultValue: "At least {{amount}} products",
                  amount: formatNumber(products),
                })}
              </span>
              <span aria-hidden="true">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="catalogSnapshot.productsFloor"
                  defaults="<amount>{{amount}}+</amount> products"
                  values={{ amount: formatNumber(products) }}
                  components={{ amount: <b /> }}
                />
              </span>
            </span>
          )}
          {support && (
            <span>
              <span className="sr-only">
                {t("catalogSnapshot.support24HoursADaySevenDays", {
                  defaultValue: "Support 24 hours a day, seven days a week",
                })}
              </span>
              <span aria-hidden="true">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="catalogSnapshot.supportAlways"
                  defaults="<hours>24/7</hours> support"
                  components={{ hours: <b dir="ltr" /> }}
                />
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
  const { t, formatNumber } = useI18n("catalog");
  return (
    <div className="snapshot-activity">
      <div>
        <h3>
          {t("catalogSnapshot.customerActivity", {
            defaultValue: "Customer activity",
          })}
        </h3>
        <p>
          {t("catalogSnapshot.activityWindow", {
            defaultValue: "Across PLAYORA · Last {{amount}} days",
            defaultValue_one: "Across PLAYORA · Last {{amount}} day",
            count: activity.window_days,
            amount: formatNumber(activity.window_days),
          })}
        </p>
      </div>
      <dl>
        {activity.orders_floor != null && (
          <div>
            <dt>
              {t("catalogSnapshot.ordersCompleted", {
                defaultValue: "Orders completed",
              })}
            </dt>
            <dd>
              <Threshold value={activity.orders_floor} />
            </dd>
          </div>
        )}
        {activity.customers_floor != null && (
          <div>
            <dt>
              {t("catalogSnapshot.customersServed", {
                defaultValue: "Customers served",
              })}
            </dt>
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
  const { t, i18n } = useI18n("catalog");
  const activity = figures.activity;
  if (!activity) return null;
  return (
    <section
      className="catalog-snapshot home-content-width"
      aria-labelledby="catalog-snapshot-title"
    >
      <header className="snapshot-head">
        <p className="snapshot-kicker">
          <Ornament />{" "}
          {t("catalogSnapshot.acrossPlayora", {
            defaultValue: "Across PLAYORA",
          })}
        </p>
        <h2 id="catalog-snapshot-title">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="catalogSnapshot.playoraInNumbers"
            defaults="PLAYORA <em>in numbers.</em>"
            components={{ em: <em /> }}
          />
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
            {t("catalogSnapshot.exploreGames", {
              defaultValue: "Explore games",
            })}{" "}
            <Icon name="arrow-right" directional />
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
