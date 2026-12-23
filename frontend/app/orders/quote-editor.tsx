import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { LocalTime } from "../ui/local-time";
import { requestedDelivery } from "../catalog/delivery-hours";
import {
  FieldValidation,
  useFormValidation,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";
import { quoteIssues, quoteAmountMinor } from "./quote-validation";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Select,
  Text,
} from "../catalog/controls";
import { APIError, get, post } from "../identity/api";
import { commercialSchema, detailSchema, type Detail } from "./model";
import { z } from "../validation";
import { uncertain } from "../support/chat-state";
import { Agreement } from "./parts";
import { Disclosure } from "../ui/primitives/disclosure";
import { Button } from "../ui/primitives";
const previewSchema = z.object({
  data: commercialSchema,
  preview_hash: z.string().min(1),
  order_version: z.number().int(),
});
interface QuoteRequest {
  version: number;
  amount_minor: string;
  currency: string;
  scope: string;
  reason: string;
  lines: { key: string; label: string; amount_minor: string }[];
  delivery_min_hours: number;
  delivery_max_hours: number;
  expires_at: string;
}
export default function QuoteEditor({
  detail,
  done,
}: {
  detail: Detail;
  done: () => void;
}) {
  const { t, i18n, formatNumber } = useI18n("orders");
  const { t: catalogT } = useI18n("catalog");
  const [amount, setAmount] = useState(""),
    [currency, setCurrency] = useState(""),
    [scope, setScope] = useState(""),
    [reason, setReason] = useState(""),
    [minimum, setMinimum] = useState(1),
    [maximum, setMaximum] = useState(24),
    [hours, setHours] = useState(48),
    [lines, setLines] = useState<
      { key: string; label: string; amount: string }[]
    >([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [review, setReview] = useState<{
    input: QuoteRequest;
    preview: z.infer<typeof previewSchema>;
  } | null>(null);
  const [approved, setApproved] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [message, setMessage] = useState("");
  const previewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (review) focusValidationTarget(previewHeading.current);
  }, [review]);
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(issues, (name) => {
    setIssues((old) => old.filter((issue) => issue.path !== name));
  });
  const lock = useRef(false);
  const stale =
    !!review && review.preview.order_version !== detail.order.version;
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || unknown) return;
    const amounts = {
      amount_minor: quoteAmountMinor(amount),
      lines: lines.map((line) => ({
        key: line.key,
        label: line.label,
        amount_minor: quoteAmountMinor(line.amount, true),
      })),
    };
    const invalid = quoteIssues(
      {
        ...amounts,
        currency,
        scope,
        reason,
        delivery_min_hours: minimum,
        delivery_max_hours: maximum,
        expiry_hours: hours,
      },
      localizedText,
    );
    setIssues(invalid);
    if (invalid.length) {
      setError(null);
      setReview(null);
      setApproved(false);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setApproved(false);
    setReview(null);
    setMessage("");
    try {
      const input = {
        version: detail.order.version,
        ...amounts,
        currency,
        scope,
        reason,
        delivery_min_hours: minimum,
        delivery_max_hours: maximum,
        expires_at: new Date(Date.now() + hours * 3600000).toISOString(),
      };
      const preview = await post(
        `/admin/orders/${detail.order.id}/quote/preview`,
        input,
        previewSchema,
      );
      setReview({ input, preview });
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function issue() {
    if (lock.current || !review || !approved || stale || unknown) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/orders/${detail.order.id}/quote`,
        { ...review.input, preview_hash: review.preview.preview_hash },
        detailSchema,
      );
      setReview(null);
      setApproved(false);
      setMessage(
        t("quoteEditor.quoteIssuedForCustomerAcceptance", {
          defaultValue: "Quote issued for customer acceptance.",
        }),
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
      setUnknown(uncertain(cause));
      if (!uncertain(cause)) {
        setReview(null);
        setApproved(false);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function checkOutcome() {
    if (lock.current || !review) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const current = await get(
        `/admin/orders/${detail.order.id}`,
        detailSchema,
      );
      setUnknown(false);
      setApproved(false);
      setReview(null);
      setMessage(
        current.order.version === review.input.version
          ? t("quoteEditor.noNewQuoteWasFoundPreviewAgainBefore", {
              defaultValue:
                "No new quote was found. Preview again before issuing.",
            })
          : t("quoteEditor.theOrderChangedReviewItsCurrentAgreementBefore", {
              defaultValue:
                "The order changed. Review its current agreement before preparing another quote.",
            }),
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <form
        onSubmit={(event) => void submit(event)}
        className="catalog-section"
        data-money-card
      >
        <Issues issues={issues} />
        <fieldset
          disabled={unknown}
          onChange={() => {
            setReview(null);
            setApproved(false);
            setMessage("");
          }}
        >
          <legend>
            {detail.quote
              ? t("quoteEditor.issueAReplacementQuote", {
                  defaultValue: "Issue a replacement quote",
                })
              : t("quoteEditor.issueFinalQuote", {
                  defaultValue: "Issue final quote",
                })}
          </legend>
          <fieldset className="busy-fields" disabled={busy}>
            <p>
              {t("quoteEditor.theCustomerMustAcceptThisQuoteAll", {
                defaultValue:
                  "The customer must accept this quote. All scope, reasons, and line items below are visible to them. Issuing a replacement supersedes the previous quote.",
              })}
            </p>
            <div className="catalog-grid">
              <Text
                name="amount_minor"
                label={t("quoteEditor.preDiscountPrice", {
                  defaultValue: "Pre-discount price",
                })}
                inputMode="decimal"
                value={amount}
                change={setAmount}
                help={
                  currency
                    ? t("quoteEditor.priceHelp", {
                        defaultValue:
                          "Enter the price in {{currency}}, for example 12.50.",
                        currency,
                      })
                    : t("quoteEditor.priceHelpUnselected", {
                        defaultValue:
                          "Enter the price in the selected currency, for example 12.50.",
                      })
                }
              />
              <Select
                name="currency"
                label={t("quoteEditor.quoteCurrency", {
                  defaultValue: "Quote currency",
                })}
                value={currency}
                change={setCurrency}
                options={[
                  [
                    "",
                    t("quoteEditor.chooseCurrency", {
                      defaultValue: "Choose currency",
                    }),
                  ],
                  ["USD", "USD"],
                  ["EUR", "EUR"],
                  ["GBP", "GBP"],
                ]}
              />
              <NumberInput
                name="delivery_min_hours"
                label={t("quoteEditor.minimumDeliveryHours", {
                  defaultValue: "Minimum delivery hours",
                })}
                value={minimum}
                change={setMinimum}
              />
              <NumberInput
                name="delivery_max_hours"
                label={t("quoteEditor.maximumDeliveryHours", {
                  defaultValue: "Maximum delivery hours",
                })}
                value={maximum}
                change={setMaximum}
              />
              <NumberInput
                name="expires_at"
                label={t("quoteEditor.quoteExpiresInHours", {
                  defaultValue: "Quote expires in hours",
                })}
                value={hours}
                change={setHours}
              />
            </div>
            <div className="quote-delivery-basis">
              <h3>
                {t("quoteEditor.deliveryAgreement", {
                  defaultValue: "Delivery agreement",
                })}
              </h3>
              <p>
                {t("quoteEditor.deliveryClock", {
                  defaultValue:
                    "Calendar hours, counted once payment is verified and the required delivery details and access are ready. This start condition will be included in the customer’s quote and accepted agreement.",
                })}
              </p>
              <p>
                {requestedDelivery(
                  detail.offer.configuration.services.find(
                    (service) => service.key === detail.order.service,
                  ),
                  detail.answers,
                  catalogT,
                ) ??
                  t("quoteEditor.noStructuredDeliveryHoursRangeWasSupplied", {
                    defaultValue:
                      "No structured delivery-hours range was supplied.",
                  })}{" "}
                {t("quoteEditor.requestedRange", {
                  defaultValue:
                    "The requested range is a preference; review it before setting the quote’s commitment above.",
                })}
              </p>
            </div>
            <Text
              name="scope"
              label={t("quoteEditor.agreedScope", {
                defaultValue: "Agreed scope",
              })}
              value={scope}
              change={setScope}
              multiline
            />
            <Text
              name="reason"
              label={t("quoteEditor.quoteExplanation", {
                defaultValue: "Quote explanation",
              })}
              value={reason}
              change={setReason}
              multiline
            />
            <p>
              {t("quoteEditor.optionalLineItemsMustSumExactlyTo", {
                defaultValue:
                  "Optional line items must sum exactly to the pre-discount total. Coupon eligibility is calculated by the server.",
              })}
            </p>
            {detail.estimate.discount_lock && (
              <p className="quiet">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="quoteEditor.lockedDiscount"
                  defaults="Order discount: {{percent}} (kept from the request until <time/>). The server applies it, or a larger live discount, to the quote."
                  values={{
                    percent: formatNumber(
                      detail.estimate.discount_lock.percent / 100,
                      { style: "percent", maximumFractionDigits: 2 },
                    ),
                  }}
                  components={{
                    time: (
                      <LocalTime
                        value={detail.estimate.discount_lock.until}
                        style="date"
                      />
                    ),
                  }}
                />
              </p>
            )}
            {lines.map((line, index) => (
              <fieldset key={line.key}>
                <legend>
                  {t("quoteEditor.lineNumber", {
                    defaultValue: "Line {{index}}",
                    index: formatNumber(index + 1),
                  })}
                </legend>
                <Text
                  name={"lines." + String(index) + ".label"}
                  label={t("quoteEditor.lineLabel", {
                    defaultValue: "Line label",
                  })}
                  value={line.label}
                  change={(label) => {
                    setLines(
                      lines.map((v) =>
                        v.key === line.key ? { ...v, label } : v,
                      ),
                    );
                  }}
                />
                <Text
                  name={"lines." + String(index) + ".amount_minor"}
                  label={t("quoteEditor.linePrice", {
                    defaultValue: "Line price",
                  })}
                  inputMode="decimal"
                  help={
                    currency
                      ? t("quoteEditor.lineHelp", {
                          defaultValue:
                            "Amount in {{currency}}. Use a minus for a reduction, for example -2.50.",
                          currency,
                        })
                      : t("quoteEditor.lineHelpUnselected", {
                          defaultValue:
                            "Amount in the selected currency. Use a minus for a reduction, for example -2.50.",
                        })
                  }
                  value={line.amount}
                  change={(amount) => {
                    setLines(
                      lines.map((v) =>
                        v.key === line.key ? { ...v, amount } : v,
                      ),
                    );
                  }}
                />
                <Action
                  // A row removal is a quiet secondary (#695).
                  variant="secondary"
                  onClick={() => {
                    setReview(null);
                    setApproved(false);
                    setLines(lines.filter((v) => v.key !== line.key));
                  }}
                >
                  {t("quoteEditor.removeLine", {
                    defaultValue: "Remove line {{index}}",
                    index: formatNumber(index + 1),
                  })}
                </Action>
              </fieldset>
            ))}
            <Action
              variant="secondary"
              disabled={lines.length >= 20}
              onClick={() => {
                setReview(null);
                setApproved(false);
                setLines([
                  ...lines,
                  { key: crypto.randomUUID(), label: "", amount: "" },
                ]);
              }}
            >
              {t("quoteEditor.addQuoteLine", {
                defaultValue: "Add quote line",
              })}
            </Action>
          </fieldset>
          <Button
            className="button"
            type="submit"
            busy={busy}
            busyLabel={t("quoteEditor.preparing", {
              defaultValue: "Preparing…",
            })}
          >
            {t("quoteEditor.previewQuote", {
              defaultValue: "Preview quote",
            })}
          </Button>
        </fieldset>
        {message && <p role="status">{message}</p>}
        {review && (
          <section
            aria-label={t("quoteEditor.customerQuotePreview", {
              defaultValue: "Customer quote preview",
            })}
            className="catalog-section"
          >
            <h3 ref={previewHeading} tabIndex={-1}>
              {t("quoteEditor.customerQuotePreviewNotIssued", {
                defaultValue: "Customer quote preview · not issued",
              })}
            </h3>
            <p>
              {t("quoteEditor.thisIsTheExactAgreementProposedFor", {
                defaultValue:
                  "This is the exact agreement proposed for this order. Previewing does not charge the customer or replace a quote.",
              })}
            </p>
            {detail.quote && (
              <Disclosure
                summary={
                  <>
                    {t("quoteEditor.compareRevision", {
                      defaultValue:
                        "Compare with current quote · revision {{revision}}",
                      revision: detail.quote.data.revision,
                    })}
                  </>
                }
              >
                <Agreement data={detail.quote.data} staff />
              </Disclosure>
            )}
            <Agreement
              data={review.preview.data}
              quoteLinesAuthored={review.input.lines.length > 0}
              staff
            />
            {stale && (
              <p role="alert">
                {t("quoteEditor.thisOrderChangedPreviewAgainBeforeIssuing", {
                  defaultValue:
                    "This order changed. Preview again before issuing; your edited fields are retained.",
                })}
              </p>
            )}
            <Check
              label={t(
                "quoteEditor.iReviewedTheCustomerVisiblePriceScopeDeadline",
                {
                  defaultValue:
                    "I reviewed the customer-visible price, scope, deadline and terms",
                },
              )}
              value={approved}
              change={setApproved}
            />
            <Action
              variant="primary"
              disabled={unknown || stale || !approved}
              onClick={() => void issue()}
              busy={busy}
              busyLabel={t("quoteEditor.working", { defaultValue: "Working…" })}
            >
              {t("quoteEditor.issueQuote", { defaultValue: "Issue quote" })}
            </Action>
          </section>
        )}
        {unknown && (
          <section
            aria-label={t("quoteEditor.quoteOutcomeRecovery", {
              defaultValue: "Quote outcome recovery",
            })}
          >
            <p role="alert">
              {t("quoteEditor.issuingWasNotConfirmedDoNotCreate", {
                defaultValue:
                  "Issuing was not confirmed. Do not create another quote until the latest order has been checked.",
              })}
            </p>
            <Action disabled={busy} onClick={() => void checkOutcome()}>
              {t("quoteEditor.checkLatestQuote", {
                defaultValue: "Check latest quote",
              })}
            </Action>
          </section>
        )}
        <ErrorNotice error={error} hideIssues />
      </form>
    </FieldValidation>
  );
}
