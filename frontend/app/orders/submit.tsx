import { OwnedTerm } from "../i18n/owned-term";
import type { FieldIssue } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { CurrencyAmount, DiscountedPrice, type PriceView } from "../ui/price";
import { reviewDiscountLabel } from "../ui/price-line-label";
import {
  PurchaseReviewDialog,
  ReviewFacts,
  ReviewSummary,
  type ReviewFact,
} from "./purchase-review-dialog";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { termsPage, useTermsRead } from "./consent-terms";
import { Loading } from "../ui/loading";
import {
  BoostRequestSteps,
  paymentPage,
  PurchaseSteps,
} from "./purchase-steps";
import { ActionFields } from "../ui/action-fields";
import { consentIssue } from "./consent-issue";
import { useContext, useEffect, useRef, useState } from "react";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import { sessionEventMatches } from "../identity/portal";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import {
  APIError,
  get,
  post,
  sessionSchema,
  holdPeople,
  notSent,
  type Session,
} from "../identity/api";
import { useShownUser } from "../identity/shown-user";
import { uncertain } from "../support/chat-state";
import { ErrorNotice, Action } from "../catalog/controls";
import type { Answers, Estimate, Variant } from "../catalog/model";
import { detailSchema } from "./model";
import {
  recoverySchema,
  RequestLost,
  requestReference,
  RequestSubmission,
} from "./request-recovery";

/** Where a new order opens: straight onto paying for a package. */
function orderPage(id: string, pay: boolean) {
  return pay ? paymentPage(id) : { to: `/orders/${id}`, state: undefined };
}

export default function SubmitOrder({
  slug,
  service,
  releaseID,
  pack,
  variant,
  answers,
  coupon,
  estimate,
  setBusy,
  onSignIn,
  intakeKey,
  onIssues,
  variantPrice,
  onRefreshPackage,
  item,
  buying = [],
  details = [],
  onClose,
  onEditGoal,
}: {
  slug: string;
  service: string;
  releaseID: string;
  pack: string;
  variant?: Variant | undefined;
  answers: Answers;
  coupon: string;
  estimate: Estimate | null;
  setBusy: (busy: boolean) => void;
  onSignIn?: () => void;
  intakeKey?: string;
  onIssues?: (issues: FieldIssue[]) => void;
  variantPrice?: PriceView | undefined;
  onRefreshPackage?: (() => Promise<void>) | undefined;
  /** One line naming what is being ordered. */
  item?: string;
  buying?: readonly ReviewFact[];
  details?: readonly ReviewFact[];
  onClose?: () => void;
  /** Custom requests: back to the Goal step, keeping the draft. */
  onEditGoal?: (() => void) | undefined;
}) {
  const { t, locale } = useI18n("orders");
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const lock = useRef(false);
  const submitting = useContext(RequestSubmission);
  const { lost, setLost } = useContext(RequestLost);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [session, setSession] = useState<Session | null>(null),
    [sessionError, setSessionError] = useState<unknown>(null),
    [error, setError] = useState<unknown>(null),
    [acceptedReview, setAcceptedReview] = useState(""),
    [consentMissing, setConsentMissing] = useState<APIError | null>(null),
    [conflict, setConflict] = useState(false),
    [pending, setPending] = useState(false),
    [requestKey] = useState(
      () => requestReference(params) || crypto.randomUUID(),
    );
  useEffect(() => {
    let active = true,
      sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void get("/auth/session", sessionSchema, "customer")
        .then((value) => {
          // This runs on every window focus, including coming back from the
          // terms tab. The tick is bound to reviewKey, which clears it only
          // when the reviewed details really change.
          if (active && request === sequence) {
            setSession(value);
            setSessionError(null);
          }
        })
        .catch((cause: unknown) => {
          if (active && request === sequence) {
            setSession(null);
            setSessionError(cause);
          }
        });
    };
    refresh();
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) refresh();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [sessionAttempt]);
  // The server prices packages and their discount; a coupon check returns the
  // better of the code and the discount. The browser never computes either.
  const amount = variant
    ? (estimate?.amount_minor ??
      variantPrice?.amount_minor ??
      variant.amount_minor)
    : "";
  const discountToken = variant
    ? estimate
      ? (estimate.sale?.token ?? "")
      : (variantPrice?.discount?.token ?? "")
    : "";
  const shownPrice: PriceView | undefined = variant
    ? estimate
      ? {
          currency: estimate.currency,
          amount_minor: amount,
          original_minor: estimate.sale ? estimate.original_minor : undefined,
          discount: estimate.sale,
        }
      : (variantPrice ?? {
          currency: variant.currency,
          amount_minor: variant.amount_minor,
        })
    : undefined;
  const reviewKey = JSON.stringify([
    session?.user?.id,
    session?.terms_version,
    releaseID,
    pack,
    variant?.key,
    shownPrice?.currency,
    amount,
    discountToken,
    coupon,
    estimate?.discount?.version,
  ]);
  if (acceptedReview && acceptedReview !== reviewKey) setAcceptedReview("");
  const accepted = !conflict && acceptedReview === reviewKey;
  const terms = useTermsRead(session?.terms_version);
  const termsDocument = terms.document;
  const signedIn = !!session?.user && !session.mfa_required;
  // DynamicForm shows the refusal: the session change replaces this review.
  useShownUser("customer", session?.user?.id);
  async function refreshPackage() {
    if (lock.current || !onRefreshPackage) return;
    lock.current = true;
    setBusy(true);
    setPending(true);
    try {
      await onRefreshPackage();
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
      setPending(false);
    }
  }
  async function create() {
    if (lock.current || !session?.user || session.mfa_required) return;
    // The button stays pressable; a missing tick is named on the checkbox.
    if (!accepted) {
      setConsentMissing(consentIssue("accept_terms"));
      return;
    }
    lock.current = true;
    submitting(true);
    // This waits before it sends, and a focus can reread the session meanwhile:
    // the order stays bound to the person who pressed the button (#862).
    const release = holdPeople("customer");
    const reference = requestReference(params) || intakeKey || requestKey;
    const next = new URLSearchParams(params);
    next.set("request", reference);
    let sent = false;
    setPending(true);
    setBusy(true);
    setError(null);
    try {
      // Commit the recovery reference first. post() cancels if the route changes
      // while it reads the session, so this navigation must not overlap it.
      await navigate("?" + next.toString(), {
        replace: true,
        preventScrollReset: true,
      });
      const recovered = await get(
        `/me/order-requests/${reference}`,
        recoverySchema,
        "customer",
      );
      if (recovered.order_id) {
        clearConfigurationDraft();
        const page = orderPage(recovered.order_id, !!variant);
        await navigate(page.to, { state: page.state });
        return;
      }
      setLost("");
      sent = true;
      const result = await post(
        "/orders",
        {
          request_key: reference,
          release_id: releaseID,
          slug,
          service,
          package: pack,
          variant: variant?.key ?? "",
          kind: variant ? "package" : "custom",
          answers,
          coupon_code: coupon,
          accept_terms: accepted,
          terms_version: session.terms_version,
          expected_amount: amount,
          expected_coupon_version: variant
            ? (estimate?.discount?.version ?? 0)
            : 0,
          expected_discount: discountToken,
        },
        detailSchema,
      );
      clearConfigurationDraft();
      const page = orderPage(result.order.id, !!variant);
      await navigate(page.to, { state: page.state });
    } catch (cause) {
      setError(cause);
      if (sent && uncertain(cause) && !notSent(cause)) setLost(reference);
      if (
        variant &&
        onRefreshPackage &&
        cause instanceof APIError &&
        cause.status === 409
      ) {
        setConflict(true);
        setAcceptedReview("");
      }
      if (
        cause instanceof APIError &&
        cause.status === 422 &&
        cause.issues.length
      )
        onIssues?.(cause.issues);
    } finally {
      release();
      lock.current = false;
      submitting(false);
      setPending(false);
      setBusy(false);
    }
  }
  const unknown = !lost
    ? undefined
    : variant
      ? t("submit.orderUnknown", {
          defaultValue:
            "We don’t know yet whether your order went through. Trying again won’t create a second order.",
        })
      : t("submit.requestUnknown", {
          defaultValue:
            "We don’t know yet whether your request went through. Trying again won’t create a second request.",
        });
  const signInLink = (
    <p>
      <Link
        className="button"
        to={
          "/login?returnTo=" +
          encodeURIComponent(
            location.pathname +
              "?" +
              new URLSearchParams({
                ...(variant ? { variant: variant.key } : {}),
                step: "review",
                ...(coupon ? { coupon } : {}),
                ...(requestReference(params)
                  ? { request: requestReference(params) }
                  : {}),
              }).toString(),
          )
        }
        onClick={onSignIn}
      >
        {t("submit.signInToContinue", { defaultValue: "Sign in to continue" })}
      </Link>{" "}
      {t("submit.savedChoices", {
        defaultValue:
          "Your choices stay in this tab for 15 minutes. Private details are not saved.",
      })}
    </p>
  );
  function closeReview() {
    // A package's step param only exists to reopen this after sign-in. A
    // custom request's belongs to its journey, which keeps that page open.
    if (variant && params.has("step")) {
      const next = new URLSearchParams(params);
      next.delete("step");
      void navigate("?" + next.toString(), {
        replace: true,
        preventScrollReset: true,
      });
    }
    onClose?.();
  }
  // Completed steps go back to the page behind this review, where the
  // choices and details are still filled in (§6.5). Not while sending.
  const back = pending ? undefined : { onClick: closeReview };
  return (
    <PurchaseReviewDialog
      item={
        item ??
        (variant
          ? variant.name
          : t("submit.yourRequestForAFinalPrice", {
              defaultValue: "Your request for a final price",
            }))
      }
      title={
        variant
          ? t("submit.reviewYourOrder", { defaultValue: "Review your order" })
          : t("submit.reviewYourBoostRequest", {
              defaultValue: "Review your boost request",
            })
      }
      buyingTitle={
        variant
          ? t("submit.whatYouReBuying", { defaultValue: "What you’re buying" })
          : t("submit.yourRequest", { defaultValue: "Your request" })
      }
      stepper={
        variant ? (
          <PurchaseSteps
            current="review"
            back={back && { choose: back, details: back }}
          />
        ) : (
          <BoostRequestSteps
            current="Review"
            back={
              back && {
                ...(onEditGoal && !pending
                  ? { Goal: { onClick: onEditGoal } }
                  : {}),
                Details: back,
              }
            }
          />
        )
      }
      close={closeReview}
      back={back?.onClick}
      busy={pending}
      // Y1: open once sign-in and the terms box have answered.
      loading={!sessionError && (!session || (signedIn && !terms.settled))}
      buying={
        <>
          {buying.length > 0 && <ReviewFacts facts={buying} />}
          {!variant && estimate?.outcome === "estimated" && (
            <p className="boost-review-estimate">
              {t("submit.estimate", { defaultValue: "Estimate" })}{" "}
              <strong className="money">
                <CurrencyAmount
                  currency={estimate.currency}
                  amount={estimate.amount_minor}
                />
              </strong>
            </p>
          )}
          {variant ? (
            <p>
              {t("submit.weCheckAvailabilityWhenYouContinue", {
                defaultValue: "We check availability when you continue.",
              })}
            </p>
          ) : estimate?.outcome !== "estimated" ? (
            <p>
              {t("submit.weLlReviewYourGoalAndSendA", {
                defaultValue: "We’ll review your goal and send a quote.",
              })}
            </p>
          ) : null}
        </>
      }
      details={
        details.length > 0 ? (
          <ReviewFacts
            facts={details}
            label={t("submit.yourOrderDetails", {
              defaultValue: "Your order details",
            })}
          />
        ) : undefined
      }
      nextStep={
        variant
          ? t("submit.payFromYourPLAYORAWalletOnTheNext", {
              defaultValue:
                "Pay from your PLAYORA wallet on the next screen. We assign a booster after payment.",
            })
          : t("submit.sendingIsFreeYouLlReviewTheFinalPrice", {
              defaultValue:
                "Sending is free. You’ll review the final price before deciding whether to pay.",
            })
      }
      summary={
        variant && shownPrice?.original_minor && shownPrice.discount ? (
          // Every figure here is the server's; nothing is computed (§6.8).
          <ReviewSummary
            currency={shownPrice.currency}
            lines={[
              {
                key: "subtotal",
                label: t("submit.subtotal", { defaultValue: "Subtotal" }),
                amount_minor: shownPrice.original_minor,
              },
              {
                key: "discount",
                label: reviewDiscountLabel(shownPrice.discount, t, locale),
                amount_minor: "-" + shownPrice.discount.amount_off_minor,
              },
            ]}
            total={shownPrice.amount_minor}
          />
        ) : undefined
      }
      consent={
        session && signedIn ? (
          // Terms the customer consents to are never hidden (DESIGN §6.9).
          <ActionFields error={consentMissing} busy={pending}>
            <ConsentCheckbox
              disabled={conflict || pending}
              name="accept_terms"
              label={
                variant
                  ? t("submit.iAcceptTheOrderTermsAndThisPrice", {
                      defaultValue: "I accept the order terms and this price.",
                    })
                  : t("submit.iAcceptTheOrderTermsAndAskFor", {
                      defaultValue:
                        "I accept the order terms and ask for a price.",
                    })
              }
              terms={
                termsDocument ? (
                  <p className="consent-terms-text">
                    <OwnedTerm value={termsDocument.text} />
                  </p>
                ) : undefined
              }
              termsTitle={t("submit.orderTerms", {
                defaultValue: "Order terms",
              })}
              version={session.terms_version}
              date={termsDocument?.date}
              termsUrl={termsPage(session.terms_version)}
              binding={reviewKey}
              checked={accepted}
              onChange={(checked) => {
                setAcceptedReview(checked ? reviewKey : "");
              }}
            />
          </ActionFields>
        ) : undefined
      }
      total={
        variant && shownPrice ? (
          <div className="shop-review-total">
            <span className="quiet">
              {t("submit.total", { defaultValue: "Total" })}
            </span>
            <DiscountedPrice price={shownPrice} size="summary" />
          </div>
        ) : undefined
      }
    >
      {!session ? (
        sessionError ? (
          <>
            <ErrorNotice
              error={sessionError}
              message={uncertain(sessionError) ? unknown : undefined}
            />
            <Action
              onClick={() => {
                setSessionError(null);
                setSessionAttempt((attempt) => attempt + 1);
              }}
            >
              {t("submit.retrySignInCheck", {
                defaultValue: "Check sign-in again",
              })}
            </Action>
          </>
        ) : (
          <Loading
            compact
            label={t("submit.checkingSignIn", {
              defaultValue: "Checking sign-in…",
            })}
          />
        )
      ) : !signedIn ? (
        signInLink
      ) : (
        <>
          <ErrorNotice
            error={error}
            message={
              conflict && error instanceof APIError && error.status === 409
                ? t("submit.weCouldnTConfirmYourOrderYetCheckAgain", {
                    defaultValue:
                      "We couldn’t confirm your order yet. Check again to see the current price and availability.",
                  })
                : uncertain(error)
                  ? unknown
                  : undefined
            }
          />
          {conflict && (
            <Action
              variant="secondary"
              onClick={() => void refreshPackage()}
              busy={pending}
              busyLabel={t("submit.checking", { defaultValue: "Checking…" })}
            >
              {t("submit.checkAgain", { defaultValue: "Check again" })}
            </Action>
          )}
          <Action
            variant="primary"
            disabled={conflict}
            onClick={() => void create()}
            busy={pending && !conflict}
            busyLabel={
              variant
                ? t("submit.placingOrder", { defaultValue: "Placing order…" })
                : t("submit.sending", { defaultValue: "Sending…" })
            }
          >
            {variant
              ? t("submit.continueToPayment", {
                  defaultValue: "Continue to payment",
                })
              : t("submit.requestAQuote", {
                  defaultValue: "Request a quote",
                })}
          </Action>
        </>
      )}
    </PurchaseReviewDialog>
  );
}
