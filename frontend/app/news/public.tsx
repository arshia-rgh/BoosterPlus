import { Icon } from "../ui/icon";
import { articleKinds } from "./labels";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { ListFilters } from "../ui/list-filters";
import {
  useFetcher,
  useRevalidator,
  useRouteLoaderData,
  Link,
  useLoaderData,
  useParams,
  useSearchParams,
} from "../portal-router";
import { DetailBreadcrumb } from "../catalog/detail-breadcrumb";
import type { Release } from "../catalog/model";
import { capabilitiesFor } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { articlePath } from "./model";
import { ArticleContent } from "./content";
import { hasCover, NewsCard } from "./news-card";
import { newsGridLayout } from "./grid-layout";
import type { loadArticle, loadNews } from "./loaders.server";
import "./news.css";
import "./news-public.css";

type NewsData = Awaited<ReturnType<typeof loadNews>>;
type Page = NewsData["page"];

function readingQuery(params: URLSearchParams) {
  const query = new URLSearchParams();
  for (const k of ["q", "kind", "after"]) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  return query;
}

export function NewsIndex() {
  const { t } = useI18n("news");
  const { page, slug } = useLoaderData<typeof loadNews>();
  const [params, setParams] = useSearchParams();
  return (
    <section className="news-index" aria-labelledby="news-articles-title">
      <ListFilters
        title={t("public.newsFilters", { defaultValue: "News filters" })}
        values={{ q: params.get("q") ?? "", kind: params.get("kind") ?? "" }}
        search={{
          key: "q",
          label: t("news:copy.searchNewsAndGuides", {
            defaultValue: "Search news and guides",
          }),
          submit: t("news:copy.searchArticles", {
            defaultValue: "Search articles",
          }),
        }}
        fields={[
          {
            key: "kind",
            label: t("news:copy.readingType", { defaultValue: "Reading type" }),
            options: [
              [
                "",
                t("news:copy.allArticles", { defaultValue: "All articles" }),
              ],
              ...articleKinds(t),
            ],
          },
        ]}
        apply={(values) => {
          setParams(
            {
              ...values,
              ...(params.has("lang") ? { lang: params.get("lang") ?? "" } : {}),
            },
            { preventScrollReset: true },
          );
        }}
      />
      <h2 id="news-articles-title" className="sr-only">
        {t("public.articles", { defaultValue: "Articles" })}
      </h2>
      {/* A new search or filter starts a fresh list (keyed on the query). */}
      <NewsResults
        key={readingQuery(params).toString()}
        page={page}
        slug={slug}
        params={params}
        clear={() => {
          setParams(
            params.has("lang") ? { lang: params.get("lang") ?? "" } : {},
          );
        }}
      />
    </section>
  );
}

/**
 * The list plus "Load more" (DESIGN §6.5): later pages are appended in place,
 * the scroll position is kept and focus moves to the first new article.
 * Without JavaScript the same control is a link to the next page.
 */
function NewsResults({
  page,
  slug,
  params,
  clear,
}: {
  page: Page;
  slug: string;
  params: URLSearchParams;
  clear: () => void;
}) {
  const { t, formatNumber } = useI18n("news");
  const fetcher = useFetcher<NewsData>();
  // Pages already appended; the page in flight shows from fetcher.data.
  const [appended, setAppended] = useState<Page[]>([]);
  const [focusFrom, setFocusFrom] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const latest = fetcher.data?.page;
  const pages = [
    page,
    ...appended,
    ...(latest && !appended.includes(latest) ? [latest] : []),
  ];
  // A cursor can overlap a page already shown when articles are published
  // between loads; each article appears once.
  const byId = new Map<string, Page["items"][number]>();
  for (const item of pages.flatMap((value) => value.items))
    if (!byId.has(item.id)) byId.set(item.id, item);
  const items = [...byId.values()];
  const next = pages.at(-1)?.next ?? "";
  const query = readingQuery(params);
  const explicitLocale = params.get("lang");
  if (explicitLocale) query.set("lang", explicitLocale);
  const linkQuery = new URLSearchParams(query);
  linkQuery.delete("after");
  const href = (articleSlug: string) =>
    `${articlePath(slug, articleSlug)}${query.size ? `?${query.toString()}` : ""}`;
  const nextQuery = new URLSearchParams(linkQuery);
  nextQuery.set("after", next);
  const loading = fetcher.state !== "idle";
  useEffect(() => {
    if (focusFrom === null || items.length <= focusFrom) return;
    const links = list.current?.querySelectorAll<HTMLAnchorElement>(
      ".news-card .immersive-link",
    );
    links?.item(focusFrom).focus();
  }, [focusFrom, items.length]);
  if (items.length === 0)
    return (
      <div className="news-empty">
        <p>
          {t("public.noArticlesMatchTryAnotherSearchOr", {
            defaultValue:
              "No articles match. Try another search or come back later.",
          })}
        </p>
        <button
          className="btn"
          data-variant="secondary"
          type="button"
          onClick={clear}
        >
          {t("public.clearNewsFilters", { defaultValue: "Clear news filters" })}
        </button>
      </div>
    );
  // Option A (#115): a lead only on the unfiltered first page, and only for a cover.
  const cells = newsGridLayout(items.map(hasCover), {
    firstPage: !["after", "q", "kind"].some((k) => query.has(k)),
  });
  return (
    <>
      <div ref={list} className="news-grid">
        {items.map((item, index) => (
          <NewsCard
            key={item.id}
            article={item}
            href={href(item.definition.slug)}
            cell={cells.at(index)}
          />
        ))}
      </div>
      <p className="news-count" role="status">
        {t("news:messages.showingArticles", {
          defaultValue: "Showing {{countLabel}} articles",
          count: items.length,
          countLabel: formatNumber(items.length),
          defaultValue_one: "Showing {{countLabel}} article",
        })}
      </p>
      {(next || query.has("after")) && (
        <div className="news-more">
          {next && (
            <Link
              className="btn"
              data-variant="secondary"
              aria-busy={loading || undefined}
              aria-disabled={loading || undefined}
              to={`?${nextQuery.toString()}`}
              preventScrollReset
              onClick={(event) => {
                event.preventDefault();
                if (loading) return;
                const current = fetcher.data?.page;
                if (current && !appended.includes(current))
                  setAppended([...appended, current]);
                setFocusFrom(items.length);
                void fetcher.load(
                  `/games/${encodeURIComponent(slug)}/news?${nextQuery.toString()}`,
                );
              }}
            >
              {loading
                ? t("news:copy.loading", { defaultValue: "Loading…" })
                : t("news:copy.loadMore", { defaultValue: "Load more" })}
            </Link>
          )}
          {query.has("after") && (
            <Link
              className="news-link"
              to={`?${linkQuery.toString()}`}
              preventScrollReset
            >
              {t("public.backToTheNewestArticles", {
                defaultValue: "Back to the newest articles",
              })}
            </Link>
          )}
        </div>
      )}
    </>
  );
}

const articleServices = (t: import("../i18n/runtime").Translator) =>
  [
    {
      kind: "boost",
      label: t("news:messages.boosting", { defaultValue: "Boosting" }),
    },
    { kind: "shop", label: t("news:messages.shop", { defaultValue: "Shop" }) },
    {
      kind: "accounts",
      label: t("news:messages.accounts", { defaultValue: "Accounts" }),
    },
  ] as const;

export function NewsArticle() {
  const { t } = useI18n("news");
  const { article, related, relatedUnavailable } =
    useLoaderData<typeof loadArticle>();
  const relatedCells = newsGridLayout(related.map(hasCover), {
    firstPage: false,
  });
  const [params] = useSearchParams();
  const { slug = "" } = useParams();
  const revalidator = useRevalidator();
  const game = useRouteLoaderData<Release>("routes/game-shell");
  const query = readingQuery(params);
  const explicitLocale = params.get("lang");
  if (explicitLocale) query.set("lang", explicitLocale);
  const back = (
    <Link
      aria-label={t("public.backToNewsGuides", {
        defaultValue: "Back to news & guides",
      })}
      preventScrollReset
      to={`/games/${slug}/news${query.size ? `?${query.toString()}` : ""}`}
    >
      {game ? (
        t("news:copy.newsGuides", { defaultValue: "News & guides" })
      ) : (
        <>
          <Icon name="arrow-left" directional />
          {t("news:messages.backToNews", {
            defaultValue: "Back to news & guides",
          })}
        </>
      )}
    </Link>
  );
  const capabilities = game ? capabilitiesFor(game) : [];
  const services = articleServices(t).filter(
    ({ kind }) =>
      capabilities.find((item) => item.service === kind)?.state === "active",
  );
  return (
    <section className="news-index news-reading">
      {game ? (
        <DetailBreadcrumb game={game.configuration.name} slug={game.slug}>
          {back}
        </DetailBreadcrumb>
      ) : (
        back
      )}
      <ArticleContent
        value={article.definition}
        publishedAt={article.published_at}
        updatedAt={article.updated_at}
        game={game?.configuration.name}
      />
      {relatedUnavailable && (
        <section className="news-related" aria-labelledby="news-related-title">
          <h2 id="news-related-title">
            {t("public.moreNews", { defaultValue: "More news" })}
          </h2>
          <p>
            {t("public.moreNewsCouldnTLoadThisArticleIs", {
              defaultValue:
                "More news couldn’t load. This article is still here.",
            })}
          </p>
          <button
            className="btn"
            data-variant="secondary"
            type="button"
            disabled={revalidator.state !== "idle"}
            onClick={() => {
              void revalidator.revalidate();
            }}
          >
            {t("public.tryAgain", { defaultValue: "Try again" })}
          </button>
        </section>
      )}
      {related.length > 0 && (
        <section className="news-related" aria-labelledby="news-related-title">
          <h2 id="news-related-title">
            {t("public.moreNews", { defaultValue: "More news" })}
          </h2>
          <div className="news-grid">
            {related.map((v, index) => (
              <NewsCard
                key={v.id}
                cell={relatedCells.at(index)}
                article={v}
                headingLevel={3}
                href={`${articlePath(slug, v.definition.slug)}${query.size ? `?${query.toString()}` : ""}`}
              />
            ))}
          </div>
        </section>
      )}
      {game && services.length > 0 && (
        <nav
          className="news-services"
          aria-label={t("news:messages.gameServices", {
            defaultValue: "{{game}} services",
            game: game.configuration.name,
          })}
        >
          {services.map(({ kind, label }) => (
            <Link key={kind} className="news-link" to={serviceHref(slug, kind)}>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}
