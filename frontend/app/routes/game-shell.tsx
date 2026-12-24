import {
  Outlet,
  useLoaderData,
  type RouterContextProvider,
} from "../portal-router";
import { loadGame } from "../catalog/loaders.server";
import { loadDiscoverySeed } from "../catalog/discovery-loader.server";
import { GameShell } from "../catalog/game-shell";
import type { Release } from "../catalog/model";
import { routePath } from "../i18n/locale";
export { GameUnavailable as ErrorBoundary } from "../catalog/game-shell";
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider>;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  // Round 7: a game list page's featured offers start with the page, so a
  // row arriving after hydration never pushes its list, alerts or FAQ down
  // (CLS). The hub reads its own (routes/game), and a detail page (a
  // package, item, account or article) shows no featured row.
  const pathname = request ? routePath(new URL(request.url)) : "";
  const seeded =
    !!pathname &&
    !/^\/games\/[^/]+\/?$/.test(pathname) &&
    !/^\/games\/[^/]+\/(accounts|packages|services|boosting|shop|news)\/[^/]+\/?$/.test(
      pathname,
    );
  const [release, initialDiscovery] = await Promise.all([
    loadGame(params.slug, request, context),
    seeded ? loadDiscoverySeed(request, params.slug) : null,
  ]);
  return { ...release, initialDiscovery };
}
export default function GameRouteShell() {
  return (
    <GameShell release={useLoaderData<Release>()}>
      <Outlet />
    </GameShell>
  );
}
