import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { releaseSchema, type Release } from "../catalog/model";
import { orderKind, type OrderSummary } from "./presentation";
import { joinSeparators } from "../ui/separators";
import type { Translator } from "../i18n/runtime";

type Named = Pick<OrderSummary, "kind" | "slug" | "service" | "package"> & {
  title?: string | undefined;
};

/**
 * R-076: an order's title names the product where the data allows.
 * - H3 (round 10): the backend's `title`, from the order's own immutable
 *   snapshot, comes first, for every kind ("514 Diamonds · Global").
 * - Without it, a fixed package is named by its package and a custom boost
 *   by its service, from the game's public catalog.
 * - Otherwise the kind ("Shop purchase"), never an invented name.
 */
export function productName(
  order: Named,
  release: Release | undefined,
  t?: Translator,
) {
  // K1 (round 11): a " · " in a title never starts a wrapped line.
  const title = order.title?.trim();
  if (title) return joinSeparators(title);
  const config = release?.configuration;
  if (order.kind === "package") {
    const pack = config?.packages.find((item) => item.key === order.package);
    if (pack?.name) return joinSeparators(pack.name);
  }
  if (order.kind === "custom") {
    const service = config?.services.find((item) => item.key === order.service);
    if (service?.name) return joinSeparators(service.name);
  }
  return orderKind(order.kind, t);
}

// One public catalog read per game for the page's lifetime.
const releases = new Map<string, Promise<Release | undefined>>();
function release(slug: string) {
  let found = releases.get(slug);
  if (!found) {
    found = get(
      `/catalog/games/${encodeURIComponent(slug)}`,
      releaseSchema,
    ).catch(() => {
      // A failed read leaves the kind as the title; try again next time.
      releases.delete(slug);
      return undefined;
    });
    releases.set(slug, found);
  }
  return found;
}

/** The product names for a list of orders, by order slug. */
export function useProductNames(
  orders: readonly Named[] | undefined,
  t?: Translator,
) {
  const slugs = [
    ...new Set(
      (orders ?? [])
        // Only orders without the backend's title need the catalog.
        .filter(
          (order) =>
            !order.title?.trim() &&
            (order.kind === "package" || order.kind === "custom"),
        )
        .map((order) => order.slug),
    ),
  ]
    .sort()
    .join(" ");
  const [loaded, setLoaded] = useState<ReadonlyMap<string, Release>>(
    () => new Map(),
  );
  useEffect(() => {
    if (!slugs) return;
    let live = true;
    void Promise.all(
      slugs
        .split(" ")
        .map(async (slug) => [slug, await release(slug)] as const),
    ).then((entries) => {
      if (!live) return;
      setLoaded(
        new Map(
          entries.flatMap(([slug, value]) => (value ? [[slug, value]] : [])),
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [slugs]);
  return (order: Named) => productName(order, loaded.get(order.slug), t);
}

/** Test seam: forget cached catalog reads. */
export function forgetProductNames() {
  releases.clear();
}
