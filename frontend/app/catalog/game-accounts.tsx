import { DetailBreadcrumb } from "./detail-breadcrumb";
import { useI18n } from "../i18n/provider";
import { Link, useLoaderData } from "../portal-router";
import {
  AccountMarket,
  PausedMarket,
  type ListingsSeed,
} from "../resale/market";
import type { AccountProduct } from "../resale/account-product";
import type { Release } from "./model";
import type { ResourceSeed } from "../orders/resource";
import type { PublicListing } from "../resale/model";
import { serviceAvailable } from "./public-discovery";
export function GameAccounts({
  detail: Detail,
}: {
  /** The account's own page. Passed in, so the list doesn't load its code. */
  detail?: typeof AccountProduct;
}) {
  const { t } = useI18n("catalog");
  const release = useLoaderData<
    Release & {
      initialAccount?: ResourceSeed<PublicListing>;
      initialListings?: ListingsSeed | null;
    }
  >();
  const Title = Detail ? "h1" : "h2";
  return (
    <section className="game-panel">
      {serviceAvailable(release, "accounts") ? (
        Detail ? (
          <Detail gameSlug={release.slug} initial={release.initialAccount} />
        ) : (
          <AccountMarket
            gameSlug={release.slug}
            seed={release.initialListings}
          />
        )
      ) : release.paused && !Detail ? (
        // The page's own notice above says so.
        <PausedMarket gameSlug={release.slug} />
      ) : (
        <>
          {Detail && (
            <DetailBreadcrumb
              slug={release.slug}
              game={release.configuration.name}
            >
              <Link to={`/games/${release.slug}/accounts`}>
                {t("services.accounts", { defaultValue: "Accounts" })}
              </Link>
            </DetailBreadcrumb>
          )}
          <Title>
            {t("gameAccounts.unavailable", {
              defaultValue: "Accounts are currently unavailable",
            })}
          </Title>
          <p>
            {t("gameAccounts.noNewPurchases", {
              defaultValue:
                "This game isn’t taking new account purchases. Your existing purchases are still in My account.",
            })}
          </p>
        </>
      )}
    </section>
  );
}
