import { metadataTranslator } from "../brand/public-metadata";
import type { RouterContextProvider } from "../portal-router";
import { configuredPublicOrigin } from "../brand/origin.server";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadGame } from "../catalog/loaders.server";
import { boostingOff } from "../catalog/boost-urls";
import { capabilitiesFor } from "../catalog/public-discovery";
import type { Release } from "../catalog/model";
import { BoostingPage } from "../catalog/game-pages";

/** `/games/:slug/boosting` (D8; 04 §5.1). */
export function meta({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData?: Release & { public_origin: string | null };
} = {}) {
  if (!data)
    return [
      {
        title: metadataTranslator(args)("pages.gameBoosting", {
          defaultValue: "Boosting — PLAYORA",
        }),
      },
      { name: "robots", content: "noindex" },
    ];
  const name = data.configuration.name;
  // A paused service keeps its page for returning buyers but is not indexed.
  const paused =
    capabilitiesFor(data).find((item) => item.service === "boost")?.state ===
    "paused";
  return [
    ...(paused ? [{ name: "robots", content: "noindex,follow" }] : []),
    {
      title: metadataTranslator(args)("boosting.title", {
        game: name,
        defaultValue: "{{game}} boosting — PLAYORA",
      }),
    },
    {
      name: "description",
      content: metadataTranslator(args)("boosting.description", {
        game: name,
        defaultValue:
          "Fixed rank packages and custom boosts for {{game}}, priced before you pay.",
      }),
    },
    ...publicPageMetadata(args, {
      origin: data.public_origin,
      path: `/games/${data.slug}/boosting`,
    }),
  ];
}
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider> | undefined;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  const release = await loadGame(params.slug, request, context);
  if (boostingOff(capabilitiesFor(release)))
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses to set the document HTTP status; this is its loader contract.
    throw new Response("Not found", { status: 404 });
  return { ...release, public_origin: configuredPublicOrigin() };
}
export default BoostingPage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
