import { localizedText } from "../i18n/message";
import { OwnedTerm } from "../i18n/owned-term";
import { makeMessage, resolveMessage, type Message } from "./messages";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { quantityHint, formatQuantity } from "./price-format";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { DiscountedPrice } from "../ui/price";
import { reviewDiscountLabel } from "../ui/price-line-label";
import { maskedRecipient } from "./recipient-summary";
import {
  PurchaseReviewDialog,
  ReviewFacts,
  ReviewSummary,
  namedByItem,
} from "../orders/purchase-review-dialog";
import { PurchaseSteps, paymentPage } from "../orders/purchase-steps";
import { consentIssue } from "../orders/consent-issue";
import { termsPage } from "../orders/consent-terms";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { ProductNotices } from "./product-notices";
import { productDeliveryLabel } from "./delivery-method";
import { ShopDetailIntro } from "./detail-intro";
import { PublishedPrice } from "./published-price";
import { MobileActionBar } from "../ui/mobile-action-bar";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link, useBlocker, useNavigate } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, errorMessage, post, sessionSchema } from "../identity/api";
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
}: {
  product: PublicProduct;
  unavailable: boolean;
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
    [pending, setPending] = useState<Acceptance | null>(null);
  // A failed price check, shown beside Review order (not the field summary).
  const [quoteError, setQuoteError] = useState<unknown>(null);
  const [now, setNow] = useState(Date.now),
    [lost, setLost] = useState(false);
  const lock = useRef(false),
    epoch = useRef(0),
    fields = useRef<HTMLFieldSetElement>(null),
    reviewButton = useRef<HTMLButtonElement>(null),
    editing = useRef(false),
    closing = useRef(false),
    recovery = useRef<HTMLElement>(null),
    leave = useRef<HTMLElement>(null),
    committed = useRef("");
  const [notice, setNotice] = useState<Message>("");
  if (product.release_id !== currentProduct.release_id && !pending) {
    setProduct(currentProduct);
    setRecipient({});
    setQuote(null);
    setAccepted(false);
    setBusy(false);
    setError(null);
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
  const invalidate = useCallback(() => {
    epoch.current++;
    lock.current = false;
  }, []);
  useLayoutEffect(() => {
    invalidate();
  }, [product.release_id, invalidate]);
  const hasDraft = Object.values(recipient).some(Boolean) || !!pending || busy;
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
  const activeIdentity = useRef(identity);
  const reloadSession = session.reload;
  useEffect(() => {
    const clear = () => {
      invalidate();
      setRecipient({});
      setQuote(null);
      setAccepted(false);
      setPending(null);
      setBusy(false);
    };
    if (
      activeIdentity.current !== identity ||
      session.error ||
      session.data?.mfa_required
    ) {
      activeIdentity.current = identity;
      clear();
    }
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) {
        clear();
        setLost(true);
        reloadSession();
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      invalidate();
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [
    identity,
    reloadSession,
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
    // The review dialog takes its own focus when a quote opens it.
    if (!quote && editing.current) {
      editing.current = false;
      closing.current = false;
      const input = fields.current?.querySelector<HTMLElement>(
        "input:not(:disabled), select:not(:disabled)",
      );
      (input ?? reviewButton.current)?.focus();
    } else if (!quote && closing.current) {
      // Y3: the dialog cannot return focus itself, because Review order was
      // busy (disabled) while the quote loaded, so focus had left it.
      closing.current = false;
      reviewButton.current?.focus();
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
      const quantityParts = quantity.split(".");
      rejectInvalidFields(
        quantity.length > 24 ||
          quantityParts.length > 2 ||
          quantityParts.some((part) => !/^[0-9]+$/.test(part))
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
      // the price check itself, stated beside its action.
      if (cause instanceof APIError && cause.issues.length) setError(cause);
      else setQuoteError(cause);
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
      setConsentMissing(
        consentIssue(
          "accept_terms",
          localizedText("shop:supplierPurchase.tickTheBoxToAcceptTheseTerms", {
            defaultValue:
              "Tick the box to accept these terms before you continue.",
          }),
        ),
      );
      return;
    }
    setConsentMissing(null);
    const request = pending ?? {
      request_key: crypto.randomUUID(),
      quote_id: quote?.id ?? "",
      expected_amount: quote?.amount_minor ?? "",
      terms_version: session.data?.terms_version ?? "",
      accept_terms: accepted,
      recipient: { ...recipient },
    };
    const generation = epoch.current;
    lock.current = true;
    setPending(request);
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        `/games/${product.game_slug}/shop/${product.id}/supplier-reserve`,
        request,
        deliverySchema,
      );
      if (epoch.current !== generation) return;
      setRecipient({});
      setPending(null);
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
        setPending(null);
        if (cause.status === 409 || cause.status === 422) {
          setQuote(null);
          setAccepted(false);
        }
      }
    } finally {
      if (epoch.current === generation) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  // Back and the stepper links return to edit, so the first field takes focus.
  function leaveReview() {
    editing.current = true;
    closeReview();
  }
  // Close and Escape (Y3): focus returns to Review order.
  function closeReview() {
    closing.current = true;
    setQuote(null);
    setAccepted(false);
    setConsentMissing(null);
  }
  const editDetails = (
    <Action
      variant="secondary"
      disabled={disabled || !!pending}
      onClick={leaveReview}
    >
      {t("supplierPurchase.editDetails", { defaultValue: "Edit details" })}
    </Action>
  );
  const reviewNotices = (
    <>
      {!pending &&
        (error instanceof APIError && error.status === 409 ? (
          // 04 §9.1: a conflict means the reviewed price or stock moved.
          <p role="alert">
            {t("supplierPurchase.weCouldnTConfirmYourOrderYetReview", {
              defaultValue:
                "We couldn’t confirm your order yet. Review your order again to see the current price and availability.",
            })}
          </p>
        ) : (
          <SupplierErrorNotice error={error} />
        ))}
      {pending && !busy && (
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
  return (
    <article className="shop-purchase supplier-checkout">
      <ShopDetailIntro
        product={product}
        buy={
          signed && (
            <div className="shop-buy">
              <ActionFields error={pending ? null : error} busy={busy}>
                {!quote && reviewNotices}
                <fieldset
                  ref={fields}
                  id="supplier-purchase-form"
                  hidden={!!quote}
                  disabled={disabled || !!pending || !!quote}
                >
                  <legend>
                    {t("supplierPurchase.deliveryDetails", {
                      defaultValue: "Delivery details",
                    })}
                  </legend>
                  {source.quantity.kind !== "one" && (
                    <Text
                      name="quantity"
                      label={t("supplierPurchase.quantity", {
                        defaultValue: "Quantity",
                      })}
                      value={quantity}
                      change={setQuantity}
                      inputMode="decimal"
                      help={quantityHint(
                        source.quantity.min,
                        source.quantity.max,
                        source.quantity.step,
                        t,
                        locale,
                      )}
                    />
                  )}
                  {!source.fields.length && (
                    <p>
                      {source.method === "code"
                        ? t(
                            "supplierPurchase.noDetailsNeededYourCodeAppearsIn",
                            {
                              defaultValue:
                                "No details needed. Your code appears in your order after delivery.",
                            },
                          )
                        : t(
                            "supplierPurchase.noDeliveryDetailsAreRequiredForThis",
                            {
                              defaultValue:
                                "No delivery details are required for this product.",
                            },
                          )}
                    </p>
                  )}
                  {source.fields.map((field) => (
                    <SupplierInput
                      key={field.id}
                      field={field}
                      value={recipient[field.id] ?? ""}
                      change={(value) => {
                        setRecipient((old) => ({ ...old, [field.id]: value }));
                      }}
                    />
                  ))}
                </fieldset>
                {!quote && !pending && (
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
                )}
                {!quote && !pending && !!quoteError && (
                  <p className="field-error supplier-quote-error" role="alert">
                    <Icon name="warning-circle" />
                    <span>{quoteFailure(quoteError, t, locale)}</span>
                  </p>
                )}
                {!quote &&
                  !pending &&
                  !unavailable &&
                  currentProduct.supplier_available && (
                    // Phones and tablets: price and the step's primary, which goes to
                    // the delivery details (§7.5, 04 §6.2).
                    <MobileActionBar
                      price={<PublishedPrice product={product} />}
                      label={t("supplierPurchase.continue", {
                        defaultValue: "Continue",
                      })}
                      target="supplier-purchase-form"
                      watch={["supplier-review-order"]}
                    />
                  )}
                {quote && (
                  <PurchaseReviewDialog
                    item={product.definition.title}
                    stepper={
                      <PurchaseSteps
                        current="review"
                        back={
                          // Back to the form behind this review, details kept
                          // (§6.5); not while the order is sending or uncertain.
                          busy || pending
                            ? undefined
                            : {
                                choose: { onClick: leaveReview },
                                details: { onClick: leaveReview },
                              }
                        }
                      />
                    }
                    close={closeReview}
                    back={busy || pending ? undefined : leaveReview}
                    busy={busy}
                    uncertain={!!pending}
                    uncertainCopy={{
                      title: t("supplierPurchase.weHavenTConfirmedYourOrder", {
                        defaultValue: "We haven’t confirmed your order",
                      }),
                      body: t(
                        "supplierPurchase.itMayAlreadyHaveBeenSavedReturn",
                        {
                          defaultValue:
                            "It may already have been saved. Return to check it using the same request, or close and check it on this page. Closing does not cancel a saved order.",
                        },
                      ),
                      stay: t("supplierPurchase.returnToReview", {
                        defaultValue: "Return to review",
                      }),
                      leave: t("supplierPurchase.close", {
                        defaultValue: "Close",
                      }),
                    }}
                    suspended={blocker.state === "blocked"}
                    buying={
                      <>
                        <ReviewFacts
                          facts={[
                            {
                              label: t("supplierPurchase.quantity", {
                                defaultValue: "Quantity",
                              }),
                              value: quantity,
                            },
                            {
                              label: t("supplierPurchase.delivery", {
                                defaultValue: "Delivery",
                              }),
                              value: productDeliveryLabel(
                                product.definition,
                                t,
                                locale,
                              ),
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
                                    value:
                                      product.definition.variants[0]?.region,
                                  },
                                ]),
                          ]}
                        />
                        {!pending && (
                          <ProductNotices notices={product.notices} />
                        )}
                      </>
                    }
                    details={
                      reviewFields.length > 0 ? (
                        <ReviewFacts
                          label={t("supplierPurchase.deliveryDestination", {
                            defaultValue: "Delivery destination",
                          })}
                          facts={reviewFields.map((field) => {
                            const value = recipient[field.id] ?? "";
                            const option = field.options?.find(
                              (item) => item.id === value,
                            );
                            return {
                              label: field.label,
                              value: option?.label ?? maskedRecipient(value, t),
                            };
                          })}
                        />
                      ) : undefined
                    }
                    detailsAction={
                      reviewFields.length > 0 ? editDetails : undefined
                    }
                    buyingAction={
                      reviewFields.length > 0 ? undefined : editDetails
                    }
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
                        : t(
                            "supplierPurchase.deliveryStartsAfterPaymentIsVerifiedIf",
                            {
                              defaultValue:
                                "Delivery starts after payment is verified. If availability changes, support will review your order; you will not be charged extra.",
                            },
                          ),
                    ]}
                    summary={
                      quote.original_minor && quote.discount ? (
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
                              label: reviewDiscountLabel(
                                quote.discount,
                                t,
                                locale,
                              ),
                              amount_minor:
                                "-" + quote.discount.amount_off_minor,
                            },
                          ]}
                          total={quote.amount_minor}
                        />
                      ) : undefined
                    }
                    consent={
                      pending ? undefined : (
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
                              <>
                                <h3>
                                  {t("supplierPurchase.deliveryTerms", {
                                    defaultValue: "Delivery terms",
                                  })}
                                </h3>
                                <p className="payment-policy">
                                  <OwnedTerm
                                    value={
                                      product.definition.policy.delivery_terms
                                    }
                                  />
                                </p>
                                <h3>
                                  {t("supplierPurchase.cancellation", {
                                    defaultValue: "Cancellation",
                                  })}
                                </h3>
                                <p className="payment-policy">
                                  <OwnedTerm
                                    value={
                                      product.definition.policy
                                        .cancellation_terms
                                    }
                                  />
                                </p>
                                <h3>
                                  {t("supplierPurchase.refunds", {
                                    defaultValue: "Refunds",
                                  })}
                                </h3>
                                <p className="payment-policy">
                                  <OwnedTerm
                                    value={
                                      product.definition.policy.refund_terms
                                    }
                                  />
                                </p>
                                <h3>
                                  {t("supplierPurchase.fees", {
                                    defaultValue: "Fees",
                                  })}
                                </h3>
                                <p className="payment-policy">
                                  <OwnedTerm
                                    value={product.definition.policy.fees}
                                  />
                                </p>
                                <p>
                                  <Link
                                    to="/privacy"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {t(
                                      "supplierPurchase.privacyNoticeOpensInANewTab",
                                      {
                                        defaultValue:
                                          "Privacy notice (opens in a new tab)",
                                      },
                                    )}
                                  </Link>
                                </p>
                              </>
                            }
                            termsTitle={t(
                              "supplierPurchase.allCommercialTerms",
                              {
                                defaultValue:
                                  "Delivery, cancellation, refund and fee terms",
                              },
                            )}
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
                      )
                    }
                    total={
                      <div className="shop-review-total">
                        <span className="quiet">
                          {t("supplierPurchase.total", {
                            defaultValue: "Total",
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
                    }
                  >
                    {!pending && (
                      <p>
                        {expired
                          ? t(
                              "supplierPurchase.thisQuoteExpiredRefreshThePriceBefore",
                              {
                                defaultValue:
                                  "This quote expired. Refresh the price before continuing.",
                              },
                            )
                          : t("supplierPurchase.priceValidSeconds", {
                              defaultValue_one:
                                "Price valid for {{amount}} second.",
                              defaultValue:
                                "Price valid for {{amount}} seconds.",
                              count: Math.max(
                                0,
                                Math.ceil(
                                  (Date.parse(quote.expires_at) - now) / 1000,
                                ),
                              ),
                              amount: formatNumber(
                                Math.max(
                                  0,
                                  Math.ceil(
                                    (Date.parse(quote.expires_at) - now) / 1000,
                                  ),
                                ),
                              ),
                            })}
                      </p>
                    )}
                    {reviewNotices}
                    {!(pending && !busy) &&
                      (expired ? (
                        <Action
                          variant="secondary"
                          disabled={disabled || !!pending}
                          onClick={() => void refreshQuote()}
                        >
                          {t("supplierPurchase.refreshPrice", {
                            defaultValue: "Refresh price",
                          })}
                        </Action>
                      ) : (
                        <Action
                          variant="primary"
                          disabled={disabled || !!pending}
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
                  </PurchaseReviewDialog>
                )}
              </ActionFields>
            </div>
          )
        }
      >
        {!currentProduct.supplier_available && (
          <p role="status">
            {t(
              "supplierPurchase.orderingIsTemporarilyUnavailableExistingOrdersRemain",
              {
                defaultValue:
                  "Ordering is unavailable right now. Your existing orders are still in your account.",
              },
            )}
          </p>
        )}
        {session.loading && (
          <Loading
            compact
            label={t("supplierPurchase.loadingCheckout", {
              defaultValue: "Loading checkout…",
            })}
          />
        )}
        <ErrorNotice error={session.error} />
        {!!session.error && (
          <Action onClick={session.reload}>
            {t("supplierPurchase.retrySignInCheck", {
              defaultValue: "Check sign-in again",
            })}
          </Action>
        )}
        {currentProduct.supplier_available &&
          !unavailable &&
          !signed &&
          !session.loading && (
            <Link
              className="button"
              to={`/login?returnTo=${encodeURIComponent(`/games/${product.game_slug}/shop/${product.id}`)}`}
            >
              {t("supplierPurchase.signInToOrder", {
                defaultValue: "Sign in to order",
              })}
            </Link>
          )}
      </ShopDetailIntro>
      <Disclosure
        summary={t("supplierPurchase.compatibilityAndDeliveryTerms", {
          defaultValue: "Compatibility and delivery terms",
        })}
      >
        <p>
          <OwnedTerm value={product.definition.policy.delivery_terms} />
        </p>
        {source.eligibility.countries?.length ? (
          <p>
            {t("supplierPurchase.supportedCountries", {
              defaultValue: "Supported countries: {{countries}}",
              countries: source.eligibility.countries.join(", "),
            })}
          </p>
        ) : null}
        {source.eligibility.excluded_countries?.length ? (
          <p>
            {t("supplierPurchase.excludedCountries", {
              defaultValue: "Not supported: {{countries}}",
              countries: source.eligibility.excluded_countries.join(", "),
            })}
          </p>
        ) : null}
        {source.eligibility.policy_countries?.length ? (
          <p>
            {source.eligibility.policy_kind}:{" "}
            {source.eligibility.policy_countries.join(", ")}
          </p>
        ) : null}
        <h3>
          {t("supplierPurchase.cancellation", { defaultValue: "Cancellation" })}
        </h3>
        <p>
          <OwnedTerm value={product.definition.policy.cancellation_terms} />
        </p>
        <h3>{t("supplierPurchase.refunds", { defaultValue: "Refunds" })}</h3>
        <p>
          <OwnedTerm value={product.definition.policy.refund_terms} />
        </p>
        <h3>{t("supplierPurchase.fees", { defaultValue: "Fees" })}</h3>
        <p>
          <OwnedTerm value={product.definition.policy.fees} />
        </p>
      </Disclosure>
      {notice && <p role="status">{resolveMessage(notice, t, locale)}</p>}
      {blocker.state === "blocked" && (
        <section role="alert" ref={leave} tabIndex={-1}>
          <h3>
            {t("supplierPurchase.keepThisPurchaseDraft", {
              defaultValue: "Keep this purchase draft?",
            })}
          </h3>
          <p>
            {pending
              ? t("supplierPurchase.theSavedOrderResultIsStillBeingChecked", {
                  defaultValue:
                    "We’re still checking whether your order was saved. Check this order before you start a new purchase.",
                })
              : t("supplierPurchase.leavingClearsPrivateDeliveryDetails", {
                  defaultValue: "Leaving clears private delivery details.",
                })}
          </p>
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
        </section>
      )}
    </article>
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
