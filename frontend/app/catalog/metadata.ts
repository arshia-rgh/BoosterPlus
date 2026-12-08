import {
  publicPageMetadata,
  metadataTranslator,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import type { Release } from "./model";
import { publicDescription } from "./game-state";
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
  const description = publicDescription(data);
  return [
    { title: `${data.configuration.name} — PLAYORA` },
    ...(description ? [{ name: "description", content: description }] : []),
    ...publicPageMetadata(args, {
      origin: data.public_origin,
      path: `/games/${data.slug}`,
    }),
  ];
}
