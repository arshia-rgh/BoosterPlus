import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import "./stars.css";

/**
 * A review's rating (canvas review boards): one champagne star for each star
 * given. The words "4 out of 5" carry it to assistive technology.
 */
export function ReviewStars({
  rating,
  all = false,
}: {
  rating: number;
  /** Also draws the stars not given, muted (a buyer's own review). */
  all?: boolean;
}) {
  const { t, formatNumber } = useI18n("reviews");
  const value = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="review-stars">
      {Array.from({ length: value }, (_, index) => (
        <Icon key={index} name="star-fill" size="sm" />
      ))}
      {all && value < 5 && (
        <span className="review-stars-left">
          {Array.from({ length: 5 - value }, (_, index) => (
            <Icon key={index} name="star-fill" size="sm" />
          ))}
        </span>
      )}
      <span className="ui-visually-hidden">
        {t("stars.rating", {
          defaultValue: "{{rating}} out of 5",
          rating: formatNumber(value),
        })}
      </span>
    </span>
  );
}
