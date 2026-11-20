import { Trans } from "react-i18next";
import { kindLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import type { Definition, Block } from "./model";
import { articleImages, safeLink, videoBlockID } from "./model";
import { rendition } from "../artwork/model";
import { videoGrant } from "../media/download";
import { MediaGlyph } from "../media/glyph";
import { MediaViewer, useMediaViewer, type ViewerItem } from "../media/viewer";
import { mediaURL, useMediaOrigin } from "../media/origin";
import ShopArtwork from "../shop/artwork";
import "../shop/shop.css";
import "./news.css";
export function ArticleContent({
  value,
  privateVideos = false,
  publishedAt,
  updatedAt,
  game,
}: {
  value: Definition;
  publishedAt?: string;
  updatedAt?: string;
  /** Published game name, shown as the article's game tag (04 §8.2). */
  game?: string | undefined;
  /** Staff preview: unpublished videos play through private grants. */
  privateVideos?: boolean;
}) {
  const { t, i18n, formatNumber } = useI18n("news");
  const Title = publishedAt ? "h1" : "h2";
  const SectionHeading = publishedAt ? "h2" : "h3";
  const Subheading = publishedAt ? "h3" : "h4";
  const headings = value.blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => block.kind === "heading");
  const viewer = useMediaViewer();
  const images = useMemo(() => articleImages(value), [value]);
  const title =
    value.title ||
    t("news:copy.untitledArticle", { defaultValue: "Untitled article" });
  const items = useMemo<ViewerItem[]>(
    () =>
      images.items.map((image, position) => ({
        kind: "image",
        src: rendition(image.url, "full", privateVideos),
        thumb: rendition(image.url, "thumb", privateVideos),
        alt:
          image.alt ||
          t("news:messages.pictureAlt", {
            defaultValue: "{{title}} — picture {{number}}",
            title,
            number: formatNumber(position + 1),
          }),
        caption: image.caption,
      })),
    [images, privateVideos, title, t, formatNumber],
  );
  const openImage = (position: number, event: MouseEvent<HTMLElement>) => {
    viewer.open(position, { opener: event.currentTarget });
  };
  return (
    <article className="news-article">
      <header className="news-article-header">
        <p className="news-kind">
          {game && (
            <>
              <span className="news-game-tag">{game}</span>
              <span aria-hidden="true">·</span>{" "}
            </>
          )}
          {kindLabel(value.kind, t)}
        </p>
        <Title>
          {value.title ||
            t("news:copy.untitledArticle", {
              defaultValue: "Untitled article",
            })}
        </Title>
        <p className="news-summary">{value.summary}</p>
        <div className="news-byline">
          <strong>
            {t("news:messages.byAuthor", {
              defaultValue: "By {{author}}",
              author:
                value.author ||
                (publishedAt
                  ? "PLAYORA Editorial Team"
                  : t("news:copy.authorNotSet", {
                      defaultValue: "Author not set",
                    })),
            })}
          </strong>
          {publishedAt && (
            <span>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="news:messages.published"
                defaults="Published <date/>"
                components={{ date: <ArticleDate value={publishedAt} /> }}
              />
            </span>
          )}
          {updatedAt && updatedAt !== publishedAt && (
            <span>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="news:messages.updated"
                defaults="Updated <date/>"
                components={{ date: <ArticleDate value={updatedAt} /> }}
              />
            </span>
          )}
          {value.game_version && (
            <span>
              {t("news:messages.gameVersion", {
                defaultValue: "Game version {{version}}",
                version: value.game_version,
              })}
            </span>
          )}
        </div>
      </header>
      {value.asset && (
        <figure className="news-cover">
          <ArticleImage
            source={value.asset}
            alt={value.asset_alt}
            placement="complete"
            position={images.hero}
            open={openImage}
          />
          <figcaption>{value.asset_source}</figcaption>
        </figure>
      )}
      {headings.length > 1 && (
        <nav
          className="news-contents"
          aria-label={t("content.articleContents", {
            defaultValue: "Article contents",
          })}
        >
          <SectionHeading>
            {t("content.inThisArticle", { defaultValue: "In this article" })}
          </SectionHeading>
          <ul>
            {headings.map(({ block, index }) => (
              <li key={index}>
                <a href={`#article-section-${String(index)}`}>{block.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="news-body">
        {value.blocks.map((block, index) => (
          <ContentBlock
            key={index}
            value={block}
            index={index}
            heading={block.level === 3 ? Subheading : SectionHeading}
            privateVideos={privateVideos}
            positions={images.blocks.at(index) ?? []}
            openImage={openImage}
          />
        ))}
      </div>
      <aside className="news-attribution">
        <SectionHeading>
          {t("content.sourcesAttribution", {
            defaultValue: "Sources & attribution",
          })}
        </SectionHeading>
        <p>{value.source}</p>
        {value.source_url && safeLink(value.source_url) && (
          <a href={value.source_url} rel="noopener noreferrer">
            {t("content.readTheSource", { defaultValue: "Read the source" })}
          </a>
        )}
      </aside>
      {items.length > 0 && (
        <MediaViewer
          {...viewer.props}
          items={items}
          label={t("news:messages.articleImages", {
            defaultValue: "{{title}} images",
            title,
          })}
        />
      )}
    </article>
  );
}

function ArticleDate({ value }: { value: string }) {
  const { locale } = useI18n("news");
  const dateFormat = new Intl.DateTimeFormat(
    locale === "en" ? "en-GB" : locale,
    { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" },
  );
  const date = new Date(value);
  return (
    <time dateTime={value}>
      {Number.isNaN(date.getTime())
        ? value.slice(0, 10)
        : dateFormat.format(date)}
    </time>
  );
}

/** An article picture that opens the shared viewer, like published account pictures. */
function ArticleImage({
  source,
  alt,
  lazy = false,
  placement = "content",
  position,
  open,
}: {
  source: string;
  alt: string;
  lazy?: boolean;
  placement?: "content" | "complete";
  position: number | undefined;
  open: (position: number, event: MouseEvent<HTMLElement>) => void;
}) {
  const { t, formatNumber } = useI18n("news");
  return (
    <div className="news-image">
      <ShopArtwork
        source={source}
        alt={alt}
        lazy={lazy}
        placement={placement}
      />
      {position !== undefined && (
        <button
          type="button"
          className="news-image-open"
          aria-label={t("news:messages.openPicture", {
            defaultValue: "Open picture {{number}} in viewer",
            number: formatNumber(position + 1),
          })}
          aria-haspopup="dialog"
          onClick={(event) => {
            open(position, event);
          }}
        >
          <span className="news-image-chip">
            <MediaGlyph kind="expand" />
          </span>
        </button>
      )}
    </div>
  );
}

function ContentBlock({
  value: b,
  index,
  heading: Heading,
  privateVideos,
  positions,
  openImage,
}: {
  value: Block;
  index: number;
  heading: "h2" | "h3" | "h4";
  privateVideos: boolean;
  positions: (number | undefined)[];
  openImage: (position: number, event: MouseEvent<HTMLElement>) => void;
}) {
  const { t } = useI18n("news");
  switch (b.kind) {
    case "heading":
      return (
        <Heading id={`article-section-${String(index)}`}>{b.text}</Heading>
      );
    case "paragraph":
      return <p>{b.text}</p>;
    case "quote":
      return <blockquote>{b.text}</blockquote>;
    case "code":
      return (
        <pre
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The bounded code region needs focus for native keyboard scrolling.
          tabIndex={0}
          aria-label={t("content.codeExample", {
            defaultValue: "Code example",
          })}
        >
          <code>{b.text}</code>
        </pre>
      );
    case "link":
      return safeLink(b.url) ? (
        <p>
          <a href={b.url} rel="noopener noreferrer">
            {b.text}
          </a>
        </p>
      ) : (
        <p>
          {t("news:messages.linkUnavailable", {
            defaultValue: "{{text}} · Link unavailable",
            text: b.text,
          })}
        </p>
      );
    case "list":
      return (
        <ul>
          {b.items?.map((text, i) => (
            <li key={i}>{text}</li>
          ))}
        </ul>
      );
    case "image":
      return (
        <figure>
          <ArticleImage
            source={b.url}
            alt={b.alt}
            lazy
            position={positions.at(0)}
            open={openImage}
          />
          <figcaption>
            {b.text}
            {b.source && ` · ${b.source}`}
          </figcaption>
        </figure>
      );
    case "video":
      return (
        <figure className="news-video">
          <ArticleVideo url={b.url} label={b.alt} grant={privateVideos} />
          <figcaption>
            {b.text}
            {b.text && b.source ? " · " : ""}
            {b.source}
          </figcaption>
        </figure>
      );
    case "gallery":
      return (
        <div
          className="news-image-row"
          role="group"
          aria-label={
            b.text ||
            t("news:copy.articleImages", { defaultValue: "Article images" })
          }
        >
          {b.images?.map((image, i) => (
            <figure key={i}>
              <ArticleImage
                source={image.url}
                alt={image.alt}
                lazy
                position={positions.at(i)}
                open={openImage}
              />
              <figcaption>
                {image.caption}
                {image.source && ` · ${image.source}`}
              </figcaption>
            </figure>
          ))}
        </div>
      );
    case "table":
      return (
        <div
          className="news-table"
          role="region"
          aria-label={b.text}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The named table region needs focus for native horizontal keyboard scrolling.
          tabIndex={0}
        >
          <table>
            <caption>{b.text}</caption>
            <thead>
              <tr>
                {b.headers?.map((text, i) => (
                  <th scope="col" key={i}>
                    {text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows?.map((row, i) => (
                <tr key={i}>
                  {row.map((text, j) => (
                    <td key={j}>{text}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** 16:9 article video (UX §6.2); no autoplay, loop or mute. */
function ArticleVideo({
  url,
  label,
  grant,
}: {
  url: string;
  label: string;
  grant: boolean;
}) {
  const { t } = useI18n("news");
  const id = videoBlockID(url);
  const [failed, setFailed] = useState("");
  const [granted, setGranted] = useState<{ id: string; url: string }>();
  useEffect(() => {
    if (!grant || !id) return;
    let active = true;
    videoGrant(id, "preview", "admin")
      .then((value) => {
        if (active) setGranted({ id, url: value });
      })
      .catch(() => {
        if (active) setFailed(url);
      });
    return () => {
      active = false;
    };
  }, [grant, id, url]);
  const media = useMediaOrigin();
  const src = grant
    ? granted?.id === id
      ? granted.url
      : ""
    : mediaURL(url, media);
  return (
    <div className="news-video-frame">
      {!id || failed === url ? (
        <p className="news-video-failure">
          {t("content.videoUnavailable", {
            defaultValue: "Video unavailable.",
          })}
        </p>
      ) : src ? (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- MEDIA202 UX §10: uploaded videos have no captions; the required video description is the text alternative.
        <video
          key={src}
          src={src}
          aria-label={label}
          controls
          playsInline
          preload="metadata"
          onError={() => {
            setFailed(url);
          }}
        />
      ) : null}
    </div>
  );
}
