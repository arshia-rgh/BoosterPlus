import { useI18n } from "../i18n/provider";
import { kindLabel } from "./labels";
import { Link } from "../portal-router";
import ShopArtwork from "../shop/artwork";
import { formatDate } from "../ui/format";
import { type publicSchema } from "./model";
import type { z } from "../validation";
import "../ui/immersive-card.css";
import "./news-card.css";

type Article = z.infer<typeof publicSchema>;

/**
 * NewsCard (DESIGN §6.7, D5): the art fills the card and the title and date
 * sit over a bottom gradient — the only words-over-art in the system. The
 * copy sits on the gradient's solid darkest stop, so contrast is measured
 * against --surface-sunken. The title link's ::after makes the whole card
 * one link with one tab stop.
 */
export function NewsCard({
  article,
  href,
  lead = false,
  headingLevel = 3,
}: {
  article: Article;
  href: string;
  lead?: boolean;
  headingLevel?: 2 | 3 | 4;
}) {
  const { t, locale } = useI18n("news");
  const Heading = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  const value = article.definition;
  const kind = kindLabel(value.kind, t);
  return (
    <article className="news-card immersive-card" data-lead={lead || undefined}>
      <div className="immersive-media">
        <ShopArtwork
          placement="card"
          source={value.asset}
          alt={value.asset_alt}
          lazy={!lead}
        />
      </div>
      <div className="immersive-copy">
        <Heading className="immersive-title">
          <Link className="immersive-link" preventScrollReset to={href}>
            {value.title}
          </Link>
        </Heading>
        <p className="immersive-meta">
          <span>{kind}</span>
          <time dateTime={article.published_at}>
            {formatDate(article.published_at, { locale }) ||
              article.published_at.slice(0, 10)}
          </time>
          {value.game_version && <span>{value.game_version}</span>}
        </p>
      </div>
    </article>
  );
}
