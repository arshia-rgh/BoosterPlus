import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { get } from "../identity/api";
import { Button, ButtonLabels } from "../ui/primitives";
import {
  useHref,
  useLocation,
  useNavigation,
  useRouteLoaderData,
  Link,
  useLoaderData,
  useParams,
  useSearchParams,
} from "../portal-router";
import type { Release } from "../catalog/model";
import { capabilitiesFor } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { articlePath, publicPageSchema } from "./model";
import { ArticleContent } from "./content";
import { ArticleOffer } from "./article-offer";
import { NewsHighlights } from "./highlights";
import { GamePicture, NewsCard, NewsRow } from "./news-card";
import type { loadArticle, loadNews } from "./loaders.server";
import "../shop/shop-board.css";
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

/** The search and type filters; they stay when the list could not load. */
export function NewsFilters() {
  const { t } = useI18n("news");
  const [params, setParams] = useSearchParams();
  const applied = { q: params.get("q") ?? "", kind: params.get("kind") ?? "" };
  const key = (value: typeof applied) => `${value.kind}\n${value.q}`;
  // The form always sends what it shows. The address replaces that only when the
  // change came from elsewhere (Back, Clear filters), so nothing typed while a
  // search loads is lost.
  const [form, setForm] = useState(applied),
    [shown, setShown] = useState(key(applied)),
    [sent, setSent] = useState<string | null>(null);
  // Any navigation settles what was sent, also one that cancelled it.
  const { key: at } = useLocation();
  const [seen, setSeen] = useState(at);
  if (seen !== at) {
    setSeen(at);
    if (key(applied) !== (sent ?? shown)) setForm(applied);
    setShown(key(applied));
    setSent(null);
  }
  // A new search or type starts at the newest articles: the cursor is dropped.
  const send = (value: typeof applied) => {
    const next = { ...value, q: value.q.trim() };
    if (key(next) === (sent ?? shown)) return;
    setSent(key(next));
    setParams(
      (latest) =>
        Object.fromEntries(
          Object.entries({ ...next, lang: latest.get("lang") ?? "" }).filter(
            ([, text]) => !!text,
          ),
        ),
      { preventScrollReset: true },
    );
  };
  return (
    <form
      className="news-filters ui-card"
      data-tight
      role="search"
      aria-label={t("public.newsFilters", { defaultValue: "News filters" })}
      onSubmit={(event) => {
        event.preventDefault();
        send(form);
      }}
    >
      <div className="ui-field">
        <label htmlFor="news-q">
          {t("news:copy.searchArticles", { defaultValue: "Search articles" })}
        </label>
        <input
          id="news-q"
          type="search"
          maxLength={120}
          placeholder={t("public.searchPlaceholder", {
            defaultValue: "Patch, hero or guide",
          })}
          value={form.q}
          onChange={(event) => {
            setForm({ ...form, q: event.target.value });
          }}
        />
      </div>
      <div className="ui-field">
        <label htmlFor="news-kind">
          {t("news:copy.readingType", { defaultValue: "Reading type" })}
        </label>
        <select
          id="news-kind"
          value={form.kind}
          onChange={(event) => {
            const next = { ...form, kind: event.target.value };
            setForm(next);
            send(next);
          }}
        >
          <option value="">
            {t("news:copy.allArticles", { defaultValue: "All articles" })}
          </option>
          <option value="guide">
            {t("news:kinds.guide", { defaultValue: "Guides" })}
          </option>
          <option value="update">
            {t("news:publicKinds.update", { defaultValue: "News" })}
          </option>
          <option value="patch">
            {t("news:kinds.patch", { defaultValue: "Patch notes" })}
          </option>
        </select>
      </div>
    </form>
  );
}

export function NewsIndex() {
  const { t } = useI18n("news");
  const { page, slug } = useLoaderData<typeof loadNews>();
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  // With the language prefix, as the pending location has it.
  const here = useHref(`/games/${slug}/news`);
  const lang = params.get("lang");
  return (
    <div className="news-index">
      <NewsFilters />
      {/* The band's h1 names the page; this h2 keeps the cards' h3s in order. */}
      <h2 className="ui-visually-hidden">
        {t("public.articles", { defaultValue: "Articles" })}
      </h2>
      {navigation.state === "loading" &&
      navigation.location.pathname === here ? (
        <NewsSkeleton />
      ) : (
        // A new search or filter starts a fresh list (keyed on the query).
        <NewsResults
          key={readingQuery(params).toString()}
          page={page}
          slug={slug}
          params={params}
          clear={() => {
            setParams(lang ? { lang } : {}, { preventScrollReset: true });
            // The button leaves with the empty state; focus stays in the filters.
            document.getElementById("news-q")?.focus();
          }}
        />
      )}
      <NewsHighlights />
    </div>
  );
}

/** Cards at their final size while a search or filter loads. */
function NewsSkeleton() {
  const { t } = useI18n("news");
  return (
    <div className="news-grid" role="status">
      <span className="ui-visually-hidden">
        {t("news:copy.loading", { defaultValue: "Loading…" })}
      </span>
      {[0, 1, 2].map((index) => (
        <div key={index} className="news-card ui-card" aria-hidden="true">
          <div className="news-card-media skeleton" />
          <div className="news-card-copy">
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        </div>
      ))}
    </div>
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
  const [appended, setAppended] = useState<Page[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focusFrom, setFocusFrom] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const pages = [page, ...appended];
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
  useEffect(() => {
    if (focusFrom === null || items.length <= focusFrom) return;
    const links =
      list.current?.querySelectorAll<HTMLAnchorElement>(".news-card-link");
    links?.item(focusFrom).focus();
  }, [focusFrom, items.length]);
  const filters = query.has("q") || query.has("kind");
  if (items.length === 0)
    return (
      <div className="shop-empty" role={filters ? "status" : undefined}>
        <span className="shop-empty-icon" aria-hidden="true">
          <Icon name={filters ? "magnifying-glass" : "newspaper"} />
        </span>
        <h3 className="game-h3">
          {filters
            ? t("public.noMatch", { defaultValue: "No matching articles" })
            : t("public.none", { defaultValue: "No articles yet" })}
        </h3>
        <p className="game-muted">
          {filters
            ? t("public.tryAnotherSearch", {
                defaultValue: "Try another search or reading type.",
              })
            : t("public.willAppear", {
                defaultValue:
                  "News, guides and patch notes for this game will appear here.",
              })}
        </p>
        {filters ? (
          <Button
            variant="secondary"
            className="btn"
            data-size="sm"
            onClick={clear}
          >
            {t("public.clearFilters", { defaultValue: "Clear filters" })}
          </Button>
        ) : (
          <Link
            className="btn"
            data-variant="secondary"
            data-size="sm"
            to={`/games/${slug}`}
          >
            {t("public.gameOverview", { defaultValue: "See the game page" })}
          </Link>
        )}
      </div>
    );
  const more = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const loaded = await get(
        `/games/${encodeURIComponent(slug)}/news?${nextQuery.toString()}`,
        publicPageSchema,
      );
      setFocusFrom(items.length);
      setAppended((value) => [...value, loaded]);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <p className="news-count" role="status">
        {t("news:messages.showingArticles", {
          defaultValue: "Showing {{countLabel}} articles",
          count: items.length,
          countLabel: formatNumber(items.length),
          defaultValue_one: "Showing {{countLabel}} article",
        })}
      </p>
      <div ref={list} className="news-grid">
        {items.map((item, index) => (
          <NewsCard
            key={item.id}
            article={item}
            href={href(item.definition.slug)}
            eager={index < 3}
          />
        ))}
      </div>
      {(next || query.has("after")) && (
        <div className="news-more">
          {failed && (
            <p className="news-more-failed" role="alert">
              {t("public.moreArticlesCouldnTLoad", {
                defaultValue: "More articles couldn’t load. Try again.",
              })}
            </p>
          )}
          {next && (
            <Link
              className="btn ui-button"
              data-variant="secondary"
              aria-busy={loading || undefined}
              aria-disabled={loading || undefined}
              to={`?${nextQuery.toString()}`}
              preventScrollReset
              onClick={(event) => {
                event.preventDefault();
                if (!loading) void more();
              }}
            >
              <ButtonLabels
                busy={loading}
                busyLabel={t("news:copy.loading", { defaultValue: "Loading…" })}
              >
                {t("news:copy.loadMore", { defaultValue: "Load more" })}
              </ButtonLabels>
            </Link>
          )}
          {query.has("after") && (
            <Link
              className="ui-link"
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
  const { article, related, offers } = useLoaderData<typeof loadArticle>();
  const [params] = useSearchParams();
  const { slug = "" } = useParams();
  const game = useRouteLoaderData<Release>("routes/game-shell");
  const query = readingQuery(params);
  const explicitLocale = params.get("lang");
  if (explicitLocale) query.set("lang", explicitLocale);
  const search = query.size ? `?${query.toString()}` : "";
  const capabilities = game ? capabilitiesFor(game) : [];
  const services = articleServices(t).filter(
    ({ kind }) =>
      capabilities.find((item) => item.service === kind)?.state === "active",
  );
  return (
    <div className="wrap news-reading">
      <p className="news-back">
        <Icon name="arrow-left" directional />
        <Link
          className="ui-link"
          preventScrollReset
          to={`/games/${slug}/news${search}`}
        >
          {t("news:messages.backToNews", {
            defaultValue: "Back to news & guides",
          })}
        </Link>
      </p>
      <ArticleContent
        value={article.definition}
        publishedAt={article.published_at}
        updatedAt={article.updated_at}
        game={game?.configuration.name}
        coverFallback={
          <GamePicture sizes="(min-width: 860px) 796px, 100vw" eager />
        }
      />
      {game && offers && <ArticleOffer game={game} seed={offers} />}
      {related.length > 0 && (
        <section className="news-related" aria-labelledby="news-related-title">
          <h2 id="news-related-title" className="game-h2">
            {t("public.moreNews", { defaultValue: "More news" })}
          </h2>
          <div className="news-rows">
            {related.map((v) => (
              <NewsRow
                key={v.id}
                article={v}
                href={`${articlePath(slug, v.definition.slug)}${search}`}
              />
            ))}
          </div>
        </section>
      )}
      {game && services.length > 0 && (
        <nav className="news-services ui-card" aria-labelledby="news-services">
          <h2 id="news-services" className="game-h3">
            {t("news:messages.gameServices", {
              defaultValue: "{{game}} services",
              game: game.configuration.name,
            })}
          </h2>
          <div>
            {services.map(({ kind, label }) => (
              <Link
                key={kind}
                className="btn"
                data-variant="secondary"
                to={serviceHref(slug, kind)}
              >
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
