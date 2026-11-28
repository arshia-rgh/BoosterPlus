import { DetailBreadcrumb } from "./detail-breadcrumb";
import { Link, useLoaderData } from "../portal-router";
import {
  AccountMarket,
  AccountProduct,
  type ListingsSeed,
} from "../resale/market";
import type { Release } from "./model";
import type { ResourceSeed } from "../orders/resource";
import type { PublicListing } from "../resale/model";
import { serviceAvailable } from "./public-discovery";
export function GameAccounts({ detail = false }: { detail?: boolean }) {
  const release = useLoaderData<
    Release & {
      initialAccount?: ResourceSeed<PublicListing>;
      initialListings?: ListingsSeed | null;
    }
  >();
  const Title = detail ? "h1" : "h2";
  return (
    <section className="game-panel">
      {serviceAvailable(release, "accounts") ? (
        detail ? (
          <AccountProduct
            gameSlug={release.slug}
            initial={release.initialAccount}
          />
        ) : (
          <AccountMarket
            gameSlug={release.slug}
            seed={release.initialListings}
          />
        )
      ) : (
        <>
          {detail && (
            <DetailBreadcrumb
              slug={release.slug}
              game={release.configuration.name}
            >
              <Link to={`/games/${release.slug}/accounts`}>Accounts</Link>
            </DetailBreadcrumb>
          )}
          <Title>Accounts are currently unavailable</Title>
          <p>
            This game isn’t taking new account purchases. Your existing
            purchases are still in My account.
          </p>
        </>
      )}
    </section>
  );
}
