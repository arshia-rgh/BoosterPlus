import { localizedText } from "../i18n/message";
import { sellerConsentText } from "../resale/owned-terms";
import { makeMessage, resolveMessage, type Message } from "../shop/messages";
import { useI18n } from "../i18n/provider";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import { formatQuantity } from "../shop/price-format";
import { formatDate, useTimeZone } from "../ui/format";
import "../ui/price.css";
import "./seller-discount.css";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "../validation";
import { APIError, errorMessage, post } from "../identity/api";
import { DiscountConfirmation } from "../discounts/confirmation";
import { useResource } from "../orders/resource";
import { Check, ErrorNotice } from "../catalog/controls";
import { ActionFields } from "../ui/action-fields";
import { consentIssue } from "../orders/consent-issue";
import { Button, Skeleton, StatusBadge } from "../ui/primitives";
import "../ui/forms.css";
import { DiscountedPrice, OfferTag, offLabel, percentLabel } from "../ui/price";

const figuresSchema = z.object({
  buyer_total_minor: z.string(),
  base_minor: z.string(),
  buyer_fee_minor: z.string(),
  seller_fee_minor: z.string(),
  net_minor: z.string(),
  net_amount: z.string(),
});
const previewSchema = z.object({
  percent: z.number().int(),
  percent_off: z.number().int(),
  ends_at: z.string().optional(),
  now: figuresSchema,
  if_approved: figuresSchema,
  currency: z.string(),
  network: z.string(),
  asset_label: z.string(),
  consent_text: z.string(),
  preview_hash: z.string(),
});
const requestSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  state: z.string(),
  view: z.string(),
  percent: z.number().int(),
  ends_at: z.string().optional(),
  expires_at: z.string().optional(),
  reservation_state: z.string(),
  decision_note: z.string().optional(),
  consented_at: z.string(),
  decided_at: z.string().optional(),
  removed_at: z.string().optional(),
  created_at: z.string(),
  figures: previewSchema,
});
export const sellerDiscountStateSchema = z.object({
  eligible: z.boolean(),
  reason: z.string().optional(),
  listing_id: z.string().optional(),
  listing_state: z.string().optional(),
  buyer_total_minor: z.string().optional(),
  base_minor: z.string().optional(),
  net_minor: z.string().optional(),
  net_amount: z.string().optional(),
  currency: z.string().optional(),
  network: z.string().optional(),
  asset_label: z.string().optional(),
  original_buyer_total_minor: z.string().optional(),
  original_net_minor: z.string().optional(),
  original_net_amount: z.string().optional(),
  live: requestSchema.optional(),
  pending: requestSchema.optional(),
  history: z.array(requestSchema),
});
type Request = z.infer<typeof requestSchema>;
type Preview = z.infer<typeof previewSchema>;

const usd = (minor: string | undefined, locale: Locale = "en") =>
  minor ? createFormatters(locale).formatMoney(minor, "USD") : "—";
/** Dates in the viewer's zone from useTimeZone (§2.4); UTC until hydrated. */
const day = (
  value: string | undefined,
  timeZone: string,
  locale: Locale = "en",
) => (value ? formatDate(value, { style: "date", timeZone, locale }) : "");
const moment = (
  value: string | undefined,
  timeZone: string,
  locale: Locale = "en",
) => (value ? formatDate(value, { style: "date-time", timeZone, locale }) : "");
/** "162.000000 USDT on BNB Smart Chain (BEP20)" — the server names the asset. */
const coin = (amount: string, asset: string, locale: Locale = "en") =>
  `${formatQuantity(amount, locale)} ${asset}`;
/** One money string that never wraps between the currency and the amount. */
function Money({ minor }: { minor: string | undefined }) {
  const { locale } = useI18n("submissions");
  return (
    <bdi dir="ltr" className="seller-money">
      {usd(minor, locale)}
    </bdi>
  );
}

/**
 * The seller's own price for a published consignment listing. A request
 * changes nothing until PLAYORA approves it; removing a live discount
 * restores the already-accepted price at once.
 */
export default function SellerDiscount({ id }: { id: string }) {
  const { t, locale } = useI18n("submissions");
  const resource = useResource(
    `/submissions/${id}/discount`,
    sellerDiscountStateSchema,
  );
  const data = resource.data;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<Message>("");
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);
  if (resource.error)
    return (
      <section
        className="catalog-section seller-discount"
        aria-label={t("sellerDiscount.price", { defaultValue: "Price" })}
      >
        <p role="alert">
          {t("sellerDiscount.loadFailed", {
            defaultValue: "Your price details didn’t load. {{error}}",
            error: errorMessage(resource.error, t, locale),
          })}
        </p>
        <Button variant="secondary" onClick={resource.reload}>
          {t("sellerDiscount.tryAgain", { defaultValue: "Try again" })}
        </Button>
      </section>
    );
  if (!data)
    return (
      <Skeleton
        label={t("sellerDiscount.loadingPriceDetails", {
          defaultValue: "Loading price details…",
        })}
        lines={2}
      />
    );
  if (data.reason === "not_listed" || data.reason === "playora_owned")
    return null;
  const latest = !data.live && !data.pending ? data.history[0] : undefined;
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  return (
    <section
      className="catalog-section seller-discount"
      aria-labelledby={`price-${id}`}
    >
      <h2 id={`price-${id}`} className="section-heading">
        {t("sellerDiscount.priceAndDiscount", {
          defaultValue: "Price and discount",
        })}
      </h2>
      {message && <p role="status">{resolveMessage(message, t, locale)}</p>}
      <dl className="seller-discount-facts">
        <div>
          <dt>
            {t("sellerDiscount.buyerPrice", { defaultValue: "Buyer price" })}
          </dt>
          <dd>
            {data.live && data.original_buyer_total_minor ? (
              <DiscountedPrice
                size="inline"
                tone="champagne"
                price={{
                  currency: "USD",
                  amount_minor: data.buyer_total_minor ?? "",
                  original_minor: data.original_buyer_total_minor,
                  discount: {
                    percent_off: data.live.figures.percent_off,
                    amount_off_minor: String(
                      BigInt(data.original_buyer_total_minor) -
                        BigInt(data.buyer_total_minor ?? "0"),
                    ),
                    token: "",
                  },
                }}
              />
            ) : (
              <Money minor={data.buyer_total_minor} />
            )}
          </dd>
        </div>
        <div>
          <dt>
            {t("sellerDiscount.yourPayout", { defaultValue: "Your payout" })}
          </dt>
          <dd>
            {data.live && data.original_net_minor && (
              <s className="seller-was">
                <span className="ui-visually-hidden">
                  {t("sellerDiscount.beforeYourDiscount", {
                    defaultValue: "Before your discount",
                  })}{" "}
                </span>
                <Money minor={data.original_net_minor} />
              </s>
            )}
            <Money minor={data.net_minor} />
            {data.net_amount && data.asset_label && (
              <small className="seller-coin">
                {coin(data.net_amount, data.asset_label, locale)}
              </small>
            )}
          </dd>
        </div>
      </dl>
      {data.live && (
        <RequestCard
          key={data.live.id}
          request={data.live}
          reload={resource.reload}
          listingReserved={data.listing_state === "reserved"}
        />
      )}
      {data.pending && (
        <RequestCard
          key={data.pending.id}
          request={data.pending}
          reload={resource.reload}
          listingReserved={data.listing_state === "reserved"}
        />
      )}
      {latest && !open && <EndedCard request={latest} />}
      {!data.pending && data.eligible && !open && (
        <button
          ref={opener}
          type="button"
          className="ui-button"
          data-variant="secondary"
          onClick={() => {
            setOpen(true);
          }}
        >
          {latest || data.live
            ? t("sellerDiscount.requestANewDiscount", {
                defaultValue: "Request a new discount",
              })
            : t("sellerDiscount.requestADiscount", {
                defaultValue: "Request a discount",
              })}
        </button>
      )}
      {!data.live &&
        !data.pending &&
        !data.eligible &&
        data.reason === "legacy_terms" && (
          <p className="quiet">
            {t("sellerDiscount.thisSaleSAgreementPredatesCommissionsSoA", {
              defaultValue:
                "This sale’s agreement predates commissions, so a discount can’t be calculated. Message PLAYORA if you want a lower price.",
            })}
          </p>
        )}
      {open && !data.pending && (
        <DiscountPanel
          id={id}
          baseMinor={data.live?.figures.now.base_minor ?? data.base_minor}
          replacing={!!data.live}
          close={close}
          sent={() => {
            setOpen(false);
            setMessage(
              makeMessage("submissions:sellerDiscount.requestSentForReview", {
                defaultValue: "Request sent for review.",
              }),
            );
            resource.reload();
          }}
        />
      )}
    </section>
  );
}

function RequestCard({
  request,
  reload,
  listingReserved,
}: {
  request: Request;
  reload: () => void;
  listingReserved: boolean;
}) {
  const { t, locale } = useI18n("submissions");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const timeZone = useTimeZone();
  const f = request.figures;
  async function change(action: "withdraw" | "remove") {
    if (lock.current) return;
    lock.current = true;
    // Close the confirmation before the shared recent-verification dialog opens.
    setConfirming(false);
    setBusy(true);
    setError(null);
    try {
      await post(
        `/seller-discounts/${request.id}/${action}`,
        { version: request.version },
        requestSchema,
      );
      reload();
      setConfirming(false);
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
      requestAnimationFrame(() =>
        document.getElementById(`seller-action-${request.id}`)?.focus(),
      );
    }
  }
  const ends = request.ends_at
    ? t("sellerDiscount.untilDate", {
        defaultValue: "until {{date}}",
        date: day(request.ends_at, timeZone, locale),
      })
    : t("sellerDiscount.untilSale", { defaultValue: "until it sells" });
  if (request.view === "live")
    return (
      <section
        className="seller-discount-card"
        data-state="live"
        aria-labelledby={`live-${request.id}`}
      >
        <h3 id={`live-${request.id}`} className="subsection-heading">
          {t("sellerDiscount.currentDiscount", {
            defaultValue: "Current discount",
          })}
        </h3>
        <p>
          <OfferTag>{offLabel(f.percent_off, t, locale)}</OfferTag>{" "}
          <StatusBadge tone="positive">
            {t("sellerDiscount.live", { defaultValue: "Live" })}
          </StatusBadge>
        </p>
        <p>
          {t("sellerDiscount.approvedTiming", {
            defaultValue: "Approved {{date}}, {{ending}}.",
            date: day(request.decided_at, timeZone, locale),
            ending: ends,
          })}
        </p>
        {listingReserved && (
          <p role="status" id={`reserved-${request.id}`}>
            {t("sellerDiscount.reservedAt", {
              defaultValue: "A buyer reserved this account at {{price}}.",
              price: usd(f.if_approved.buyer_total_minor, locale),
            })}
          </p>
        )}
        {!confirming && <ErrorNotice error={error} />}
        {confirming && (
          <DiscountConfirmation
            money
            title={t("sellerDiscount.removeDiscount", {
              defaultValue: "Remove discount?",
            })}
            busy={busy}
            close={() => {
              setConfirming(false);
            }}
          >
            <p>
              {t("sellerDiscount.restoreOriginal", {
                defaultValue:
                  "This restores your original price of {{price}} for future buyers, with a payout of {{payout}} after a sale.",
                price: usd(f.now.buyer_total_minor, locale),
                payout: usd(f.now.net_minor, locale),
              })}
            </p>
            <p>
              {t("sellerDiscount.originalRate", {
                defaultValue: "{{amount}} at your original agreement rate.",
                amount: coin(f.now.net_amount, f.asset_label, locale),
              })}
            </p>
            {listingReserved && (
              <p>
                {t("sellerDiscount.theCurrentReservationKeepsItsAgreedPrice", {
                  defaultValue:
                    "The current reservation keeps its agreed price and payout.",
                })}
              </p>
            )}
            <ErrorNotice error={error} />
            <div className="form-actions">
              <Button
                variant="destructive"
                busy={busy}
                busyLabel={t("sellerDiscount.removing", {
                  defaultValue: "Removing…",
                })}
                onClick={() => void change("remove")}
              >
                {t("sellerDiscount.removeDiscount2", {
                  defaultValue: "Remove discount",
                })}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                }}
              >
                {t("sellerDiscount.keepDiscount", {
                  defaultValue: "Keep discount",
                })}
              </Button>
            </div>
          </DiscountConfirmation>
        )}
        <Button
          id={`seller-action-${request.id}`}
          variant="secondary"
          disabled={busy}
          aria-describedby={
            listingReserved ? `reserved-${request.id}` : undefined
          }
          aria-haspopup="dialog"
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t("sellerDiscount.removeDiscount2", {
            defaultValue: "Remove discount",
          })}
        </Button>
      </section>
    );
  const onHold = request.view === "on_hold";
  return (
    // Not a landmark: a sale can list more than one request, and each would
    // be a second region with the same name (axe landmark-unique, as D13).
    <div className="seller-discount-card" data-state={request.view}>
      <h3 className="subsection-heading">
        {t("sellerDiscount.requestAwaitingReview", {
          defaultValue: "Request awaiting review",
        })}
      </h3>
      <p>
        <StatusBadge tone={onHold ? "info" : "warning"}>
          {onHold
            ? t("sellerDiscount.onHold", { defaultValue: "On hold" })
            : t("sellerDiscount.waitingForReview", {
                defaultValue: "Waiting for review",
              })}
        </StatusBadge>
      </p>
      {onHold ? (
        <p>
          {t("sellerDiscount.aBuyerHasReservedTheAccountReview", {
            defaultValue:
              "A buyer has reserved the account. Review resumes if the reservation ends.",
          })}
        </p>
      ) : (
        <p>
          {t("sellerDiscount.proposalSummary", {
            defaultValue:
              "{{discount}} off {{ending}}. Proposed buyer price: {{price}}; your payout would be {{payout}}. Sent {{date}}.",
            discount: percentLabel(request.percent, locale),
            ending: ends,
            price: usd(f.if_approved.buyer_total_minor, locale),
            payout: usd(f.if_approved.net_minor, locale),
            date: day(request.created_at, timeZone, locale),
          })}
          {request.expires_at &&
            t("sellerDiscount.reviewDeadline", {
              defaultValue: " Review by {{date}}.",
              date: moment(request.expires_at, timeZone, locale),
            })}
        </p>
      )}
      {!onHold && (
        <p className="quiet">
          {t("sellerDiscount.reviewTimePausesWhileABuyerHas", {
            defaultValue:
              "Review time pauses while a buyer has reserved the account.",
          })}
        </p>
      )}
      <ErrorNotice error={error} />
      <Button
        id={`seller-action-${request.id}`}
        variant="secondary"
        busy={busy}
        busyLabel={t("sellerDiscount.withdrawing", {
          defaultValue: "Withdrawing…",
        })}
        onClick={() => void change("withdraw")}
      >
        {t("sellerDiscount.withdrawRequest", {
          defaultValue: "Withdraw request",
        })}
      </Button>
    </div>
  );
}

/** Finished history never substitutes old figures for the current top facts. */
function EndedCard({ request }: { request: Request }) {
  const { t, locale, formatNumber } = useI18n("submissions");
  const timeZone = useTimeZone();
  const copy: Record<string, [string, "danger" | "neutral", string]> = {
    rejected: [
      t("sellerDiscount.notApproved", { defaultValue: "Not approved" }),
      "danger",
      `PLAYORA: “${request.decision_note ?? ""}”`,
    ],
    closed: [
      t("sellerDiscount.closed", { defaultValue: "Closed" }),
      "neutral",
      t("sellerDiscount.thisRequestIsClosedBecauseTheAccount", {
        defaultValue:
          "This request is closed because the account sold or its listing changed.",
      }),
    ],
    ended: [
      t("sellerDiscount.ended", { defaultValue: "Ended" }),
      "neutral",
      t("sellerDiscount.discountEnded", {
        defaultValue: "Your {{discount}} discount ended on {{date}}.",
        discount: percentLabel(request.percent, locale),
        date: day(request.ends_at, timeZone, locale),
      }),
    ],
    removed: [
      t("sellerDiscount.ended", { defaultValue: "Ended" }),
      "neutral",
      t("sellerDiscount.discountRemoved", {
        defaultValue: "You removed your {{discount}} discount on {{date}}.",
        discount: percentLabel(request.percent, locale),
        date: day(request.removed_at, timeZone, locale),
      }),
    ],
    expired: [
      t("sellerDiscount.expired", { defaultValue: "Expired" }),
      "neutral",
      t("sellerDiscount.thisRequestWasNotApprovedWithin72", {
        defaultValue:
          "This request was not approved within 72 hours of review time.",
      }),
    ],
    withdrawn: [
      t("sellerDiscount.withdrawn", { defaultValue: "Withdrawn" }),
      "neutral",
      t("sellerDiscount.requestWithdrawn", {
        defaultValue: "You withdrew your {{percent}} request.",
        percent: formatNumber(request.percent / 100, { style: "percent" }),
      }),
    ],
  };
  const entry = copy[request.view];
  if (!entry) return null;
  return (
    <div className="seller-discount-card" data-state={request.view}>
      <p>
        <StatusBadge tone={entry[1]}>{entry[0]}</StatusBadge>
      </p>
      <p>{entry[2]}</p>
    </div>
  );
}

const presets = [5, 10, 15, 20];

function DiscountPanel({
  id,
  baseMinor,
  replacing,
  close,
  sent,
}: {
  id: string;
  baseMinor: string | undefined;
  replacing: boolean;
  close: () => void;
  sent: () => void;
}) {
  const { t, locale } = useI18n("submissions");
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useId();
  const [percent, setPercent] = useState("");
  const [ending, setEnding] = useState<"sells" | "date">("sells");
  const [date, setDate] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  // Previews and consent bind to the exact inputs they were made for.
  const [previewed, setPreviewed] = useState<{
    key: string;
    preview: Preview;
  } | null>(null);
  const [consentKey, setConsentKey] = useState("");
  const [consentError, setConsentError] = useState<APIError | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [previewFailed, setPreviewFailed] = useState(false);
  const lock = useRef(false);
  const requestKeys = useRef(new Map<string, string>());
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const value = Number(percent);
  const validPercent = Number.isInteger(value) && value >= 1 && value <= 50;
  const end = ending === "date" && date ? new Date(date) : null;
  const endsAt =
    end && Number.isFinite(end.getTime()) ? end.toISOString() : undefined;
  const validEnd =
    ending === "sells" ||
    (!!end &&
      Number.isFinite(end.getTime()) &&
      end.getTime() >= now + 3_600_000 &&
      end.getTime() <= now + 30 * 86_400_000);
  const inputKey = `${String(value)}|${endsAt ?? ""}`;
  const preview = previewed?.key === inputKey ? previewed.preview : null;
  const consent = !!preview && consentKey === inputKey;
  const consentLabel = preview ? sellerConsentText(preview, t, locale) : "";
  useEffect(() => {
    if (!validPercent || !validEnd) return;
    let active = true;
    const timer = window.setTimeout(() => {
      post(
        `/submissions/${id}/discount/preview`,
        { percent: value, ...(endsAt ? { ends_at: endsAt } : {}) },
        previewSchema,
      )
        .then((result) => {
          if (active) {
            setPreviewed({ key: inputKey, preview: result });
            setConsentError(null);
            setConsentKey("");
            setPreviewFailed(false);
            setError(null);
          }
        })
        .catch((cause: unknown) => {
          if (active) {
            setPreviewed(null);
            setConsentKey("");
            setPreviewFailed(true);
            setError(cause);
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id, value, validPercent, validEnd, endsAt, inputKey, attempt]);
  async function send() {
    if (!preview || !validPercent || !validEnd || lock.current) return;
    if (!consent) {
      setConsentError(
        consentIssue(
          "consent",
          localizedText(
            "submissions:sellerDiscount.confirmTheUpdatedPayoutBeforeSending",
            {
              defaultValue: "Confirm the updated payout before sending.",
            },
          ),
        ),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const fingerprint = `${inputKey}|${preview.preview_hash}`;
      let requestKey = requestKeys.current.get(fingerprint);
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        requestKeys.current.set(fingerprint, requestKey);
      }
      await post(
        `/submissions/${id}/discount`,
        {
          request_key: requestKey,
          percent: value,
          ...(endsAt ? { ends_at: endsAt } : {}),
          preview_hash: preview.preview_hash,
          consent: true,
        },
        requestSchema,
      );
      sent();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) {
        setConsentKey("");
        setPreviewed(null);
        setPreviewFailed(true);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const localTime = (time: number) => {
    const date = new Date(time);
    return new Date(time - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  };
  return (
    <div className="seller-discount-panel form-panel">
      <h3 ref={heading} tabIndex={-1} className="subsection-heading">
        {t("sellerDiscount.requestADiscount", {
          defaultValue: "Request a discount",
        })}
      </h3>
      <p>
        {t("sellerDiscount.yourPriceChangesOnlyAfterPLAYORAApproves", {
          defaultValue: "Your price changes only after PLAYORA approves.",
        })}
      </p>
      {replacing && (
        <p className="quiet">
          {t("sellerDiscount.yourLiveDiscountStaysInPlaceWhile", {
            defaultValue:
              "Your live discount stays in place while this request is reviewed.",
          })}
        </p>
      )}
      <fieldset disabled={busy} className="seller-discount-group">
        <legend className="ui-visually-hidden">
          {t("sellerDiscount.discountPercentage", {
            defaultValue: "Discount percentage",
          })}
        </legend>
        <div className="seller-discount-chips">
          {presets.map((preset) => (
            <button
              type="button"
              key={preset}
              className="seller-discount-chip"
              aria-pressed={value === preset}
              onClick={() => {
                setPercent(String(preset));
                setPreviewed(null);
                setAttempt((value) => value + 1);
                setConsentKey("");
                setError(null);
              }}
            >
              {preset}%
            </button>
          ))}
        </div>
        <div className="catalog-label">
          <label htmlFor={field}>
            {t("sellerDiscount.discount", { defaultValue: "Discount" })}
          </label>
          <div className="seller-discount-percent">
            <input
              id={field}
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              step={1}
              value={percent}
              aria-invalid={percent !== "" && !validPercent}
              aria-describedby={`${field}-hint`}
              onChange={(event) => {
                setPercent(event.target.value);
                setPreviewed(null);
                setAttempt((value) => value + 1);
                setConsentKey("");
                setError(null);
              }}
            />
            <span aria-hidden="true">%</span>
          </div>
          <p id={`${field}-hint`} className="quiet">
            {percent !== "" && !validPercent
              ? t("sellerDiscount.enterAWholeNumberFrom1To", {
                  defaultValue: "Enter a whole number from 1 to 50.",
                })
              : baseMinor
                ? t("sellerDiscount.discountRangeWithPrice", {
                    defaultValue:
                      "1–50% off your original agreed price of {{price}}.",
                    price: usd(baseMinor, locale),
                  })
                : t("sellerDiscount.discountRange", {
                    defaultValue: "1–50% off your original agreed price.",
                  })}
          </p>
        </div>
      </fieldset>
      <fieldset disabled={busy} className="seller-discount-group">
        <legend>{t("sellerDiscount.ends", { defaultValue: "Ends" })}</legend>
        <label className="catalog-check">
          <input
            type="radio"
            name={`${field}-ends`}
            checked={ending === "sells"}
            onChange={() => {
              setEnding("sells");
              setPreviewed(null);
              setAttempt((value) => value + 1);
              setConsentKey("");
              setError(null);
            }}
          />
          <span>
            {t("sellerDiscount.untilItSells", {
              defaultValue: "Until it sells",
            })}
          </span>
        </label>
        <label className="catalog-check">
          <input
            type="radio"
            name={`${field}-ends`}
            checked={ending === "date"}
            onChange={() => {
              setEnding("date");
              setPreviewed(null);
              setAttempt((value) => value + 1);
              setConsentKey("");
              setError(null);
            }}
          />
          <span>
            {t("sellerDiscount.onADate", { defaultValue: "On a date" })}
          </span>
        </label>
        {ending === "date" && (
          <div className="catalog-label">
            <label htmlFor={`${field}-date`}>
              {t("sellerDiscount.endDateAndTime", {
                defaultValue: "End date and time",
              })}
            </label>
            <input
              id={`${field}-date`}
              type="datetime-local"
              min={localTime(Math.ceil((now + 3_600_000) / 60_000) * 60_000)}
              max={localTime(now + 30 * 86_400_000)}
              value={date}
              aria-invalid={!!date && !validEnd}
              aria-describedby={`${field}-date-help`}
              onChange={(event) => {
                setDate(event.target.value);
                setNow(Date.now());
                setPreviewed(null);
                setAttempt((value) => value + 1);
                setConsentKey("");
                setError(null);
              }}
            />
            <p
              id={`${field}-date-help`}
              className={date && !validEnd ? "field-error" : "quiet"}
            >
              {t("sellerDiscount.timeRange", {
                defaultValue:
                  "Choose a time between one hour and 30 days away. Times use {{zone}}.",
                zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })}
            </p>
          </div>
        )}
        <p className="quiet">
          {t("sellerDiscount.youCanRemoveTheDiscountLater", {
            defaultValue: "You can remove the discount later.",
          })}
        </p>
      </fieldset>
      {validPercent && validEnd && !preview && !error && (
        <p role="status">
          {t("sellerDiscount.calculatingYourNewPrice", {
            defaultValue: "Calculating your new price…",
          })}
        </p>
      )}
      {preview && (
        <section
          aria-label={t("sellerDiscount.ifApproved", {
            defaultValue: "If approved",
          })}
          className="seller-discount-preview"
        >
          <h4>
            {t("sellerDiscount.ifApproved", { defaultValue: "If approved" })}
          </h4>
          <p className="quiet">
            {t("sellerDiscount.comparedWithYourOriginalAgreementYourCurrent", {
              defaultValue:
                "Compared with your original agreement. Your current price is shown above.",
            })}
          </p>
          <dl className="ui-price-lines">
            <div>
              <dt>
                {t("sellerDiscount.buyersPay", { defaultValue: "Buyers pay" })}
              </dt>
              <dd>
                <s>
                  <span className="ui-visually-hidden">
                    {t("sellerDiscount.originalAgreement", {
                      defaultValue: "Original agreement",
                    })}{" "}
                  </span>
                  <Money minor={preview.now.buyer_total_minor} />
                </s>
                <span className="ui-visually-hidden">
                  {t("sellerDiscount.ifApproved", {
                    defaultValue: "If approved",
                  })}{" "}
                </span>
                <Money minor={preview.if_approved.buyer_total_minor} />
              </dd>
            </div>
            <div>
              <dt>
                {t("sellerDiscount.yourListingPrice", {
                  defaultValue: "Your listing price",
                })}
              </dt>
              <dd>
                <Money minor={preview.if_approved.base_minor} />
              </dd>
            </div>
            <div>
              <dt>
                {t("sellerDiscount.sellerCommission10", {
                  defaultValue: "Seller commission (10%)",
                })}
              </dt>
              <dd>
                <span className="seller-money">
                  −{usd(preview.if_approved.seller_fee_minor, locale)}
                </span>
              </dd>
            </div>
            <div data-kind="total">
              <dt>
                {t("sellerDiscount.yourPayout", {
                  defaultValue: "Your payout",
                })}
              </dt>
              <dd>
                <s>
                  <span className="ui-visually-hidden">
                    {t("sellerDiscount.originalAgreement", {
                      defaultValue: "Original agreement",
                    })}{" "}
                  </span>
                  <Money minor={preview.now.net_minor} />
                </s>
                <span className="ui-visually-hidden">
                  {t("sellerDiscount.ifApproved", {
                    defaultValue: "If approved",
                  })}{" "}
                </span>
                <Money minor={preview.if_approved.net_minor} />
              </dd>
            </div>
          </dl>
          <p className="quiet">
            {t("sellerDiscount.receiveAtAgreedRate", {
              defaultValue:
                "You receive {{amount}} at your agreement’s exchange rate. Buyers see “{{discount}}” while the discount runs.",
              amount: coin(
                preview.if_approved.net_amount,
                preview.asset_label,
                locale,
              ),
              discount: offLabel(preview.percent_off, t, locale),
            })}
          </p>
          <ActionFields error={consentError} busy={busy}>
            <Check
              name="consent"
              disabled={busy}
              value={consent}
              change={(checked) => {
                setConsentKey(checked ? inputKey : "");
              }}
              label={consentLabel}
            />
          </ActionFields>
        </section>
      )}
      <ErrorNotice error={error} />
      {previewFailed && !!error && (
        <Button
          variant="secondary"
          onClick={() => {
            setError(null);
            setConsentKey("");
            setAttempt((value) => value + 1);
          }}
        >
          {t("sellerDiscount.retryPricePreview", {
            defaultValue: "Retry price preview",
          })}
        </Button>
      )}
      <div className="form-actions">
        <Button
          disabled={!preview || !validPercent || !validEnd}
          busy={busy}
          busyLabel={t("sellerDiscount.sending", { defaultValue: "Sending…" })}
          onClick={() => void send()}
        >
          {t("sellerDiscount.sendForApproval", {
            defaultValue: "Send for approval",
          })}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={close}>
          {t("sellerDiscount.cancel", { defaultValue: "Cancel" })}
        </Button>
      </div>
    </div>
  );
}
