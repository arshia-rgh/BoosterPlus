import { localizedText } from "../i18n/message";
import { makeMessage, resolveMessage, type Message } from "./messages";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { quantityHint, formatQuantity } from "./price-format";
import { useI18n } from "../i18n/provider";
import { DiscountedPrice } from "../ui/price";
import { reviewDiscountLabel } from "../ui/price-line-label";
import { maskedRecipient } from "./recipient-summary";
import { ReviewSummary, namedByItem } from "../orders/purchase-review-dialog";
import { paymentPage } from "../orders/purchase-steps";
import { consentIssue } from "../orders/consent-issue";
import { termsPage } from "../orders/consent-terms";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { ProductNotices } from "./product-notices";
import { productDeliveryLabel } from "./delivery-method";
import { ShopDetailIntro, ShopRegionNote } from "./detail-intro";
import { ShopNextSteps, ShopReviewTable, ShopSteps } from "./shop-steps";
import { ShopTerms } from "./shop-terms";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useBlocker, useNavigate } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import {
  APIError,
  errorMessage,
  holdPeople,
  post,
  sessionSchema,
} from "../identity/api";
import { SwitchedNotice, useShownUser } from "../identity/shown-user";
import { Icon } from "../ui/icon";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { Loading } from "../ui/loading";
import { SupplierErrorNotice } from "../suppliers/feedback";
import {
  supplierQuoteSchema,
  type SupplierField,
  type SupplierQuote,
} from "../suppliers/contracts";
import { deliverySchema, type PublicProduct } from "./model";
import { useSavedRequest } from "./saved-request";
import { focusValidationTarget } from "../ui/form-validation";

type Acceptance = {
  request_key: string;
  quote_id: string;
  expected_amount: string;
  terms_version: string;
  accept_terms: boolean;
  recipient: Record<string, string>;
};

export function SupplierPurchase({
  product: currentProduct,
  unavailable,
  crumbs,
  problem,
  startNew,
}: {
  /** Mounts this form again, empty. */
  startNew: () => void;
  product: PublicProduct;
  unavailable: boolean;
  crumbs: ReactNode;
  /** The product's own reload error and retry. */
  problem: ReactNode;
}) {
  const { t, locale, formatNumber } = useI18n("shop");
  const [product, setProduct] = useState(currentProduct);
  const source = product.definition.supplier;
  const session = useResource("/auth/session", sessionSchema);
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(
    source?.quantity.kind === "one" ? "1" : (source?.quantity.min ?? "1"),
  );
  const [recipient, setRecipient] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<SupplierQuote | null>(null);
  const [accepted, setAccepted] = useState(false),
    [consentMissing, setConsentMissing] = useState<APIError | null>(null),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState<Acceptance | null>(null),
    // Its order is saved; only opening Payment is left.
    [placed, setPlaced] = useState(false);
  // A failed price check, shown beside Review order (not the field summary).
  const [quoteError, setQuoteError] = useState<unknown>(null);
  const [now, setNow] = useState(Date.now),
    [lost, setLost] = useState(false);
  const lock = useRef(false),
    epoch = useRef(0),
    fields = useRef<HTMLFieldSetElement>(null),
    reviewButton = useRef<HTMLButtonElement>(null),
    editing = useRef(false),
    recovery = useRef<HTMLElement>(null),
    leave = useRef<HTMLElement>(null),
    committed = useRef("");
  const [notice, setNotice] = useState<Message>("");
  const [step, setStep] = useState<"options" | "delivery">("options"),
    [quantityError, setQuantityError] = useState("");
  const invalidate = useCallback(() => {
    epoch.current++;
    lock.current = false;
  }, []);
  const clear = useCallback(() => {
    invalidate();
    setRecipient({});
    setQuote(null);
    setAccepted(false);
    setPending(null);
    setError(null);
    setBusy(false);
    // As the own-stock flow: back to Options, where sign-in is offered.
    setStep("options");
  }, [invalidate]);
  const reloadSession = session.reload;
  const forget = useCallback(() => {
    clear();
    setLost(true);
    reloadSession();
  }, [clear, reloadSession]);
  const request = useSavedRequest({
    held: !!pending,
    refused: !!error,
    user: session.data ? (session.data.user?.id ?? "") : undefined,
    forget,
    startNew,
  });
  const refusal = useRef<HTMLDivElement>(null),
    focusRefusal = useRef(false);
  useEffect(() => {
    // A refusal shows once the saved order has been looked for (#858).
    if (!busy && !request.waiting && error && focusRefusal.current) {
      focusRefusal.current = false;
      focusValidationTarget(refusal.current);
    }
  }, [busy, request.waiting, error]);
  const shownStep = quote ? "review" : step;
  const previousStep = useRef(shownStep);
  useEffect(() => {
    // Each step's card takes focus at its heading (§6.5), except when
    // returning to edit: then the first field does (below).
    if (previousStep.current === shownStep) return;
    previousStep.current = shownStep;
    // By id: the delivery heading stays mounted (hidden) under the review.
    if (!editing.current && !request.waiting)
      document
        .getElementById(
          shownStep === "review"
            ? "supplier-review-title"
            : `supplier-step-${shownStep}`,
        )
        ?.focus();
  }, [shownStep, request.waiting]);
  if (product.release_id !== currentProduct.release_id && !pending) {
    setProduct(currentProduct);
    setRecipient({});
    setQuote(null);
    setAccepted(false);
    setBusy(false);
    setError(null);
    setStep("options");
    setQuantity(
      currentProduct.definition.supplier?.quantity.kind === "one"
        ? "1"
        : (currentProduct.definition.supplier?.quantity.min ?? "1"),
    );
    setNotice(
      makeMessage(
        "shop:supplierPurchase.theProductChangedReviewItsCurrentDetails",
        {
          defaultValue:
            "The product changed. Review its current details and price before continuing. Private delivery details have been cleared.",
        },
      ),
    );
  }
  // The order holds its own details; none stay behind its card.
  if (request.saved && (quote || Object.keys(recipient).length)) {
    setRecipient({});
    setQuote(null);
    setAccepted(false);
    setStep("options");
  }
  useLayoutEffect(() => {
    invalidate();
  }, [product.release_id, invalidate]);
  const hasDraft =
    Object.values(recipient).some(Boolean) || (!!pending && !placed) || busy;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasDraft &&
      currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.pathname !== committed.current,
  );
  useEffect(() => {
    if (blocker.state === "blocked") leave.current?.focus();
  }, [blocker.state]);
  useEffect(() => {
    if (!hasDraft) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [hasDraft]);
  const identity = session.data?.user?.id ?? "";
  const switched = useShownUser("customer", identity);
  const activeIdentity = useRef(identity);
  useEffect(() => {
    if (
      activeIdentity.current !== identity ||
      session.error ||
      session.data?.mfa_required
    ) {
      activeIdentity.current = identity;
      clear();
    }
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) forget();
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      invalidate();
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [
    identity,
    clear,
    forget,
    session.error,
    session.data?.mfa_required,
    invalidate,
  ]);
  const [checkedSession, setCheckedSession] = useState(session.data);
  if (checkedSession !== session.data && !session.loading) {
    setCheckedSession(session.data);
    if (!session.error) setLost(false);
  }
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!quote && editing.current) {
      editing.current = false;
      const input = fields.current?.querySelector<HTMLElement>(
        "input:not(:disabled), select:not(:disabled)",
      );
      (input ?? reviewButton.current)?.focus();
    }
  }, [quote]);
  useEffect(() => {
    if (pending && !busy) recovery.current?.focus();
  }, [pending, busy]);
  const signed =
    !!identity &&
    session.data?.user?.role === "customer" &&
    !session.data.mfa_required &&
    !lost &&
    !session.error;
  const expired =
    !!quote &&
    (!Number.isFinite(Date.parse(quote.expires_at)) ||
      Date.parse(quote.expires_at) <= now);
  // Truly impossible (§8.1): the button is disabled only then. While a
  // check runs it stays enabled and busy, so focus is not dropped (§6.1);
  // the lock ref blocks a second request.
  const blocked =
    unavailable ||
    !currentProduct.supplier_available ||
    session.loading ||
    !signed;
  const disabled = blocked || busy;
  const secondsLeft = quote
    ? Math.max(0, Math.ceil((Date.parse(quote.expires_at) - now) / 1000))
    : 0;
  if (!source) return null;
  const reviewFields = source.fields.filter(
    (field) => !field.secret && !field.transient,
  );

  function checkFields() {
    rejectInvalidFields(
      source?.fields.flatMap((field) => {
        const value = recipient[field.id] ?? "";
        return field.required && !value.trim()
          ? [
              {
                path: `recipient.${field.id}`,
                // A select is chosen, not typed (07-design-review R5).
                message:
                  field.kind === "select"
                    ? makeMessage("shop:supplierPurchase.chooseField", {
                        defaultValue: "Choose {{label}}.",
                        label: field.label,
                      })
                    : makeMessage("shop:supplierPurchase.enterField", {
                        defaultValue: "Enter {{label}}.",
                        label: field.label,
                      }),
              },
            ]
          : value.length > 4096
            ? [
                {
                  path: `recipient.${field.id}`,
                  message: makeMessage(
                    "shop:supplierPurchase.useAShorterValue",
                    {
                      defaultValue: "Use a shorter value.",
                    },
                  ),
                },
              ]
            : [];
      }) ?? [],
      t,
    );
  }
  async function refreshQuote() {
    if (disabled || lock.current || pending) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setQuoteError(null);
    setQuote(null);
    setAccepted(false);
    setConsentMissing(null);
    const generation = epoch.current;
    try {
      checkFields();
      rejectInvalidFields(
        !validQuantity(quantity)
          ? [
              {
                path: "quantity",
                message: localizedText(
                  "shop:supplierPurchase.enterTheSupportedQuantityShownBelow",
                  { defaultValue: "Enter the supported quantity shown below." },
                ),
              },
            ]
          : [],
        t,
      );
      const result = await post(
        `/games/${product.game_slug}/shop/${product.id}/quote`,
        { release_id: product.release_id, quantity },
        supplierQuoteSchema,
      );
      if (epoch.current === generation) {
        if (
          result.product_id !== product.id ||
          result.release_id !== product.release_id ||
          result.quantity !== quantity ||
          !Number.isFinite(Date.parse(result.expires_at))
        ) {
          throw new Error("We couldn’t confirm the price. Check it again.");
        }
        setNow(Date.now());
        setQuote(result);
      }
    } catch (cause) {
      if (epoch.current !== generation) return;
      // Field problems go to the fields and their summary; anything else is
      // the price check itself, stated beside its action. A quantity problem
      // returns to Options, where that field is.
      if (cause instanceof APIError && cause.issues.length) {
        setError(cause);
        if (cause.issues.some((issue) => issue.path === "quantity"))
          setStep("options");
      } else setQuoteError(cause);
    } finally {
      if (epoch.current === generation) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  async function reserve() {
    if (
      lock.current ||
      !signed ||
      session.loading ||
      (!pending && (disabled || !quote || expired))
    )
      return;
    // The button stays pressable; a missing tick is named on the checkbox and
    // focus moves there (DESIGN §6.9, audit invariant 16).
    if (!pending && !accepted) {
      setConsentMissing(consentIssue("accept_terms"));
      return;
    }
    setConsentMissing(null);
    const reservation = pending ?? {
      request_key: request.reference || crypto.randomUUID(),
      quote_id: quote?.id ?? "",
      expected_amount: quote?.amount_minor ?? "",
      terms_version: session.data?.terms_version ?? "",
      accept_terms: accepted,
      recipient: { ...recipient },
    };
    const generation = epoch.current;
    // Keeping the reference waits before the send: the order stays bound to the
    // person who pressed the button (#862).
    const release = holdPeople("customer");
    lock.current = true;
    setPending(reservation);
    setPlaced(false);
    setBusy(true);
    setError(null);
    try {
      // Kept first: post() stops when the address changes while it reads the
      // session.
      await request.keep(reservation.request_key, identity);
      if (epoch.current !== generation) return;
      const result = await post(
        `/games/${product.game_slug}/shop/${product.id}/supplier-reserve`,
        reservation,
        deliverySchema,
      );
      if (epoch.current !== generation) return;
      // Still pending: the saved request's card stays away while Payment opens.
      setPlaced(true);
      setRecipient({});
      // 03 §3.1, round 8 (F8): the Payment path itself, with the state
      // that moves focus to its heading (checkout.tsx). The leave guard
      // lets exactly this committed path through.
      const payment = paymentPage(result.order_id);
      committed.current = payment.to;
      await navigate(payment.to, { state: payment.state });
    } catch (cause) {
      if (epoch.current !== generation) return;
      setError(cause);
      if (
        cause instanceof APIError &&
        cause.status >= 400 &&
        cause.status < 500
      ) {
        // Field problems take the focus to their own summary.
        focusRefusal.current = !cause.issues.length;
        setPending(null);
        if (cause.status === 409 || cause.status === 422) {
          setQuote(null);
          setAccepted(false);
          // The quantity field is on Options, as in refreshQuote.
          if (cause.issues.some((issue) => issue.path === "quantity"))
            setStep("options");
        }
      }
    } finally {
      release();
      if (epoch.current === generation) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  // Back and the Delivery step link return to edit: the first field takes focus.
  function leaveReview() {
    editing.current = true;
    closeReview();
  }
  function closeReview() {
    setQuote(null);
    setAccepted(false);
    setConsentMissing(null);
  }
  const reviewNotices = (
    <>
      {!pending && !!error && (
        <div ref={refusal} tabIndex={-1}>
          {error instanceof APIError && error.status === 409 ? (
            // 04 §9.1: a conflict means the reviewed price or stock moved.
            <p role="alert">
              {t("supplierPurchase.weCouldnTConfirmYourOrderYetReview", {
                defaultValue:
                  "We couldn’t confirm your order yet. Review your order again to see the current price and availability.",
              })}
            </p>
          ) : (
            <SupplierErrorNotice error={error} />
          )}
        </div>
      )}
      {pending && !busy && !!error && (
        <section
          className="purchase-review-recovery"
          role="alert"
          ref={recovery}
          tabIndex={-1}
        >
          <h3>
            {t("supplierPurchase.checkYourSavedOrder", {
              defaultValue: "Check your saved order",
            })}
          </h3>
          <p>
            {t("supplierPurchase.weHavenTConfirmedWhetherYourOrderWas", {
              defaultValue:
                "We haven’t confirmed whether your order was saved. Check this order using the same request before starting another purchase.",
            })}
          </p>
          <Action disabled={session.loading} onClick={() => void reserve()}>
            {t("supplierPurchase.checkThisOrder", {
              defaultValue: "Check this order",
            })}
          </Action>
        </section>
      )}
    </>
  );
  const variants = product.definition.variants.filter((v) => v.enabled);
  const shown = quote ? "review" : step;
  const back =
    busy || pending
      ? undefined
      : {
          options: {
            onClick: () => {
              if (quote) closeReview();
              setStep("options");
            },
          },
          delivery: {
            onClick: () => {
              if (quote) leaveReview();
              setStep("delivery");
            },
          },
        };
  const policy = product.definition.policy;
  // While the form waits out of sight, this question still shows.
  const leaving = blocker.state === "blocked" && (
    <section className="shop-leave" role="alert" ref={leave} tabIndex={-1}>
      <h3>
        {t("supplierPurchase.keepThisPurchaseDraft", {
          defaultValue: "Keep this purchase draft?",
        })}
      </h3>
      <p>
        {pending && !placed
          ? t("supplierPurchase.theSavedOrderResultIsStillBeingChecked", {
              defaultValue:
                "We’re still checking whether your order was saved. Check this order before you start a new purchase.",
            })
          : t("supplierPurchase.leavingClearsPrivateDeliveryDetails", {
              defaultValue: "Leaving clears private delivery details.",
            })}
      </p>
      <div className="shop-actions">
        <Action
          onClick={() => {
            blocker.reset();
          }}
        >
          {t("supplierPurchase.stayWithPurchase", {
            defaultValue: "Stay with purchase",
          })}
        </Action>
        <Action
          variant="destructive"
          disabled={busy}
          onClick={() => {
            blocker.proceed();
          }}
        >
          {t("supplierPurchase.leaveThisPurchase", {
            defaultValue: "Leave this purchase",
          })}
        </Action>
      </div>
    </section>
  );
  return (
    <ShopDetailIntro
      product={product}
      crumbs={crumbs}
      before={
        <>
          {problem}
          <SwitchedNotice refusal={switched} />
          {request.waiting && leaving}
          {request.card}
        </>
      }
      waiting={request.waiting}
    >
      <ShopSteps current={shown} back={back} />
      {!currentProduct.supplier_available && (
        <p role="status" className="game-muted">
          {t(
            "supplierPurchase.orderingIsTemporarilyUnavailableExistingOrdersRemain",
            {
              defaultValue:
                "Ordering is unavailable right now. Your existing orders are still in your account.",
            },
          )}
        </p>
      )}
      {notice && <p role="status">{resolveMessage(notice, t, locale)}</p>}
      <ErrorNotice error={session.error} />
      {!!session.error && (
        <Action onClick={session.reload}>
          {t("supplierPurchase.retrySignInCheck", {
            defaultValue: "Check sign-in again",
          })}
        </Action>
      )}
      {!request.waiting && leaving}
      <ActionFields
        error={pending || request.waiting ? null : error}
        busy={busy}
      >
        {/* The actions sit outside the fieldset: a disabled fieldset would
            disable "Review order" while its check runs and drop focus (§6.1). */}
        <div className="shop-step-card" hidden={!!quote}>
          <fieldset
            ref={fields}
            id="supplier-purchase-form"
            className="shop-step-fields"
            disabled={disabled || !!pending || !!quote}
          >
            <legend className="ui-visually-hidden">
              {t("supplierPurchase.deliveryDetails", {
                defaultValue: "Delivery details",
              })}
            </legend>
            {step === "options" ? (
              <>
                <h2
                  id="supplier-step-options"
                  className="game-h3"
                  tabIndex={-1}
                >
                  {t("public.chooseYourOptions", {
                    defaultValue: "Choose your options",
                  })}
                </h2>
                <div className="shop-field">
                  <span className="shop-label" id="supplier-pack-label">
                    {t("public.packs", { defaultValue: "Packs" })}
                  </span>
                  {/* One supplier product is one pack (CLAUDE §2.2). */}
                  <div
                    className="shop-chips"
                    role="group"
                    aria-labelledby="supplier-pack-label"
                  >
                    {/* The one pack, shown selected: nothing to toggle. */}
                    {variants.map((v) => (
                      <span key={v.key} className="shop-chip" data-selected>
                        <bdi>{v.label}</bdi>
                      </span>
                    ))}
                  </div>
                </div>
                {source.quantity.kind !== "one" && (
                  <div className="shop-quantity">
                    <Text
                      name="quantity"
                      label={t("supplierPurchase.quantity", {
                        defaultValue: "Quantity",
                      })}
                      value={quantity}
                      change={(value) => {
                        setQuantity(value);
                        setQuantityError("");
                      }}
                      inputMode="decimal"
                      error={quantityError || undefined}
                      help={quantityHint(
                        source.quantity.min,
                        source.quantity.max,
                        source.quantity.step,
                        t,
                        locale,
                      )}
                    />
                  </div>
                )}
                {/* Restrictions stay in view when the delivery step can't be
                  reached (signed out or ordering unavailable). */}
                {blocked && !session.loading && (
                  <ShopRegionNote product={product} />
                )}
                {signed ? (
                  <Action
                    variant="primary"
                    size="lg"
                    disabled={blocked}
                    onClick={() => {
                      if (!validQuantity(quantity)) {
                        setQuantityError(
                          t(
                            "supplierPurchase.enterTheSupportedQuantityShownBelow",
                            {
                              defaultValue:
                                "Enter the supported quantity shown below.",
                            },
                          ),
                        );
                        return;
                      }
                      setStep("delivery");
                    }}
                  >
                    {t("supplierPurchase.continue", {
                      defaultValue: "Continue",
                    })}
                  </Action>
                ) : session.loading ? (
                  <Loading
                    compact
                    label={t("supplierPurchase.loadingCheckout", {
                      defaultValue: "Loading checkout…",
                    })}
                  />
                ) : (
                  currentProduct.supplier_available &&
                  !unavailable &&
                  !session.error && (
                    <Link
                      className="button shop-start"
                      data-size="lg"
                      to={`/login?returnTo=${encodeURIComponent(`/games/${product.game_slug}/shop/${product.id}`)}`}
                    >
                      {t("supplierPurchase.signInToOrder", {
                        defaultValue: "Sign in to order",
                      })}
                    </Link>
                  )
                )}
              </>
            ) : (
              <>
                <h2
                  id="supplier-step-delivery"
                  className="game-h3"
                  tabIndex={-1}
                >
                  {t("public.whereShouldWeDeliver", {
                    defaultValue: "Where should we deliver?",
                  })}
                </h2>
                {!quote && reviewNotices}
                {!source.fields.length ? (
                  <p className="game-muted">
                    {source.method === "code"
                      ? t("supplierPurchase.noDetailsNeededYourCodeAppearsIn", {
                          defaultValue:
                            "No details needed. Your code appears in your order after delivery.",
                        })
                      : t(
                          "supplierPurchase.noDeliveryDetailsAreRequiredForThis",
                          {
                            defaultValue:
                              "No delivery details are required for this product.",
                          },
                        )}
                  </p>
                ) : (
                  <div className="shop-fields">
                    {source.fields.map((field) => (
                      <SupplierInput
                        key={field.id}
                        field={field}
                        value={recipient[field.id] ?? ""}
                        change={(value) => {
                          setRecipient((old) => ({
                            ...old,
                            [field.id]: value,
                          }));
                        }}
                      />
                    ))}
                  </div>
                )}
                <ShopRegionNote product={product} />
              </>
            )}
          </fieldset>
          {step === "delivery" && !quote && !pending && (
            <div className="shop-actions">
              <Action
                variant="quiet"
                disabled={blocked || busy}
                onClick={() => {
                  setStep("options");
                }}
              >
                {t("public.backToOptions", {
                  defaultValue: "Back to options",
                })}
              </Action>
              <button
                type="button"
                id="supplier-review-order"
                className="button compact"
                data-size="lg"
                ref={reviewButton}
                disabled={blocked}
                aria-busy={busy || undefined}
                onClick={() => void refreshQuote()}
              >
                {t("supplierPurchase.reviewOrder", {
                  defaultValue: "Review order",
                })}
              </button>
              {/* Beside the action, never above the details. */}
              {!!quoteError && (
                <p className="field-error supplier-quote-error" role="alert">
                  <Icon name="warning-circle" />
                  <span>{quoteFailure(quoteError, t, locale)}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </ActionFields>
      {quote && (
        <section
          className="shop-step-card"
          aria-labelledby="supplier-review-title"
        >
          <h2 id="supplier-review-title" className="game-h3" tabIndex={-1}>
            {t("public.reviewYourPurchase", {
              defaultValue: "Review your purchase",
            })}
          </h2>
          <ShopReviewTable
            rows={[
              {
                label: t("supplierPurchase.quantity", {
                  defaultValue: "Quantity",
                }),
                value: formatQuantity(quantity, locale),
              },
              ...(namedByItem(
                product.definition.title,
                product.definition.variants[0]?.region,
              )
                ? []
                : [
                    {
                      label: t("supplierPurchase.region", {
                        defaultValue: "Region",
                      }),
                      value: product.definition.variants[0]?.region,
                    },
                  ]),
              // One labelled row per filled field; a blank optional field
              // has nothing to deliver to.
              ...reviewFields.flatMap((field) => {
                const value = (recipient[field.id] ?? "").trim();
                if (!value) return [];
                const option = field.options?.find((item) => item.id === value);
                return [
                  {
                    label: field.label,
                    value: option?.label ?? maskedRecipient(value, t),
                    mono: !option,
                  },
                ];
              }),
              {
                label: t("public.estimatedDelivery", {
                  defaultValue: "Estimated delivery",
                }),
                value: productDeliveryLabel(product.definition, t, locale),
              },
              {
                label: t("supplierPurchase.price", {
                  defaultValue: "Price",
                }),
                value: expired
                  ? t(
                      "supplierPurchase.thisQuoteExpiredRefreshThePriceBefore",
                      {
                        defaultValue:
                          "This quote expired. Refresh the price before continuing.",
                      },
                    )
                  : t("supplierPurchase.priceValidSeconds", {
                      defaultValue_one: "Price valid for {{amount}} second.",
                      defaultValue: "Price valid for {{amount}} seconds.",
                      count: secondsLeft,
                      amount: formatNumber(secondsLeft),
                    }),
              },
            ]}
          />
          {!pending && <ProductNotices notices={product.notices} />}
          {quote.original_minor && quote.discount && (
            <ReviewSummary
              currency={quote.currency}
              lines={[
                {
                  key: "subtotal",
                  label: t("supplierPurchase.subtotal", {
                    defaultValue: "Subtotal",
                  }),
                  amount_minor: quote.original_minor,
                },
                {
                  key: "discount",
                  label: reviewDiscountLabel(quote.discount, t, locale),
                  amount_minor: "-" + quote.discount.amount_off_minor,
                },
              ]}
              total={quote.amount_minor}
            />
          )}
          <div className="shop-review-total">
            <span className="shop-total-label">
              {t("public.purchaseTotal", {
                defaultValue: "Purchase total",
              })}
            </span>
            <DiscountedPrice
              size="summary"
              price={{
                currency: quote.currency,
                amount_minor: quote.amount_minor,
                original_minor: quote.original_minor,
                discount: quote.discount,
              }}
            />
          </div>
          <ShopNextSteps
            steps={[
              t("supplierPurchase.weCreateYourOrderAtThisPrice", {
                defaultValue: "We create your order at this price.",
              }),
              t("supplierPurchase.youPayFromYourPLAYORAWalletOn", {
                defaultValue:
                  "You pay from your PLAYORA wallet on the next page, before the deadline shown there. Nothing is charged until you pay. Top up first if your balance is low.",
              }),
              source.method === "code"
                ? t(
                    "supplierPurchase.deliveryStartsAfterPaymentIsVerifiedAnd",
                    {
                      defaultValue:
                        "Delivery starts after payment is verified, and your code appears on your order page. If availability changes, support will review your order; you will not be charged extra.",
                    },
                  )
                : t("supplierPurchase.deliveryStartsAfterPaymentIsVerifiedIf", {
                    defaultValue:
                      "Delivery starts after payment is verified. If availability changes, support will review your order; you will not be charged extra.",
                  }),
            ]}
          />
          {!pending && (
            // The product terms being accepted, never in disclosures (§6.9).
            <ActionFields error={consentMissing} busy={busy}>
              <ConsentCheckbox
                name="accept_terms"
                label={t(
                  "supplierPurchase.iConfirmTheDeliveryDetailsRegionPrice",
                  {
                    defaultValue:
                      "I confirm the delivery details, region, price and product terms",
                  },
                )}
                terms={
                  <ShopTerms policy={policy}>
                    <p>
                      <Link
                        to="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t("supplierPurchase.privacyNoticeOpensInANewTab", {
                          defaultValue: "Privacy notice (opens in a new tab)",
                        })}
                      </Link>
                    </p>
                  </ShopTerms>
                }
                termsTitle={t("supplierPurchase.allCommercialTerms", {
                  defaultValue: "Delivery, cancellation, refund and fee terms",
                })}
                version={session.data?.terms_version}
                termsUrl={termsPage(session.data?.terms_version)}
                binding={JSON.stringify([
                  quote.id,
                  quote.amount_minor,
                  session.data?.terms_version,
                ])}
                checked={accepted}
                onChange={(value) => {
                  setAccepted(value);
                  setConsentMissing(null);
                }}
              />
            </ActionFields>
          )}
          {reviewNotices}
          <div className="shop-actions">
            {back && (
              <Action variant="quiet" onClick={back.delivery.onClick}>
                {t("public.back", { defaultValue: "Back" })}
              </Action>
            )}
            {!(pending && !busy && error) &&
              (expired && !pending ? (
                <Action
                  variant="secondary"
                  disabled={disabled}
                  onClick={() => void refreshQuote()}
                >
                  {t("supplierPurchase.refreshPrice", {
                    defaultValue: "Refresh price",
                  })}
                </Action>
              ) : (
                <Action
                  variant="primary"
                  size="lg"
                  // A saved order whose Payment page was interrupted can be
                  // opened again: the same request returns it.
                  disabled={disabled}
                  onClick={() => void reserve()}
                >
                  {busy
                    ? t("supplierPurchase.placingOrder", {
                        defaultValue: "Placing order…",
                      })
                    : t("supplierPurchase.continueToPayment", {
                        defaultValue: "Continue to payment",
                      })}
                </Action>
              ))}
          </div>
        </section>
      )}
    </ShopDetailIntro>
  );
}

/** A quantity the quote endpoint can read: digits, one optional decimal part. */
function validQuantity(quantity: string) {
  const parts = quantity.split(".");
  return (
    quantity.length <= 24 &&
    parts.length <= 2 &&
    parts.every((part) => /^[0-9]+$/.test(part))
  );
}

/** A changed or refused offer keeps its own words; otherwise plain copy. */
function quoteFailure(
  error: unknown,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
) {
  return error instanceof APIError &&
    [401, 403, 409, 422].includes(error.status)
    ? errorMessage(error, t, locale)
    : t("shop:supplierPurchase.weCouldnTCheckThePriceTryAgain", {
        defaultValue: "We couldn’t check the price. Try again.",
      });
}

function SupplierInput({
  field,
  value,
  change,
}: {
  field: SupplierField;
  value: string;
  change: (value: string) => void;
}) {
  const { t, locale } = useI18n("shop");
  const name = `recipient.${field.id}`,
    label = field.required
      ? field.label
      : t("supplierPurchase.optionalField", {
          defaultValue: "{{label}} (optional)",
          label: field.label,
        });
  if (field.kind === "select")
    return (
      <Select
        name={name}
        label={label}
        value={value}
        change={change}
        options={[
          ["", t("supplierPurchase.choose", { defaultValue: "Choose…" })],
          ...(field.options ?? []).map((option): [string, string] => [
            option.id,
            option.label,
          ]),
        ]}
      />
    );
  return (
    <Text
      name={name}
      label={label}
      value={value}
      change={change}
      type={field.secret ? "password" : "text"}
      autoComplete="off"
      inputMode={field.kind === "number" ? "decimal" : undefined}
      maxLength={4096}
      help={[
        field.secret
          ? t("supplierPurchase.encryptedForThisDeliveryNeverEnterA", {
              defaultValue:
                "Encrypted for this delivery. Never enter a PLAYORA sign-in code.",
            })
          : "",
        field.kind === "number" && field.min
          ? t("supplierPurchase.minimumQuantity", {
              defaultValue: "Minimum {{amount}}",
              amount: formatQuantity(field.min, locale),
            })
          : "",
        field.kind === "number" && field.max
          ? t("supplierPurchase.maximumQuantity", {
              defaultValue: "Maximum {{amount}}",
              amount: formatQuantity(field.max, locale),
            })
          : "",
        field.kind === "number" && field.step
          ? t("supplierPurchase.stepsQuantity", {
              defaultValue: "Steps of {{amount}}",
              amount: formatQuantity(field.step, locale),
            })
          : "",
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}
