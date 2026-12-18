import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { ListSkeleton, pillText, StaffRefresh } from "../ui/list-rows";
import { LocalTime } from "../ui/local-time";
import { useCallback, useEffect, useId, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import { transferSchema } from "../payments/cases-model";
import { TransferRecord, type TransferReviewState } from "../payments/refunds";
import { walletAmount } from "../payments/amount";
import { denied } from "../support/chat-state";
import { Disclosure } from "../ui/primitives/disclosure";
import "../orders/progressive-details.css";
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
function PayoutCard({
  item,
  owner,
  reload,
  refreshing,
  financeSearch,
  onReviewState,
}: {
  item: z.infer<typeof queueSchema>["items"][number];
  owner: boolean;
  reload: () => void;
  refreshing: boolean;
  financeSearch: string;
  onReviewState: (id: string, state: TransferReviewState | null) => void;
}) {
  const { t, i18n, formatMinor } = useI18n("resale");
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [reviewState, setReviewState] = useState<TransferReviewState>({
    dirty: false,
    busy: false,
  });
  const panel = useId();
  const transfer = item.transfer;
  useEffect(() => {
    onReviewState(transfer.id, reviewState);
  }, [transfer.id, reviewState, onReviewState]);
  useEffect(
    () => () => {
      onReviewState(transfer.id, null);
    },
    [transfer.id, onReviewState],
  );
  const settlement = transfer.seller_settlement;
  const wallet =
    transfer.network === "wallet" && transfer.currency.toLowerCase() === "usd";
  const converted = transfer.wallet_conversion?.accepted_at
    ? transfer.wallet_conversion
    : null;
  const amount = wallet
    ? t("payoutQueue.uSD", {
        defaultValue: "USD {{value}}",
        value: walletAmount(transfer.amount),
      })
    : converted
      ? t("payoutQueue.uSD2", {
          defaultValue: "USD {{amount}}",
          amount: formatMinor(converted.amount_minor),
        })
      : // AA2: USD reads "USD 64.00" like the rest; walletAmount never rounds.
        transfer.currency.toLowerCase() === "usd"
        ? t("payoutQueue.uSD", {
            defaultValue: "USD {{value}}",
            value: walletAmount(transfer.amount),
          })
        : `${transfer.amount} ${transfer.currency.toUpperCase()}`;
  return (
    <article className="finance-payout-card">
      <div className="finance-review-summary">
        <div className="order-section-heading">
          <h3 className="money">{amount}</h3>
          <strong className="order-state-label">
            {settlement?.required
              ? t("payoutQueue.settlementReviewNeeded", {
                  defaultValue: "Settlement review needed",
                })
              : pillText(transfer.state)}
          </strong>
        </div>
        {transfer.beneficiary_id && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="payoutQueue.beneficiary"
              defaults="Beneficiary: <link/>"
              values={{}}
              components={{
                link: (
                  <Link
                    to={`/admin/finance/wallets/${transfer.beneficiary_id}`}
                  >
                    {t("payoutQueue.wallet", {
                      defaultValue: "Wallet {{beneficiaryId}}",
                      beneficiaryId: transfer.beneficiary_id,
                    })}
                  </Link>
                ),
              }}
            />
          </p>
        )}
        {settlement?.decision_id && (
          <p>
            {t("payoutQueue.acceptedWalletAmountUSDReviewedPayable", {
              defaultValue:
                "Accepted wallet amount: USD {{amount}} · Reviewed payable: USD {{amount1}} {{value}}",
              amount: formatMinor(settlement.original_minor),
              amount1: formatMinor(settlement.payable_minor),
              value:
                settlement.decision === "cancel"
                  ? " · Cancelled after review."
                  : ".",
            })}
          </p>
        )}
        {item.due_at && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="payoutQueue.due"
              defaults="Due <time/>"
              values={{}}
              components={{
                time: <LocalTime value={item.due_at} style="date-time" />,
              }}
            />
          </p>
        )}
        <p>
          {item.eligible
            ? t("payoutQueue.currentlyEligibleForAuthorization", {
                defaultValue: "Currently eligible for authorization",
              })
            : t("payoutQueue.conditionsRequireReviewBeforeAuthorization", {
                defaultValue: "Conditions require review before authorization",
              })}
        </p>
        {settlement?.required && (
          <p role="status">
            {t("payoutQueue.sellerSettlementNeedsASeparateStaffReview", {
              defaultValue:
                "Seller settlement needs a separate staff review before proceeds can be released. Buyer refunds are handled independently.",
            })}
          </p>
        )}
        <button
          type="button"
          className="button secondary"
          aria-expanded={open}
          aria-controls={panel}
          disabled={reviewState.busy}
          onClick={() => {
            setVisited(true);
            setOpen(!open);
          }}
        >
          {open
            ? t("payoutQueue.closePayoutReview", {
                defaultValue: "Close payout review",
              })
            : t("payoutQueue.reviewPayout", { defaultValue: "Review payout" })}
        </button>
      </div>
      <div id={panel} hidden={!open} className="finance-payout-detail">
        {visited && (
          <>
            <p className="order-record-reference">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="payoutQueue.transferVersion"
                defaults="Transfer <code/> · Version {{version}}"
                values={{ version: transfer.version }}
                components={{ code: <code>{transfer.id}</code> }}
              />
            </p>
            <Link
              to={`/admin/submissions/${item.submission_id}?section=payout`}
              state={{ financeSearch }}
            >
              {t("payoutQueue.reviewSellerPayoutAndAgreement", {
                defaultValue: "Review seller payout and agreement",
              })}
            </Link>
            <TransferRecord
              key={`${transfer.id}:${String(transfer.version)}`}
              record={transfer}
              admin
              owner={owner}
              reload={reload}
              refreshing={refreshing}
              visible={open}
              onReviewChange={setReviewState}
            />
          </>
        )}
      </div>
    </article>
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
  return (
    <section className="catalog-section">
      <h2>
        {t("payoutQueue.sellerPayoutObligations", {
          defaultValue: "Seller payout obligations",
        })}
      </h2>
      <p>
        {t("payoutQueue.reviewTheAcceptedAmountAndDueConditions", {
          defaultValue:
            "Review the accepted amount and due conditions before crediting the seller’s USD wallet.",
        })}
      </p>
      {/* Round 12 (L3): announced, not painted: the line used to take a
          row until the read answered, then go, pulling everything up. */}
      {resource.loading && (
        <p role="status" className="ui-visually-hidden">
          {t("payoutQueue.checkingPayoutObligations", {
            defaultValue: "Checking payout obligations…",
          })}
        </p>
      )}

      <StaffRefresh
        loading={resource.loading}
        requestedAt={resource.requestedAt}
        disabled={pending}
        reload={resource.reload}
      />
      <ErrorNotice error={resource.error ?? session.error} />
      {!!resource.error && data && (
        <p role="status">
          {t("payoutQueue.yourPayoutDraftsAreKeptRefreshThe", {
            defaultValue:
              "Your payout drafts are kept. Refresh the queue before recording a decision or releasing proceeds.",
          })}
        </p>
      )}
      {/* Round 12 (L3): one skeleton until the first read answers, and
          nothing below it painted, so the list never pushes the conditions
          down after first paint (CLS 0.07). */}
      {!data && !resource.error && !session.error && !accessDenied && (
        <ListSkeleton
          label={t("payoutQueue.loadingSellerPayouts", {
            defaultValue: "Loading seller payouts…",
          })}
          variant="cards"
        />
      )}
      {data?.items.map((item) => (
        <PayoutCard
          key={item.transfer.id}
          item={item}
          owner={session.data?.user?.role === "owner"}
          reload={resource.reload}
          refreshing={resource.loading || !!resource.error || !!session.error}
          financeSearch={new URLSearchParams({
            ...Object.fromEntries(params),
            view: "payouts",
          }).toString()}
          onReviewState={reportReview}
        />
      ))}
      {data?.items.length === 0 && (
        <p>
          {t("payoutQueue.noOutstandingSellerObligations", {
            defaultValue: "No outstanding seller obligations.",
          })}
        </p>
      )}
      {data?.next && (
        <Action
          disabled={pending}
          onClick={() => {
            setAfter(data.next);
          }}
        >
          {t("payoutQueue.moreSellerObligations", {
            defaultValue: "More seller obligations",
          })}
        </Action>
      )}
      {after && (
        <Action
          disabled={pending}
          onClick={() => {
            setAfter("");
          }}
        >
          {t("payoutQueue.firstSellerObligations", {
            defaultValue: "First seller obligations",
          })}
        </Action>
      )}
      {(data || resource.error || session.error || accessDenied) && (
        <Disclosure
          className="order-detail-disclosure"
          summary={t("payoutQueue.payoutConditions", {
            defaultValue: "Payout conditions",
          })}
        >
          <p>
            {t("payoutQueue.eachAmountBelongsToAnAcceptedSeller", {
              defaultValue:
                "Each amount belongs to an accepted seller offer. Buy-first offers require account access requested securely in chat. Consignment also requires settled buyer payment, acknowledged delivery and completed inspection. Active disputes or unresolved refunds hold consignment payouts for review. Confirmed buyer refunds require a separate seller settlement decision. Staff then release the reviewed proceeds when all delivery conditions are met.",
            })}
          </p>{" "}
        </Disclosure>
      )}
    </section>
  );
}
