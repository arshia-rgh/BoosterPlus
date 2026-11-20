import { paymentIssueLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { useViewNav } from "../admin/view-nav";
import { EditorLock } from "../admin/editor-lock";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { formatDate } from "../ui/format";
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
  financeViewLabel,
  isFinancePath,
  isFinanceView,
  type FinanceView,
} from "./finance-views";
import { Action, ErrorNotice, Select } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { financeSchema, paymentMessage } from "./model";
import IncomingPaymentEvidence from "./incoming-evidence";
import Reconciliation from "./reconciliation";
import PaymentPolicyWorkspace from "./policy-workspace";
import { Deposits, FinanceWalletActivity } from "../wallet/staff-history";
import { EarningsList } from "../earnings/page";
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
  const { t, locale, formatMinor } = useI18n("payments");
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
      <nav
        ref={viewNav}
        className="admin-view-nav"
        aria-label={t("finance.financeViews", {
          defaultValue: "Finance views",
        })}
      >
        {financeViews
          .filter((item) => owner || !("owner" in item))
          .map((item) => (
            <Link
              key={item.key}
              to={viewLink(item.key)}
              aria-current={view === item.key ? "page" : undefined}
            >
              {financeViewLabel(item.key, t)}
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
          {t("finance.reviewReceivedFundsPaymentExceptionsAndCheckout", {
            defaultValue:
              "Review received funds, payment exceptions and checkout policy. Order prices and crypto receipts remain separate.",
          })}
        </p>
        <section className="catalog-section">
          <h2>
            {t("finance.paymentQueue", { defaultValue: "Payment queue" })}
          </h2>
          <Select
            label={t("finance.paymentFilter", {
              defaultValue: "Payment filter",
            })}
            value={filter}
            change={(value) => {
              setFilter(value);
            }}
            options={[
              [
                "exceptions",
                t("finance.needsAttention", {
                  defaultValue: "Needs attention",
                }),
              ],
              ["", t("finance.allAttempts", { defaultValue: "All attempts" })],
            ]}
          />
          <Action
            variant="secondary"
            disabled={queue.loading}
            onClick={queue.reload}
          >
            {t("finance.refreshFinance", { defaultValue: "Refresh finance" })}
          </Action>
          {queue.loading && (
            <p role="status">
              {t("finance.loadingPaymentQueue", {
                defaultValue: "Loading payment queue…",
              })}
            </p>
          )}
          <ErrorNotice error={queue.error} />
          {queue.data?.attempts.length === 0 && (
            <p>
              {t("finance.noMatchingPaymentAttempts", {
                defaultValue: "No matching payment attempts.",
              })}
            </p>
          )}
          <div className="admin-record-grid">
            {queue.data?.attempts.map((a) => (
              <article className="catalog-section" key={a.id}>
                <h3>
                  <Link
                    to={`/admin/orders/${a.order_id}?section=payment`}
                    state={{ financeSearch }}
                  >
                    {t("finance.order", {
                      defaultValue: "Order {{value}}",
                      value: a.order_id.slice(0, 8),
                    })}
                  </Link>
                </h3>
                <p>
                  {a.currency} {formatMinor(a.amount_minor)} ·{" "}
                  {a.route.selection === "provider"
                    ? t("finance.hostedCheckout", {
                        defaultValue: "Hosted checkout",
                      })
                    : a.route.label}
                </p>
                <p>{paymentMessage(a.state, a.issue, t)}</p>
                <small>
                  {t("finance.attempt", {
                    defaultValue: "Attempt {{id}}",
                    id: a.id,
                  })}
                </small>
                <IncomingPaymentEvidence
                  evidence={a.evidence}
                  more={a.more_evidence}
                  reconcile={selectEvidence}
                />
              </article>
            ))}
          </div>
          {after && (
            <Action
              onClick={() => {
                setAfter("");
              }}
            >
              {t("finance.latestPayments", { defaultValue: "Latest payments" })}
            </Action>
          )}
          {queue.data?.next && (
            <Action
              onClick={() => {
                setAfter(queue.data?.next ?? "");
              }}
            >
              {t("finance.olderPayments", { defaultValue: "Older payments" })}
            </Action>
          )}
          {view === "payments" && <TopupExceptions />}
          <h3>
            {t("finance.providerRecordsRequiringAttention", {
              defaultValue: "Provider records requiring attention",
            })}
          </h3>
          {queue.data?.records.length === 0 && (
            <p>
              {t("finance.noUnresolvedProviderRecords", {
                defaultValue: "No unresolved provider records.",
              })}
            </p>
          )}
          {queue.data?.records.map((r) => (
            <article key={r.id}>
              <strong>
                {t("finance.payment", {
                  defaultValue: "Payment {{paymentId}}",
                  paymentId: r.payment_id,
                })}
              </strong>
              <p>
                {t("finance.checked", {
                  defaultValue: "{{value}} · Checked {{value1}}",
                  value: paymentIssueLabel(r.issue, t),
                  value1: formatDate(r.checked_at, {
                    style: "date-time",
                    locale,
                    timeZone:
                      Intl.DateTimeFormat("en-US").resolvedOptions().timeZone,
                  }),
                })}
              </p>
            </article>
          ))}
        </section>
      </div>
      <section
        hidden={view !== "reconcile"}
        className="catalog-section"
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
