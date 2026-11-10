import type { CatalogFigures } from "./catalog-figures";
import { useEvidenceClock } from "./public-metrics";

/** The smallest count worth showing; "1+" or "5+" undersell a shelf. */
export const minimumCount = 10;

export function countOf(floor: number | undefined) {
  return floor != null && floor >= minimumCount ? floor : undefined;
}

/**
 * The figures that may be shown right now. Anything loading, failed or past
 * its deadline is simply absent, so no figure needs a status message.
 */
export function useLiveFigures({
  data,
  failed,
}: {
  data: CatalogFigures | null;
  failed: boolean;
}) {
  const published = data?.activity;
  const now = useEvidenceClock([
    data?.stale_at ?? "",
    published?.stale_at ?? "",
  ]);
  if (!data || failed || now === 0 || Date.parse(data.stale_at) <= now)
    return null;
  const activity =
    published &&
    (published.orders_floor != null || published.customers_floor != null) &&
    Date.parse(published.stale_at) > now
      ? published
      : undefined;
  return { ...data, activity };
}

export type LiveFigures = NonNullable<ReturnType<typeof useLiveFigures>>;
