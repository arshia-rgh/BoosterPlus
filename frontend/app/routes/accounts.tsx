import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { AccountMarket } from "../resale/market";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    { title: "Account marketplace — PLAYORA" },
  ];
}
export default function Page() {
  return <AccountMarket />;
}
