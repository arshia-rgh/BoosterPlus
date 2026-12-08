import { useI18n } from "../i18n/provider";
import { ReviewStars } from "../reviews/stars";
import { Link } from "../portal-router";
import { z } from "../validation";
import { publicReviewSchema } from "../reviews/model";
import { useResource } from "../orders/resource";
import { Icon } from "../ui/icon";

// The game's own feed; only its first page of reviews is read here.
const feedSchema = z.object({ items: z.array(publicReviewSchema) });

/**
 * Three static reviews of the selected game (04 §2.6; card #456). No
 * carousel. Hidden entirely while that game has fewer than three published,
 * while loading and on failure.
 */
export function HomeReviews({
  game,
}: {
  game: { slug: string; name: string };
}) {
  const { t, formatDate } = useI18n("home");
  const { slug } = game;
  const resource = useResource(
    `/public/reviews/${encodeURIComponent(slug)}`,
    feedSchema,
  );
  const items = resource.data?.items ?? [];
  if (items.length < 3) return null;
  return (
    <section className="home-section" aria-labelledby="home-reviews">
      <div className="wrap">
        <div className="home-section-head">
          <h2 id="home-reviews">
            {t("reviews.whatBuyersSay", { defaultValue: "What buyers say" })}
          </h2>
          <Link className="standalone-link" to={`/games/${slug}/reviews`}>
            {t("reviews.allReviews", { defaultValue: "All reviews" })}
            <Icon name="arrow-right" directional size="sm" />
          </Link>
        </div>
        <ul className="home-review-grid">
          {items.slice(0, 3).map((review) => (
            <li key={review.id}>
              <article className="review-card">
                <ReviewStars rating={review.rating} />
                <blockquote dir="auto">{review.body}</blockquote>
                <p className="review-meta">
                  {review.purchase_status === "verified_purchase" && (
                    <span>
                      {t("reviews.verifiedBuyer", {
                        defaultValue: "Verified buyer ·",
                      })}{" "}
                    </span>
                  )}
                  <span>{game.name} · </span>
                  <time dateTime={review.published_at}>
                    {formatDate(review.published_at)}
                  </time>
                </p>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
