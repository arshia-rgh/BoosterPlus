import type { RouterContextProvider } from "../portal-router";
import { loadGame } from "../catalog/loaders.server";
import {
  boostingPath,
  carriedQuery,
  customBoostKey,
  customBoostPath,
  movedPermanently,
} from "../catalog/boost-urls";

/**
 * D12: the route only redirects or answers 404, so its meta is the 404's:
 * the document needs a title (WCAG 2.4.2) and the page is not indexed.
 */
export function meta() {
  return [
    { title: "Option unavailable — PLAYORA" },
    { name: "robots", content: "noindex" },
  ];
}

/**
 * `/games/:slug/services/:service` moved to `/boosting/...` (D8; 03 §3.1).
 * Old links keep working through a 301; the guessed `/services/boosting`
 * goes to the boosting list instead of a 404.
 */
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider>;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  const release = await loadGame(params.slug, request, context);
  const services = release.configuration.services;
  const query = request ? new URL(request.url).searchParams : null;
  if (params.service === "boosting" || params.service === "boost")
    movedPermanently(
      boostingPath(release.slug) + (query ? carriedQuery(query, []) : ""),
    );
  const key = customBoostKey(params.service, services);
  if (!key || params.service === "custom")
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses to set the document HTTP status; this is its loader contract.
    throw new Response("Not found", { status: 404 });
  movedPermanently(
    customBoostPath(release.slug, key, services) +
      (query ? carriedQuery(query) : ""),
  );
}

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
