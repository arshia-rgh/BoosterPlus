import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { NewsIndex } from "../news/public";
import { loadNews } from "../news/loaders.server";
export const loader = loadNews;
export function headers() {
  return { "Cache-Control": "no-store" };
}
export function meta({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData: Awaited<ReturnType<typeof loadNews>> | undefined;
}) {
  return [
    {
      title: metadataTranslator(args)("pages.gameNews", {
        defaultValue: "News & guides — PLAYORA",
      }),
    },
    ...(!data
      ? [{ name: "robots", content: "noindex" }]
      : publicPageMetadata(args, {
          origin: data.origin,
          path: `/games/${data.slug}/news`,
        })),
  ];
}
export { NewsError as ErrorBoundary } from "../news/error";
export default NewsIndex;
