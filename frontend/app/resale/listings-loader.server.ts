import { loadPublicSeed } from "../catalog/discovery-loader.server";
import { accountsQuery } from "./market-query";
import { publicListingsSchema } from "./model";

/**
 * The account market's first page, read on the server (round 7): a list
 * arriving after hydration pushed the alerts, wanted accounts and FAQ down
 * (CLS 0.088–0.098 at 768). A slow or failed read leaves the client read.
 */
export function loadListingsSeed(
  request: Request | undefined,
  gameSlug?: string,
) {
  if (gameSlug !== undefined && !/^[a-z][a-z0-9-]{0,79}$/.test(gameSlug))
    return Promise.resolve(null);
  const params = request ? new URL(request.url).searchParams : null;
  if (!params) return Promise.resolve(null);
  return loadPublicSeed(
    request,
    `/accounts?${accountsQuery(params, gameSlug)}`,
    publicListingsSchema,
  );
}
