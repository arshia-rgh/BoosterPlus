import { resaleState } from "./labels";
import { useI18n } from "../i18n/provider";
import { Loading } from "../ui/loading";
import { consentIssue } from "../orders/consent-issue";
import { paymentPage } from "../orders/purchase-steps";
import { ActionFields } from "../ui/action-fields";
import { PurchaseReviewDialog } from "../orders/purchase-review-dialog";
import { DialogsSuspended } from "../ui/primitives/dialog";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { termsPage } from "../orders/consent-terms";
import {
  AccountAlertDialog,
  AlertSaved,
  useAccountAlert,
} from "../availability/account-alert-card";
import {
  SaveAccountButton,
  SavedAccountsProvider,
} from "../orders/save-account";
import { percentLabel } from "../ui/price";
import { TitleText } from "../ui/title-text";
import { Trans } from "react-i18next";
import {
  lazy,
  Suspense,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
  type Location,
} from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, holdPeople, post, sessionSchema } from "../identity/api";
import { SwitchedNotice, useShownUser } from "../identity/shown-user";
import { requestReference } from "../orders/request-recovery";
import { useSavedRequest } from "../shop/saved-request";
import { StatusPill } from "../ui/list-rows";
import { sessionEventMatches } from "../identity/portal";
import { detailSchema } from "../orders/model";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { MissingContent } from "../catalog/missing-content";
import { useResource, type ResourceSeed } from "../orders/resource";
import { publicListingSchema, type PublicListing } from "./model";
import { AccountAgreementText } from "./account-blocks";
import { AccountPage, accountLine, BuyRows } from "./account-page";
import { Icon } from "../ui/icon";
import "./marketplace.css";
import "../catalog/game-band.css";
import "../ui/world-tokens.css";
import "./market-board.css";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { uncertain } from "../support/chat-state";

const AskAccount = lazy(() => import("../support/ask-account"));
/** What was confirmed; a retry sends exactly this again (#916). */
type Reservation = {
  request_key: string;
  release_id: string;
  expected_amount: string;
  expected_discount: string;
  currency: string;
  accept_terms: boolean;
  terms_version: string;
};
/** 409: the price or terms changed. 404: someone else has just taken it. */
function notForSaleAsReviewed(error: unknown) {
  return (
    error instanceof APIError && (error.status === 409 || error.status === 404)
  );
}

/** Opened again, the window starts at its title: back to the pressed button. */
function backToConfirm(dialog: Element | null) {
  if (dialog?.contains(document.activeElement?.closest("h2") ?? null))
    dialog
      .querySelector<HTMLElement>(".account-confirm .button")
      ?.focus({ preventScroll: true });
}

function Purchase({
  listing,
  refreshing,
  failed,
  refreshListing,
  startNew,
  base = "/accounts",
}: {
  listing: PublicListing;
  refreshing: boolean;
  /** The last reading failed: what is shown may be old, so it can't be bought. */
  failed: boolean;
  refreshListing: () => void;
  /** Clears the address and mounts an empty form. */
  startNew: () => void;
  base?: string;
}) {
  const { t, i18n, locale } = useI18n("resale");
  const alert = useAccountAlert();
  const titleID = useId();
  const newTabID = useId();
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const open = listing.state === "published";
  const review = params.get("step") === "review" && open;
  const inspectionPanel = useRef<HTMLElement>(null);
  const previousReview = useRef(review);
  // The saved-request card above closed the review: the focus goes there.
  const quiet = useRef(false);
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
    [pending, setPending] = useState<Reservation | null>(null),
    // The kept request was sent before, and its answer was lost.
    [retry, setRetry] = useState(false),
    // Whose question is being written.
    [asker, setAsker] = useState<string | null>(null),
    [key] = useState(() => crypto.randomUUID()),
    navigate = useNavigate();
  const total = listing.price?.amount_minor ?? listing.product.amount_minor;
  const discount = listing.price?.discount?.token ?? "";
  const reviewSearch = new URLSearchParams({ step: "review" });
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
  const conflict = notForSaleAsReviewed(error);
  const switched = useShownUser("customer", session.data?.user?.id);
  if (acceptedReview && !accept) setAcceptedReview("");
  // A question never passes to the next person who signs in here.
  const person = session.data?.user?.id;
  if (asker && person && asker !== person) setAsker(null);
  const lock = useRef(false);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const reloadSession = session.reload;
  const forget = () => {
    generation.current++;
    setConsentMissing(null);
    setAcceptedReview("");
    setError(null);
    setPending(null);
    setRetry(false);
    reloadSession();
  };
  const changed = useEffectEvent((event: Event) => {
    if (sessionEventMatches(event, "customer")) forget();
  });
  useEffect(() => {
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  const request = useSavedRequest({
    held: !!pending,
    refused: !!error,
    user: session.data ? (session.data.user?.id ?? "") : undefined,
    forget,
    startNew,
    words: {
      missing: t("market.savedRequestMissing", {
        defaultValue:
          "We haven’t found a saved order yet. If another tab is still sending it, check again first. Otherwise, review the account again below.",
      }),
      signedOut: t("market.savedRequestSignedOut", {
        defaultValue:
          "Sign in to recover a saved order. Your acceptance was not saved.",
      }),
    },
  });
  if (request.reference) reviewSearch.set("request", request.reference);
  const lost = !!pending && !!error;
  // The buy card takes over from the review when a card about the request
  // appears above it, or when the account is no longer what was sent.
  const found = !!request.card && !request.waiting;
  const moved =
    lost &&
    (pending.release_id !== listing.release_id ||
      pending.expected_amount !== total);
  const closeReview = useEffectEvent(() => {
    if (!review) return;
    quiet.current = found;
    step("");
  });
  useEffect(() => {
    if (found || moved) closeReview();
  }, [found, moved]);
  // The review closed, and the focus has yet to reach the card.
  const returning = useRef(false);
  useEffect(() => {
    if (previousReview.current && !review) returning.current = true;
    previousReview.current = review;
    // The card is hidden while it looks for a saved request.
    if (!returning.current || request.waiting) return;
    returning.current = false;
    (quiet.current
      ? document.querySelector<HTMLElement>(".shop-saved-request h2")
      : inspectionPanel.current?.querySelector<HTMLElement>(
          // Sold or reserved meanwhile: the sentence says so.
          "p[tabindex], button:not(:disabled), a",
        )
    )?.focus();
    quiet.current = false;
  }, [review, request.waiting]);
  // What went wrong is read before the buttons under it are pressed again.
  useEffect(() => {
    if (!review || !error || request.waiting) return;
    let frame = 0;
    const show = () => {
      const dialog =
        document.querySelector<HTMLDialogElement>(".account-reserve");
      // It opens again a moment after the check for a saved request.
      if (dialog && !dialog.open) frame = requestAnimationFrame(show);
      for (const part of [
        ".form-dialog-foot",
        ":is(.ui-note[role='alert'], .error-notice)",
      ])
        dialog?.querySelector(part)?.scrollIntoView({ block: "nearest" });
      backToConfirm(dialog);
    };
    show();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [review, error, request.waiting]);
  // Again once the account has been read: the button was locked until then.
  // Without the scroll: it is also read again on every return to the page.
  useEffect(() => {
    if (review && error && !refreshing)
      backToConfirm(document.querySelector(".account-reserve"));
  }, [review, error, refreshing]);
  async function reserve() {
    const user = session.data?.user;
    if (
      lock.current ||
      (!pending && (refreshing || failed)) ||
      session.loading ||
      session.error ||
      !session.data ||
      !user ||
      session.data.mfa_required
    )
      return;
    if (!pending && !accept) {
      setConsentMissing(consentIssue("accept_terms"));
      return;
    }
    const reservation = pending ?? {
      request_key: request.reference || key,
      release_id: listing.release_id,
      expected_amount: total,
      expected_discount: discount,
      currency: listing.product.currency,
      accept_terms: accept,
      terms_version: session.data.terms_version,
    };
    const epoch = generation.current;
    // Keeping the reference waits before the send: the order stays bound to
    // the person who pressed the button (#862).
    const release = holdPeople("customer");
    lock.current = true;
    setPending(reservation);
    if (!pending) setRetry(false);
    setBusy(true);
    setError(null);
    try {
      // Kept first: post() stops when the address changes while it reads the
      // session.
      await request.keep(reservation.request_key, user.id);
      if (epoch !== generation.current) return;
      const result = await post(
        `/accounts/${listing.id}/reserve`,
        reservation,
        detailSchema,
      );
      if (epoch !== generation.current) return;
      // Still pending: the saved request's card stays away while Payment opens.
      const page = paymentPage(result.order.id);
      await navigate(page.to, { state: page.state });
    } catch (cause) {
      if (epoch !== generation.current) return;
      // A lost answer is not a refusal: the order may exist.
      if (uncertain(cause)) setRetry(true);
      else {
        setPending(null);
        if (notForSaleAsReviewed(cause)) {
          setAcceptedReview("");
          refreshListing();
        }
      }
      setError(cause);
    } finally {
      release();
      lock.current = false;
      setBusy(false);
    }
  }
  const ready =
    !session.loading &&
    !session.error &&
    !!session.data?.user &&
    !session.data.mfa_required;
  const lostNote = (
    <Note tone="danger">
      {t("shop:public.theReservationResultIsUncertainYourExact", {
        defaultValue:
          "We don’t know yet whether your reservation went through. Your selection is locked until we find out, and retrying won’t create a second order.",
      })}
    </Note>
  );
  const confirm = (
    <>
      {/* One element while it is lost, sent again and lost again, so the
          focus stays on it. */}
      <Action
        variant="primary"
        size="lg"
        onClick={() => void reserve()}
        busy={busy}
        busyLabel={t("market.placingOrder", {
          defaultValue: "Placing order…",
        })}
      >
        {pending && retry
          ? t("shop:public.retryReservation", {
              defaultValue: "Retry reservation",
            })
          : t("market.continueToPayment", {
              defaultValue: "Continue to payment",
            })}
      </Action>
      {lost && (
        <Link className="button secondary compact" data-size="lg" to="/orders">
          {t("shop:public.checkMyOrders", { defaultValue: "Check my orders" })}
        </Link>
      )}
    </>
  );
  const problem = failed && !pending && (
    <Note
      tone="danger"
      action={
        <Button variant="secondary" onClick={refreshListing}>
          {t("market.tryAccountsAgain", { defaultValue: "Try again" })}
        </Button>
      }
    >
      {t("market.accountDidNotLoad", {
        defaultValue: "The account didn’t load.",
      })}
    </Note>
  );
  const askLabel = (
    <>
      <Icon name="chats-circle" />
      {t("market.askAboutThisAccount", {
        defaultValue: "Ask about this account",
      })}
    </>
  );
  return (
    <>
      {request.card}
      {/* The review looks for this wrapper to know that the form waits. */}
      <div hidden={request.waiting}>
        <section
          ref={inspectionPanel}
          id="account-purchase"
          className="account-buy"
          data-money-card
          aria-labelledby={titleID}
        >
          <div className="account-buy-head">
            <h2 id={titleID} className="game-h3" tabIndex={-1}>
              {t("market.purchaseThisAccount", {
                defaultValue: "Purchase this account",
              })}
            </h2>
            {!open ? (
              <StatusPill
                tone={listing.state === "reserved" ? "working" : "closed"}
              >
                {resaleState(listing.state, t)}
              </StatusPill>
            ) : (
              listing.price?.discount && (
                <span className="badge" data-kind="discount">
                  {t("market.percentOff", {
                    defaultValue: "{{percent}} off",
                    percent: percentLabel(
                      listing.price.discount.percent_off,
                      locale,
                    ),
                  })}
                </span>
              )
            )}
          </div>
          <BuyRows listing={listing} />
          {!review && <SwitchedNotice refusal={switched} />}
          {pending && !review ? (
            <>
              {lost && lostNote}
              {confirm}
            </>
          ) : !open ? (
            <>
              <p className="account-buy-note" role="status" tabIndex={-1}>
                {listing.state === "reserved"
                  ? t("market.accountReservedNow", {
                      defaultValue:
                        "This account is reserved right now. It returns to the list if it isn’t paid for.",
                    })
                  : listing.state === "sold"
                    ? t("market.accountSold", {
                        defaultValue: "This account has been sold.",
                      })
                    : t("market.accountNotForSale", {
                        defaultValue: "This account is no longer for sale.",
                      })}
              </p>
              <Link
                className="button secondary compact"
                preventScrollReset
                to={base}
              >
                {t("market.seeOtherAccounts", {
                  defaultValue: "See other accounts",
                })}
              </Link>
            </>
          ) : (
            <>
              <p className="account-buy-note">
                {t("market.deliveryNothingCharged", {
                  defaultValue:
                    "Delivery in {{min, number}}–{{max, number}} hours. Nothing is reserved or charged yet.",
                  min: listing.product.delivery_min_hours,
                  max: listing.product.delivery_max_hours,
                })}
              </p>
              {problem || (
                <Action
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    step("review");
                  }}
                >
                  {t("market.continue", { defaultValue: "Continue" })}
                </Action>
              )}
              {!person ? (
                // Messages needs an account; its page asks to sign in and
                // comes back. The dialog needs to know whose question it is.
                <Link
                  className="button secondary compact"
                  to={`/support?listing=${encodeURIComponent(listing.id)}`}
                >
                  {askLabel}
                </Link>
              ) : (
                <Button
                  variant="secondary"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setAsker(person);
                  }}
                >
                  {askLabel}
                </Button>
              )}
            </>
          )}
          <div className="account-buy-more">
            <div>
              <SaveAccountButton listing={listing} text />
              {listing.state === "reserved" && !alert.saved && (
                <Button
                  variant="text"
                  data-size="sm"
                  aria-haspopup="dialog"
                  onClick={alert.open}
                >
                  <Icon name="bell" />
                  {t("market.getAlerts", { defaultValue: "Get alerts" })}
                </Button>
              )}
            </div>
            {alert.saved && <AlertSaved note={alert.note} />}
            <Link to={`/games/${listing.slug}/reviews?service=account_sale`}>
              {t("market.accountPurchaseReviews", {
                defaultValue: "Account purchase reviews",
              })}
            </Link>
          </div>
        </section>
        <DialogsSuspended value={request.waiting}>
          {alert.shown && (
            <AccountAlertDialog
              slug={listing.slug}
              listing={{
                id: listing.id,
                title: listing.product.title,
                facts: accountLine(listing),
              }}
              alert={alert}
            />
          )}
          {asker && (
            <Suspense>
              <AskAccount
                listing={listing.id}
                person={asker}
                close={() => {
                  setAsker(null);
                }}
              />
            </Suspense>
          )}
        </DialogsSuspended>
        {review && (
          <PurchaseReviewDialog
            className="account-reserve"
            title={t("market.reserveThisExactAccount", {
              defaultValue: "Reserve this exact account",
            })}
            close={() => {
              step("");
            }}
            back={
              busy || pending
                ? undefined
                : () => {
                    step("");
                  }
            }
            busy={busy}
            uncertain={lost}
            uncertainCopy={{
              title: t("market.reservationUnknownTitle", {
                defaultValue: "We don’t know yet if this account is reserved",
              }),
              body: t("market.reservationUnknownBody", {
                defaultValue:
                  "Your reservation may already be saved. Go back to retry it safely. Closing doesn’t cancel it.",
              }),
              stay: t("market.goBack", { defaultValue: "Go back" }),
              leave: t("market.close", { defaultValue: "Close" }),
            }}
            content={
              <>
                <div className="market-account-panel">
                  <strong>
                    <bdi>
                      <TitleText text={listing.product.title} />
                    </bdi>
                  </strong>
                  <span>
                    <bdi>{accountLine(listing)}</bdi>
                  </span>
                </div>
                <BuyRows listing={listing} percent />
                {!session.loading &&
                !session.error &&
                session.data?.user &&
                !session.data.mfa_required ? (
                  <ActionFields
                    error={consentMissing}
                    busy={busy || refreshing}
                  >
                    <ConsentCheckbox
                      name="accept_terms"
                      label={t("market.iAcceptThePriceBuyerTermsAnd", {
                        defaultValue:
                          "I accept the price, buyer terms and site terms.",
                      })}
                      terms={<AccountAgreementText listing={listing} />}
                      termsTitle={t("market.buyerTerms", {
                        defaultValue: "Buyer terms",
                      })}
                      linked
                      display={
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="market.iAcceptWithSiteTermsLink"
                          defaults="I accept the price, buyer terms and <terms>site terms</terms>."
                          components={{
                            terms: (
                              <Link
                                to={termsPage(session.data.terms_version)}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-describedby={newTabID}
                              />
                            ),
                          }}
                        />
                      }
                      termsUrl={termsPage(session.data.terms_version)}
                      binding={reviewKey}
                      checked={accept || !!pending}
                      disabled={!!pending || refreshing || failed}
                      onChange={(checked) => {
                        setAcceptedReview(checked ? reviewKey : "");
                        if (checked && conflict) setError(null);
                      }}
                    />
                    <span id={newTabID} hidden>
                      {t("ui:navigation.opensNewTab", {
                        defaultValue: "(opens in a new tab)",
                      })}
                    </span>
                  </ActionFields>
                ) : null}
                <Note tone="info">
                  {t("market.afterPaymentYouGetTheDetails", {
                    defaultValue:
                      "After payment you get the account details in your order, then an inspection window of {{count, number}} hours.",
                    count: listing.product.dispute_hours,
                  })}
                </Note>
                {!!session.error && (
                  <Note
                    tone="danger"
                    action={
                      <Button variant="secondary" onClick={session.reload}>
                        {t("market.tryAccountsAgain", {
                          defaultValue: "Try again",
                        })}
                      </Button>
                    }
                  >
                    {t("market.signInNotChecked", {
                      defaultValue:
                        "We couldn’t check whether you’re signed in.",
                    })}
                  </Note>
                )}
                {ready && (
                  <>
                    {" "}
                    <SwitchedNotice refusal={switched} />
                    {conflict ? (
                      // The new price is above, and its consent is unticked.
                      <Note tone="warning" urgent>
                        {t("market.weCouldnTReserveThisAccountWithThe", {
                          defaultValue:
                            "We couldn’t reserve this account with the details you reviewed. Check its current price and availability before confirming again.",
                        })}
                      </Note>
                    ) : (
                      !lost && <ErrorNotice error={error} />
                    )}
                    {problem}
                    {!problem && lost && lostNote}
                  </>
                )}
              </>
            }
          >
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
              <fieldset
                className="account-confirm"
                aria-label={t("market.reserveThisExactAccount", {
                  defaultValue: "Reserve this exact account",
                })}
                disabled={(!pending && refreshing) || session.loading}
              >
                {!problem && confirm}
              </fieldset>
            )}
          </PurchaseReviewDialog>
        )}
      </div>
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
  const { t } = useI18n("resale");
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
  // A failed reading keeps the page; a refused one or a missing account doesn't.
  const [kept, setKept] = useState<PublicListing | null>(null);
  const gone =
    resource.error instanceof APIError &&
    [401, 403, 404].includes(resource.error.status);
  if (gone && kept) setKept(null);
  else if (!resource.error && resource.data && resource.data !== kept)
    setKept(resource.data);
  const listing =
    !gone && kept?.id === id && (!gameSlug || kept.slug === gameSlug)
      ? kept
      : null;
  // "Start a separate new request" (#858) mounts the form empty, once the
  // address no longer names the saved one.
  const navigate = useNavigate();
  const reference = requestReference(useSearchParams()[0]);
  const [leaving, setLeaving] = useState(false);
  const [fresh, setFresh] = useState(0);
  if (leaving && !reference) {
    setLeaving(false);
    setFresh(fresh + 1);
  }
  const startNew = () => {
    setLeaving(true);
    void navigate(
      { search: "" },
      {
        state: location.state,
        replace: true,
        preventScrollReset: true,
        // As in useSavedRequest's keep().
        defaultShouldRevalidate: false,
      },
    );
  };
  useEffect(() => {
    if (fresh)
      document.querySelector<HTMLElement>("#account-purchase h2")?.focus();
  }, [fresh]);
  const availabilityAction = useRef<HTMLButtonElement>(null);
  const requestedListing = useRef<string | null>(null);
  useRefreshOnReturn(resource.reload);
  function refreshAvailability() {
    requestedListing.current = id;
    resource.reload();
  }
  useEffect(() => {
    if (resource.loading || requestedListing.current !== id) return;
    requestedListing.current = null;
    const action = availabilityAction.current;
    if (document.activeElement !== document.body) return;
    if (action) {
      action.focus({ preventScroll: true });
      action.scrollIntoView({ block: "center" });
    } else document.querySelector<HTMLElement>("#account-purchase h2")?.focus();
  }, [id, resource.loading, resource.error, listing]);
  const back = (
    <Link
      className="account-back"
      to={
        returnBase +
        (market ? "?" + new URLSearchParams(market).toString() : "")
      }
    >
      <Icon name="arrow-left" size="sm" directional />
      {t("market.backToAccountMarketplace", {
        defaultValue: "Back to account marketplace",
      })}
    </Link>
  );
  const missing =
    (resource.error instanceof APIError && resource.error.status === 404) ||
    (!!resource.data && !!gameSlug && resource.data.slug !== gameSlug);
  if (missing && gameSlug) return <MissingContent slug={gameSlug} />;
  return (
    <Container id={gameSlug ? undefined : "main"} className="account-view wrap">
      {back}
      {!listing && (
        <h1
          className="game-h1"
          data-detail-loading={resource.loading ? true : undefined}
        >
          {t("market.accountDetails", { defaultValue: "Account details" })}
        </h1>
      )}
      {resource.loading && !listing && (
        <p role="status">
          {t("market.loadingAccount", { defaultValue: "Loading account…" })}
        </p>
      )}
      {!!resource.error && !listing && (
        <Note
          tone="danger"
          action={
            <button
              ref={availabilityAction}
              type="button"
              className="button secondary compact"
              onClick={refreshAvailability}
              disabled={resource.loading}
            >
              {t("market.tryAccountsAgain", { defaultValue: "Try again" })}
            </button>
          }
        >
          {t("market.accountDidNotLoad", {
            defaultValue: "The account didn’t load.",
          })}
        </Note>
      )}
      {listing && (
        <SavedAccountsProvider>
          <AccountPage
            listing={listing}
            purchase={
              <Purchase
                key={`${listing.id}-${String(fresh)}`}
                listing={listing}
                refreshing={resource.loading}
                failed={!!resource.error}
                refreshListing={resource.reload}
                startNew={startNew}
                base={base}
              />
            }
          />
        </SavedAccountsProvider>
      )}
    </Container>
  );
}
