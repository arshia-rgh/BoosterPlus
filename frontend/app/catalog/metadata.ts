import {
  publicPageMetadata,
  metadataTranslator,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import type { Release } from "./model";
export function gameMetadata({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData?: Release & { public_origin: string | null };
} = {}) {
  if (!data)
    return [
      {
        title: metadataTranslator(args)("pages.gameServices", {
          defaultValue: "Game services — PLAYORA",
        }),
      },
      { name: "robots", content: "noindex" },
    ];
  return [
    { title: `${data.configuration.name} — PLAYORA` },
    { name: "description", content: data.configuration.description },
    ...publicPageMetadata(args, {
      origin: data.public_origin,
      path: `/games/${data.slug}`,
    }),
  ];
}
