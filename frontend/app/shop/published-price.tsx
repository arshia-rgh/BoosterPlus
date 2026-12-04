import { formatQuantity } from "./price-format";
import { useI18n } from "../i18n/provider";
import { PriceRange } from "../ui/price-range";
import type { PriceView } from "../ui/price";
import type { PublicProduct } from "./model";

/** Published offer totals; the accepted quote remains the checkout authority. */
export function PublishedPrice({
  product,
  detail = false,
}: {
  product: PublicProduct;
  detail?: boolean;
}) {
  const { t, formatNumber, locale } = useI18n("shop");
  const variants = product.definition.variants.filter((v) => v.enabled);
  const supplier = product.definition.supplier;
  const shown: PriceView[] = [];
  const prices = new Map<string, { low: bigint; high: bigint }>();
  for (const v of variants) {
    // Supplier publication already prices its minimum quantity, including fractions.
    const amount =
      BigInt(v.unit_amount_minor) * (supplier ? 1n : BigInt(v.min_quantity));
    shown.push(
      product.prices?.[v.key] ?? {
        currency: v.currency,
        amount_minor: amount.toString(),
      },
    );
    const prior = prices.get(v.currency);
    prices.set(v.currency, {
      low: prior && prior.low < amount ? prior.low : amount,
      high: prior && prior.high > amount ? prior.high : amount,
    });
  }
  if (!prices.size) return null;
  const quantities = new Set(variants.map((v) => v.min_quantity));
  const minimum = variants[0]?.min_quantity ?? 1;
  // R-066: cards never carry "For quantity …"; the item page states the
  // quantity its price is for.
  const note =
    supplier && supplier.quantity.kind !== "one"
      ? detail
        ? t("publishedPrice.forQuantity", {
            defaultValue: "For quantity {{quantity}}",
            quantity: formatQuantity(supplier.quantity.min, locale),
          })
        : ""
      : !supplier && quantities.size === 1 && minimum > 1
        ? t("publishedPrice.forItems", {
            defaultValue_one: "For {{amount}} item",
            defaultValue: "For {{amount}} items",
            count: minimum,
            amount: formatNumber(minimum),
          })
        : !supplier && quantities.size > 1
          ? t("publishedPrice.atEachOptionSMinimumQuantity", {
              defaultValue: "At each option’s minimum quantity",
            })
          : [...prices.values()].some(({ low, high }) => low !== high)
            ? t("publishedPrice.byOption", { defaultValue: "By option" })
            : "";
  return (
    <div className="shop-published-price" data-detail={detail}>
      <PriceRange prices={shown} detail={detail} />
      {note && <small>{note}</small>}
    </div>
  );
}
