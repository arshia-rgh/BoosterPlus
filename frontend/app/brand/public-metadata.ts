import type { MetaArgs } from "react-router";
import { publicOrigin } from "./share";

export type PublicMetaArgs = Partial<MetaArgs>;

/** Keep distinct pages and agreement versions, dropping navigation/tracking state. */
export function canonicalPath(pathname: string, search = "") {
  let path = pathname.replace(/\/+$/, "") || "/";
  const input = new URLSearchParams(search);
  const query = new URLSearchParams();
  if (/^\/games\/[^/]+$/.test(path)) {
    const service = input.get("service");
    if (service === "accounts" || service === "shop" || service === "news")
      path += "/" + service;
    else if (
      service === "boost" ||
      ["custom", "packages"].includes(input.get("path") ?? "")
    ) {
      query.set("service", "boost");
      const boostType = input.get("path");
      if (boostType === "custom" || boostType === "packages")
        query.set("path", boostType);
    }
  }
  // A later page has different entries. Its cursor and filter context must not
  // canonicalize to the first page or a different filtered result set.
  let keys: string[] = [];
  if (path === "/games") keys = ["after"];
  else if (path === "/accounts" || /^\/games\/[^/]+\/accounts$/.test(path))
    keys = [
      "search",
      "region",
      "rank",
      "currency",
      "max_minor",
      "sort",
      "after",
    ];
  else if (/^\/games\/[^/]+\/shop$/.test(path))
    keys = ["q", "region", "category", "method", "sort", "after"];
  else if (/^\/games\/[^/]+\/news$/.test(path)) keys = ["q", "kind", "after"];
  else if (/^\/games\/[^/]+\/reviews$/.test(path))
    keys = ["service", "package", "after"];
  if (path === "/accounts") keys.push("slug");
  for (const key of keys) {
    const value = input.get(key);
    if (value) query.set(key, value);
  }
  if (path === "/terms" || path.startsWith("/policies/")) {
    const version = input.get("version");
    if (version) query.set("version", version);
  }
  return path + (query.size ? "?" + query.toString() : "");
}

export function publicPageMetadata(
  args: PublicMetaArgs = {},
  page?: { origin: string | null; path: string },
) {
  if (args.error) return [{ name: "robots", content: "noindex,follow" }];
  const root = args.matches?.find((match) => match.id === "root")?.loaderData;
  const configured =
    root &&
    typeof root === "object" &&
    "publicOrigin" in root &&
    typeof root.publicOrigin === "string"
      ? root.publicOrigin
      : undefined;
  const origin = publicOrigin(page ? (page.origin ?? undefined) : configured);
  const path = page?.path ?? args.location?.pathname;
  if (!origin || !path || !path.startsWith("/") || path.startsWith("//"))
    return [];
  return [
    {
      tagName: "link",
      rel: "canonical",
      href: origin + canonicalPath(path, args.location?.search),
    },
  ];
}
