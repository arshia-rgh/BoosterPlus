import { localizedText } from "../i18n/message";
import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import { pillText } from "../ui/list-rows";
import { DiscountedPrice, PriceLines } from "../ui/price";
import { priceLineLabels } from "../ui/price-line-label";
import { PriceLineText } from "../ui/price-line-text";
import { LocalTime } from "../ui/local-time";
import { ActionFields, requireText } from "../ui/action-fields";
import { supplierContractDelivery } from "../shop/delivery-method";
import "../ui/secondary.css";
import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "../portal-router";
import { Action, ErrorNotice, Issues, Text } from "../catalog/controls";
import { Trans } from "react-i18next";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { formatWinRate, isWinRateField } from "../catalog/win-rate";
import {
  optionsFor,
  type Answers,
  type Field,
  type Configuration,
} from "../catalog/model";
import { APIError, get, post } from "../identity/api";
import {
  commercialSchema,
  detailSchema,
  quotesSchema,
  orderStatusName,
  reorderSchema,
  stateOption,
  type Commercial,
  type Detail,
  type Reorder,
} from "./model";
import { useResource } from "./resource";
import { sectionLocation } from "../ui/record-section";
import { consentIssue } from "./consent-issue";
import { termsPage, useTermsDocument } from "./consent-terms";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { Disclosure } from "../ui/primitives/disclosure";
import { Dialog } from "../ui/primitives/dialog";
import { PhoneEditNote } from "../ui/editor-lock";
import "../ui/leave-prompt.css";
// #344: the request form loads when someone edits or reorders, not with the order page.
const DynamicForm = lazy(() => import("../catalog/dynamic-form"));
const DownloadImage = lazy(() =>
  import("../media/attachment").then((module) => ({
    default: module.DownloadImage,
  })),
);
function selectionLabel(
  field: Field | undefined,
  value: unknown,
  config: Configuration,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string {
  if (Array.isArray(value))
    return new Intl.ListFormat(locale, { type: "unit" }).format(
      value.map((item) => selectionLabel(field, item, config, t, locale)),
    );
  if (typeof value === "boolean")
    return value
      ? t("orders:parts.yes", { defaultValue: "Yes" })
      : t("orders:parts.no", { defaultValue: "No" });
  if (field && isWinRateField(field) && typeof value === "string")
    return formatWinRate(value, t, locale);
  return (
    (field
      ? optionsFor(field, config).find((option) => option.key === String(value))
          ?.label
      : undefined) ?? String(value)
  );
}
export function Agreement({
  data,
  accepted = false,
  staff = false,
  fixedShop = false,
  quoteLinesAuthored,
}: {
  data: Commercial;
  /** Contracts are accepted prices; quotes are only offered. */
  accepted?: boolean;
  staff?: boolean;
  fixedShop?: boolean;
  quoteLinesAuthored?: boolean;
}) {
  const { t, i18n, locale, formatMoney, formatNumber } = useI18n("orders");
  // Parsing here also protects shared displays when a future caller adds a source.
  const price = commercialSchema.parse(data);
  const lineLabel = priceLineLabels(price, t, locale, {
    fixedShop,
    quoteLinesAuthored,
  });
  const supplierDelivery = supplierContractDelivery(price.delivery_basis, t);
  return (
    <div className="order-agreement">
      {price.price_adjustment ? (
        <>
          <div className="package-price">
            <DiscountedPrice
              size="summary"
              tone="champagne"
              price={{
                currency: price.currency,
                amount_minor: price.amount_minor,
                original_minor: price.price_adjustment.original_minor,
                discount: {
                  percent_off: price.price_adjustment.percent_off,
                  amount_off_minor: price.price_adjustment.amount_off_minor,
                  token: "",
                },
              }}
            />
          </div>
          <p>{pillText(price.scope)}</p>
          <p>{price.reason}</p>
          <PriceLines
            currency={price.currency}
            lines={price.lines}
            lineLabel={lineLabel}
            totalLabel={
              accepted
                ? t("parts.agreedPrice", { defaultValue: "Agreed price" })
                : t("parts.quotedPrice", { defaultValue: "Quoted price" })
            }
            total={price.amount_minor}
            percent={price.price_adjustment.percent_off}
          />
          <p className="quiet">
            {accepted
              ? staff
                ? t("parts.acceptedPriceLaterPriceOrDiscountChangesDonT", {
                    defaultValue:
                      "Accepted price. Later price or discount changes don’t affect it.",
                  })
                : t("parts.thisIsThePriceYouAcceptedLaterPrice", {
                    defaultValue:
                      "This is the price you accepted. Later price or discount changes don’t affect it.",
                  })
              : t("parts.discountChangesDonTAffectThisQuoteBeforeIt", {
                  defaultValue:
                    "Discount changes don’t affect this quote before it expires.",
                })}
          </p>
        </>
      ) : (
        <>
          <p className="package-price">
            {/* AB2 (D1): the amount takes the money style. */}
            <span className="money">
              {formatMoney(price.amount_minor, price.currency)}
            </span>
          </p>
          <p>{pillText(price.scope)}</p>
          <p>{price.reason}</p>
          <ul>
            {price.lines.map((line) => (
              <li key={line.key}>
                {/* AB1: a scope or line key reads as words. */}
                <PriceLineText value={lineLabel(line)}>
                  :{" "}
                  <span className="money">
                    {formatMoney(line.amount_minor, price.currency)}
                  </span>
                </PriceLineText>
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        {supplierDelivery ? (
          <>
            {t("parts.supplierDelivery", {
              defaultValue:
                "{{delivery}} after verified payment and complete required details. Follow the order status for confirmed delivery.",
              delivery: supplierDelivery,
            })}
          </>
        ) : (
          <>
            {price.delivery_basis === "payment_and_access_v1"
              ? t("parts.agreedDeliveryRange", {
                  defaultValue:
                    "Agreed delivery: {{minimum}}–{{maximum}} hours. Calendar hours, counted once payment is verified and the required delivery details and access are ready.",
                  minimum: formatNumber(price.delivery_min_hours),
                  maximum: formatNumber(price.delivery_max_hours),
                })
              : t("parts.deliveryEstimateRange", {
                  defaultValue:
                    "Delivery estimate: {{minimum}}–{{maximum}} hours after work can start.",
                  minimum: formatNumber(price.delivery_min_hours),
                  maximum: formatNumber(price.delivery_max_hours),
                })}
          </>
        )}
      </p>
      <p>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="parts.acceptanceDeadline"
          defaults="Quote acceptance deadline <time/>"
          components={{ time: <LocalTime value={price.expires_at} /> }}
        />{" "}
        ·{" "}
        <Link to={"/terms?version=" + encodeURIComponent(price.terms_version)}>
          {t("parts.termsVersion", {
            defaultValue: "Terms {{version}}",
            version: price.terms_version,
          })}
        </Link>
      </p>
      {price.discount && (
        <p>
          {t("parts.couponVersion", {
            defaultValue: "Coupon {{code}} · policy version {{version}}.",
            code: price.discount.code,
            version: price.discount.version,
          })}{" "}
          {price.discount.indicative
            ? t("parts.eligibilityIsRecheckedOnAcceptance", {
                defaultValue: "We check eligibility again when you accept.",
              })
            : t("parts.reservedForThisContract", {
                defaultValue: "Reserved for this quote.",
              })}
        </p>
      )}
    </div>
  );
}
export function QuoteHistory({
  base,
  revision,
}: {
  base: string;
  revision: number;
}) {
  const { t, i18n, formatMoney, formatNumber } = useI18n("orders");
  const [before, setBefore] = useState(0);
  const quotes = useResource(
    `${base}/quotes?before=${String(before)}&revision=${String(revision)}`,
    quotesSchema,
  );
  // Most orders never get a quote, and an empty history says nothing useful.
  if (quotes.data?.quotes.length === 0 && !quotes.error && !before) return null;
  return (
    <section className="catalog-section order-quote-history">
      <h2>{t("parts.quoteHistory", { defaultValue: "Quote history" })}</h2>
      <ErrorNotice error={quotes.error} />
      {quotes.loading && (
        <p role="status">
          {t("parts.loadingQuoteHistory", {
            defaultValue: "Loading quote history…",
          })}
        </p>
      )}
      {!!quotes.error && (
        <Action onClick={quotes.reload}>
          {t("parts.retryQuoteHistory", {
            defaultValue: "Retry quote history",
          })}
        </Action>
      )}
      {quotes.data?.quotes.map((quote) => (
        <Disclosure
          key={quote.id}
          summary={
            <>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="parts.quoteRevision"
                defaults={
                  "Revision {{revision}}\u00a0· {{state}}\u00a0· <money>{{price}}</money>"
                }
                values={{
                  revision: formatNumber(quote.data.revision),
                  state: stateOption(quote.state, t),
                  price: formatMoney(
                    quote.data.amount_minor,
                    quote.data.currency,
                  ),
                }}
                components={{ money: <span className="money" /> }}
              />
            </>
          }
        >
          <Agreement data={quote.data} />
        </Disclosure>
      ))}
      {before > 0 && (
        <Action
          onClick={() => {
            setBefore(0);
          }}
        >
          {t("parts.latestQuotes", { defaultValue: "Latest quotes" })}
        </Action>
      )}
      {quotes.data?.quotes.length === 20 && (
        <Action
          onClick={() => {
            setBefore(quotes.data?.quotes.at(-1)?.data.revision ?? 0);
          }}
        >
          {t("parts.olderQuotes", { defaultValue: "Older quotes" })}
        </Action>
      )}
    </section>
  );
}
export function Decisions({
  detail,
  admin,
  done,
  termsValid = true,
  reason,
}: {
  detail: Detail;
  admin: boolean;
  done: () => void;
  termsValid?: boolean;
  /** Staff phone summary: the latest explanation given (round 14, S2). */
  reason?: string | undefined;
}) {
  const { t } = useI18n("orders");
  const navigate = useNavigate();
  const location = useLocation();
  const [accepted, setAccepted] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [rejecting, setRejecting] = useState(false),
    rejectId = useId();
  // Acceptance belongs to what was read, so a change clears it; the consent
  // control announces that (DESIGN §6.9).
  const [readVersion, setReadVersion] = useState(detail.order.version);
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  if (readVersion !== detail.order.version) {
    setReadVersion(detail.order.version);
    setConsentMissing(null);
    if (accepted) setAccepted(false);
  }
  const quoteTerms = detail.quote?.data.terms_version;
  const termsDocument = useTermsDocument(
    !admin && detail.order.state === "quoted" ? quoteTerms : undefined,
  );
  const base = (admin ? "/admin/orders/" : "/orders/") + detail.order.id;
  const state = detail.order.state,
    unaccepted = ["submitted", "needs_information", "quoted"].includes(state),
    cancellable =
      unaccepted ||
      (state === "awaiting_payment" &&
        detail.contract?.payment_state === "unissued");
  const lock = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 10000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const expired =
    !!detail.quote && !(Date.parse(detail.quote.data.expires_at) > now);
  async function act(action: string) {
    if (lock.current) return;
    if (action === "accept") {
      if (
        !detail.quote ||
        !termsValid ||
        !(Date.parse(detail.quote.data.expires_at) > Date.now())
      )
        return;
      if (!accepted) {
        setError(null);
        setConsentMissing(
          consentIssue(
            "accept_terms",
            localizedText("orders:parts.acceptThisPriceAndItsTermsToContinue", {
              defaultValue:
                "Accept this price and its terms to continue to payment.",
            }),
          ),
        );
        return;
      }
    }
    lock.current = true;
    setBusy(true);
    setConsentMissing(null);
    setError(null);
    try {
      if (admin && ["clarify", "reject", "cancel"].includes(action))
        requireText("message", message, undefined, undefined, t);
      await post(
        base + "/" + action,
        {
          version: detail.order.version,
          quote_id: detail.quote?.id ?? "",
          accept_terms: accepted,
          terms_version: detail.quote?.data.terms_version ?? "",
          message,
        },
        detailSchema,
      );
      done();
      // Accepting a price leads straight on to paying for it.
      const kept: unknown = location.state;
      if (!admin && action === "accept")
        // Build-38 run: a customer order's sections are paths (03 §3.1).
        // "?section=payment" was redirected there by the route, which drops
        // this state, so the Payment heading never took focus.
        void navigate(
          sectionLocation(location.pathname, location.search, "payment"),
          {
            preventScrollReset: true,
            state: {
              ...(typeof kept === "object" ? kept : {}),
              focusPayment: true,
            },
          },
        );
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!admin && !cancellable && state !== "needs_information") return null;
  return (
    <ActionFields error={consentMissing ?? error} busy={busy}>
      <section
        className="catalog-section"
        aria-label={t("parts.orderActions", { defaultValue: "Order actions" })}
      >
        <h2>
          {admin
            ? t("parts.nextSteps", { defaultValue: "Next steps" })
            : t("parts.orderOptions", { defaultValue: "Order options" })}
        </h2>
        <fieldset className="order-task-controls" disabled={busy}>
          <legend className="sr-only">
            {admin
              ? t("parts.manageRequest", { defaultValue: "Manage request" })
              : t("parts.yourDecision", { defaultValue: "Your decision" })}
          </legend>
          {!admin && state === "quoted" && detail.quote && (
            <>
              <p>
                {t("parts.youLlPaySeparatelyOnTheNextScreen", {
                  defaultValue: "You’ll pay separately on the next screen.",
                })}
              </p>
              <ConsentCheckbox
                name="accept_terms"
                label={t("parts.iAcceptThisQuoteAndItsTerms", {
                  defaultValue: "I accept this quote and its terms",
                })}
                terms={
                  termsDocument ? (
                    <p className="consent-terms-text">
                      <OwnedTerm value={termsDocument.text} />
                    </p>
                  ) : undefined
                }
                termsTitle={t("parts.orderTerms", {
                  defaultValue: "Order terms",
                })}
                version={detail.quote.data.terms_version}
                date={termsDocument?.date}
                termsUrl={termsPage(detail.quote.data.terms_version)}
                binding={JSON.stringify([
                  detail.order.version,
                  detail.quote.id,
                  detail.quote.data.terms_version,
                  detail.quote.data.amount_minor,
                ])}
                checked={accepted}
                onChange={(value) => {
                  setAccepted(value);
                  setConsentMissing(null);
                }}
              />
              <Action
                variant="primary"
                disabled={!termsValid || expired}
                onClick={() => void act("accept")}
              >
                {t("parts.acceptQuote", { defaultValue: "Accept quote" })}
              </Action>
              {expired && (
                <p role="status">
                  {t("parts.thisQuoteHasExpiredAskSupportFor", {
                    defaultValue:
                      "This quote has expired. Ask support for an updated quote.",
                  })}
                </p>
              )}
              <Disclosure
                summary={t("parts.declineThisQuote", {
                  defaultValue: "Decline this quote",
                })}
              >
                <p>
                  {t("parts.thisReturnsTheRequestForReviewWithout", {
                    defaultValue:
                      "Your request goes back for review. Nothing is accepted.",
                  })}
                </p>
                <Action onClick={() => void act("decline")}>
                  {t("parts.declineQuote", { defaultValue: "Decline quote" })}
                </Action>
              </Disclosure>
            </>
          )}
          {admin && (unaccepted || cancellable) && (
            <>
              {/* Round 14 (S2): below 768 the admin is for reading (R-088);
                  these decisions are not offered on a phone. */}
              <div data-edit-entry>
                <Text
                  name="message"
                  label={t("parts.customerVisibleExplanation", {
                    defaultValue: "Customer-visible explanation",
                  })}
                  value={message}
                  change={setMessage}
                  multiline
                />
                {unaccepted && (
                  <div className="ui-state-actions">
                    <Action
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void act("clarify")}
                    >
                      {t("parts.requestClarification", {
                        defaultValue: "Request clarification",
                      })}
                    </Action>
                    {/* Round 14 (S3): rejecting is destructive, so it is not
                        a primary and asks first, as L8's submission Reject. */}
                    <Action
                      variant="destructive"
                      disabled={busy}
                      onClick={() => {
                        // The explanation is checked first, so the confirm
                        // never opens for a decision the server would refuse.
                        try {
                          requireText(
                            "message",
                            message,
                            undefined,
                            undefined,
                            t,
                          );
                        } catch (cause) {
                          setError(cause);
                          return;
                        }
                        setError(null);
                        setRejecting(true);
                      }}
                    >
                      {t("parts.rejectRequest", {
                        defaultValue: "Reject request",
                      })}
                    </Action>
                  </div>
                )}
                {cancellable && (
                  <Disclosure
                    summary={t("parts.cancelThisUnpaidOrder", {
                      defaultValue: "Cancel this unpaid order",
                    })}
                  >
                    <p>
                      {t("parts.thisClosesTheUnpaidOrderANew", {
                        defaultValue:
                          "This closes the unpaid order. A new order uses the current catalog and prices.",
                      })}
                    </p>
                    <Action
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void act("cancel")}
                    >
                      {t("parts.cancelUnpaidOrder", {
                        defaultValue: "Cancel unpaid order",
                      })}
                    </Action>
                  </Disclosure>
                )}
              </div>
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>
                  {t("parts.statusLine", {
                    defaultValue: "Status: {{status}}",
                    status: orderStatusName(detail.order, t),
                  })}
                </p>
                {reason && (
                  <p>
                    {t("parts.latestExplanation", {
                      defaultValue: "Latest explanation: {{reason}}",
                      reason,
                    })}
                  </p>
                )}
              </div>
            </>
          )}
          {!admin && cancellable && (
            <Disclosure
              summary={t("parts.cancelThisUnpaidOrder", {
                defaultValue: "Cancel this unpaid order",
              })}
            >
              <p>
                {t("parts.thisClosesTheUnpaidOrderANew", {
                  defaultValue:
                    "This closes the unpaid order. A new order uses the current catalog and prices.",
                })}
              </p>
              <Action disabled={busy} onClick={() => void act("cancel")}>
                {t("parts.cancelUnpaidOrder", {
                  defaultValue: "Cancel unpaid order",
                })}
              </Action>
            </Disclosure>
          )}
          {state === "needs_information" && !admin && (
            <p>
              {t("parts.readWhatWeNeedInTheUpdate", {
                defaultValue:
                  "Read what we need in the update above, then revise your selections below.",
              })}
            </p>
          )}
          {detail.contract && (
            <p>
              {detail.contract.payment_state === "settled"
                ? t("parts.paymentIsVerifiedFollowTheUpdatesAbove", {
                    defaultValue:
                      "Payment is verified. Follow the updates above.",
                  })
                : detail.contract.payment_state === "retired"
                  ? t("parts.thisUnpaidContractWasRetired", {
                      defaultValue: "This unpaid price was replaced.",
                    })
                  : admin
                    ? t("parts.noPaymentHasBeenVerifiedForThisOrder", {
                        defaultValue:
                          "No payment has been verified for this order. See payment details below.",
                      })
                    : // The customer record keeps payment on its own tab.
                      t("parts.noPaymentVerifiedSeePaymentTab", {
                        defaultValue:
                          "No payment has been verified for this order. See the Payment tab.",
                      })}
            </p>
          )}
        </fieldset>
        <ErrorNotice error={error} />
        {rejecting && (
          <Dialog
            role="alertdialog"
            className="leave-prompt"
            size="sm"
            aria-labelledby={`${rejectId}-title`}
            initialFocus="heading"
            returnFocus
            onCancel={() => {
              setRejecting(false);
            }}
          >
            <h2 id={`${rejectId}-title`} tabIndex={-1}>
              {t("parts.rejectThisRequest", {
                defaultValue: "Reject this request?",
              })}
            </h2>
            <p>
              {t("parts.theCustomerSeesYourExplanation", {
                defaultValue: "The customer sees your explanation.",
              })}
            </p>
            <div className="leave-prompt-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                onClick={() => {
                  setRejecting(false);
                }}
              >
                {t("parts.keepReviewing", { defaultValue: "Keep reviewing" })}
              </button>
              <button
                type="button"
                className="btn leave-prompt-leave"
                data-variant="secondary"
                disabled={busy}
                onClick={() => {
                  setRejecting(false);
                  void act("reject");
                }}
              >
                {t("parts.rejectRequest", { defaultValue: "Reject request" })}
              </button>
            </div>
          </Dialog>
        )}
      </section>
    </ActionFields>
  );
}
function ReorderForm({ draft }: { draft: Reorder }) {
  const { t } = useI18n("orders");
  const service = draft.offer.configuration.services.find(
      (v) => v.key === draft.service,
    ),
    variant = draft.offer.configuration.packages
      .find((v) => v.key === draft.package)
      ?.variants.find((v) => v.key === draft.variant);
  if (!service || (draft.kind === "package" && !variant))
    return (
      <p>
        {t("parts.thisOfferingIsUnavailable", {
          defaultValue: "This offering is unavailable.",
        })}
      </p>
    );
  return (
    <section className="catalog-section">
      <h2>
        {t("parts.newOrderFromCurrentCatalog", {
          defaultValue: "New order from current catalog",
        })}
      </h2>
      <p>
        {t("parts.textFieldsAndCouponsArenTCopied", {
          defaultValue:
            "Text answers and coupons aren’t copied, so enter them again.",
        })}
      </p>
      <Issues issues={draft.issues} />
      <Suspense fallback={null}>
        <DynamicForm
          key={draft.offer.id}
          config={draft.offer.configuration}
          service={service}
          releaseID={draft.offer.id}
          slug={draft.offer.slug}
          stage="order"
          pack={draft.package}
          variant={variant}
          initialAnswers={draft.answers}
        />
      </Suspense>
    </section>
  );
}
export function RequestDetails({
  detail,
  admin,
  done,
}: {
  detail: Detail;
  admin: boolean;
  done: () => void;
}) {
  const { t, i18n, locale } = useI18n("orders");
  // The customer card has its own h2 ("Selections & reorder") above this.
  const Heading = admin ? "h2" : "h3";
  const [editing, setEditing] = useState(false),
    [editedFrom, setEditedFrom] = useState(detail.order.version),
    [refused, setRefused] = useState(false),
    [replacing, setReplacing] = useState(false),
    [reorder, setReorder] = useState<Reorder | null>(null),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  const service = detail.offer.configuration.services.find(
    (v) => v.key === detail.order.service,
  );
  // What this draft was started from, so a save can't silently replace something
  // the customer hasn't read, such as a quote issued while they were editing.
  async function revise(answers: Answers, coupon: string) {
    try {
      await post(
        `/orders/${detail.order.id}/revise`,
        { version: editedFrom, answers, coupon_code: coupon },
        detailSchema,
      );
      setRefused(false);
      setReplacing(false);
      done();
      setEditing(false);
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 409) {
        setRefused(true);
        setReplacing(false);
        done();
      }
      throw cause;
    }
  }
  async function prepare() {
    setBusy(true);
    setError(null);
    try {
      setReorder(
        await get(`/orders/${detail.order.id}/reorder`, reorderSchema),
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="catalog-section">
        <Heading id="order-request" tabIndex={-1}>
          {t("parts.requestedSelections", {
            defaultValue: "Requested selections",
          })}
        </Heading>
        {/* The catalog version is a staff detail (card #566). */}
        {admin && (
          <p>
            {t("parts.catalogRelease", {
              defaultValue: "Catalog version {{version}}",
              version: detail.offer.version,
            })}
          </p>
        )}
        <dl>
          {Object.entries(detail.answers).map(([key, value]) => {
            const label =
              service?.fields.find((field) => field.key === key)?.label ?? key;
            return (
              <div key={key}>
                <dt>
                  {/* Catalog wording may be in another script (Arabic RTL).
                      A question label takes no colon; the colon is localized
                      (card #566). */}
                  {/* Staff keep the bare label (card #566 is customer-only). */}
                  {admin || /[?؟？]$/.test(label) ? (
                    <bdi>{label}</bdi>
                  ) : (
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="parts.selectionLabel"
                      defaults="<label>{{label}}</label>:"
                      values={{ label }}
                      components={{ label: <bdi /> }}
                    />
                  )}
                </dt>
                <dd>
                  {service?.fields.find((field) => field.key === key)?.type ===
                    "attachment" && Array.isArray(value)
                    ? value.map((id) => (
                        <Suspense key={id} fallback={null}>
                          <DownloadImage id={id} admin={admin} />
                        </Suspense>
                      ))
                    : selectionLabel(
                        service?.fields.find((field) => field.key === key),
                        value,
                        detail.offer.configuration,
                        t,
                        locale,
                      )}
                </dd>
              </div>
            );
          })}
        </dl>
        {detail.coupon_code && (
          <p>
            {t("parts.requestedCoupon", {
              defaultValue: "Requested coupon: {{code}}",
              code: detail.coupon_code,
            })}
          </p>
        )}
        {!admin && (
          // Round 12 (L8): both secondary. The status card's action
          // ("Update your request" when PLAYORA needs more) is the record's
          // one primary; it brings the customer here, where "Revise request"
          // opens the form.
          <div className="ui-state-actions">
            <Action
              variant="secondary"
              disabled={busy}
              onClick={() => void prepare()}
            >
              {t("parts.reorderWithCurrentCatalog", {
                defaultValue: "Reorder with current catalog",
              })}
            </Action>
            {detail.order.kind === "custom" &&
              !detail.contract &&
              ["submitted", "needs_information", "quoted"].includes(
                detail.order.state,
              ) && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    setEditedFrom(detail.order.version);
                    setRefused(false);
                    setReplacing(false);
                    setEditing((v) => !v);
                  }}
                >
                  {editing
                    ? t("parts.closeRevisionForm", {
                        defaultValue: "Close revision form",
                      })
                    : t("parts.reviseRequest", {
                        defaultValue: "Revise request",
                      })}
                </Action>
              )}
          </div>
        )}
        <ErrorNotice error={error} />
        {editing && service && (
          <>
            {editedFrom !== detail.order.version && (
              <div className="order-changed-notice" role="status">
                <p>
                  {t("parts.thisOrderChangedWhileYouWereEditing", {
                    defaultValue:
                      "This order changed while you were editing. Your changes are still here. Check the latest above before you save.",
                  })}
                </p>
                {refused && (
                  <Action
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      // The form's own Save then sends what's in it now, not
                      // what it held when the save was refused.
                      setEditedFrom(detail.order.version);
                      setRefused(false);
                      setReplacing(true);
                    }}
                  >
                    {t("parts.replaceTheLatestWithMyChanges", {
                      defaultValue: "Replace the latest with my changes",
                    })}
                  </Action>
                )}
              </div>
            )}
            {replacing && editedFrom === detail.order.version && (
              <p className="order-changed-notice" role="status">
                {t("parts.saveWhenYouReReadyYourChangesWill", {
                  defaultValue:
                    "Save when you're ready. Your changes will replace the latest version.",
                })}
              </p>
            )}
            <p>
              {t("parts.savingRevisedChoicesWithdrawsTheExistingQuote", {
                defaultValue:
                  "Saving your changes withdraws the current quote and sends the request back for review.",
              })}
            </p>
            <Suspense fallback={null}>
              <DynamicForm
                config={detail.offer.configuration}
                service={service}
                releaseID={detail.offer.id}
                slug={detail.offer.slug}
                stage="order"
                intakeScope={detail.order.id}
                initialAnswers={detail.answers}
                initialCoupon={detail.coupon_code}
                validationPath={`/orders/${detail.order.id}/validate`}
                onCommit={revise}
              />
            </Suspense>
          </>
        )}
      </section>
      {reorder && <ReorderForm draft={reorder} />}
    </>
  );
}
