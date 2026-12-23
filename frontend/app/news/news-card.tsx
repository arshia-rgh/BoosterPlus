import { useI18n } from "../i18n/provider";
import { publicKind } from "./labels";
import { useState } from "react";
import { Link, useRouteLoaderData } from "../portal-router";
import { BoardPicture } from "../catalog/board-picture";
import { rowPicture } from "../catalog/page-pictures";
import type { Release } from "../catalog/model";
import { ArtworkImage } from "../artwork/image";
import { validArtwork } from "../artwork/model";
import { sharedGameArt } from "../shop/artwork";
import { formatDate } from "../ui/format";
import { type publicSchema } from "./model";
import type { z } from "../validation";
import "../ui/primitives/surfaces.css";
import "../catalog/game-band.css";
import "./news-card.css";

type Article = z.infer<typeof publicSchema>;

/**
 * An article's picture in a card. R-073: only the article's own image counts;
 * shared key art, a missing image or one that fails to load leaves the game's
 * art, or the PLAYORA mark while that is not approved.
 */
export function NewsPicture({
  source,
  alt,
  thumb = false,
  eager = false,
}: {
  source: string;
  alt: string;
  thumb?: boolean;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState("");
  return validArtwork(source) && !sharedGameArt(source) && failed !== source ? (
    <ArtworkImage
      className="news-card-art"
      source={source}
      placement="card"
      alt={alt}
      width={thumb ? 120 : 640}
      height={thumb ? 72 : 360}
      loading={eager ? "eager" : "lazy"}
      onError={() => {
        setFailed(source);
      }}
    />
  ) : (
    <GamePicture
      sizes={thumb ? "120px" : "(min-width: 768px) 33vw, 100vw"}
      eager={eager}
    />
  );
}

/** What stands in for a picture: the game's art, else the PLAYORA mark. */
export function GamePicture({
  sizes,
  eager = false,
}: {
  sizes: string;
  eager?: boolean;
}) {
  const game = useRouteLoaderData<Release>("routes/game-shell");
  const art = game && rowPicture(game.slug, game.art_approved);
  return art ? (
    <BoardPicture
      className="artwork-picture"
      sources={art}
      sizes={sizes}
      width={640}
      height={360}
      eager={eager}
    />
  ) : (
    <img
      className="news-card-mark"
      src="/brand/playora-symbol.svg"
      alt=""
      width={48}
      height={48}
    />
  );
}

/**
 * The canvas News board's card: a 16:9 picture, then the type and date, the
 * title and the summary. The title link's ::after makes the whole card one
 * link with one tab stop.
 */
export function NewsCard({
  article,
  href,
  eager = false,
}: {
  article: Article;
  href: string;
  /** In the first row, so near the first view. */
  eager?: boolean;
}) {
  const { t, locale } = useI18n("news");
  const value = article.definition;
  return (
    <article className="news-card ui-card game-lift">
      <div className="news-card-media">
        <NewsPicture source={value.asset} alt={value.asset_alt} eager={eager} />
      </div>
      <div className="news-card-copy">
        <p className="news-card-meta">
          {publicKind(value.kind, t)} <span aria-hidden="true">·</span>{" "}
          <time dateTime={article.published_at}>
            {formatDate(article.published_at, { locale }) ||
              article.published_at.slice(0, 10)}
          </time>
        </p>
        <h3 className="game-h3">
          <Link className="news-card-link" preventScrollReset to={href}>
            {value.title}
          </Link>
        </h3>
        {value.summary && (
          <p className="news-card-summary" dir="auto">
            {value.summary}
          </p>
        )}
      </div>
    </article>
  );
}

/** "More news" under an article: a small picture beside the title. */
export function NewsRow({ article, href }: { article: Article; href: string }) {
  const value = article.definition;
  return (
    <article className="news-row ui-card game-lift" data-tight>
      <div className="news-row-media">
        <NewsPicture source={value.asset} alt={value.asset_alt} thumb />
      </div>
      <h3>
        <Link className="news-card-link" preventScrollReset to={href}>
          {value.title}
        </Link>
      </h3>
    </article>
  );
}
