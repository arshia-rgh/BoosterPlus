import { useI18n } from "../i18n/provider";
import {
  Link,
  isRouteErrorResponse,
  useParams,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from "../portal-router";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { NewsFilters } from "./public";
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
  const back = (
    <Link
      className="btn"
      data-variant={missing ? "primary" : "quiet"}
      to={`/games/${encodeURIComponent(slug)}/news${query.size ? `?${query.toString()}` : ""}`}
      preventScrollReset
    >
      {t("error.backToNewsGuides", { defaultValue: "Back to news & guides" })}
    </Link>
  );
  if (missing)
    return (
      <section className={article ? "wrap news-failed" : "news-failed"}>
        <meta name="robots" content="noindex,nofollow" />
        <Title className={article ? "game-h1" : "game-h2"}>
          {t("news:copy.thisArticleIsUnavailable", {
            defaultValue: "This article is unavailable",
          })}
        </Title>
        <p>
          {t(
            "news:copy.itMayNoLongerBePublishedYourGameAndNewsFiltersArePreserved",
            {
              defaultValue:
                "It may have been taken down. Your game and news filters are kept.",
            },
          )}
        </p>
        {back}
      </section>
    );
  return (
    <div className={article ? "wrap news-failed" : "news-index"}>
      <meta name="robots" content="noindex,nofollow" />
      {!article && <NewsFilters />}
      <Note
        tone="danger"
        title={
          <Title>
            {t("news:copy.newsCouldNotBeLoaded", {
              defaultValue: "News could not be loaded",
            })}
          </Title>
        }
        action={
          <Button
            variant="secondary"
            className="btn"
            data-size="sm"
            busy={revalidator.state !== "idle"}
            busyLabel={t("news:copy.checkingNews", {
              defaultValue: "Checking news…",
            })}
            onClick={() => {
              void revalidator.revalidate();
            }}
          >
            {t("public.tryAgain", { defaultValue: "Try again" })}
          </Button>
        }
      >
        {t(
          "news:copy.yourReadingContextIsPreservedRetryWhenTheConnectionIsAvailable",
          {
            defaultValue:
              "Your place is kept. Try again when you’re back online.",
          },
        )}
      </Note>
      {article && back}
    </div>
  );
}
