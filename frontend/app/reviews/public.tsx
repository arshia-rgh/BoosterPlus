import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import { ReviewStars } from "./stars";
import { Link, useLoaderData, useSearchParams } from "../portal-router";
import type { Feed } from "./model";
import { answerText } from "../catalog/model";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon } from "../ui/icon";
import { Trans } from "react-i18next";
import "./public.css";

const statusNote: Partial<
  Record<Feed["items"][number]["purchase_status"], string>
> = {
  purchase_status_updated:
    "The purchase status changed after this review was written. The review stays visible.",
  fulfillment_status_updated:
    "The fulfillment status changed after completion. The review stays visible.",
  refund_recorded:
    "A refund was recorded for this purchase. The review stays visible.",
  dispute_in_progress:
    "A service case is open for this purchase. The review stays visible.",
};

/** "4.6" with one decimal; the visible words say "out of 5" (04 §8.3). */

/**
 * Reviews (04 §8.3, DESIGN §6.7 ReviewCard). The game shell supplies the h1
 * ("Mobile Legends reviews"); this page adds the summary, a five-row bar
 * list with text values, then one card per review with no heading.
 */
export default function PublicReviews() {
  const { t, i18n, locale, formatDate, formatNumber } = useI18n("reviews");
  const feed = useLoaderData<Feed>(),
    [params] = useSearchParams(),
    next = new URLSearchParams(params),
    first = new URLSearchParams(params);
  next.set("after", feed.next);
  first.delete("after");
  const histogram = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count:
      feed.histogram.find((bucket) => bucket.rating === rating)?.count ?? 0,
  }));
  return (
    <section
      className="reviews-page"
      aria-label={t("public.customerReviews", {
        defaultValue: "Customer reviews",
      })}
    >
      <p className="reviews-intro">
        {t("public.writtenByCustomersAfterACompletedPaid", {
          defaultValue:
            "Written by customers after a completed, paid purchase. PLAYORA moderates what is published and may reply.",
        })}
      </p>
      {feed.game.paused && (
        <p className="reviews-notice" role="status">
          {t("public.salesArePausedPublishedReviewsStayAvailable", {
            defaultValue: "Sales are paused. Published reviews stay available.",
          })}
        </p>
      )}
      {feed.count > 0 ? (
        <section
          className="reviews-summary"
          aria-label={t("public.ratingSummary", {
            defaultValue: "Rating summary",
          })}
        >
          <p className="reviews-average">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="public.average"
              defaults="<average/><star/><scale>out of 5</scale>"
              components={{
                average: (
                  <span className="reviews-average-number">
                    {formatNumber(feed.rating_sum / feed.count, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                ),
                star: <Icon name="star" size="lg" />,
                scale: <span />,
              }}
            />
          </p>
          <p className="reviews-count">
            {t("public.publishedCount", {
              count: feed.count,
              countLabel: formatNumber(feed.count),
              defaultValue_one: "{{countLabel}} published review",
              defaultValue_other: "{{countLabel}} published reviews",
            })}
          </p>
          <ul
            className="reviews-histogram"
            aria-label={t("public.reviewsByRating", {
              defaultValue: "Reviews by rating",
            })}
          >
            {histogram.map((bucket) => (
              <li key={bucket.rating}>
                <span className="reviews-histogram-label">
                  {t("public.stars", {
                    count: bucket.rating,
                    countLabel: formatNumber(bucket.rating),
                    defaultValue_one: "{{countLabel}} star",
                    defaultValue_other: "{{countLabel}} stars",
                  })}
                </span>
                <progress
                  aria-label={t("public.ratingReviews", {
                    defaultValue: "{{rating}} star reviews",
                    rating: formatNumber(bucket.rating),
                  })}
                  value={bucket.count}
                  max={feed.count}
                />
                <span className="reviews-histogram-value">
                  {formatNumber(bucket.count)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="reviews-empty">
          {t("public.noReviewsYet", { defaultValue: "No reviews yet" })}
        </p>
      )}
      {(params.has("service") || params.has("package")) && (
        <p>
          <Link
            className="reviews-link"
            preventScrollReset
            to={`/games/${feed.game.slug}/reviews`}
          >
            {t("public.showAllReviewsForThisGame", {
              defaultValue: "Show all reviews for this game",
            })}
          </Link>
        </p>
      )}
      {feed.items.length > 0 && (
        <div className="reviews-list">
          {feed.items.map((item) => (
            <article
              className="review-card"
              id={`review-${item.id}`}
              key={item.id}
            >
              <ReviewStars rating={item.rating} />
              <p className="review-quote preserve-lines" dir="auto">
                {item.body}
              </p>
              {item.feedback.length > 0 && (
                <dl className="review-feedback">
                  {item.feedback.map((field, index) => (
                    <div key={index}>
                      <dt>{field.label}</dt>
                      <dd>{answerText(field.value, t, locale)}</dd>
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
                  <Icon name="check-circle" size="sm" />
                  {t("public.verifiedBuyer", {
                    defaultValue: "Verified buyer",
                  })}
                </span>
                <time dateTime={item.published_at}>
                  {formatDate(item.published_at)}
                </time>
              </p>
              {item.response && (
                <Disclosure
                  className="review-disclosure"
                  summary={t("public.pLAYORAResponse", {
                    defaultValue: "PLAYORA response",
                  })}
                >
                  <p className="preserve-lines" dir="auto">
                    {item.response}
                  </p>
                </Disclosure>
              )}
              <Disclosure
                className="review-disclosure"
                summary={t("public.publicationPolicyForThisReview", {
                  defaultValue: "Publication policy for this review",
                })}
              >
                <p className="preserve-lines" dir="auto">
                  {item.policy_content}
                </p>
              </Disclosure>
            </article>
          ))}
        </div>
      )}
      {(feed.next || params.has("after")) && (
        <nav
          className="reviews-pages"
          aria-label={t("public.moreReviews", { defaultValue: "More reviews" })}
        >
          {feed.next && (
            <Link
              preventScrollReset
              className="btn"
              data-variant="secondary"
              to={`?${next.toString()}`}
            >
              {t("public.olderReviews", { defaultValue: "Older reviews" })}
            </Link>
          )}
          {params.has("after") && (
            <Link
              preventScrollReset
              className="reviews-link"
              to={`?${first.toString()}`}
            >
              {t("public.newestReviews", { defaultValue: "Newest reviews" })}
            </Link>
          )}
        </nav>
      )}
      {feed.game.configuration.review_policy && (
        <Disclosure
          className="review-disclosure reviews-policy"
          summary={t("public.howReviewsArePublished", {
            defaultValue: "How reviews are published",
          })}
        >
          <p className="preserve-lines" dir="auto">
            <OwnedTerm value={feed.game.configuration.review_policy.content} />
          </p>
        </Disclosure>
      )}
    </section>
  );
}
