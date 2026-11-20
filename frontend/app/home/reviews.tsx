import { useI18n } from "../i18n/provider";
import { ReviewStars } from "../reviews/stars";
import { Link } from "../portal-router";
import { z } from "../validation";
import { publicReviewSchema } from "../reviews/model";
import { useResource } from "../orders/resource";
import { Icon } from "../ui/icon";

const showcaseSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string(),
        game: z.string(),
        review: publicReviewSchema,
      }),
    )
    .max(8),
});

/**
 * Three static reviews (04 §2.6). No carousel. Hidden entirely while fewer
 * than three are published, while loading and on failure.
 */
export function HomeReviews({ gameSlug }: { gameSlug: string | null }) {
  const { t, formatDate } = useI18n("home");
  const resource = useResource("/public/reviews", showcaseSchema);
  const items = resource.data?.items ?? [];
  if (items.length < 3) return null;
  const slug = gameSlug ?? items[0]?.slug;
  return (
    <section className="home-section" aria-labelledby="home-reviews">
      <div className="wrap">
        <div className="home-section-head">
          <h2 id="home-reviews">
            {t("reviews.whatBuyersSay", { defaultValue: "What buyers say" })}
          </h2>
          {slug && (
            <Link className="standalone-link" to={`/games/${slug}/reviews`}>
              {t("reviews.allReviews", { defaultValue: "All reviews" })}
              <Icon name="arrow-right" directional size="sm" />
            </Link>
          )}
        </div>
        <ul className="home-review-grid">
          {items.slice(0, 3).map((item) => (
            <li key={item.review.id}>
              <article className="review-card">
                <ReviewStars rating={item.review.rating} />
                <blockquote dir="auto">{item.review.body}</blockquote>
                <p className="review-meta">
                  {item.review.purchase_status === "verified_purchase" && (
                    <span>
                      {t("reviews.verifiedBuyer", {
                        defaultValue: "Verified buyer ·",
                      })}{" "}
                    </span>
                  )}
                  <span>{item.game} · </span>
                  <time dateTime={item.review.published_at}>
                    {formatDate(item.review.published_at)}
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
