import { useI18n } from "../i18n/provider";
import { Link, useRouteLoaderData } from "../portal-router";
import { useResource } from "../orders/resource";
import type { DiscoverySeed } from "../catalog/discovery-loader.server";
import type { Release } from "../catalog/model";
import { useFeaturedClock } from "../catalog/featured-time";
import {
  discoveryViewSchema,
  promotionHref,
} from "../catalog/public-discovery";
import { NewsPicture } from "./news-card";

type Shell = Release & { initialDiscovery?: DiscoverySeed | null };

/**
 * News highlights (canvas News board): the articles staff feature for this
 * game, from the offers the game layout already read on the server. Even one
 * shows (#641); with none, or a failed read, there is no section.
 */
export function NewsHighlights() {
  const game = useRouteLoaderData<Shell>("routes/game-shell");
  return game ? <Highlights game={game} /> : null;
}

function Highlights({ game }: { game: Shell }) {
  const { t } = useI18n("news");
  const { data } = useResource(
    `/catalog/games/${encodeURIComponent(game.slug)}/discovery?metrics=off`,
    discoveryViewSchema,
    game.initialDiscovery,
  );
  // The page and its highlights must describe the same published game.
  const promotions = data?.release_id === game.id ? data.promotions : [];
  const now = useFeaturedClock(
    promotions.flatMap((item) => item.ends_at ?? []),
    data,
    game.initialDiscovery?.at,
  );
  const articles = promotions.filter(
    (item) =>
      item.target === "news" &&
      Date.parse(item.starts_at) <= now &&
      (item.ends_at === undefined || Date.parse(item.ends_at) > now),
  );
  if (!articles.length) return null;
  return (
    <section className="news-highlights" aria-labelledby="news-highlights">
      <h2 id="news-highlights" className="game-h2">
        {t("public.highlights", { defaultValue: "News highlights" })}
      </h2>
      <ul>
        {articles.map((item) => (
          <li key={item.key}>
            <article className="news-card ui-card game-lift">
              <div className="news-card-media" data-square>
                <NewsPicture
                  source={item.article_image ?? ""}
                  alt={item.article_image_alt ?? ""}
                />
              </div>
              <div className="news-card-copy" data-tight>
                <p className="news-card-meta">
                  {t("public.highlightKind", {
                    defaultValue: "News · {{game}}",
                    game: game.configuration.name,
                  })}
                </p>
                <h3>
                  <Link
                    className="news-card-link"
                    preventScrollReset
                    to={promotionHref(game.slug, item)}
                  >
                    {item.title}
                  </Link>
                </h3>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
