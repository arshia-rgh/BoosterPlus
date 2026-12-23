import { useI18n } from "../i18n/provider";
import { useViewNav } from "../admin/view-nav";
import { SectionPicker } from "../ui/section-picker";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { MoneyPage } from "../identity/shown-user";
import SellerPayoutQueue from "../resale/payout-queue";
import CaseQueue from "./case-queue";
import { AuthorizedIdentity } from "../identity/frame";
import { OwnerWalletSettings } from "../wallet/finance";
import { WithdrawalQueue } from "../wallet/finance-withdrawals";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "../portal-router";
import {
  defaultFinanceView,
  financeViewLink,
  financeViewPath,
  financeViews,
  financeViewLabel,
  isFinancePath,
  isFinanceView,
  type FinanceView,
} from "./finance-views";
import { useResource } from "../orders/resource";
import { financeSchema } from "./model";
import { PaymentsView } from "./finance-payments";
import { PageLead } from "../admin/staff-page";
import Reconciliation from "./reconciliation";
import PaymentPolicyWorkspace from "./policy-workspace";
import { Deposits, FinanceWalletActivity } from "../wallet/staff-history";
import { StaffEarningsList } from "../earnings/staff-list";
export default function Finance() {
  const { t } = useI18n("payments");
  return (
    <RecordDraftBoundary
      record={t("finance.finance", { defaultValue: "Finance" })}
      description={t("finance.financeSectionsKeepUnsavedPolicyPayoutAnd", {
        defaultValue:
          "Finance sections keep unsaved policy, payout and settlement details. Leaving Finance or changing payout pages discards those drafts.",
      })}
      queryKeys={["payoutAfter"]}
      scope={isFinancePath}
    >
      <FinanceWorkspace />
    </RecordDraftBoundary>
  );
}
function FinanceWorkspace() {
  const { t } = useI18n("payments");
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
  const after = params.get("after") ?? "";
  const filter = params.get("filter") === "all" ? "" : "exceptions";
  const setAfter = (after: string) => {
    setParams((previous) => ({ ...Object.fromEntries(previous), after }));
  };
  const setFilter = (filter: string) => {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      filter: filter ? "exceptions" : "all",
      after: "",
    }));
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
  const sections = financeViews
    .filter((item) => owner || !("owner" in item))
    .map((item) => ({
      to: financeViewLink(item.key, params),
      label: financeViewLabel(item.key, t) ?? item.label,
      current: view === item.key,
    }));
  const financeSearch = new URLSearchParams({
    ...Object.fromEntries(params),
    view,
  }).toString();
  return (
    <div className="staff-page finance-page">
      {/* The board's lead line, under the one h1 "Finance" on every view. */}
      <PageLead wide>
        {t("finance.reviewReceivedFundsPaymentExceptionsAndCheckout", {
          defaultValue:
            "Review received funds, payment exceptions and checkout policy. Order prices and crypto receipts remain separate.",
        })}
      </PageLead>
      <nav
        ref={viewNav}
        className="admin-view-nav finance-tabs"
        aria-label={t("finance.financeViews", {
          defaultValue: "Finance views",
        })}
      >
        {sections.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={item.current ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {/* Below 1024 the tab row is one "Finance section" field (§6.5). */}
      <SectionPicker
        className="finance-pick"
        label={t("finance.financeSection", {
          defaultValue: "Finance section",
        })}
        items={sections}
      />
      <div className="finance-view" hidden={view !== "cases"}>
        <CaseQueue />
      </div>
      <div className="finance-view" hidden={view !== "payouts"}>
        {view === "payouts" && <MoneyPage />}
        <SellerPayoutQueue />
      </div>
      {view === "payments" && (
        <PaymentsView
          queue={queue}
          filter={filter}
          setFilter={setFilter}
          after={after}
          setAfter={setAfter}
          reconcile={selectEvidence}
          financeSearch={financeSearch}
        />
      )}
      <section
        hidden={view !== "reconcile"}
        className="finance-view"
        ref={reconciliationPanel}
        tabIndex={-1}
        aria-label={t("finance.providerReconciliation", {
          defaultValue: "Provider reconciliation",
        })}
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
      {view === "booster-earnings" && <StaffEarningsList />}
      {/* Not in an EditorLock region: below 768 the card shows the saved
          settings read-only instead of a hidden form (R-088). */}
      {view === "wallet-settings" && owner && <OwnerWalletSettings />}
      <PaymentPolicyWorkspace active={view === "policy"} />
    </div>
  );
}
