import { metadataTranslator } from "../brand/public-metadata";
import type { MetaArgs } from "../portal-router";
import { publicPageMetadata } from "../brand/public-metadata";
import { GameAccounts } from "../catalog/game-accounts";
import { AccountProduct } from "../resale/account-product";
import { loadAccountProduct } from "../catalog/product-loader.server";
export const loader = loadAccountProduct;
export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
export function meta(args: Partial<MetaArgs<typeof loadAccountProduct>> = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: `${args.loaderData?.initialAccount.data.product.title || metadataTranslator(args)("pages.gameAccountDetails", { defaultValue: "Game account details" })} — PLAYORA`,
    },
  ];
}
export default function Page() {
  return <GameAccounts detail={AccountProduct} />;
}
