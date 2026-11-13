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
import { kinds, articlePath } from "./model";
import { ArticleContent } from "./content";
import { NewsCard } from "./news-card";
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
  const { page, slug } = useLoaderData<typeof loadNews>();
  const [params, setParams] = useSearchParams();
  return (
    <section className="news-index" aria-labelledby="news-articles-title">
      <ListFilters
        title="News filters"
        values={{ q: params.get("q") ?? "", kind: params.get("kind") ?? "" }}
        search={{
          key: "q",
          label: "Search news and guides",
          submit: "Search articles",
        }}
        fields={[
          {
            key: "kind",
            label: "Reading type",
            options: [["", "All articles"], ...kinds],
          },
        ]}
        apply={(values) => {
          setParams(values, { preventScrollReset: true });
        }}
      />
      <h2 id="news-articles-title" className="sr-only">
        Articles
      </h2>
      {/* A new search or filter starts a fresh list (keyed on the query). */}
      <NewsResults
        key={readingQuery(params).toString()}
        page={page}
        slug={slug}
        params={params}
        clear={() => {
          setParams({});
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
        <p>No articles match. Try another search or come back later.</p>
        <button
          className="btn"
          data-variant="secondary"
          type="button"
          onClick={clear}
        >
          Clear news filters
        </button>
      </div>
    );
  // The lead layout needs three cards: one large beside two stacked.
  const lead = !query.has("after") && items.length >= 3;
  return (
    <>
      <div ref={list} className="news-grid">
        {items.map((item, index) => (
          <NewsCard
            key={item.id}
            article={item}
            href={href(item.definition.slug)}
            lead={lead && index === 0}
          />
        ))}
      </div>
      <p className="news-count" role="status">
        Showing {items.length} {items.length === 1 ? "article" : "articles"}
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
              {loading ? "Loading…" : "Load more"}
            </Link>
          )}
          {query.has("after") && (
            <Link
              className="news-link"
              to={`?${linkQuery.toString()}`}
              preventScrollReset
            >
              Back to the newest articles
            </Link>
          )}
        </div>
      )}
    </>
  );
}

const articleServices = [
  { kind: "boost", label: "Boosting" },
  { kind: "shop", label: "Shop" },
  { kind: "accounts", label: "Accounts" },
] as const;

export function NewsArticle() {
  const { article, related, relatedUnavailable } =
    useLoaderData<typeof loadArticle>();
  const [params] = useSearchParams();
  const { slug = "" } = useParams();
  const revalidator = useRevalidator();
  const game = useRouteLoaderData<Release>("routes/game-shell");
  const query = readingQuery(params);
  const back = (
    <Link
      aria-label="Back to news & guides"
      preventScrollReset
      to={`/games/${slug}/news${query.size ? `?${query.toString()}` : ""}`}
    >
      {game ? "News & guides" : "← Back to news & guides"}
    </Link>
  );
  const capabilities = game ? capabilitiesFor(game) : [];
  const services = articleServices.filter(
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
          <h2 id="news-related-title">More news</h2>
          <p>More news couldn’t load. This article is still here.</p>
          <button
            className="btn"
            data-variant="secondary"
            type="button"
            disabled={revalidator.state !== "idle"}
            onClick={() => {
              void revalidator.revalidate();
            }}
          >
            Try again
          </button>
        </section>
      )}
      {related.length > 0 && (
        <section className="news-related" aria-labelledby="news-related-title">
          <h2 id="news-related-title">More news</h2>
          <div className="news-grid">
            {related.map((v) => (
              <NewsCard
                key={v.id}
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
          aria-label={`${game.configuration.name} services`}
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
