import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
export { legacyAccountLoader as loader } from "../resale/legacy-loader.server";
import { AccountProduct } from "../resale/account-product";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.accountProduct", {
        defaultValue: "Account details — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  return <AccountProduct />;
}
