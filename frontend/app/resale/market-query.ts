/**
 * The public listings query for the account market, shared by the page and
 * its route loaders, so the server's first read (round 7, CLS) and the
 * client's read use the same path and the seed is taken.
 */
export function accountsQuery(params: URLSearchParams, gameSlug?: string) {
  const after = params.get("after") ?? "";
  return new URLSearchParams({
    search: params.get("search") ?? "",
    region: params.get("region") ?? "",
    rank: params.get("rank") ?? "",
    slug: gameSlug ?? params.get("slug") ?? "",
    currency: params.get("currency") ?? "",
    max_minor: params.get("max_minor") ?? "",
    sort: params.get("sort") ?? (after ? "" : "newest"),
    after,
  }).toString();
}
