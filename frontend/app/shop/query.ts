/**
 * The shop's filters as an address names them. Code delivery is not offered
 * (DESIGN §7.4), so an old link to that filter opens the shop without it,
 * from the first page.
 */
export function shopQuery(search: URLSearchParams) {
  if (search.get("method") !== "code") return search;
  const query = new URLSearchParams(search);
  query.delete("method");
  query.delete("after");
  return query;
}
