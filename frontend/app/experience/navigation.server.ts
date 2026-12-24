import { loadCatalog } from "../catalog/loaders.server";
import { navigationGames, type NavGame } from "./navigation";

/** Header data is optional: a slow or failed catalog read never blocks a page. */
export async function loadNavigation(
  request: Request,
  timeoutMs = 1500,
): Promise<NavGame[] | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const listing = await Promise.race([
      loadCatalog(request, ""),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          resolve(null);
        }, timeoutMs);
      }),
    ]);
    return listing ? navigationGames(listing) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
