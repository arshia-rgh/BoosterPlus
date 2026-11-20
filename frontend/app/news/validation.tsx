import { fieldIssueMessage } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  type Location,
} from "../portal-router";
import { focusValidationTarget, type FieldIssue } from "../ui/form-validation";
export function ArticleIssues({
  issues,
  attempt = 0,
}: {
  issues: readonly FieldIssue[];
  attempt?: number;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const location: Location<unknown> = useLocation(),
    summary = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const attempted = useRef<number | null>(null);
  useEffect(() => {
    if (attempted.current === attempt) return;
    const first = issues[0];
    if (!first) return;
    attempted.current = attempt;
    const query = new URLSearchParams(location.search);
    query.set("section", first.path === "at" ? "publication" : "editor");
    query.set("field", first.path);
    void navigate(
      { pathname: location.pathname, search: query.toString() },
      { replace: true, preventScrollReset: true, state: location.state },
    );
    summary.current?.focus({ preventScroll: true });
  }, [
    attempt,
    issues,
    location.pathname,
    location.search,
    location.state,
    navigate,
  ]);
  useEffect(() => {
    const field = new URLSearchParams(location.search).get("field");
    if (
      !field ||
      field.length > 100 ||
      field.split(".").some((part) => !/^[_a-z0-9]+$/.test(part))
    )
      return;
    const frame = requestAnimationFrame(() => {
      focusValidationTarget(
        document.querySelector<HTMLElement>(
          `[name="${field}"], [data-news-field="${field}"]`,
        ),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [location.search, attempt]);
  if (!issues.length) return null;
  return (
    <section role="alert" tabIndex={-1} ref={summary}>
      <h3>
        {t("validation.checkTheseArticleDetails", {
          defaultValue: "Check these article details",
        })}
      </h3>
      <ul>
        {issues.map((issue, index) => {
          const q = new URLSearchParams(location.search);
          q.set("section", issue.path === "at" ? "publication" : "editor");
          q.set("field", issue.path);
          const labels: Record<string, string> = {
            title: t("news:copy.title", { defaultValue: "Title" }),
            slug: t("news:copy.articleURLSlug", {
              defaultValue: "Article URL slug",
            }),
            summary: t("news:copy.summary", { defaultValue: "Summary" }),
            author: t("news:copy.authorAttribution", {
              defaultValue: "Author attribution",
            }),
            source: t("news:copy.sourcesAndRights", {
              defaultValue: "Sources and rights",
            }),
            source_url: t("news:copy.sourceURL", {
              defaultValue: "Source URL",
            }),
            asset: t("news:copy.coverImage", { defaultValue: "Cover image" }),
            asset_alt: t("news:copy.coverImageDescription", {
              defaultValue: "Cover image description",
            }),
            asset_source: t("news:copy.coverImageAttributionRights", {
              defaultValue: "Cover image attribution / rights",
            }),
            reviewed: t("news:copy.accuracyAndRightsReview", {
              defaultValue: "Accuracy and rights review",
            }),
          };
          const label = issue.path.startsWith("blocks.")
            ? t("news:messages.bodyBlock", {
                defaultValue: "Body block {{number}}",
                number: formatNumber(Number(issue.path.split(".")[1]) + 1),
              })
            : (labels[issue.path] ??
              t("news:messages.articleDetails", {
                defaultValue: "Article details",
              }));
          return (
            <li key={index}>
              <Link
                to={{ pathname: location.pathname, search: q.toString() }}
                state={location.state}
              >
                {label}: {fieldIssueMessage(issue.message, t, locale)}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
