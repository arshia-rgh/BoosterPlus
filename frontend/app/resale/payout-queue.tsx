import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { useCallback, useEffect, useId, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import { transferSchema } from "../payments/cases-model";
import { TransferRecord, type TransferReviewState } from "../payments/refunds";
import { walletAmount } from "../payments/amount";
import { paymentStateWords } from "../payments/labels";
import { denied } from "../support/chat-state";
import { Disclosure } from "../ui/primitives/disclosure";
import { CardHead, Pill } from "../admin/staff-page";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import "../orders/progressive-details.css";
import "../payments/finance.css";
const queueSchema = z.object({
  enabled: z.boolean(),
  items: z.array(
    z.object({
      transfer: transferSchema,
      submission_id: z.string(),
      eligible: z.boolean(),
      due_at: z.string().nullable(),
    }),
  ),
  next: z.string(),
});
type Item = z.infer<typeof queueSchema>["items"][number];
/** USD amount the seller accepted, in the money style the queue always used. */
function useAcceptedAmount(transfer: Item["transfer"]) {
  const { t, locale, formatMinor } = useI18n("resale");
  const wallet =
    transfer.network === "wallet" && transfer.currency.toLowerCase() === "usd";
  const converted = transfer.wallet_conversion?.accepted_at
    ? transfer.wallet_conversion
    : null;
  if (converted && !wallet)
    return t("payoutQueue.uSD2", {
      defaultValue: "USD {{amount}}",
      amount: formatMinor(converted.amount_minor),
    });
  // AA2: USD reads "USD 64.00" like the rest; walletAmount never rounds.
  return transfer.currency.toLowerCase() === "usd"
    ? t("payoutQueue.uSD", {
        defaultValue: "USD {{value}}",
        value: walletAmount(transfer.amount, locale),
      })
    : `${transfer.amount} ${transfer.currency.toUpperCase()}`;
}
/** One obligation as the board's panel row (AdmFinSellerEarnings). */
function PayoutRow({
  item,
  owner,
  open,
  busy,
  review,
  panel,
}: {
  item: Item;
  owner: boolean;
  open: boolean;
  busy: boolean;
  review: () => void;
  panel: string;
}) {
  const { t, i18n, formatMinor } = useI18n("resale");
  const transfer = item.transfer;
  const settlement = transfer.seller_settlement;
  const amount = useAcceptedAmount(transfer);
  const reviewed = settlement?.decision_id ? settlement : null;
  const credit = transfer.credit_funding;
  // Spending credit paid for the sale, so only the owner can credit it (#1076).
  // An old payout still needs its USD offer first.
  const ownerTurn =
    item.eligible &&
    !!credit &&
    (transfer.network === "wallet" ||
      !!transfer.wallet_conversion?.accepted_at);
  const waits = ownerTurn && !owner;
  return (
    <div className="finance-panel finance-payout">
      <div className="finance-cell">
        {transfer.beneficiary_id ? (
          <Link to={`/admin/finance/wallets/${transfer.beneficiary_id}`}>
            <span>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="payoutQueue.walletReference"
                defaults="Wallet <id/>"
                components={{
                  id: (
                    <bdi dir="ltr" className="staff-mono">
                      {transfer.beneficiary_id.slice(0, 8)}
                    </bdi>
                  ),
                }}
              />
            </span>
          </Link>
        ) : null}
        <span className="staff-small staff-muted">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey={
              !reviewed
                ? "payoutQueue.acceptedWalletAmount"
                : reviewed.decision === "cancel"
                  ? "payoutQueue.acceptedWalletAmountCancelledAfterReview"
                  : "payoutQueue.acceptedWalletAmountReviewedPayable"
            }
            defaults={
              !reviewed
                ? "Accepted wallet amount: <money>{{amount}}</money>"
                : reviewed.decision === "cancel"
                  ? "Accepted wallet amount: <money>{{amount}}</money> · Cancelled after review"
                  : "Accepted wallet amount: <money>{{amount}}</money> · Reviewed payable: <money>{{payable}}</money>"
            }
            values={{
              amount: reviewed
                ? t("payoutQueue.uSD2", {
                    defaultValue: "USD {{amount}}",
                    amount: formatMinor(reviewed.original_minor),
                  })
                : amount,
              payable: reviewed
                ? t("payoutQueue.uSD2", {
                    defaultValue: "USD {{amount}}",
                    amount: formatMinor(reviewed.payable_minor),
                  })
                : "",
            }}
            components={{ money: <span className="staff-money" /> }}
          />
        </span>
        <span className="staff-small staff-subtle">
          {item.due_at ? (
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="payoutQueue.dueTransferVersion"
              defaults="Due <time/> · Transfer <code>{{transfer}}</code> · Version {{version}}"
              values={{
                transfer: transfer.id.slice(0, 8),
                version: transfer.version,
              }}
              components={{
                time: <LocalTime value={item.due_at} style="date-time" />,
                code: (
                  <bdi
                    id={`transfer-${transfer.id}`}
                    dir="ltr"
                    className="staff-mono"
                  />
                ),
              }}
            />
          ) : (
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="payoutQueue.transferVersion"
              defaults="Transfer <code/> · Version {{version}}"
              values={{ version: transfer.version }}
              components={{
                code: (
                  <bdi
                    id={`transfer-${transfer.id}`}
                    dir="ltr"
                    className="staff-mono"
                  >
                    {transfer.id.slice(0, 8)}
                  </bdi>
                ),
              }}
            />
          )}
        </span>
        {credit && (
          <span className="staff-small staff-subtle">
            {credit.cash_minor === "0"
              ? t("payoutQueue.buyerPaidFully", {
                  defaultValue: "Buyer paid fully with spending credit",
                })
              : t("payoutQueue.buyerPaidPartly", {
                  defaultValue: "Buyer paid partly with spending credit",
                })}
          </span>
        )}
      </div>
      <div className="finance-actions">
        {/* The board draws no transfer state; without it a failed or submitted payout reads like a new one. */}
        <span className="staff-small staff-subtle">
          {settlement?.required
            ? t("payoutQueue.settlementReviewNeeded", {
                defaultValue: "Settlement review needed",
              })
            : paymentStateWords(transfer.state, t)}
        </span>
        <Pill tone={item.eligible && !waits ? "done" : "action"}>
          {waits
            ? t("payoutQueue.waitingForTheOwner", {
                defaultValue: "Waiting for the owner",
              })
            : item.eligible
              ? ownerTurn
                ? t("payoutQueue.needsYourApproval", {
                    defaultValue: "Needs your approval",
                  })
                : t("payoutQueue.currentlyEligibleForAuthorization", {
                    defaultValue: "Currently eligible for authorization",
                  })
              : t("payoutQueue.conditionsRequireReviewBeforeAuthorization", {
                  defaultValue:
                    "Conditions require review before authorization",
                })}
        </Pill>
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          id={`review-${transfer.id}`}
          aria-labelledby={`review-${transfer.id} transfer-${transfer.id}`}
          aria-expanded={open}
          aria-controls={panel}
          disabled={busy}
          onClick={review}
        >
          {t("payoutQueue.reviewPayout", { defaultValue: "Review payout" })}
        </button>
      </div>
    </div>
  );
}
/**
 * The board's "Review seller payout and agreement" card. It stays mounted
 * (hidden) once visited, so a closed review keeps its drafts.
 */
function PayoutReview({
  item,
  open,
  id,
  owner,
  reload,
  approved,
  refreshing,
  financeSearch,
  close,
  onReviewState,
}: {
  item: Item;
  open: boolean;
  id: string;
  owner: boolean;
  reload: () => void;
  approved: (transfer: Item["transfer"]) => void;
  refreshing: boolean;
  financeSearch: string;
  close: () => void;
  onReviewState: (id: string, state: TransferReviewState | null) => void;
}) {
  const { t } = useI18n("resale");
  const transfer = item.transfer;
  const [reviewState, setReviewState] = useState<TransferReviewState>({
    dirty: false,
    busy: false,
  });
  useEffect(() => {
    onReviewState(transfer.id, reviewState);
  }, [transfer.id, reviewState, onReviewState]);
  useEffect(
    () => () => {
      onReviewState(transfer.id, null);
    },
    [transfer.id, onReviewState],
  );
  return (
    <section
      id={id}
      hidden={!open}
      tabIndex={-1}
      className="ui-card finance-card"
      aria-labelledby={`${id}-heading`}
    >
      <CardHead
        id={`${id}-heading`}
        title={t("payoutQueue.reviewSellerPayoutAndAgreement", {
          defaultValue: "Review seller payout and agreement",
        })}
      >
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          data-size="sm"
          disabled={reviewState.busy}
          onClick={close}
        >
          {t("payoutQueue.closePayoutReview", {
            defaultValue: "Close payout review",
          })}
        </button>
      </CardHead>
      <p className="staff-small finance-plain">
        <Link
          to={`/admin/submissions/${item.submission_id}?section=payout`}
          state={{ financeSearch }}
        >
          {t("payoutQueue.openSellerSubmission", {
            defaultValue: "Open the seller submission",
          })}
        </Link>
      </p>
      <TransferRecord
        key={`${transfer.id}:${String(transfer.version)}`}
        record={transfer}
        admin
        owner={owner}
        eligible={item.eligible}
        reload={reload}
        approved={approved}
        refreshing={refreshing}
        visible={open}
        onReviewChange={setReviewState}
      />
    </section>
  );
}
export default function SellerPayoutQueue() {
  const { t } = useI18n("resale");
  const [params, setParams] = useSearchParams();
  const [reviews, setReviews] = useState<Record<string, TransferReviewState>>(
    {},
  );
  const reportReview = useCallback(
    (id: string, state: TransferReviewState | null) => {
      setReviews((old) => {
        if (!state)
          return Object.fromEntries(
            Object.entries(old).filter(([key]) => key !== id),
          );
        const current = Object.entries(old).find(([key]) => key === id)?.[1];
        if (
          current &&
          current.dirty === state.dirty &&
          current.busy === state.busy
        )
          return old;
        return { ...old, [id]: state };
      });
    },
    [],
  );
  const pending = Object.values(reviews).some((state) => state.busy);
  const after = params.get("payoutAfter") ?? "";
  const setAfter = (after: string) => {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      payoutAfter: after,
    }));
  };
  const resource = useResource(
      `/admin/finance/payouts?after=${encodeURIComponent(after)}`,
      queueSchema,
    ),
    session = useResource("/auth/session", sessionSchema);
  const [snapshot, setSnapshot] = useState<{
    after: string;
    data: z.infer<typeof queueSchema>;
  } | null>(null);
  const accessDenied = denied(resource.error) || denied(session.error);
  if (accessDenied && snapshot) setSnapshot(null);
  else if (
    !accessDenied &&
    resource.data &&
    (snapshot?.after !== after || snapshot.data !== resource.data)
  )
    setSnapshot({ after, data: resource.data });
  const data = accessDenied
    ? null
    : (resource.data ?? (snapshot?.after === after ? snapshot.data : null));
  const [selected, setSelected] = useState("");
  const [visited, setVisited] = useState<string[]>([]);
  const [paid, setPaid] = useState<Item | null>(null);
  const reviewBase = useId();
  const reviewID = (id: string) => `${reviewBase}-${id}`;
  const financeSearch = new URLSearchParams({
    ...Object.fromEntries(params),
    view: "payouts",
  }).toString();
  const owner = session.data?.user?.role === "owner";
  const refreshing = resource.loading || !!resource.error || !!session.error;
  // A failed session read also blocks decisions, so a retry re-reads both.
  const reload = () => {
    resource.reload();
    session.reload();
  };
  const open = (id: string) => {
    setSelected(id);
    if (!visited.includes(id)) setVisited([...visited, id]);
    // The review is a card below the list; take focus to its heading.
    requestAnimationFrame(() => {
      const heading = document.getElementById(reviewID(id));
      heading?.focus();
      heading?.scrollIntoView({ block: "nearest" });
    });
  };
  // The approve button is gone once the result shows; the review takes focus.
  const paidReview = paid && reviewID(paid.transfer.id);
  useEffect(() => {
    if (!paidReview) return;
    const review = document.getElementById(paidReview);
    review?.focus();
    review?.scrollIntoView({ block: "nearest" });
  }, [paidReview]);
  // The list holds unpaid payouts only; a review stays open with its result.
  const showing = data && [
    ...data.items.filter(
      (item) =>
        visited.includes(item.transfer.id) &&
        item.transfer.id !== paid?.transfer.id,
    ),
    ...(paid ? [paid] : []),
  ];
  return (
    <>
      <section
        className="ui-card finance-card"
        aria-labelledby="finance-payouts-heading"
      >
        <CardHead
          id="finance-payouts-heading"
          title={t("payoutQueue.sellerPayoutObligations", {
            defaultValue: "Seller payout obligations",
          })}
          note={t("payoutQueue.reviewTheAcceptedAmountAndDueConditions", {
            defaultValue:
              "Review the accepted amount and due conditions before crediting the seller’s USD wallet.",
          })}
        >
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            disabled={pending || resource.loading || session.loading}
            onClick={reload}
          >
            {t("payoutQueue.refreshSellerPayouts", {
              defaultValue: "Refresh seller payouts",
            })}
          </button>
        </CardHead>
        <Disclosure
          className="order-detail-disclosure finance-panel"
          summary={t("payoutQueue.payoutConditions", {
            defaultValue: "Payout conditions",
          })}
        >
          <p className="staff-small staff-muted">
            {t("payoutQueue.eachAmountBelongsToAnAcceptedSeller", {
              defaultValue:
                "Each amount belongs to an accepted seller offer. Buy-first offers require account access requested securely in chat. Consignment also requires settled buyer payment, acknowledged delivery and completed inspection. Active disputes or unresolved refunds hold consignment payouts for review. Confirmed buyer refunds require a separate seller settlement decision. Staff then release the reviewed proceeds when all delivery conditions are met.",
            })}
          </p>
        </Disclosure>
        {!!(resource.error ?? session.error) && data && (
          <Note
            tone="warning"
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={pending || resource.loading || session.loading}
                onClick={reload}
              >
                {t("ui:feedback.tryAgain", { defaultValue: "Try again" })}
              </button>
            }
          >
            {t("payoutQueue.refreshFailedDraftsKept", {
              defaultValue:
                "We couldn't refresh the seller payouts. Your payout drafts are kept. Try again before recording a decision or releasing proceeds.",
            })}
          </Note>
        )}
        {!data && (resource.error ?? session.error) ? (
          <RegionError
            error={resource.error ?? session.error}
            message={t("payoutQueue.payoutsCouldNotLoad", {
              defaultValue: "We couldn't load the seller payouts.",
            })}
            retry={reload}
            busy={resource.loading || session.loading}
          />
        ) : !data ? (
          <p className="staff-panel-line finance-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("payoutQueue.loadingSellerPayouts", {
                defaultValue: "Loading seller payouts…",
              })}
            </span>
          </p>
        ) : (
          <>
            {data.items.length === 0 ? (
              <p className="staff-panel-line">
                {t("payoutQueue.noOutstandingSellerObligations", {
                  defaultValue: "No outstanding seller obligations.",
                })}
              </p>
            ) : (
              <div className="finance-list">
                {data.items.map((item) => (
                  <PayoutRow
                    key={item.transfer.id}
                    item={item}
                    owner={owner}
                    open={selected === item.transfer.id}
                    busy={pending}
                    panel={reviewID(item.transfer.id)}
                    review={() => {
                      open(item.transfer.id);
                    }}
                  />
                ))}
              </div>
            )}
            {/* Kept on an empty later page so staff can return to the first. */}
            {(after || data.next) && (
              <div className="staff-pager">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!after || pending}
                  onClick={() => {
                    setAfter("");
                  }}
                >
                  <Icon name="arrow-left" size="sm" directional />
                  {t("payoutQueue.firstSellerObligations", {
                    defaultValue: "First seller obligations",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!data.next || pending}
                  onClick={() => {
                    setAfter(data.next);
                  }}
                >
                  {t("payoutQueue.moreSellerObligations", {
                    defaultValue: "More seller obligations",
                  })}
                  <Icon name="arrow-right" size="sm" directional />
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {showing?.map((item) => (
        <PayoutReview
          key={item.transfer.id}
          item={item}
          id={reviewID(item.transfer.id)}
          open={selected === item.transfer.id}
          owner={owner}
          reload={resource.reload}
          approved={(transfer) => {
            setPaid({ ...item, transfer });
          }}
          refreshing={refreshing}
          financeSearch={financeSearch}
          close={() => {
            setSelected("");
          }}
          onReviewState={reportReview}
        />
      ))}
    </>
  );
}
