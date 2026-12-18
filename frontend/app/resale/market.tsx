import { localizedText } from "../i18n/message";
import { resaleState } from "./labels";
import { useI18n } from "../i18n/provider";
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
  const { t } = useI18n("resale");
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
        {!gameSlug && (
          <Heading>
            {t("market.findYourNextAccount", {
              defaultValue: "Accounts for sale",
            })}
          </Heading>
        )}
        <p className="market-sell-links">
          <Link
            to={
              gameSlug
                ? `/sell/new?slug=${encodeURIComponent(gameSlug)}`
                : "/sell/new"
            }
          >
            {t("market.sellAnAccount", { defaultValue: "Sell an account →" })}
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
                  {t("market.loadingAvailableAccounts", {
                    defaultValue: "Loading available accounts…",
                  })}
                </span>
                <p className="market-result-count" aria-hidden="true">
                  {"\u00a0"}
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
              <Action onClick={resource.reload}>
                {t("market.tryAccountsAgain", { defaultValue: "Try again" })}
              </Action>
            )}
            {resource.data && !resource.error && (
              <>
                {/* Card titles are h3 under a section h2 (§2.3), like the
                    shop's "Products"; the game shell's h1 names the page. */}
                {gameSlug && (
                  <h2 className="sr-only">
                    {t("market.listings", { defaultValue: "Listings" })}
                  </h2>
                )}
                <p
                  ref={resultSummary}
                  tabIndex={-1}
                  className="market-result-count"
                  role="status"
                >
                  {t("market.accountResults", {
                    defaultValue: "{{count, number}} accounts in this view",
                    count: resource.data.items.length,
                  })}
                  {resource.data.next
                    ? t("market.moreAvailable", {
                        defaultValue: " · More available",
                      })
                    : ""}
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
                      ? t("market.noAvailableAccountsMatchTheseFilters", {
                          defaultValue:
                            "No available accounts match these filters.",
                        })
                      : after
                        ? t("market.thereAreNoMoreAccountsInThis", {
                            defaultValue:
                              "There are no more accounts in this view.",
                          })
                        : t("market.noAccountsAreAvailableRightNow", {
                            defaultValue:
                              "No accounts are available right now.",
                          })}
                  </p>
                )}
                {resource.data.next && (
                  <Action
                    onClick={() => {
                      pageAfter(resource.data?.next ?? "");
                    }}
                  >
                    {t("market.moreAccounts", {
                      defaultValue: "More accounts",
                    })}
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
                {t("market.firstAccounts", { defaultValue: "First accounts" })}
              </Action>
            )}
            <Disclosure
              className="market-alerts"
              summary={t("market.getNotifiedAboutAccounts", {
                defaultValue: "Get notified about accounts",
              })}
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
  const { t, formatMoney } = useI18n("resale");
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
    setParams(
      (next) => {
        if (value) next.set("step", value);
        else next.delete("step");
        return next;
      },
      { state: location.state, preventScrollReset: true },
    );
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
          localizedText("resale:market.acceptThePriceAndTermsToReserve", {
            defaultValue: "Accept the price and terms to reserve this account.",
          }),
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
        aria-label={t("market.accountAvailability", {
          defaultValue: "Account availability",
        })}
      >
        <AccountPrice listing={listing} />
        <p role="status">
          {t("market.thisAccountIsItCannotBe", {
            defaultValue:
              "This account is {{state}} and can’t be reserved right now.",
            state: resaleState(listing.state, t),
          })}
        </p>
        <Link preventScrollReset to={base}>
          {t("market.browseAvailableAccounts", {
            defaultValue: "Browse available accounts",
          })}
        </Link>
      </section>
    );
  return (
    <>
      <section
        ref={inspectionPanel}
        id="account-purchase"
        className="account-purchase"
        aria-label={t("market.purchaseThisAccount", {
          defaultValue: "Purchase this account",
        })}
      >
        {listing.product.commission ? (
          // One total (04 §7.2): the breakdown's Total is the key figure,
          // after Base · PLAYORA fee 5% (§6.8).
          <div className="account-total account-price-details">
            <span className="account-price-label">
              {t("market.purchaseSummary", {
                defaultValue: "Purchase summary",
              })}
            </span>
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
            {t("market.deliveryInHours", {
              defaultValue:
                "Delivery in {{deliveryMinHours}}–{{deliveryMaxHours}} hours",
              deliveryMinHours: listing.product.delivery_min_hours,
              deliveryMaxHours: listing.product.delivery_max_hours,
            })}
          </strong>
          <span>
            {t("market.afterVerifiedPayment", {
              defaultValue: "After verified payment",
            })}
          </span>
        </p>
        <Action
          variant="primary"
          size="lg"
          onClick={() => {
            step("review");
          }}
        >
          {t("market.continue", { defaultValue: "Continue" })}
        </Action>
        <p className="account-purchase-note">
          {t("market.nothingIsReservedOrChargedYet", {
            defaultValue: "Nothing is reserved or charged yet.",
          })}
        </p>
      </section>
      {!review && (
        // Phones and tablets: price and the step's primary (§7.5, 04 §7.2).
        <MobileActionBar
          price={formatMoney(total, listing.product.currency)}
          label={t("market.continue", { defaultValue: "Continue" })}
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
          buyingTitle={t("market.deliveryInspection", {
            defaultValue: "Delivery & inspection",
          })}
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
                summary={t("market.accountDetails", {
                  defaultValue: "Account details",
                })}
              >
                <AccountFacts listing={listing} />
                <AccountDescription listing={listing} />
              </Disclosure>
            </>
          }
          nextStep={t("market.afterReservingPayFromYourPLAYORAWallet", {
            defaultValue:
              "After reserving, pay from your PLAYORA wallet before the deadline shown on your order.",
          })}
          consent={
            !session.loading &&
            !session.error &&
            session.data?.user &&
            !session.data.mfa_required ? (
              <ActionFields error={consentMissing} busy={busy || refreshing}>
                <ConsentCheckbox
                  name="accept_terms"
                  label={t("market.iAcceptThePriceBuyerTermsAnd", {
                    defaultValue:
                      "I accept the price, buyer terms and site terms.",
                  })}
                  terms={<AccountAgreementText listing={listing} />}
                  termsTitle={t("market.saleAgreementAndBuyerTerms", {
                    defaultValue: "Sale agreement and buyer terms",
                  })}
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
            <Action onClick={session.reload}>
              {t("market.checkSignInAgain", {
                defaultValue: "Check sign-in again",
              })}
            </Action>
          )}
          {session.loading ? (
            <Loading
              compact
              label={t("market.checkingSignIn", {
                defaultValue: "Checking sign-in…",
              })}
            />
          ) : session.error ? null : !session.data?.user ||
            session.data.mfa_required ? (
            <Link
              className="button"
              to={`/login?returnTo=${encodeURIComponent(`${base}/${listing.id}?${reviewSearch.toString()}`)}`}
            >
              {t("market.signInToReserveThisAccount", {
                defaultValue: "Sign in to reserve this account",
              })}
            </Link>
          ) : (
            <fieldset disabled={busy || refreshing || session.loading}>
              <legend className="ui-visually-hidden">
                {t("market.reserveThisExactAccount", {
                  defaultValue: "Reserve this exact account",
                })}
              </legend>
              {conflict ? (
                <>
                  <p role="alert">
                    {t("market.weCouldnTReserveThisAccountWithThe", {
                      defaultValue:
                        "We couldn’t reserve this account with the details you reviewed. Check its current price and availability before confirming again.",
                    })}
                  </p>
                  <Action variant="secondary" onClick={refreshListing}>
                    {t("market.refreshPriceAndAvailability", {
                      defaultValue: "Refresh price and availability",
                    })}
                  </Action>
                </>
              ) : (
                <ErrorNotice error={error} />
              )}
              <Action variant="primary" onClick={() => void reserve()}>
                {busy
                  ? t("market.placingOrder", { defaultValue: "Placing order…" })
                  : t("market.continueToPayment", {
                      defaultValue: "Continue to payment",
                    })}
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
  const { t, locale } = useI18n("resale");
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
        listing && gameSlug
          ? t("market.backToAccountMarketplace", {
              defaultValue: "Back to account marketplace",
            })
          : undefined
      }
      to={
        returnBase +
        (market ? "?" + new URLSearchParams(market).toString() : "")
      }
    >
      {listing && gameSlug
        ? t("market.accounts", { defaultValue: "Accounts" })
        : (locale === "ar" ? "→ " : "← ") +
          t("market.accountMarketplace", {
            defaultValue: "Account marketplace",
          })}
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
      {t("market.refreshAvailabilityTerms", {
        defaultValue: "Refresh availability & terms",
      })}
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
            {t("market.accountDetails", { defaultValue: "Account details" })}
          </h1>
        </div>
      )}
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("market.loadingAccount", { defaultValue: "Loading account…" })}
        </p>
      )}
      {!!resource.error && (
        <button
          ref={availabilityAction}
          type="button"
          className="button compact"
          onClick={refreshAvailability}
          disabled={resource.loading}
        >
          {t("market.tryAccountAgain", { defaultValue: "Try account again" })}
        </button>
      )}
      {resource.data && gameSlug && resource.data.slug !== gameSlug && (
        <p role="status">
          {t("market.thisAccountIsNotAvailableForThis", {
            defaultValue:
              "This account is not available for this game. Choose an account from this game’s marketplace.",
          })}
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
                  {t("market.askAboutThisAccount", {
                    defaultValue: "Ask about this account",
                  })}
                </Link>
              </div>
              <Disclosure
                className="market-alerts"
                summary={t("market.availabilityNotifications", {
                  defaultValue: "Availability notifications",
                })}
              >
                <AccountAlerts slug={listing.slug} listingID={listing.id} />
              </Disclosure>
              <Link
                className="standalone-link"
                to={`/games/${listing.slug}/reviews?service=account_sale`}
              >
                {t("market.accountPurchaseReviews", {
                  defaultValue: "Account purchase reviews",
                })}
                <Icon name="arrow-right" size="sm" />
              </Link>
            </>
          }
        />
      )}
    </Container>
  );
}
