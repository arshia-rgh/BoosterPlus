/**
 * Record section addresses (03 §3.1). Customer orders give each section a
 * path, `/orders/:id/<section>`, with Overview at `/orders/:id`; staff and
 * booster records keep `?section=`. Old `?section=` links still resolve.
 */
/**
 * Splits `/orders/:id[/section][/]` into the order base and its section, or
 * returns null for any other path. Plain string work: no backtracking regex.
 */
function customerOrderPath(pathname: string) {
  const parts = pathname.replace(/\/$/, "").split("/");
  if (parts[0] !== "" || parts[1] !== "orders" || !parts[2]) return null;
  if (parts.length > 4) return null;
  const section = parts[3];
  if (section !== undefined && !/^[a-z-]+$/.test(section)) return null;
  return { base: `/orders/${parts[2]}`, section };
}

/** Every section a customer order can have (any order kind). */
export const orderSections = [
  "overview",
  "messages",
  "progress",
  "delivery",
  "payment",
  "help",
] as const;

export function readSection(pathname: string, search: string) {
  const path = customerOrderPath(pathname)?.section;
  return path ?? new URLSearchParams(search).get("section");
}

export function sectionLocation(
  pathname: string,
  search: string,
  section: string,
) {
  const query = new URLSearchParams(search);
  const order = customerOrderPath(pathname);
  if (!order) {
    query.set("section", section);
    return { pathname, search: `?${query.toString()}` };
  }
  query.delete("section");
  return {
    pathname: section === "overview" ? order.base : `${order.base}/${section}`,
    search: query.size ? `?${query.toString()}` : "",
  };
}
