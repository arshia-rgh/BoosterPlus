import type { MetaArgs } from "../portal-router";
import { publicPageMetadata } from "../brand/public-metadata";
import { GameShop } from "../shop/public";
import { loadShopProduct } from "../catalog/product-loader.server";
export const loader = loadShopProduct;
export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
export function meta(args: Partial<MetaArgs<typeof loadShopProduct>> = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: `${args.loaderData?.initialProduct.data.definition.title || "Shop product"} — PLAYORA`,
    },
  ];
}
export default function Page() {
  return <GameShop detail />;
}
