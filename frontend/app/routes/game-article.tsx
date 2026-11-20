import { NewsArticle } from "../news/public";
import { loadArticle } from "../news/loaders.server";
import { articlePath } from "../news/model";
import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
export const loader = loadArticle;
export function headers() {
  return { "Cache-Control": "no-store" };
}
export function meta({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData: Awaited<ReturnType<typeof loadArticle>> | undefined;
}) {
  if (!data)
    return [
      {
        title: metadataTranslator(args)("pages.articleUnavailable", {
          defaultValue: "Article unavailable — PLAYORA",
        }),
      },
      { name: "robots", content: "noindex" },
    ];
  const value = data.article.definition;
  const links = data.origin
    ? publicPageMetadata(args, {
        origin: data.origin,
        path: articlePath(data.article.game_slug, value.slug),
      })
    : [];
  const canonical = links.find(
    (link) => "rel" in link && link.rel === "canonical",
  );
  return [
    { title: `${value.title} — PLAYORA` },
    { name: "description", content: value.summary },
    { property: "og:title", content: value.title },
    { property: "og:description", content: value.summary },
    { property: "og:type", content: "article" },
    ...(data.origin
      ? [
          ...links,
          ...(canonical && "href" in canonical
            ? [{ property: "og:url", content: canonical.href }]
            : []),
          ...(value.asset
            ? [{ property: "og:image", content: data.origin + value.asset }]
            : []),
        ]
      : []),
  ];
}
export { NewsError as ErrorBoundary } from "../news/error";
export default NewsArticle;
