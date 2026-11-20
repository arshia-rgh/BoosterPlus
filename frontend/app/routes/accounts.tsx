import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { AccountMarket } from "../resale/market";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.accounts", {
        defaultValue: "Account marketplace — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  return <AccountMarket />;
}
