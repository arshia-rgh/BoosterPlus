import type { Package } from "./model";
import { PriceRange } from "../ui/price-range";
import type { PriceView } from "../ui/price";

/** Summarize selectable published options without inventing one fixed price. */
export function PackageTilePrice({
  pack,
  prices,
}: {
  pack: Package;
  prices?: Record<string, PriceView> | undefined;
}) {
  const ready = pack.variants.filter(
    (v) => v.preset_answers !== undefined && v.capacity !== 0,
  );
  const shown: PriceView[] = [];
  for (const v of ready.length ? ready : pack.variants) {
    const server = prices?.[`${pack.key}/${v.key}`];
    if (server) shown.push(server);
    else if (/^[1-9][0-9]{0,11}$/.test(v.amount_minor))
      shown.push({ currency: v.currency, amount_minor: v.amount_minor });
  }
  const deliveries = new Set(
    ready.map(
      (v) =>
        `Estimated ${String(v.delivery_min_hours)}–${String(v.delivery_max_hours)}h`,
    ),
  );
  return (
    <>
      <div className="package-tile-prices">
        {!shown.length && <strong>Price awaiting review</strong>}
        <PriceRange prices={shown} />
      </div>
      {ready.length > 0 && (
        <p className="immersive-meta">
          {deliveries.size === 1
            ? [...deliveries][0]
            : "Delivery varies by option"}
        </p>
      )}
      {ready.length !== 1 && (
        <p className="immersive-meta">
          {!ready.length
            ? pack.variants.some((v) => v.preset_answers !== undefined)
              ? "Currently unavailable"
              : "Being reviewed"
            : `${String(ready.length)} available options`}
        </p>
      )}
    </>
  );
}
