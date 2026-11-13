import { ReviewStars } from "./stars";
import { Link, useLoaderData, useSearchParams } from "../portal-router";
import type { Feed } from "./model";
import { answerText } from "../catalog/model";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon } from "../ui/icon";
import { formatDate } from "../ui/format";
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
function average(feed: Feed) {
  return (feed.rating_sum / feed.count).toFixed(1);
}

/**
 * Reviews (04 §8.3, DESIGN §6.7 ReviewCard). The game shell supplies the h1
 * ("Mobile Legends reviews"); this page adds the summary, a five-row bar
 * list with text values, then one card per review with no heading.
 */
export default function PublicReviews() {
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
    <section className="reviews-page" aria-label="Customer reviews">
      <p className="reviews-intro">
        Written by customers after a completed, paid purchase. PLAYORA moderates
        what is published and may reply.
      </p>
      {feed.game.paused && (
        <p className="reviews-notice" role="status">
          Sales are paused. Published reviews stay available.
        </p>
      )}
      {feed.count > 0 ? (
        <section className="reviews-summary" aria-label="Rating summary">
          <p className="reviews-average">
            <span className="reviews-average-number">{average(feed)}</span>
            <Icon name="star" size="lg" />
            <span>out of 5</span>
          </p>
          <p className="reviews-count">
            {feed.count} published {feed.count === 1 ? "review" : "reviews"}
          </p>
          <ul className="reviews-histogram" aria-label="Reviews by rating">
            {histogram.map((bucket) => (
              <li key={bucket.rating}>
                <span className="reviews-histogram-label">
                  {bucket.rating} {bucket.rating === 1 ? "star" : "stars"}
                </span>
                <progress
                  aria-label={`${String(bucket.rating)} star reviews`}
                  value={bucket.count}
                  max={feed.count}
                />
                <span className="reviews-histogram-value">{bucket.count}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="reviews-empty">No reviews yet</p>
      )}
      {(params.has("service") || params.has("package")) && (
        <p>
          <Link
            className="reviews-link"
            preventScrollReset
            to={`/games/${feed.game.slug}/reviews`}
          >
            Show all reviews for this game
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
              <p className="review-quote preserve-lines">{item.body}</p>
              {item.feedback.length > 0 && (
                <dl className="review-feedback">
                  {item.feedback.map((field, index) => (
                    <div key={index}>
                      <dt>{field.label}</dt>
                      <dd>{answerText(field.value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {statusNote[item.purchase_status] && (
                <p className="review-status">
                  {statusNote[item.purchase_status]}
                </p>
              )}
              <p className="review-meta">
                <span>
                  <Icon name="check-circle" size="sm" />
                  Verified buyer
                </span>
                <time dateTime={item.published_at}>
                  {formatDate(item.published_at)}
                </time>
              </p>
              {item.response && (
                <Disclosure
                  className="review-disclosure"
                  summary="PLAYORA response"
                >
                  <p className="preserve-lines">{item.response}</p>
                </Disclosure>
              )}
              <Disclosure
                className="review-disclosure"
                summary="Publication policy for this review"
              >
                <p className="preserve-lines">{item.policy_content}</p>
              </Disclosure>
            </article>
          ))}
        </div>
      )}
      {(feed.next || params.has("after")) && (
        <nav className="reviews-pages" aria-label="More reviews">
          {feed.next && (
            <Link
              preventScrollReset
              className="btn"
              data-variant="secondary"
              to={`?${next.toString()}`}
            >
              Older reviews
            </Link>
          )}
          {params.has("after") && (
            <Link
              preventScrollReset
              className="reviews-link"
              to={`?${first.toString()}`}
            >
              Newest reviews
            </Link>
          )}
        </nav>
      )}
      {feed.game.configuration.review_policy && (
        <Disclosure
          className="review-disclosure reviews-policy"
          summary="How reviews are published"
        >
          <p className="preserve-lines">
            {feed.game.configuration.review_policy.content}
          </p>
        </Disclosure>
      )}
    </section>
  );
}
