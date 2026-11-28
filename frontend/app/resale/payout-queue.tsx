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
import { minorDisplay } from "../catalog/dynamic-form";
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
    ? `USD ${walletAmount(transfer.amount)}`
    : converted
      ? `USD ${minorDisplay(converted.amount_minor)}`
      : // AA2: USD reads "USD 64.00" like the rest; walletAmount never rounds.
        transfer.currency.toLowerCase() === "usd"
        ? `USD ${walletAmount(transfer.amount)}`
        : `${transfer.amount} ${transfer.currency.toUpperCase()}`;
  return (
    <article className="finance-payout-card">
      <div className="finance-review-summary">
        <div className="order-section-heading">
          <h3 className="money">{amount}</h3>
          <strong className="order-state-label">
            {settlement?.required
              ? "Settlement review needed"
              : pillText(transfer.state)}
          </strong>
        </div>
        {transfer.beneficiary_id && (
          <p>
            Beneficiary:{" "}
            <Link to={`/admin/finance/wallets/${transfer.beneficiary_id}`}>
              Wallet {transfer.beneficiary_id}
            </Link>
          </p>
        )}
        {settlement?.decision_id && (
          <p>
            Accepted wallet amount: USD{" "}
            {minorDisplay(settlement.original_minor)} · Reviewed payable: USD{" "}
            {minorDisplay(settlement.payable_minor)}
            {settlement.decision === "cancel"
              ? " · Cancelled after review."
              : "."}
          </p>
        )}
        {item.due_at && (
          <p>
            Due <LocalTime value={item.due_at} style="date-time" />
          </p>
        )}
        <p>
          {item.eligible
            ? "Currently eligible for authorization"
            : "Conditions require review before authorization"}
        </p>
        {settlement?.required && (
          <p role="status">
            Seller settlement needs a separate staff review before proceeds can
            be released. Buyer refunds are handled independently.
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
          {open ? "Close payout review" : "Review payout"}
        </button>
      </div>
      <div id={panel} hidden={!open} className="finance-payout-detail">
        {visited && (
          <>
            <p className="order-record-reference">
              Transfer <code>{transfer.id}</code> · Version {transfer.version}
            </p>
            <Link
              to={`/admin/submissions/${item.submission_id}?section=payout`}
              state={{ financeSearch }}
            >
              Review seller payout and agreement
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
    setParams({ ...Object.fromEntries(params), payoutAfter: after });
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
      <h2>Seller payout obligations</h2>
      <p>
        Review the accepted amount and due conditions before crediting the
        seller’s USD wallet.
      </p>
      {/* Round 12 (L3): announced, not painted: the line used to take a
          row until the read answered, then go, pulling everything up. */}
      {resource.loading && (
        <p role="status" className="ui-visually-hidden">
          Checking payout obligations…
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
          Your payout drafts are kept. Refresh the queue before recording a
          decision or releasing proceeds.
        </p>
      )}
      {/* Round 12 (L3): one skeleton until the first read answers, and
          nothing below it painted, so the list never pushes the conditions
          down after first paint (CLS 0.07). */}
      {!data && !resource.error && !session.error && !accessDenied && (
        <ListSkeleton label="Loading seller payouts…" variant="cards" />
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
      {data?.items.length === 0 && <p>No outstanding seller obligations.</p>}
      {data?.next && (
        <Action
          disabled={pending}
          onClick={() => {
            setAfter(data.next);
          }}
        >
          More seller obligations
        </Action>
      )}
      {after && (
        <Action
          disabled={pending}
          onClick={() => {
            setAfter("");
          }}
        >
          First seller obligations
        </Action>
      )}
      {(data || resource.error || session.error || accessDenied) && (
        <Disclosure
          className="order-detail-disclosure"
          summary="Payout conditions"
        >
          <p>
            Each amount belongs to an accepted seller offer. Buy-first offers
            require account access requested securely in chat. Consignment also
            requires settled buyer payment, acknowledged delivery and completed
            inspection. Active disputes or unresolved refunds hold consignment
            payouts for review. Confirmed buyer refunds require a separate
            seller settlement decision. Staff then release the reviewed proceeds
            when all delivery conditions are met.
          </p>{" "}
        </Disclosure>
      )}
    </section>
  );
}
