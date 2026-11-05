import { ListFilters } from "../ui/list-filters";
import "../catalog/service-tiles.css";
import {
  useRevalidator,
  useRouteLoaderData,
  Link,
  useLoaderData,
  useParams,
  useSearchParams,
} from "../portal-router";
import { DetailBreadcrumb } from "../catalog/detail-breadcrumb";
import type { Release } from "../catalog/model";
import { Action } from "../catalog/controls";
import { kinds, articlePath } from "./model";
import { ArticleContent } from "./content";
import type { loadArticle, loadNews } from "./loaders.server";
import ShopArtwork from "../shop/artwork";
import "./news.css";
import "../ui/immersive-card.css";
export function NewsIndex() {
  const { page, slug } = useLoaderData<typeof loadNews>();
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams();
  for (const k of ["q", "kind", "after"]) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  return (
    <section className="news-index">
      <header>
        <p className="eyebrow">FROM THE EDITORS</p>
        <h2>News & guides</h2>
        <p>Game updates, patch notes and useful reading from PLAYORA staff.</p>
      </header>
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
      {page.items.length === 0 && (
        <section>
          <h3>No articles found</h3>
          <p>Try another search or return later for published updates.</p>
          <Action
            onClick={() => {
              setParams({});
            }}
          >
            Clear news filters
          </Action>
        </section>
      )}
      <div className="news-cards service-tiles">
        {page.items.map((v) => (
          <article className="news-card immersive-card" key={v.id}>
            <div className="immersive-media">
              <ShopArtwork
                placement="cover-card"
                source={v.definition.asset}
                alt={v.definition.asset_alt}
                lazy
              />
            </div>
            <div className="immersive-copy">
              <p className="immersive-kicker">
                {kinds.find(([key]) => key === v.definition.kind)?.[1] ??
                  v.definition.kind}
              </p>
              <h3 className="immersive-title">{v.definition.title}</h3>
              <p className="immersive-meta">
                <time dateTime={v.published_at}>
                  {v.published_at.slice(0, 10)}
                </time>
                {v.definition.game_version && (
                  <span>{v.definition.game_version}</span>
                )}
              </p>
              <Link
                className="immersive-link"
                aria-label={`Read ${v.definition.title}`}
                preventScrollReset
                to={`${articlePath(slug, v.definition.slug)}${query.size ? `?${query.toString()}` : ""}`}
              >
                Read article{" "}
                <span className="immersive-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            </div>
          </article>
        ))}
      </div>
      <div className="catalog-actions">
        {page.next && (
          <Link
            className="button compact"
            to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: page.next }).toString()}`}
            preventScrollReset
          >
            More articles
          </Link>
        )}
        {query.has("after") && (
          <Action
            onClick={() => {
              query.delete("after");
              setParams(query);
            }}
          >
            First articles
          </Action>
        )}
      </div>
    </section>
  );
}
export function NewsArticle() {
  const { article, related, relatedUnavailable } =
    useLoaderData<typeof loadArticle>();
  const [params] = useSearchParams();
  const { slug = "" } = useParams();
  const revalidator = useRevalidator();
  const game = useRouteLoaderData<Release>("routes/game-shell");
  const query = new URLSearchParams();
  for (const k of ["q", "kind", "after"]) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  const back = (
    <Link
      aria-label="Back to news & guides"
      preventScrollReset
      to={`/games/${slug}/news${query.size ? `?${query.toString()}` : ""}`}
    >
      {game ? "News & guides" : "← Back to news & guides"}
    </Link>
  );
  return (
    <section className="news-index">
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
      />
      {relatedUnavailable && (
        <section>
          <h3>Related reading unavailable</h3>
          <p>This article remains available.</p>
          <Action
            disabled={revalidator.state !== "idle"}
            onClick={() => {
              void revalidator.revalidate();
            }}
          >
            Retry related reading
          </Action>
        </section>
      )}
      {related.length > 0 && (
        <section>
          <h3>Related reading</h3>
          <div className="news-cards service-tiles">
            {related.map((v) => (
              <article className="news-card immersive-card" key={v.id}>
                <div className="immersive-media">
                  <ShopArtwork
                    placement="cover-card"
                    source={v.definition.asset}
                    alt={v.definition.asset_alt}
                    lazy
                  />
                </div>
                <div className="immersive-copy">
                  <p className="immersive-kicker">
                    {kinds.find(([key]) => key === v.definition.kind)?.[1] ??
                      v.definition.kind}
                  </p>
                  <h4 className="immersive-title">{v.definition.title}</h4>
                  <p className="immersive-meta">
                    <time dateTime={v.published_at}>
                      {v.published_at.slice(0, 10)}
                    </time>
                    {v.definition.game_version && (
                      <span>{v.definition.game_version}</span>
                    )}
                  </p>
                  <Link
                    className="immersive-link"
                    aria-label={`Read ${v.definition.title}`}
                    to={`${articlePath(slug, v.definition.slug)}${query.size ? `?${query.toString()}` : ""}`}
                    preventScrollReset
                  >
                    Read article{" "}
                    <span className="immersive-arrow" aria-hidden="true">
                      →
                    </span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
