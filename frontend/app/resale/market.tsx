import { useI18n } from "../i18n/provider";
import MarketFilters from "./market-filters";
import { accountsQuery } from "./market-query";
import { AccountAlertCard } from "../availability/account-alert-card";
import { FeaturedAccounts } from "../catalog/featured-accounts";
import { SavedAccountsProvider } from "../orders/save-account";
import { useContext, useEffect, useRef, useState } from "react";
import { z } from "../validation";
import {
  Link,
  useLocation,
  useNavigation,
  useSearchParams,
} from "../portal-router";
import { get } from "../identity/api";
import { useResource, type ResourceSeed } from "../orders/resource";
import {
  publicListingSchema,
  publicListingsSchema,
  type PublicListing,
} from "./model";
import { MarketCard, MarketSkeleton } from "./market-card";
import { AccountRequest, WantedAccounts } from "./wanted";
import { Icon } from "../ui/icon";
import "./marketplace.css";
import "../catalog/game-band.css";
import "../ui/world-tokens.css";
import "./market-board.css";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";

export type ListingsSeed = ResourceSeed<z.infer<typeof publicListingsSchema>>;
export function AccountMarket({
  gameSlug,
  seed,
}: {
  gameSlug?: string | undefined;
  /** The first page read by the route loader (round 7, CLS). */
  seed?: ListingsSeed | null | undefined;
}) {
  return gameSlug ? (
    <GameMarket gameSlug={gameSlug} seed={seed} />
  ) : (
    <MarketResults seed={seed} />
  );
}
/** A paused game has no list: only ways to hear about, or ask for, an account. */
export function PausedMarket({ gameSlug }: { gameSlug: string }) {
  return (
    <section className="market-browse">
      <AccountAlertCard slug={gameSlug} params={new URLSearchParams()}>
        <AccountRequest slug={gameSlug} />
      </AccountAlertCard>
    </section>
  );
}
function GameMarket({
  gameSlug,
  seed,
}: {
  gameSlug: string;
  seed?: ListingsSeed | null | undefined;
}) {
  const featured = useContext(FeaturedAccounts);
  return (
    <SavedAccountsProvider>
      <MarketResults key={gameSlug} gameSlug={gameSlug} seed={seed} />
      <AccountHighlights ids={featured} />
      <WantedAccounts slug={gameSlug} />
    </SavedAccountsProvider>
  );
}
/** The featured accounts, read with today's prices, as the list's own cards. */
function AccountHighlights({ ids }: { ids: readonly string[] }) {
  const { t } = useI18n("catalog");
  const key = ids.join();
  const [items, setItems] = useState<PublicListing[]>([]);
  useEffect(() => {
    const lifecycle = new AbortController();
    void Promise.allSettled(
      (key ? key.split(",") : []).map((id) =>
        get(
          `/accounts/${encodeURIComponent(id)}`,
          publicListingSchema,
          "customer",
          lifecycle.signal,
        ),
      ),
    ).then((results) => {
      if (!lifecycle.signal.aborted)
        setItems(
          results.flatMap((result) =>
            result.status === "fulfilled" && result.value.state === "published"
              ? result.value
              : [],
          ),
        );
    });
    return () => {
      lifecycle.abort();
    };
  }, [key]);
  // A single one only repeats an account of the list (F-09).
  if (items.length < 2) return null;
  return (
    <section className="market-section" aria-labelledby="account-highlights">
      <h2 id="account-highlights" className="game-h2">
        {t("gameDiscovery.accountHighlights", {
          defaultValue: "Account highlights",
        })}
      </h2>
      <ul className="market-cards">
        {items.map((row) => (
          <MarketCard
            key={row.id}
            listing={row}
            heading="h3"
            market=""
            globalMarket={false}
            eager={false}
          />
        ))}
      </ul>
    </section>
  );
}
function MarketResults({
  gameSlug,
  seed,
}: {
  gameSlug?: string | undefined;
  seed?: ListingsSeed | null | undefined;
}) {
  const { t } = useI18n("resale");
  const [params, setParams] = useSearchParams();
  const navigation = useLocation();
  const focusResults = z
    .object({ filtersApplied: z.literal(true) })
    .safeParse(navigation.state).success;
  // The filters show a choice at once, not only after the list has loaded.
  const loading = useNavigation().location;
  const latest =
    loading?.pathname === navigation.pathname
      ? new URLSearchParams(loading.search)
      : params;
  const resultSummary = useRef<HTMLParagraphElement>(null);
  const after = params.get("after") ?? "";
  const query = accountsQuery(params, gameSlug);
  const resource = useResource(
    `/accounts?${query}`,
    publicListingsSchema,
    seed,
  );
  const ready = !!resource.data && !resource.error;
  useEffect(() => {
    if (focusResults && ready) resultSummary.current?.focus();
  }, [focusResults, ready]);
  const serviceContext =
    gameSlug && !navigation.pathname.includes("/accounts")
      ? { service: "accounts" }
      : {};
  const pageAfter = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("after", value);
    else next.delete("after");
    // A cursor belongs to the order it was read in.
    next.set("sort", params.get("sort") ?? "newest");
    setParams(next, { state: { filtersApplied: true } });
  };
  const clear = () => {
    setParams(serviceContext, { preventScrollReset: true });
    // The button leaves with the empty state; keep focus in the filters.
    document.getElementById("market-search")?.focus();
  };
  const filtered = ["search", "region", "rank", "max_minor"]
    .concat(gameSlug ? [] : ["slug"])
    .some((key) => params.get(key)?.trim());
  const items = resource.data?.items ?? [];
  const list = (
    <section className="market-browse">
      {gameSlug ? (
        // The band's h1 names the page; this h2 keeps the cards' h3s in order.
        <h2 className="ui-visually-hidden">
          {t("market.listings", { defaultValue: "Listings" })}
        </h2>
      ) : (
        <div className="market-title">
          <h1 className="game-h1">
            {t("market.findYourNextAccount", {
              defaultValue: "Accounts for sale",
            })}
          </h1>
          <p className="game-lead">
            {t("market.checkedBeforeListed", {
              defaultValue: "Checked by our team before they are listed.",
            })}
          </p>
        </div>
      )}
      <MarketFilters
        params={latest}
        gameSlug={gameSlug}
        apply={(changes) => {
          setParams(
            (next) => {
              for (const [key, value] of Object.entries({
                ...serviceContext,
                ...changes,
                // The page cursor belongs to the old filters.
                after: "",
              }))
                if (value) next.set(key, value);
                else next.delete(key);
              return next;
            },
            { preventScrollReset: true },
          );
        }}
      />
      <div className="market-summary">
        <p
          ref={resultSummary}
          tabIndex={-1}
          className="market-count"
          role="status"
        >
          {resource.loading
            ? t("market.loadingAvailableAccounts", {
                defaultValue: "Loading available accounts…",
              })
            : ready &&
              t("market.accountResults", {
                defaultValue: "{{count, number}} accounts in this view",
                count: items.length,
              })}
        </p>
        <p className="market-links">
          <Link
            to={
              gameSlug
                ? `/sell/new?slug=${encodeURIComponent(gameSlug)}`
                : "/sell/new"
            }
          >
            {t("market.sellYourAccount", { defaultValue: "Sell an account" })}
          </Link>
        </p>
      </div>
      {!!resource.error && (
        <Note
          tone="danger"
          action={
            <Button variant="secondary" onClick={resource.reload}>
              {t("market.tryAccountsAgain", { defaultValue: "Try again" })}
            </Button>
          }
        >
          {t("market.accountsDidNotLoad", {
            defaultValue: "The accounts didn’t load.",
          })}
        </Note>
      )}
      {resource.loading ? (
        <ul className="market-cards">
          <MarketSkeleton globalMarket={!gameSlug} />
        </ul>
      ) : ready && items.length ? (
        <ul className="market-cards">
          {items.map((row, index) => (
            <MarketCard
              key={row.id}
              listing={row}
              heading={gameSlug ? "h3" : "h2"}
              market={query}
              globalMarket={!gameSlug}
              // On a game's list the picture behind the heading goes first.
              eager={!gameSlug && index < 3}
            />
          ))}
        </ul>
      ) : (
        ready && (
          <div className="market-empty">
            <span className="market-empty-icon" aria-hidden="true">
              <Icon name="magnifying-glass" />
            </span>
            <p>
              {filtered
                ? t("market.noAvailableAccountsMatchTheseFilters", {
                    defaultValue: "No accounts match these filters",
                  })
                : after
                  ? t("market.thereAreNoMoreAccountsInThis", {
                      defaultValue: "There are no more accounts in this view.",
                    })
                  : t("market.noAccountsAreAvailableRightNow", {
                      defaultValue: "No accounts for sale right now",
                    })}
            </p>
            {filtered && (
              <Button variant="secondary" onClick={clear}>
                {t("market.clearFilters", { defaultValue: "Clear filters" })}
              </Button>
            )}
          </div>
        )
      )}
      {(after || resource.data?.next) && (
        <div className="market-more">
          {after && (
            <Button
              variant="text"
              onClick={() => {
                pageAfter("");
              }}
            >
              <Icon name="arrow-left" directional />
              {t("market.firstAccounts", { defaultValue: "First accounts" })}
            </Button>
          )}
          {ready && resource.data?.next && (
            <Button
              variant="secondary"
              onClick={() => {
                pageAfter(resource.data?.next ?? "");
              }}
            >
              {t("market.moreAccounts", { defaultValue: "More accounts" })}
              <Icon name="arrow-right" directional />
            </Button>
          )}
        </div>
      )}
      <AccountAlertCard
        slug={gameSlug ?? params.get("slug") ?? ""}
        params={params}
      >
        <AccountRequest slug={gameSlug ?? params.get("slug") ?? ""} />
      </AccountAlertCard>
    </section>
  );
  return gameSlug ? (
    list
  ) : (
    <SavedAccountsProvider>
      <main id="main" className="wrap" data-register="world">
        {list}
      </main>
    </SavedAccountsProvider>
  );
}
