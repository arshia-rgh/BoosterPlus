import { localizedText } from "../i18n/message";
import { sellerConsentText } from "../resale/owned-terms";
import { makeMessage, resolveMessage, type Message } from "../shop/messages";
import { useI18n } from "../i18n/provider";
import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import { formatQuantity } from "../shop/price-format";
import { formatDate, useTimeZone } from "../ui/format";
import "./seller-discount.css";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Trans } from "react-i18next";
import { z } from "../validation";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Line, useAmounts } from "../resale/agreement-parts";
import { Check, ErrorNotice, Text } from "../catalog/controls";
import { ActionFields } from "../ui/action-fields";
import { RegionError } from "../ui/feedback";
import { ListPill, type ListTone } from "../ui/list-rows";
import { consentIssue } from "../orders/consent-issue";
import { Button, Skeleton } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Chip } from "../ui/primitives/surfaces";
import "../ui/forms.css";
import { percentLabel } from "../ui/price";
import { SaleCard } from "./sale-card";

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
/** What the seller's discount request became, and the sentence for it. */
function PanelCard({
  title,
  pill,
  tone,
  children,
}: {
  title: string;
  pill: string;
  tone: ListTone;
  children: ReactNode;
}) {
  return (
    <div className="ui-panel seller-discount-card">
      <div className="sale-head">
        <strong>{title}</strong>
        <ListPill tone={tone}>{pill}</ListPill>
      </div>
      {children}
    </div>
  );
}

/**
 * The seller's own price for a published consignment listing. A request
 * changes nothing until PLAYORA approves it; removing a live discount
 * restores the already-accepted price at once.
 */
export default function SellerDiscount({ id }: { id: string }) {
  const { t, locale } = useI18n("submissions");
  const { usd: money } = useAmounts();
  const resource = useResource(
    `/submissions/${id}/discount`,
    sellerDiscountStateSchema,
  );
  const data = resource.data;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<Message>("");
  // The button of a finished action goes with its state: the card takes the
  // focus then, so it never falls back to the top of the page.
  const followingRef = useRef(false);
  const reload = () => {
    followingRef.current = true;
    resource.reload();
  };
  useEffect(() => {
    if (!followingRef.current) return;
    followingRef.current = false;
    if (document.activeElement === document.body)
      document
        .querySelector<HTMLElement>('.sale-card[data-section="discount"]')
        ?.focus();
  }, [data]);
  const title = t("sellerDiscount.priceAndDiscount", {
    defaultValue: "Price and discount",
  });
  if (!data)
    return (
      <SaleCard title={title}>
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("sellerDiscount.priceUnavailable", {
              defaultValue: "We couldn’t load your price.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : (
          <Skeleton
            label={t("sellerDiscount.loadingPriceDetails", {
              defaultValue: "Loading price details…",
            })}
            lines={2}
          />
        )}
      </SaleCard>
    );
  if (data.reason === "not_listed" || data.reason === "playora_owned")
    return null;
  const latest = !data.live && !data.pending ? data.history[0] : undefined;
  const reserved = data.listing_state === "reserved";
  const may = !data.pending && data.eligible;
  const request = may && (
    <Button
      variant="secondary"
      data-size="sm"
      aria-haspopup="dialog"
      onClick={() => {
        setMessage("");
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
    </Button>
  );
  return (
    <SaleCard section="discount" title={title} money>
      <dl className="sale-lines">
        <Line
          label={t("sellerDiscount.buyerPays", { defaultValue: "Buyer pays" })}
        >
          {data.live && data.original_buyer_total_minor && (
            <s>
              <span className="ui-visually-hidden">
                {t("sellerDiscount.beforeYourDiscount", {
                  defaultValue: "Before your discount",
                })}{" "}
              </span>
              <bdi>{usd(data.original_buyer_total_minor, locale)}</bdi>
            </s>
          )}
          {data.buyer_total_minor ? money(data.buyer_total_minor) : "—"}
        </Line>
        <Line
          label={t("resale:agreement.youReceive", {
            defaultValue: "You receive",
          })}
        >
          {data.net_minor ? money(data.net_minor) : "—"}
        </Line>
        {data.network !== "wallet" && data.net_amount && data.asset_label && (
          <Line
            label={t("sellerDiscount.atYourAgreedRate", {
              defaultValue: "At your agreed rate",
            })}
          >
            {coin(data.net_amount, data.asset_label, locale)}
          </Line>
        )}
      </dl>
      {message && (
        <p role="status" className="sale-muted">
          {resolveMessage(message, t, locale)}
        </p>
      )}
      {reserved && (
        <p className="agreement-meta" role="status">
          {data.live
            ? t("sellerDiscount.theCurrentReservationKeepsItsAgreedPrice", {
                defaultValue:
                  "The current reservation keeps its agreed price and payout.",
              })
            : t("sellerDiscount.reservedAtThisPrice", {
                defaultValue: "A buyer reserved this account at this price.",
              })}
        </p>
      )}
      {data.live && (
        <LiveCard
          key={data.live.id}
          request={data.live}
          reload={reload}
          reserved={reserved}
        >
          {request}
        </LiveCard>
      )}
      {data.pending && (
        <WaitingCard
          key={data.pending.id}
          request={data.pending}
          reload={reload}
        />
      )}
      {latest && <EndedCard request={latest} />}
      {!data.live && request}
      {!data.live &&
        !data.pending &&
        !data.eligible &&
        data.reason === "legacy_terms" && (
          <p className="agreement-meta">
            {t("sellerDiscount.thisSaleSAgreementPredatesCommissionsSoA", {
              defaultValue:
                "This sale’s agreement predates commissions, so a discount can’t be calculated. Message PLAYORA if you want a lower price.",
            })}
          </p>
        )}
      {open && may && (
        <DiscountDialog
          id={id}
          baseMinor={data.live?.figures.now.base_minor ?? data.base_minor}
          replacing={!!data.live}
          close={() => {
            setOpen(false);
          }}
          sent={() => {
            setOpen(false);
            setMessage(
              makeMessage("submissions:sellerDiscount.requestSentForReview", {
                defaultValue: "Request sent for review.",
              }),
            );
            reload();
          }}
        />
      )}
    </SaleCard>
  );
}

/** One change to a request, sent once, with focus back on its button. */
function useChange(request: Request, reload: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  async function change(action: "withdraw" | "remove") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/seller-discounts/${request.id}/${action}`,
        { version: request.version },
        requestSchema,
      );
      reload();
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
  return { busy, error, change };
}

function LiveCard({
  request,
  reload,
  reserved,
  children,
}: {
  request: Request;
  reload: () => void;
  reserved: boolean;
  children: ReactNode;
}) {
  const { t, i18n, locale } = useI18n("submissions");
  const { usd: money } = useAmounts();
  const timeZone = useTimeZone();
  const [confirming, setConfirming] = useState(false);
  const about = useId();
  const keep = useRef<HTMLButtonElement>(null);
  const { busy, error, change } = useChange(request, reload);
  const f = request.figures;
  return (
    <>
      <PanelCard
        title={offText(f.percent_off, t, locale)}
        pill={t("sellerDiscount.live", { defaultValue: "Live" })}
        tone="done"
      >
        <p>
          {t("sellerDiscount.approvedTiming", {
            defaultValue: "Approved {{date}}, {{ending}}.",
            date: day(request.decided_at, timeZone, locale),
            ending: request.ends_at
              ? t("sellerDiscount.untilDate", {
                  defaultValue: "until {{date}}",
                  date: moment(request.ends_at, timeZone, locale),
                })
              : t("sellerDiscount.untilSale", {
                  defaultValue: "until it sells",
                }),
          })}
        </p>
      </PanelCard>
      <ErrorNotice error={error} />
      <div className="sale-actions">
        {children}
        <Button
          id={`seller-action-${request.id}`}
          variant="text"
          data-size="sm"
          busy={busy}
          busyLabel={t("sellerDiscount.removing", {
            defaultValue: "Removing…",
          })}
          aria-haspopup="dialog"
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t("sellerDiscount.removeDiscount2", {
            defaultValue: "Remove discount",
          })}
        </Button>
      </div>
      {confirming && (
        <Dialog
          role="alertdialog"
          // The parts that are shown: a missing id says nothing.
          aria-describedby={`${about}-price ${about}-rate ${about}-reserved`}
          size="md"
          money
          title={t("sellerDiscount.removeDiscount", {
            defaultValue: "Remove discount?",
          })}
          closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
          initialFocus={keep}
          returnFocus
          onCancel={() => {
            setConfirming(false);
          }}
        >
          <div className="sale-dialog">
            <p className="sale-muted" id={`${about}-price`}>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="sellerDiscount.futureBuyersPay"
                defaults="Future buyers pay your original price of <price/>, and you receive <payout/> after a sale."
                components={{
                  price: money(f.now.buyer_total_minor),
                  payout: money(f.now.net_minor),
                }}
              />
            </p>
            {request.figures.network !== "wallet" && (
              <p className="sale-muted" id={`${about}-rate`}>
                {t("sellerDiscount.originalRate", {
                  defaultValue: "{{amount}} at your original agreement rate.",
                  amount: coin(f.now.net_amount, f.asset_label, locale),
                })}
              </p>
            )}
            {reserved && (
              <p className="sale-muted" id={`${about}-reserved`}>
                {t("sellerDiscount.theCurrentReservationKeepsItsAgreedPrice", {
                  defaultValue:
                    "The current reservation keeps its agreed price and payout.",
                })}
              </p>
            )}
            <div className="sale-dialog-foot">
              <button
                ref={keep}
                type="button"
                className="btn"
                data-variant="quiet"
                onClick={() => {
                  setConfirming(false);
                }}
              >
                {t("sellerDiscount.keepDiscount", {
                  defaultValue: "Keep discount",
                })}
              </button>
              <Button
                variant="destructive"
                onClick={() => {
                  // Closed first, so "Confirm it's you" opens over the page.
                  setConfirming(false);
                  void change("remove");
                }}
              >
                {t("sellerDiscount.removeDiscount2", {
                  defaultValue: "Remove discount",
                })}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

function WaitingCard({
  request,
  reload,
}: {
  request: Request;
  reload: () => void;
}) {
  const { t, i18n, locale } = useI18n("submissions");
  const { usd: money } = useAmounts();
  const timeZone = useTimeZone();
  const { busy, error, change } = useChange(request, reload);
  const f = request.figures;
  const onHold = request.view === "on_hold";
  return (
    <PanelCard
      title={requestTitle(request, t, locale)}
      pill={
        onHold
          ? t("sellerDiscount.onHold", { defaultValue: "On hold" })
          : t("sellerDiscount.waitingForReview", {
              defaultValue: "Waiting for review",
            })
      }
      tone="working"
    >
      <p>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey={
            request.ends_at
              ? "sellerDiscount.wouldPayUntil"
              : "sellerDiscount.wouldPay"
          }
          defaults={
            request.ends_at
              ? "Buyer would pay <price/>; you would receive <payout/>, until {{end}}."
              : "Buyer would pay <price/>; you would receive <payout/>, until it sells."
          }
          values={{ end: moment(request.ends_at, timeZone, locale) }}
          components={{
            price: money(f.if_approved.buyer_total_minor),
            payout: money(f.if_approved.net_minor),
          }}
        />{" "}
        {request.expires_at && !onHold
          ? t("sellerDiscount.sentReviewBy", {
              defaultValue: "Sent {{date}}, review by {{deadline}}.",
              date: day(request.created_at, timeZone, locale),
              deadline: moment(request.expires_at, timeZone, locale),
            })
          : t("sellerDiscount.sentOn", {
              defaultValue: "Sent {{date}}.",
              date: day(request.created_at, timeZone, locale),
            })}
      </p>
      <p>
        {onHold
          ? t("sellerDiscount.aBuyerHasReservedTheAccountReview", {
              defaultValue:
                "A buyer has reserved the account. Review resumes if the reservation ends.",
            })
          : t("sellerDiscount.reviewTimePausesWhileABuyerHas", {
              defaultValue:
                "Review time pauses while a buyer has reserved the account.",
            })}
      </p>
      <ErrorNotice error={error} />
      <Button
        id={`seller-action-${request.id}`}
        variant="text"
        data-size="sm"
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
    </PanelCard>
  );
}

const offText = (percent: number, t: Translator, locale: Locale) =>
  t("sellerDiscount.percentOff", {
    defaultValue: "{{percent}} off",
    percent: percentLabel(percent, locale),
  });
const requestTitle = (request: Request, t: Translator, locale: Locale) =>
  t("sellerDiscount.offRequest", {
    defaultValue: "{{percent}} off request",
    percent: percentLabel(request.percent, locale),
  });

/** Finished history never substitutes old figures for the current top facts. */
function EndedCard({ request }: { request: Request }) {
  const { t, i18n, locale, formatNumber } = useI18n("submissions");
  const timeZone = useTimeZone();
  const asked = requestTitle(request, t, locale);
  const off = offText(request.figures.percent_off, t, locale);
  const copy: Record<string, [string, string, ReactNode]> = {
    rejected: [
      asked,
      t("sellerDiscount.notApproved", { defaultValue: "Not approved" }),
      <Trans
        key="reason"
        i18n={i18n}
        t={t}
        i18nKey="resale:agreement.reasonGiven"
        defaults="Reason given: <reason/>"
        components={{ reason: <bdi>{request.decision_note ?? ""}</bdi> }}
      />,
    ],
    closed: [
      asked,
      t("sellerDiscount.closed", { defaultValue: "Closed" }),
      t("sellerDiscount.thisRequestIsClosedBecauseTheAccount", {
        defaultValue:
          "This request is closed because the account sold or its listing changed.",
      }),
    ],
    ended: [
      off,
      t("sellerDiscount.ended", { defaultValue: "Ended" }),
      t("sellerDiscount.yourDiscountEnded", {
        defaultValue: "Your discount ended on {{date}}.",
        date: day(request.ends_at, timeZone, locale),
      }),
    ],
    removed: [
      off,
      t("sellerDiscount.ended", { defaultValue: "Ended" }),
      t("sellerDiscount.discountRemoved", {
        defaultValue: "You removed your {{discount}} discount on {{date}}.",
        discount: percentLabel(request.percent, locale),
        date: day(request.removed_at, timeZone, locale),
      }),
    ],
    expired: [
      asked,
      t("sellerDiscount.expired", { defaultValue: "Expired" }),
      t("sellerDiscount.thisRequestWasNotApprovedWithin72", {
        defaultValue:
          "This request was not approved within 72 hours of review time.",
      }),
    ],
    withdrawn: [
      asked,
      t("sellerDiscount.withdrawn", { defaultValue: "Withdrawn" }),
      t("sellerDiscount.requestWithdrawn", {
        defaultValue: "You withdrew your {{percent}} request.",
        percent: formatNumber(request.percent / 100, { style: "percent" }),
      }),
    ],
  };
  const entry = copy[request.view];
  if (!entry) return null;
  return (
    <PanelCard title={entry[0]} pill={entry[1]} tone="closed">
      <p>{entry[2]}</p>
    </PanelCard>
  );
}

const presets = [5, 10, 15, 20];

function DiscountDialog({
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
  const { usd: money, minus } = useAmounts();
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
  const [issues, setIssues] = useState<APIError | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [previewFailed, setPreviewFailed] = useState(false);
  const lock = useRef(false);
  const requestKeys = useRef(new Map<string, string>());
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
            setIssues(null);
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
    if (lock.current) return;
    if (!validPercent || !validEnd) {
      // The first wrong field takes the focus.
      setIssues(
        validPercent
          ? consentIssue(
              "ends_at",
              localizedText("submissions:sellerDiscount.chooseADate", {
                defaultValue: "Choose a date and time.",
              }),
            )
          : consentIssue(
              "percent",
              localizedText(
                "submissions:sellerDiscount.enterAWholeNumberFrom1To",
                { defaultValue: "Enter a whole number from 1 to 50." },
              ),
            ),
      );
      return;
    }
    if (!preview) return;
    if (!consent) {
      setIssues(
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
  /** Any change asks for a new price and a new tick. */
  const edited = () => {
    setPreviewed(null);
    setAttempt((value) => value + 1);
    setConsentKey("");
    setError(null);
  };
  return (
    <Dialog
      size="md"
      money
      title={t("sellerDiscount.requestADiscount", {
        defaultValue: "Request a discount",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <ActionFields error={issues} busy={busy}>
        <div className="sale-dialog">
          <p className="sale-muted">
            {t("sellerDiscount.yourPriceChangesOnlyAfterPLAYORAApproves", {
              defaultValue: "Your price changes only after PLAYORA approves.",
            })}
          </p>
          {replacing && (
            <p className="agreement-meta">
              {t("sellerDiscount.yourLiveDiscountStaysInPlaceWhile", {
                defaultValue:
                  "Your live discount stays in place while this request is reviewed.",
              })}
            </p>
          )}
          <fieldset className="seller-discount-fields" disabled={busy}>
            <div className="seller-discount-group">
              <Text
                name="percent"
                label={t("sellerDiscount.discountPercentage", {
                  defaultValue: "Discount percentage",
                })}
                inputMode="numeric"
                maxLength={3}
                value={percent}
                change={(next) => {
                  setPercent(next);
                  edited();
                }}
                help={
                  baseMinor
                    ? t("sellerDiscount.discountRangeWithPrice", {
                        defaultValue:
                          "1–50% off your original agreed price of {{price}}.",
                        price: usd(baseMinor, locale),
                      })
                    : t("sellerDiscount.discountRange", {
                        defaultValue: "1–50% off your original agreed price.",
                      })
                }
              />
              <div
                className="seller-discount-chips"
                role="group"
                aria-label={t("sellerDiscount.discountPercentage", {
                  defaultValue: "Discount percentage",
                })}
              >
                {presets.map((preset) => (
                  <Chip
                    key={preset}
                    pressed={value === preset}

                    onClick={() => {
                      setPercent(String(preset));
                      setIssues(null);
                      edited();
                    }}
                  >
                    {percentLabel(preset, locale)}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="seller-discount-group">
              <span className="seller-discount-label">
                {t("sellerDiscount.ends", { defaultValue: "Ends" })}
              </span>
              <SegmentedControl
                label={t("sellerDiscount.ends", { defaultValue: "Ends" })}
                value={ending}
                onChange={(next) => {
                  setEnding(next);
                  edited();
                }}
                options={[
                  {
                    value: "sells",
                    label: t("sellerDiscount.untilItSells", {
                      defaultValue: "Until it sells",
                    }),
                  },
                  {
                    value: "date",
                    label: t("sellerDiscount.onADate", {
                      defaultValue: "On a date",
                    }),
                  },
                ]}
              />
              {ending === "date" && (
                <Text
                  name="ends_at"
                  type="datetime-local"
                  label={t("sellerDiscount.endDateAndTime", {
                    defaultValue: "End date and time",
                  })}
                  min={localTime(
                    Math.ceil((now + 3_600_000) / 60_000) * 60_000,
                  )}
                  max={localTime(now + 30 * 86_400_000)}
                  value={date}
                  change={(next) => {
                    setDate(next);
                    setNow(Date.now());
                    edited();
                  }}
                  help={t("sellerDiscount.timeRange", {
                    defaultValue:
                      "Choose a time between one hour and 30 days away. Times use {{zone}}.",
                    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  })}
                />
              )}
            </div>
          </fieldset>
          {validPercent && validEnd && !preview && !error && (
            <p role="status" className="agreement-meta">
              {t("sellerDiscount.calculatingYourNewPrice", {
                defaultValue: "Calculating your new price…",
              })}
            </p>
          )}
          {preview && (
            <>
              <section
                aria-label={t("sellerDiscount.ifApproved", {
                  defaultValue: "If approved",
                })}
                className="ui-panel seller-discount-card"
              >
                <strong>
                  {t("sellerDiscount.ifApproved", {
                    defaultValue: "If approved",
                  })}
                </strong>
                <dl className="sale-lines">
                  <Line
                    label={t("sellerDiscount.buyerPays", {
                      defaultValue: "Buyer pays",
                    })}
                  >
                    {money(preview.if_approved.buyer_total_minor)}
                  </Line>
                  <Line
                    label={t("sellerDiscount.yourListingPrice", {
                      defaultValue: "Your listing price",
                    })}
                  >
                    {money(preview.if_approved.base_minor)}
                  </Line>
                  <Line
                    label={t("sellerDiscount.sellerCommission10", {
                      defaultValue: "Seller commission (10%)",
                    })}
                  >
                    {minus(preview.if_approved.seller_fee_minor)}
                  </Line>
                  <Line
                    large
                    label={t("resale:agreement.youReceive", {
                      defaultValue: "You receive",
                    })}
                  >
                    {money(preview.if_approved.net_minor)}
                  </Line>
                  {preview.network !== "wallet" && (
                    <Line
                      label={t("sellerDiscount.atYourAgreedRate", {
                        defaultValue: "At your agreed rate",
                      })}
                    >
                      {coin(
                        preview.if_approved.net_amount,
                        preview.asset_label,
                        locale,
                      )}
                    </Line>
                  )}
                </dl>
              </section>
              <Check
                name="consent"
                disabled={busy}
                value={consent}
                change={(checked) => {
                  setConsentKey(checked ? inputKey : "");
                }}
                label={consentLabel}
              />
            </>
          )}
          <ErrorNotice error={error} />
          {previewFailed && !!error && (
            <Button
              variant="secondary"
              data-size="sm"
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
          <div className="sale-dialog-foot">
            <Button variant="text" disabled={busy} onClick={close}>
              {t("sellerDiscount.cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button
              // Waiting for the price of a valid request.
              disabled={validPercent && validEnd && !preview}
              busy={busy}
              busyLabel={t("sellerDiscount.sending", {
                defaultValue: "Sending…",
              })}
              onClick={() => void send()}
            >
              {t("sellerDiscount.sendForApproval", {
                defaultValue: "Send for approval",
              })}
            </Button>
          </div>
        </div>
      </ActionFields>
    </Dialog>
  );
}
