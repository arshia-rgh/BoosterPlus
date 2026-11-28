import { Loading } from "../ui/loading";
import { consentIssue } from "../orders/consent-issue";
import { paymentPage, PurchaseSteps } from "../orders/purchase-steps";
import { ActionFields } from "../ui/action-fields";
import { PurchaseReviewDialog } from "../orders/purchase-review-dialog";
import { BuyerBreakdown } from "./commission-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { termsPage } from "../orders/consent-terms";
import MarketFilters from "./market-filters";
import { accountsQuery } from "./market-query";
import AccountAlerts from "../availability/accounts";
import { FavoriteButton } from "../orders/favorites";
import "../ui/list-rows.css";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { z } from "../validation";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
  type Location,
} from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, get, post, sessionSchema } from "../identity/api";
import RequestJourney, {
  requestReference,
  recoverySchema,
  RequestSubmission,
} from "../orders/request-recovery";
import { sessionEventMatches } from "../identity/portal";
import { detailSchema } from "../orders/model";
import { useResource, type ResourceSeed } from "../orders/resource";
import {
  publicListingSchema,
  publicListingsSchema,
  type PublicListing,
} from "./model";

import { DetailBreadcrumb } from "../catalog/detail-breadcrumb";
import {
  AccountCard,
  AccountAgreementText,
  AccountDeliveryFacts,
  AccountDescription,
  AccountFacts,
  AccountPrice,
  ProductTerms,
} from "./account-presentation";
export { ProductTerms } from "./account-presentation";
import {
  AccountRequest,
  useWantedAccounts,
  useWantedSection,
  WantedAccounts,
  WantedTeaser,
} from "./wanted";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon } from "../ui/icon";
import { MobileActionBar } from "../ui/mobile-action-bar";
import { money } from "../ui/price";
import "./marketplace.css";
import { TilePlateSkeleton } from "../ui/tile-plate";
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
// Wanted accounts load once per game, independent of filters and pagination.
function GameMarket({
  gameSlug,
  seed,
}: {
  gameSlug: string;
  seed?: ListingsSeed | null | undefined;
}) {
  const wanted = useWantedAccounts(gameSlug);
  const section = useWantedSection();
  return (
    <MarketResults
      key={gameSlug}
      gameSlug={gameSlug}
      seed={seed}
      teaser={wanted.items.length > 0 && <WantedTeaser section={section} />}
      footer={
        !wanted.settled ? null : wanted.items.length ? (
          <WantedAccounts
            slug={gameSlug}
            items={wanted.items}
            section={section}
          />
        ) : (
          <AccountRequest slug={gameSlug} />
        )
      }
    />
  );
}
function MarketResults({
  gameSlug,
  teaser,
  footer,
  seed,
}: {
  gameSlug?: string | undefined;
  teaser?: ReactNode;
  footer?: ReactNode;
  seed?: ListingsSeed | null | undefined;
}) {
  const Container = gameSlug ? "section" : "main";
  const Heading = gameSlug ? "h2" : "h1";
  const CardHeading = gameSlug ? "h3" : "h2";
  const [params, setParams] = useSearchParams();
  const navigation = useLocation();
  const focusResults = z
    .object({ filtersApplied: z.literal(true) })
    .safeParse(navigation.state).success;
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
  function pageAfter(value: string) {
    const next = new URLSearchParams(query);
    if (serviceContext.service) next.set("service", serviceContext.service);
    next.set("after", value);
    setParams(next, { state: { filtersApplied: true } });
  }
  return (
    <Container
      id={gameSlug ? undefined : "main"}
      className={
        gameSlug
          ? "marketplace game-account-market"
          : "page catalog-page marketplace"
      }
    >
      <div className="market-browse-heading">
        {/* Inside a game the shell's h1 names the list (04 §7.1). */}
        {!gameSlug && <Heading>Accounts for sale</Heading>}
        <p className="market-sell-links">
          <Link
            to={
              gameSlug
                ? `/sell/new?slug=${encodeURIComponent(gameSlug)}`
                : "/sell/new"
            }
          >
            Sell an account →
          </Link>
          {teaser}
        </p>
      </div>
      {(() => {
        const list = (
          <>
            <MarketFilters
              params={params}
              gameSlug={gameSlug}
              apply={(values) => {
                setParams(
                  new URLSearchParams({ ...serviceContext, ...values }),
                  {
                    preventScrollReset: true,
                  },
                );
              }}
              clear={() => {
                setParams(serviceContext, { state: { filtersApplied: true } });
              }}
            />
            <ErrorNotice error={resource.error} />
            {resource.loading && (
              // The count line and one card in the real grid, so the listings that
              // replace them do not push the page down (CLS; DESIGN §15.6 item 31).
              <div role="status">
                <span className="ui-visually-hidden">
                  Loading available accounts…
                </span>
                <p className="market-result-count" aria-hidden="true">
                  &nbsp;
                </p>
                <div
                  className="account-card-grid plate-grid"
                  aria-hidden="true"
                >
                  <TilePlateSkeleton />
                </div>
              </div>
            )}
            {!!resource.error && (
              <Action onClick={resource.reload}>Try again</Action>
            )}
            {resource.data && !resource.error && (
              <>
                {/* Card titles are h3 under a section h2 (§2.3), like the
                    shop's "Products"; the game shell's h1 names the page. */}
                {gameSlug && <h2 className="sr-only">Listings</h2>}
                <p
                  ref={resultSummary}
                  tabIndex={-1}
                  className="market-result-count"
                  role="status"
                >
                  {resource.data.items.length}{" "}
                  {resource.data.items.length === 1 ? "account" : "accounts"} in
                  this view
                  {resource.data.next ? " · More available" : ""}
                </p>
                <div className="account-card-grid plate-grid">
                  {resource.data.items.map((row) => (
                    <AccountCard
                      key={row.id}
                      listing={row}
                      heading={CardHeading}
                      market={query}
                      globalMarket={!gameSlug}
                    />
                  ))}
                </div>
                {!resource.data.items.length && (
                  <p>
                    {[
                      "search",
                      "region",
                      "rank",
                      "slug",
                      "currency",
                      "max_minor",
                    ].some((key) => params.get(key)?.trim())
                      ? "No available accounts match these filters."
                      : after
                        ? "There are no more accounts in this view."
                        : "No accounts are available right now."}
                  </p>
                )}
                {resource.data.next && (
                  <Action
                    onClick={() => {
                      pageAfter(resource.data?.next ?? "");
                    }}
                  >
                    More accounts
                  </Action>
                )}
              </>
            )}
            {after && (
              <Action
                onClick={() => {
                  pageAfter("");
                }}
              >
                First accounts
              </Action>
            )}
            <Disclosure
              className="market-alerts"
              summary="Get notified about accounts"
            >
              <AccountAlerts {...(gameSlug ? { slug: gameSlug } : {})} />
            </Disclosure>
          </>
        );
        // AF4 (P-6): on the all-games list the results are one sunken band
        // under the heading; inside a game the shell's band holds them.
        return gameSlug ? list : <div className="market-band">{list}</div>;
      })()}
      {footer}
    </Container>
  );
}
function Purchase({
  listing,
  refreshing,
  refreshListing,
  base = "/accounts",
}: {
  listing: PublicListing;
  refreshing: boolean;
  refreshListing: () => void;
  base?: string;
}) {
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const submitting = useContext(RequestSubmission);
  const review = params.get("step") === "review";
  const inspectionPanel = useRef<HTMLElement>(null);
  const previousReview = useRef(review);
  useEffect(() => {
    if (previousReview.current && !review)
      inspectionPanel.current?.querySelector("button")?.focus();
    previousReview.current = review;
  }, [review]);
  function step(value: string) {
    setConsentMissing(null);
    setAcceptedReview("");
    const next = new URLSearchParams(params);
    if (value) next.set("step", value);
    else next.delete("step");
    setParams(next, { state: location.state, preventScrollReset: true });
  }
  const session = useResource("/auth/session", sessionSchema),
    [acceptedReview, setAcceptedReview] = useState(""),
    [consentMissing, setConsentMissing] = useState<APIError | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [key] = useState(() => requestReference(params) || crypto.randomUUID()),
    navigate = useNavigate();
  const total = listing.price?.amount_minor ?? listing.product.amount_minor;
  const discount = listing.price?.discount?.token ?? "";
  const reviewSearch = new URLSearchParams({ step: "review" });
  const reference = requestReference(params);
  if (reference) reviewSearch.set("request", reference);
  const reviewKey = JSON.stringify([
    listing.id,
    listing.release_id,
    listing.product.currency,
    total,
    discount,
    session.data?.user?.id,
    session.data?.terms_version,
  ]);
  const accept = acceptedReview === reviewKey;
  const conflict = error instanceof APIError && error.status === 409;
  if (acceptedReview && !accept) setAcceptedReview("");
  const lock = useRef(false);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const reloadSession = session.reload;
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) {
        generation.current++;
        setConsentMissing(null);
        setAcceptedReview("");
        setError(null);
        reloadSession();
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [reloadSession]);
  async function reserve() {
    if (
      lock.current ||
      busy ||
      refreshing ||
      session.loading ||
      session.error ||
      !session.data?.user ||
      session.data.mfa_required
    )
      return;
    if (!accept) {
      setConsentMissing(
        consentIssue(
          "accept_terms",
          "Accept the price and terms to reserve this account.",
        ),
      );
      return;
    }
    lock.current = true;
    submitting(true);
    const epoch = generation.current;
    const reservationKey = reference || key;
    const next = new URLSearchParams(params);
    next.set("request", reservationKey);
    setBusy(true);
    setError(null);
    try {
      // Commit the recovery reference first. post() cancels if the route changes
      // while it reads the session, so this navigation must not overlap it.
      await navigate("?" + next.toString(), {
        state: location.state,
        replace: true,
        preventScrollReset: true,
      });
      if (epoch !== generation.current) return;
      const existing = await get(
        `/me/order-requests/${reservationKey}`,
        recoverySchema,
        "customer",
      );
      if (epoch !== generation.current) return;
      if (existing.order_id) {
        const page = paymentPage(existing.order_id);
        await navigate(page.to, { state: page.state });
        return;
      }
      const result = await post(
        `/accounts/${listing.id}/reserve`,
        {
          request_key: reservationKey,
          release_id: listing.release_id,
          expected_amount: total,
          expected_discount: discount,
          currency: listing.product.currency,
          accept_terms: accept,
          terms_version: session.data.terms_version,
        },
        detailSchema,
      );
      if (epoch === generation.current) {
        const page = paymentPage(result.order.id);
        await navigate(page.to, { state: page.state });
      }
    } catch (cause) {
      if (epoch !== generation.current) return;
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) {
        setAcceptedReview("");
        refreshListing();
      }
    } finally {
      lock.current = false;
      submitting(false);
      setBusy(false);
    }
  }
  if (listing.state !== "published")
    return (
      <section
        className="account-purchase account-unavailable"
        aria-label="Account availability"
      >
        <AccountPrice listing={listing} />
        <p role="status">
          This account is {listing.state} and can’t be reserved right now.
        </p>
        <Link preventScrollReset to={base}>
          Browse available accounts
        </Link>
      </section>
    );
  return (
    <>
      <section
        ref={inspectionPanel}
        id="account-purchase"
        className="account-purchase"
        aria-label="Purchase this account"
      >
        {listing.product.commission ? (
          // One total (04 §7.2): the breakdown's Total is the key figure,
          // after Base · PLAYORA fee 5% (§6.8).
          <div className="account-total account-price-details">
            <span className="account-price-label">Purchase summary</span>
            <BuyerBreakdown
              price={listing.product.commission}
              listing={listing}
            />
          </div>
        ) : (
          <AccountPrice listing={listing} summary />
        )}
        <p className="account-delivery-note">
          <strong>
            Delivery in {listing.product.delivery_min_hours}–
            {listing.product.delivery_max_hours} hours
          </strong>
          <span>After verified payment</span>
        </p>
        <Action
          size="lg"
          onClick={() => {
            step("review");
          }}
        >
          Continue
        </Action>
        <p className="account-purchase-note">
          Nothing is reserved or charged yet.
        </p>
      </section>
      {!review && (
        // Phones and tablets: price and the step's primary (§7.5, 04 §7.2).
        <MobileActionBar
          price={money(listing.product.currency, total)}
          label="Continue"
          target="account-purchase"
          watch={["#account-purchase > .button"]}
          onClick={() => {
            step("review");
          }}
        />
      )}
      {review && (
        <PurchaseReviewDialog
          stepper={
            <PurchaseSteps
              current="review"
              back={
                // Back to the listing behind this review (§6.5); not while
                // the reservation is being placed.
                busy
                  ? undefined
                  : {
                      choose: {
                        onClick: () => {
                          step("");
                        },
                      },
                      details: {
                        onClick: () => {
                          step("");
                        },
                      },
                    }
              }
            />
          }
          item={`${listing.game} · ${listing.product.title}`}
          buyingTitle="Delivery & inspection"
          close={() => {
            step("");
          }}
          back={
            busy
              ? undefined
              : () => {
                  step("");
                }
          }
          busy={busy}
          buying={
            <>
              <AccountDeliveryFacts listing={listing} />
              {listing.product.commission && (
                // Base · fee (5%) · Total is part of what is accepted, so it
                // stays visible (§6.8, §6.9).
                <BuyerBreakdown
                  price={listing.product.commission}
                  listing={listing}
                />
              )}
              <Disclosure
                className="account-review-description"
                summary="Account details"
              >
                <AccountFacts listing={listing} />
                <AccountDescription listing={listing} />
              </Disclosure>
            </>
          }
          nextStep="After reserving, pay from your PLAYORA wallet before the deadline shown on your order."
          consent={
            !session.loading &&
            !session.error &&
            session.data?.user &&
            !session.data.mfa_required ? (
              <ActionFields error={consentMissing} busy={busy || refreshing}>
                <ConsentCheckbox
                  name="accept_terms"
                  label="I accept the price, buyer terms and site terms."
                  terms={<AccountAgreementText listing={listing} />}
                  termsTitle="Sale agreement and buyer terms"
                  version={session.data.terms_version}
                  termsUrl={termsPage(session.data.terms_version)}
                  binding={reviewKey}
                  checked={accept}
                  disabled={busy || refreshing}
                  onChange={(checked) => {
                    setAcceptedReview(checked ? reviewKey : "");
                    if (checked && conflict) setError(null);
                  }}
                />
              </ActionFields>
            ) : undefined
          }
          total={<AccountPrice listing={listing} />}
        >
          <ErrorNotice error={session.error} />
          {!!session.error && (
            <Action onClick={session.reload}>Check sign-in again</Action>
          )}
          {session.loading ? (
            <Loading compact label="Checking sign-in…" />
          ) : session.error ? null : !session.data?.user ||
            session.data.mfa_required ? (
            <Link
              className="button"
              to={`/login?returnTo=${encodeURIComponent(`${base}/${listing.id}?${reviewSearch.toString()}`)}`}
            >
              Sign in to reserve this account
            </Link>
          ) : (
            <fieldset disabled={busy || refreshing || session.loading}>
              <legend className="ui-visually-hidden">
                Reserve this exact account
              </legend>
              {conflict ? (
                <>
                  <p role="alert">
                    We couldn’t reserve this account with the details you
                    reviewed. Check its current price and availability before
                    confirming again.
                  </p>
                  <Action variant="secondary" onClick={refreshListing}>
                    Refresh price and availability
                  </Action>
                </>
              ) : (
                <ErrorNotice error={error} />
              )}
              <Action onClick={() => void reserve()}>
                {busy ? "Placing order…" : "Continue to payment"}
              </Action>
            </fieldset>
          )}
        </PurchaseReviewDialog>
      )}
    </>
  );
}
export function AccountProduct({
  gameSlug,
  initial,
}: {
  gameSlug?: string | undefined;
  initial?: ResourceSeed<PublicListing> | undefined;
}) {
  const Container = gameSlug ? "section" : "main";
  const base = gameSlug
    ? `/games/${encodeURIComponent(gameSlug)}/accounts`
    : "/accounts";
  const location: Location<unknown> = useLocation();
  const navigation: unknown = location.state;
  const market =
    typeof navigation === "object" &&
    navigation !== null &&
    "market" in navigation &&
    typeof navigation.market === "string" &&
    // Bounded filters may contain percent-encoded Unicode plus an opaque cursor.
    navigation.market.length <= 8192
      ? navigation.market
      : "";
  const returnBase =
    typeof navigation === "object" &&
    navigation !== null &&
    "globalMarket" in navigation &&
    navigation.globalMarket === true
      ? "/accounts"
      : base;
  const { id = "" } = useParams(),
    resource = useResource(
      `/accounts/${encodeURIComponent(id)}`,
      publicListingSchema,
      initial,
    );
  const listing =
    resource.data &&
    !resource.error &&
    (!gameSlug || resource.data.slug === gameSlug)
      ? resource.data
      : null;
  const availabilityAction = useRef<HTMLButtonElement>(null);
  const requestedListing = useRef<string | null>(null);
  function refreshAvailability() {
    requestedListing.current = id;
    resource.reload();
  }
  useEffect(() => {
    if (resource.loading || requestedListing.current !== id) return;
    requestedListing.current = null;
    const action = availabilityAction.current;
    if (action && document.activeElement === document.body) {
      action.focus({ preventScroll: true });
      action.scrollIntoView({ block: "center" });
    }
  }, [id, resource.loading, resource.error, listing]);
  const back = (
    <Link
      aria-label={
        listing && gameSlug ? "Back to account marketplace" : undefined
      }
      to={
        returnBase +
        (market ? "?" + new URLSearchParams(market).toString() : "")
      }
    >
      {listing && gameSlug ? "Accounts" : "← Account marketplace"}
    </Link>
  );
  const refresh = (
    // R-072, P-3: a text button, a purchase precondition rather than a
    // data refresh; the account still refreshes on focus and visibility.
    <button
      ref={availabilityAction}
      type="button"
      className="list-text-button"
      disabled={resource.loading}
      onClick={refreshAvailability}
    >
      Refresh availability &amp; terms
    </button>
  );
  return (
    <Container
      id={gameSlug ? undefined : "main"}
      className={
        gameSlug
          ? "marketplace game-account-market"
          : "page catalog-page marketplace"
      }
    >
      {listing && gameSlug ? (
        <DetailBreadcrumb game={listing.game} slug={gameSlug}>
          {back}
        </DetailBreadcrumb>
      ) : (
        back
      )}
      {!listing && (
        <div className="account-page-toolbar">
          <h1 data-detail-loading={resource.loading ? true : undefined}>
            Account details
          </h1>
        </div>
      )}
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading account…</p>}
      {!!resource.error && (
        <button
          ref={availabilityAction}
          type="button"
          className="button compact"
          onClick={refreshAvailability}
          disabled={resource.loading}
        >
          Try account again
        </button>
      )}
      {resource.data && gameSlug && resource.data.slug !== gameSlug && (
        <p role="status">
          This account is not available for this game. Choose an account from
          this game’s marketplace.
        </p>
      )}
      {listing && (
        <ProductTerms
          listing={listing}
          purchase={
            <RequestJourney>
              <Purchase
                key={listing.release_id}
                listing={listing}
                refreshing={resource.loading}
                refreshListing={resource.reload}
                base={base}
              />
            </RequestJourney>
          }
          help={
            <>
              {/* R-072: the two secondary actions are text buttons in one
                  row under the primary, with the support link. */}
              <div className="catalog-actions account-text-actions">
                {refresh}
                <FavoriteButton
                  kind="account"
                  slug={listing.slug}
                  pack={listing.id}
                  text
                />
                <Link to={`/support?listing=${encodeURIComponent(listing.id)}`}>
                  Ask about this account
                </Link>
              </div>
              <Disclosure
                className="market-alerts"
                summary="Availability notifications"
              >
                <AccountAlerts slug={listing.slug} listingID={listing.id} />
              </Disclosure>
              <Link
                className="standalone-link"
                to={`/games/${listing.slug}/reviews?service=account_sale`}
              >
                Account purchase reviews <Icon name="arrow-right" size="sm" />
              </Link>
            </>
          }
        />
      )}
    </Container>
  );
}
