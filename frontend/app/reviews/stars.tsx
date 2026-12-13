import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import "./stars.css";

/**
 * A review's rating (DESIGN §6.7 ReviewCard): five stars from the sprite, filled up
 * to the rating and regular after it, beside the words "4 out of 5". The
 * words carry the rating, so the stars are decorative.
 */
export function ReviewStars({ rating }: { rating: number }) {
  const { t, formatNumber } = useI18n("reviews");
  const value = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <p className="review-stars">
      <span className="review-stars-icons" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <Icon
            key={index}
            name={index < value ? "star-fill" : "star"}
            size="sm"
            className={index < value ? "review-star-on" : "review-star-off"}
          />
        ))}
      </span>
      <span>
        {t("stars.rating", {
          defaultValue: "{{rating}} out of 5",
          rating: formatNumber(value),
        })}
      </span>
    </p>
  );
}
