import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { ReviewStars } from "./stars";
import {
  Link,
  useLoaderData,
  useNavigation,
  useSearchParams,
} from "../portal-router";
import { ratingFilters, reviewAnswer, type Feed } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { Chip } from "../ui/primitives/surfaces";
import { PanelState } from "../ui/feedback";
import { Icon } from "../ui/icon";
import "./public.css";

type Item = Feed["items"][number];

const statusNote: Partial<Record<Item["purchase_status"], string>> = {
  purchase_status_updated:
    "The purchase status changed after this review was written. The review stays visible.",
  fulfillment_status_updated:
    "The fulfillment status changed after completion. The review stays visible.",
  refund_recorded:
    "A refund was recorded for this purchase. The review stays visible.",
  dispute_in_progress:
    "A service case is open for this purchase. The review stays visible.",
};

/** What sort of purchase the review is about; the server never names the item. */
function Purchase({ item, t }: { item: Item; t: Translator }) {
  if (item.purchase_kind === "account")
    return t("public.accountPurchase", { defaultValue: "Account purchase" });
  if (item.purchase_name === "Diamonds")
    return t("public.diamondsPurchase", { defaultValue: "Diamonds top-up" });
  if (item.purchase_name === "Passes")
    return t("public.passPurchase", { defaultValue: "Pass purchase" });
  if (item.purchase_name === "Bundles")
    return t("public.bundlePurchase", { defaultValue: "Bundle purchase" });
  return <OwnedTerm value={item.purchase_name} />;
}

function ReviewCard({ item }: { item: Item }) {
  const { t, locale, formatDate } = useI18n("reviews");
  return (
    <article className="ui-card review-card" id={`review-${item.id}`}>
      <p className="review-card-head">
        <ReviewStars rating={item.rating} />
        <time dateTime={item.published_at}>
          {formatDate(item.published_at)}
        </time>
      </p>
      <p className="review-quote preserve-lines" dir="auto">
        {item.body}
      </p>
      {item.feedback.length > 0 && (
        <dl className="review-feedback">
          {item.feedback.map((field, index) => (
            <div key={index}>
              <dt dir="auto">{field.label}</dt>
              <dd dir="auto">{reviewAnswer(field.value, t, locale)}</dd>
            </div>
          ))}
        </dl>
      )}
      {statusNote[item.purchase_status] && (
        <p className="review-status">
          {t(`purchaseStatus.${item.purchase_status}`, {
            defaultValue: statusNote[item.purchase_status],
          })}
        </p>
      )}
      <p className="review-meta">
        <span>
          {t("public.verifiedBuyer", { defaultValue: "Verified buyer" })}
        </span>
        {(item.purchase_kind === "account" || item.purchase_name) && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              <Purchase item={item} t={t} />
            </span>
          </>
        )}
      </p>
      {item.response && (
        <div className="ui-panel review-response">
          <strong>
            {t("public.pLAYORAResponse", { defaultValue: "PLAYORA response" })}
          </strong>
          <p className="preserve-lines" dir="auto">
            {item.response}
          </p>
        </div>
      )}
    </article>
  );
}

function Summary({ feed }: { feed: Feed }) {
  const { t, formatNumber } = useI18n("reviews");
  const count = (rating: number) =>
    feed.histogram.find((bucket) => bucket.rating === rating)?.count ?? 0;
  return (
    <>
      <h2>{t("public.ratingSummary", { defaultValue: "Rating summary" })}</h2>
      <p className="reviews-average">
        <span className="reviews-average-number">
          {formatNumber(feed.rating_sum / feed.count, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}
        </span>{" "}
        <span>
          {t("public.outOfFive", {
            count: feed.count,
            countLabel: formatNumber(feed.count),
            defaultValue_one: "out of 5 · {{countLabel}} review",
            defaultValue_other: "out of 5 · {{countLabel}} reviews",
          })}
        </span>
      </p>
      <ul
        className="reviews-histogram"
        aria-label={t("public.reviewsByRating", {
          defaultValue: "Reviews by rating",
        })}
      >
        {[5, 4, 3, 2, 1].map((rating) => (
          <li key={rating}>
            <span className="reviews-histogram-label">
              {t("public.stars", {
                count: rating,
                defaultValue_one: "{{count, number}} star",
                defaultValue_other: "{{count, number}} stars",
              })}
            </span>
            <progress
              aria-label={t("public.ratingReviews", {
                defaultValue: "{{rating}} star reviews",
                rating: formatNumber(rating),
              })}
              value={count(rating)}
              max={feed.count}
            />
            <span className="reviews-histogram-value">
              {formatNumber(count(rating))}
            </span>
          </li>
        ))}
      </ul>
      <hr />
    </>
  );
}

/**
 * A game's published reviews (canvas board GameReviews, card #572): the
 * rating summary beside the filtered list. The game shell supplies the band
 * with the h1.
 */
export default function PublicReviews() {
  const { t, formatNumber } = useI18n("reviews");
  const feed = useLoaderData<Feed>();
  const [params, setParams] = useSearchParams();
  const pending = useNavigation().state === "loading";
  const rating = params.get("rating") ?? "";
  const narrowed = params.has("service") || params.has("package");
  const page = (after: string) => {
    const next = new URLSearchParams(params);
    if (after) next.set("after", after);
    else next.delete("after");
    return `?${next.toString()}`;
  };
  const everything = `/games/${feed.game.slug}/reviews`;
  const chip = (value: (typeof ratingFilters)[number] | "") => {
    if (!value) return t("public.allRatings", { defaultValue: "All" });
    if (value === "1-2")
      return t("public.oneToTwoStars", {
        defaultValue: "{{from}}–{{to}} stars",
        from: formatNumber(1),
        to: formatNumber(2),
      });
    return t("public.stars", {
      count: Number(value),
      defaultValue_one: "{{count, number}} star",
      defaultValue_other: "{{count, number}} stars",
    });
  };
  const policy = feed.game.configuration.review_policy;
  // Without a rating summary above it, this is the card's first heading.
  const How = feed.count > 0 ? "h3" : "h2";
  return (
    <section
      className="reviews-page"
      aria-label={t("public.customerReviews", {
        defaultValue: "Customer reviews",
      })}
    >
      <aside className="ui-card reviews-summary">
        {feed.count > 0 && <Summary feed={feed} />}
        <How className="reviews-how-title">
          {t("public.howReviewsArePublished", {
            defaultValue: "How reviews are published",
          })}
        </How>
        <p className="reviews-how">
          {t("public.onlyBuyersCanReview", {
            defaultValue:
              "Only buyers of completed, paid orders can review. Staff check each review against the policy before it is published.",
          })}
        </p>
        {policy && (
          <Disclosure
            className="reviews-policy"
            summary={t("public.readTheFullPolicy", {
              defaultValue: "Read the full policy",
            })}
          >
            <p className="preserve-lines" dir="auto">
              <OwnedTerm value={policy.content} />
            </p>
          </Disclosure>
        )}
      </aside>
      <div className="reviews-main" aria-busy={pending || undefined}>
        {narrowed && (
          <Link className="ui-link" preventScrollReset to={everything}>
            {t("public.showAllReviewsForThisGame", {
              defaultValue: "Show all reviews for this game",
            })}
          </Link>
        )}
        {feed.count > 0 && (
          <div
            className="reviews-filters"
            role="group"
            aria-label={t("public.filterByRating", {
              defaultValue: "Filter by rating",
            })}
          >
            {(["", ...ratingFilters] as const).map((value) => (
              <Chip
                key={value}
                pressed={rating === value}
                onClick={() => {
                  setParams(
                    (previous) => {
                      const next = new URLSearchParams(previous);
                      next.delete("after");
                      if (value) next.set("rating", value);
                      else next.delete("rating");
                      return next;
                    },
                    { preventScrollReset: true },
                  );
                }}
              >
                {chip(value)}
              </Chip>
            ))}
          </div>
        )}
        {feed.items.map((item) => (
          <ReviewCard key={item.id} item={item} />
        ))}
        {feed.items.length === 0 &&
          (feed.count > 0 ? (
            <PanelState
              kind="empty"
              icon="star"
              title={
                params.has("after")
                  ? t("pages.noMoreReviews", {
                      defaultValue: "No more reviews",
                    })
                  : t("public.noReviewsWithThisRating", {
                      defaultValue: "No reviews with this rating",
                    })
              }
              description={
                params.has("after")
                  ? t("pages.thisPageIsPastTheLastReviewIn", {
                      defaultValue:
                        "This page is past the last review in this view.",
                    })
                  : t("public.chooseAnotherRating", {
                      defaultValue:
                        "Choose another rating or show all reviews.",
                    })
              }
            >
              <Link
                className="btn"
                data-variant="secondary"
                preventScrollReset
                to={everything}
              >
                {t("public.showAllReviews", {
                  defaultValue: "Show all reviews",
                })}
              </Link>
            </PanelState>
          ) : (
            <PanelState
              kind="empty"
              icon="star"
              title={t("public.noReviewsYet", {
                defaultValue: "No reviews yet",
              })}
              description={t("public.reviewsAppearHere", {
                defaultValue:
                  "Reviews appear here after a buyer’s completed, paid order.",
              })}
            />
          ))}
        {(feed.next || params.has("after")) && (
          <nav
            className="reviews-pages"
            aria-label={t("public.moreReviews", {
              defaultValue: "More reviews",
            })}
          >
            {params.has("after") ? (
              <Link className="btn" data-variant="quiet" to={page("")}>
                <Icon name="arrow-left" size="sm" directional />
                {t("public.newestReviews", { defaultValue: "Newest reviews" })}
              </Link>
            ) : (
              <span />
            )}
            {feed.next && (
              <Link
                className="btn"
                data-variant="secondary"
                rel="next"
                to={page(feed.next)}
              >
                {t("public.olderReviews", { defaultValue: "Older reviews" })}
                <Icon name="arrow-right" size="sm" directional />
              </Link>
            )}
          </nav>
        )}
      </div>
    </section>
  );
}
