import { ListSkeleton, StaffRefresh } from "../ui/list-rows";
import { useViewNav } from "../admin/view-nav";
import { EditorLock } from "../admin/editor-lock";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { formatDate, localZone } from "../ui/format";
import SellerPayoutQueue from "../resale/payout-queue";
import CaseQueue from "./case-queue";
import { AuthorizedIdentity } from "../identity/frame";
import {
  OwnerWalletSettings,
  TopupExceptions,
  WithdrawalQueue,
} from "../wallet/finance";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "../portal-router";
import {
  defaultFinanceView,
  financeViewPath,
  financeViews,
  isFinancePath,
  isFinanceView,
  type FinanceView,
} from "./finance-views";
import { Action, ErrorNotice } from "../catalog/controls";
import { minorDisplay } from "../catalog/dynamic-form";
import { useResource } from "../orders/resource";
import { financeSchema, staffPaymentLine } from "./model";
import IncomingPaymentEvidence from "./incoming-evidence";
import Reconciliation from "./reconciliation";
import PaymentPolicyWorkspace from "./policy-workspace";
import { Deposits, FinanceWalletActivity } from "../wallet/staff-history";
import { EarningsList } from "../earnings/page";
export default function Finance() {
  return (
    <RecordDraftBoundary
      record="Finance"
      description="Finance sections keep unsaved policy, payout and settlement details. Leaving Finance or changing payout pages discards those drafts."
      queryKeys={["payoutAfter"]}
      scope={isFinancePath}
    >
      <FinanceWorkspace />
    </RecordDraftBoundary>
  );
}
function FinanceWorkspace() {
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // The view is the path segment (/admin/finance/<view>); `?view=` from older
  // links is read too until the route's redirect replaces it.
  const requested = useParams().view ?? params.get("view");
  const view: FinanceView =
    isFinanceView(requested) && (owner || requested !== "wallet-settings")
      ? requested
      : defaultFinanceView;
  /** Keeps the payout cursor across views, as the view switcher did. */
  const viewLink = (key: FinanceView) => {
    const kept = params.get("payoutAfter");
    return (
      financeViewPath(key) +
      (kept !== null
        ? `?${new URLSearchParams({ payoutAfter: kept }).toString()}`
        : "")
    );
  };
  const after = params.get("after") ?? "";
  const filter = params.get("filter") === "all" ? "" : "exceptions";
  const setAfter = (after: string) => {
    setParams({ ...Object.fromEntries(params), after });
  };
  const setFilter = (filter: string) => {
    setParams({
      ...Object.fromEntries(params),
      filter: filter ? "exceptions" : "all",
      after: "",
    });
  };
  const queryReference = params.get("reference") ?? "";
  const boundedReference = /^[1-9][0-9]{0,31}$/.test(queryReference)
    ? queryReference
    : "";
  const queryDirection =
    params.get("direction") === "outgoing" ? "outgoing" : "incoming";
  const requestedReference = `${queryDirection}:${boundedReference}`;
  const [seenReference, setSeenReference] = useState(requestedReference);
  const [paymentID, setPaymentID] = useState(boundedReference);
  const [direction, setDirection] = useState(queryDirection);
  const queue = useResource(
    `/admin/finance?after=${encodeURIComponent(after)}&filter=${filter}`,
    financeSchema,
  );
  const reconciliationPanel = useRef<HTMLElement>(null);
  const [focusReconciliation, setFocusReconciliation] = useState(0);
  const consumedFocus = useRef(0);
  useEffect(() => {
    if (view === "reconcile" && focusReconciliation > consumedFocus.current) {
      reconciliationPanel.current?.focus();
      consumedFocus.current = focusReconciliation;
    }
  }, [focusReconciliation, view]);
  if (seenReference !== requestedReference) {
    setSeenReference(requestedReference);
    setPaymentID(boundedReference);
    setDirection(queryDirection);
    setFocusReconciliation((value) => value + 1);
  }
  function selectEvidence(reference: string) {
    setPaymentID(reference);
    setDirection("incoming");
    const query = new URLSearchParams(params);
    query.delete("view");
    query.set("direction", "incoming");
    query.set("reference", reference);
    void navigate(`${financeViewPath("reconcile")}?${query.toString()}`);
    setFocusReconciliation((value) => value + 1);
  }
  // One scrolling tab row with edge hints; the current view in sight.
  const viewNav = useRef<HTMLElement>(null);
  useViewNav(viewNav, view);
  const financeSearch = new URLSearchParams({
    ...Object.fromEntries(params),
    view,
  }).toString();
  return (
    <>
      <nav ref={viewNav} className="admin-view-nav" aria-label="Finance views">
        {financeViews
          .filter((item) => owner || !("owner" in item))
          .map((item) => (
            <Link
              key={item.key}
              to={viewLink(item.key)}
              aria-current={view === item.key ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
      </nav>
      <div hidden={view !== "cases"}>
        <CaseQueue />
      </div>
      <div hidden={view !== "payouts"}>
        <SellerPayoutQueue />
      </div>
      <div hidden={view !== "payments"}>
        <p className="admin-intro">
          Review received funds, payment exceptions and checkout policy. Order
          prices and crypto receipts remain separate.
        </p>
        <section className="catalog-section">
          <h2>Payment queue</h2>
          {/* R-085: filter chips, as the other admin lists. */}
          <div
            className="finance-filter-chips"
            role="group"
            aria-label="Payment filter"
          >
            {(
              [
                ["exceptions", "Needs attention"],
                ["", "All attempts"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => {
                  setFilter(value);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <StaffRefresh
            loading={queue.loading}
            requestedAt={queue.requestedAt}
            reload={queue.reload}
          />
          <ErrorNotice error={queue.error} />
          {/* J4 (round 11): until the queue's first read answers, one row
              skeleton stands in and nothing below it is painted, so no
              section paints and then collapses (CLS 0.29–0.46 before). */}
          {!queue.data && !queue.error && (
            <ListSkeleton label="Loading payment queue…" variant="rows" />
          )}
          {queue.data?.attempts.length === 0 && (
            <p>No matching payment attempts.</p>
          )}
          {/* R-085: one row per attempt with hairlines, not cards inside
              the card. */}
          {queue.data && (
            <>
              <ul className="finance-rows">
                {queue.data.attempts.map((a) => (
                  <li key={a.id}>
                    <h3>
                      <Link
                        to={`/admin/orders/${a.order_id}?section=payment`}
                        state={{ financeSearch }}
                      >
                        Order{" "}
                        <span className="data-table-mono">
                          {a.order_id.slice(0, 8)}
                        </span>
                      </Link>
                    </h3>
                    <p>
                      <span className="data-table-money">
                        {a.currency} {minorDisplay(a.amount_minor)}
                      </span>{" "}
                      ·{" "}
                      {a.route.selection === "provider"
                        ? "Hosted checkout"
                        : a.route.label}
                    </p>
                    <p>{staffPaymentLine(a.state, a.issue, a.evidence)}</p>
                    <small>Attempt {a.id}</small>
                    <IncomingPaymentEvidence
                      evidence={a.evidence}
                      more={a.more_evidence}
                      reconcile={selectEvidence}
                    />
                  </li>
                ))}
              </ul>
              {after && (
                <Action
                  onClick={() => {
                    setAfter("");
                  }}
                >
                  Latest payments
                </Action>
              )}
              {queue.data.next && (
                <Action
                  onClick={() => {
                    setAfter(queue.data?.next ?? "");
                  }}
                >
                  Older payments
                </Action>
              )}
              <h3>Provider records requiring attention</h3>
              {queue.data.records.length === 0 && (
                <p>No unresolved provider records.</p>
              )}
              {queue.data.records.map((r) => (
                <article key={r.id}>
                  <strong>Payment {r.payment_id}</strong>
                  <p>
                    {r.issue.replaceAll("_", " ")} · Checked{" "}
                    {formatDate(r.checked_at, {
                      style: "date-time",
                      timeZone: localZone(),
                    })}
                  </p>
                </article>
              ))}
            </>
          )}
          {/* Loaded on its own, so it sits last: its rows only extend the
              page and push nothing down. */}
          {queue.data && view === "payments" && <TopupExceptions />}
        </section>
      </div>
      <section
        hidden={view !== "reconcile"}
        className="catalog-section"
        ref={reconciliationPanel}
        tabIndex={-1}
        aria-label="Provider reconciliation"
      >
        <Reconciliation
          paymentID={paymentID}
          change={setPaymentID}
          direction={direction}
          setDirection={setDirection}
          request={focusReconciliation}
          done={queue.reload}
        />
      </section>
      {view === "withdrawals" && <WithdrawalQueue />}
      {view === "deposits" && <Deposits />}
      {view === "wallet-activity" && <FinanceWalletActivity />}
      {view === "booster-earnings" && <EarningsList admin />}
      {view === "wallet-settings" && owner && (
        <EditorLock>
          <OwnerWalletSettings />
        </EditorLock>
      )}
      <PaymentPolicyWorkspace active={view === "policy"} />
    </>
  );
}
