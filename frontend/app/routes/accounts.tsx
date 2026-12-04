import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { AccountMarket } from "../resale/market";
import { loadListingsSeed } from "../resale/listings-loader.server";
import { useLoaderData } from "../portal-router";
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
export async function loader({ request }: { request?: Request } = {}) {
  return { initialListings: await loadListingsSeed(request) };
}
export default function Page() {
  const data = useLoaderData<typeof loader>() as
    Awaited<ReturnType<typeof loader>> | undefined;
  return <AccountMarket seed={data?.initialListings} />;
}
