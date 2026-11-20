import { useI18n } from "../i18n/provider";
import {
  Link,
  isRouteErrorResponse,
  useParams,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from "../portal-router";
import "./news-public.css";
export function NewsError() {
  const { t } = useI18n("news");
  const error = useRouteError(),
    revalidator = useRevalidator(),
    { slug = "", article } = useParams();
  const Title = article ? "h1" : "h2";
  const [params] = useSearchParams();
  const query = new URLSearchParams();
  for (const k of ["q", "kind", "after"]) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="news-index">
      <meta name="robots" content="noindex,nofollow" />
      <Title>
        {missing
          ? t("news:copy.thisArticleIsUnavailable", {
              defaultValue: "This article is unavailable",
            })
          : t("news:copy.newsCouldNotBeLoaded", {
              defaultValue: "News could not be loaded",
            })}
      </Title>
      <p>
        {missing
          ? t(
              "news:copy.itMayNoLongerBePublishedYourGameAndNewsFiltersArePreserved",
              {
                defaultValue:
                  "It may no longer be published. Your game and news filters are preserved.",
              },
            )
          : t(
              "news:copy.yourReadingContextIsPreservedRetryWhenTheConnectionIsAvailable",
              {
                defaultValue:
                  "Your reading context is preserved. Retry when the connection is available.",
              },
            )}
      </p>
      <div className="news-more">
        <button
          className="btn"
          data-variant="primary"
          type="button"
          disabled={revalidator.state !== "idle"}
          onClick={() => {
            void revalidator.revalidate();
          }}
        >
          {revalidator.state === "idle"
            ? t("news:copy.retryNews", { defaultValue: "Retry news" })
            : t("news:copy.checkingNews", { defaultValue: "Checking news…" })}
        </button>
        <Link
          className="news-link"
          to={`/games/${encodeURIComponent(slug)}/news${query.size ? `?${query.toString()}` : ""}`}
          preventScrollReset
        >
          {t("error.backToNewsGuides", {
            defaultValue: "Back to news & guides",
          })}
        </Link>
      </div>
    </section>
  );
}
