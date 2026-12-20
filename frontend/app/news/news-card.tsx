import { useI18n } from "../i18n/provider";
import { kindLabel } from "./labels";
import { useState } from "react";
import { Link } from "../portal-router";
import { ArtworkImage } from "../artwork/image";
import { validArtwork } from "../artwork/model";
import { sharedGameArt } from "../shop/artwork";
import { formatDate } from "../ui/format";
import { tabularFigures } from "../ui/tabular-figures";
import { type publicSchema } from "./model";
import type { NewsCell } from "./grid-layout";
import type { z } from "../validation";
import "../ui/immersive-card.css";
import "../catalog/artwork-framing.css";
import "./news-card.css";
import { TilePlate } from "../ui/tile-plate";

type Article = z.infer<typeof publicSchema>;

/** Minutes to read at about 200 words a minute, at least 1 (R-073). */
export function readMinutes(article: Article) {
  const value = article.definition;
  const text = [
    value.summary,
    ...value.blocks.flatMap((block) => [
      block.text,
      ...(block.items ?? []),
      ...(block.rows ?? []).flat(),
    ]),
  ].join(" ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** R-073: only the article's own image counts as a cover; shared key art does not. */
export function hasCover(article: Article) {
  return (
    validArtwork(article.definition.asset) &&
    !sharedGameArt(article.definition.asset)
  );
}

/**
 * NewsCard (DESIGN §6.7, D5): the art fills the card and the title and date
 * sit over a bottom gradient — the only words-over-art in the system. An
 * article without its own image is a text-led card (R-073). The
 * copy sits on the gradient's solid darkest stop, so contrast is measured
 * against --surface-sunken. The title link's ::after makes the whole card
 * one link with one tab stop.
 */
export function NewsCard({
  article,
  href,
  cell,
  headingLevel = 3,
}: {
  article: Article;
  href: string;
  /** Its place in the news grid (#115). */
  cell?: NewsCell | undefined;
  headingLevel?: 2 | 3 | 4;
}) {
  const lead = cell?.lead ?? false;
  const { t, locale } = useI18n("news");
  const Heading = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  const value = article.definition;
  const kind = kindLabel(value.kind, t);
  // R-073: only the article's own image; shared key art, a missing image or
  // one that fails to load gives a text-led card, never "Artwork unavailable".
  const [failed, setFailed] = useState("");
  const image = hasCover(article) && failed !== value.asset ? value.asset : "";
  const date =
    formatDate(article.published_at, { locale }) ||
    article.published_at.slice(0, 10);
  return (
    <article
      className={
        image
          ? "news-card immersive-card"
          : "news-card immersive-card plate-card"
      }
      data-lead={lead || undefined}
      // The lead crops the whole upload, so it needs the editor's focal point
      // (static rules in artwork-framing.css; no inline style under the CSP).
      data-art-desktop-x={lead && image ? article.asset_focus?.x : undefined}
      data-art-desktop-y={lead && image ? article.asset_focus?.y : undefined}
      data-span={cell?.span}
      data-wide-md={cell?.wideMedium || undefined}
      data-text-led={!image || undefined}
    >
      {/* P-2 (D5 kept): an article with a cover keeps the overlay card; one
          without gets the plain plate tile. AE3: the plate shows the kind,
          so the headline appears once, in the title under it. */}
      {!image && (
        <TilePlate
          align="end"
          glyph={value.kind === "guide" ? "books" : "newspaper"}
        >
          <span className="tile-plate-headline">{kind}</span>
        </TilePlate>
      )}
      {image && (
        <div className="immersive-media">
          <ArtworkImage
            className="shop-artwork"
            source={image}
            // The lead is not 16:10, so it crops the whole upload, not the card crop.
            placement={lead ? "lead" : "card"}
            alt={value.asset_alt}
            width="640"
            height="400"
            loading={lead ? "eager" : "lazy"}
            {...(lead && { fetchPriority: "high" as const })}
            // A lone lead is the page's full width (--wrap-max, 1312 px).
            {...(cell?.span === 12 && { sizes: "min(100vw, 1312px)" })}
            onError={() => {
              setFailed(image);
            }}
          />
        </div>
      )}
      <div className="immersive-copy">
        <Heading className="immersive-title">
          <Link className="immersive-link" preventScrollReset to={href}>
            {value.title}
          </Link>
        </Heading>
        <p className="immersive-meta">
          {image && <span>{kind}</span>}
          <time dateTime={article.published_at}>{tabularFigures(date)}</time>
          {!image && (
            <span>
              {tabularFigures(
                t("card.minRead", {
                  count: readMinutes(article),
                  defaultValue_one: "{{count, number}} min read",
                  defaultValue: "{{count, number}} min read",
                }),
              )}
            </span>
          )}
          {value.game_version && <span>{value.game_version}</span>}
        </p>
      </div>
    </article>
  );
}
