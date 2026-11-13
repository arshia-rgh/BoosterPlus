import { LocalTime } from "../ui/local-time";
import { Disclosure } from "../ui/primitives/disclosure";
import { useContext, useEffect, useRef, useState } from "react";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { AuthorizedIdentity } from "../identity/frame";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import { useResource } from "../orders/resource";
import { continueToProvider } from "../payments/provider-navigation";
import { minorAmount } from "../ui/price";
import {
  usd,
  creditCategoryLabel,
  uuid,
  walletSchema,
  walletChanged,
  type Topup,
  type Withdrawal,
} from "./model";
import WalletActions, { walletOrderContext } from "./actions";
import WalletActivity from "./activity";
import { SpendingCreditSummary } from "./summary";
import SelectedGrant from "./grant-receipt";
import { PreparationDialog } from "../payments/preparation-dialog";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import "../payments/workspace.css";
import "./wallet.css";

export const topupStatus: Record<string, string> = {
  new: "Preparing your invoice",
  creating: "Preparing your invoice",
  awaiting_payment: "Awaiting payment",
  confirming: "Verifying payment",
  settled: "Credited to wallet",
  review: "Finance review",
  terms_review: "Finance review of invoice terms",
  uncertain: "Checking invoice with NOWPayments",
  failed: "Failed",
  expired: "Expired",
};
export const withdrawalStatus: Record<string, string> = {
  pending: "Held for review",
  processing: "Staff handling withdrawal",
  completed: "Withdrawal completed",
  failed: "Failed · hold released",
};
function TopupRow({ item }: { item: Topup }) {
  const canPay = item.state === "awaiting_payment" && !!item.checkout_url;
  return (
    <article className="wallet-record">
      <h3>{usd(item.amount_minor)} top-up</h3>
      <p>{topupStatus[item.state] ?? item.state.replaceAll("_", " ")}</p>
      <p>
        {item.rate_mode === "fixed" ? "Fixed" : "Floating"} exchange rate ·
        Processing fee paid by{" "}
        {item.fee_mode === "customer" ? "you" : "PLAYORA"}
      </p>
      {["review", "terms_review", "uncertain"].includes(item.state) ? (
        <p>
          Keep this request for reference.{" "}
          <Link to="/support">Contact support</Link> if you need help.
        </p>
      ) : null}
      {canPay && (
        <Action
          onClick={() => {
            continueToProvider(item.checkout_url ?? "");
          }}
        >
          Continue to NOWPayments
        </Action>
      )}
      <small>
        <LocalTime value={item.created_at} /> · {item.id}
      </small>
    </article>
  );
}
export function WithdrawalRow({ item }: { item: Withdrawal }) {
  return (
    <article className="wallet-record">
      <h3>{usd(item.amount_minor)} withdrawal</h3>
      <p>{withdrawalStatus[item.state] ?? item.state.replaceAll("_", " ")}</p>
      <p>{minorAmount(item.amount_minor)} USDT · BNB Smart Chain</p>
      <Disclosure summary="Destination and transfer details">
        <p>
          Receiving address <code>{item.address}</code>
        </p>
        {item.sent_at && (
          <p>
            Transfer sent <LocalTime value={item.sent_at} />
          </p>
        )}
        {!!item.transaction_hash && (
          <p>
            Transaction hash recorded by staff{" "}
            <code>{item.transaction_hash}</code>
          </p>
        )}
      </Disclosure>
      {item.reason && <p>Reason from staff · {item.reason}</p>}
      <small>
        <LocalTime value={item.created_at} /> · {item.id}
      </small>
    </article>
  );
}
function AutoCheckout({
  id,
  user,
  topup,
  error,
  returnFocus,
  missing,
  onActiveChange,
}: {
  id: string;
  user: string;
  topup?: Topup | undefined;
  error: unknown;
  returnFocus: React.RefObject<HTMLElement | null>;
  missing: boolean;
  onActiveChange: (active: boolean) => void;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const [armed, setArmed] = useState(() => {
    const state = location.state as {
      prepareWalletTopup?: unknown;
      walletUser?: unknown;
    } | null;
    return (
      !!user &&
      !!id &&
      state?.prepareWalletTopup === id &&
      state.walletUser === user
    );
  });
  const used = useRef(false),
    consumed = useRef(false);
  useEffect(() => {
    if (!armed || consumed.current) return;
    consumed.current = true;
    void navigate(location.pathname + location.search, {
      replace: true,
      state: null,
    });
  }, [armed, location.pathname, location.search, navigate]);
  const ready = topup?.state === "awaiting_payment" && topup.checkout_url;
  const reviewing =
    topup && !["new", "creating", "awaiting_payment"].includes(topup.state);
  if (armed && (error || missing || reviewing)) setArmed(false);
  useEffect(() => {
    if (!armed || !ready || error || missing || reviewing || used.current)
      return;
    const timer = window.setTimeout(() => {
      if (used.current) return;
      used.current = true;
      try {
        continueToProvider(ready);
      } catch {
        setArmed(false);
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [armed, ready, error, missing, reviewing]);
  useEffect(() => {
    const returned = (event: PageTransitionEvent) => {
      if (event.persisted) {
        used.current = true;
        setArmed(false);
      }
    };
    window.addEventListener("pageshow", returned);
    return () => {
      window.removeEventListener("pageshow", returned);
    };
  }, []);
  const active = armed && !error && !missing && !reviewing;
  useEffect(() => {
    onActiveChange(active);
    return () => {
      onActiveChange(false);
    };
  }, [active, onActiveChange]);
  if (!armed || error || missing || reviewing) return null;
  return (
    <PreparationDialog
      active
      wallet
      returnFocus={returnFocus}
      supportHref="/support"
      onDismiss={() => {
        used.current = true;
        setArmed(false);
      }}
    />
  );
}
export default function WalletPage() {
  const user = useContext(AuthorizedIdentity)?.session.user?.id ?? "";
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [checkoutActive, setCheckoutActive] = useState(() => {
    const state = location.state as {
      prepareWalletTopup?: unknown;
      walletUser?: unknown;
    } | null;
    return (
      !!user &&
      !!params.get("topup") &&
      state?.prepareWalletTopup === params.get("topup") &&
      state.walletUser === user
    );
  });
  const returnFocus = useRef<HTMLHeadingElement>(null);
  const topupSummary = useRef<HTMLButtonElement>(null);
  const withdrawalSummary = useRef<HTMLButtonElement>(null);
  const topupID = params.get("topup") ?? "";
  const navigationState = location.state as {
    prepareWalletTopup?: unknown;
    walletUser?: unknown;
  } | null;
  const autoPreparing =
    !!user &&
    navigationState?.prepareWalletTopup === topupID &&
    navigationState.walletUser === user;
  const withdrawalID = params.get("withdrawal") ?? "";
  const orderParam = params.get("order") ?? "";
  const order = uuid.test(orderParam)
    ? orderParam
    : uuid.test(topupID) && user
      ? walletOrderContext(user, topupID)
      : "";
  const selected = new URLSearchParams();
  if (uuid.test(topupID)) selected.set("topup", topupID);
  if (uuid.test(withdrawalID)) selected.set("withdrawal", withdrawalID);
  const wallet = useResource(
    "/wallet" + (selected.size ? "?" + selected.toString() : ""),
    walletSchema,
  );
  const data = wallet.data;
  const { reload } = wallet;
  const preparing = data?.topups.some(
    (v) => v.id === topupID && ["new", "creating"].includes(v.state),
  );
  const pending =
    data?.topups.some((v) =>
      [
        "new",
        "creating",
        "awaiting_payment",
        "confirming",
        "uncertain",
      ].includes(v.state),
    ) ||
    data?.withdrawals.some((v) => ["pending", "processing"].includes(v.state));
  useEffect(() => {
    const check = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener(walletChanged, reload);
    window.addEventListener("focus", check);
    const timer = pending
      ? window.setInterval(check, preparing ? 2500 : 15000)
      : undefined;
    return () => {
      window.removeEventListener(walletChanged, reload);
      window.removeEventListener("focus", check);
      window.clearInterval(timer);
    };
  }, [reload, pending, preparing]);
  const selectedTopup = data?.topups.find((v) => v.id === topupID);
  const selectedWithdrawal = data?.withdrawals.find(
    (v) => v.id === withdrawalID,
  );
  return (
    <div className="wallet-page">
      {!data && wallet.loading && (
        <p role="status" className="ui-visually-hidden">
          Loading your wallet…
        </p>
      )}
      <section
        className="account-panel wallet-overview"
        aria-label="Your wallet balance"
      >
        <div className="account-panel-heading">
          <h2 ref={returnFocus} tabIndex={-1}>
            Your wallet
          </h2>
          {data && (
            <button
              className="account-text-action"
              type="button"
              disabled={wallet.loading}
              onClick={reload}
            >
              Refresh wallet
            </button>
          )}
        </div>
        {/* One PanelState for the failed region (§6.6): no page banner and
            no second refresh. */}
        {!data && !wallet.loading && (
          <RegionError
            error={wallet.error}
            message="We couldn’t load your wallet."
            retry={reload}
          />
        )}
        {(data || wallet.loading) && (
          <div className="wallet-balance-grid">
            <div>
              <p className="wallet-caption">Available cash</p>
              <strong
                className="wallet-figure"
                data-state={data ? undefined : "unavailable"}
              >
                {data ? usd(data.available_minor) : "—"}
              </strong>
            </div>
            {data && (
              <div>
                <p className="wallet-caption">Held for withdrawals</p>
                <strong className="wallet-secondary-figure">
                  {usd(data.held_minor)}
                </strong>
                <p className="wallet-caption">
                  Already excluded from available cash
                </p>
              </div>
            )}
          </div>
        )}
        {data && <SpendingCreditSummary balance={data} />}
        {data?.frozen && (
          <p role="alert">
            Spending and withdrawals are paused while Finance reviews a payment.{" "}
            <Link to="/support">Contact support</Link>
          </p>
        )}
        <WalletActions user={user} frozen={data?.frozen} unknown={!data} />
      </section>
      {order && (
        <p>
          <Link to={`/orders/${order}?section=payment`}>
            Back to your order
          </Link>{" "}
          · Pay for it from your wallet there.
        </p>
      )}
      {topupID && (
        <AutoCheckout
          key={topupID}
          id={topupID}
          user={user}
          topup={selectedTopup}
          error={wallet.error}
          missing={!!wallet.data && !wallet.loading && !selectedTopup}
          returnFocus={returnFocus}
          onActiveChange={setCheckoutActive}
        />
      )}
      {(topupID || withdrawalID) && (
        <WorkspaceDialog
          open={
            !checkoutActive &&
            !autoPreparing &&
            !uuid.test(params.get("entry") ?? "") &&
            !uuid.test(params.get("grant") ?? "") &&
            !["topup", "withdraw"].includes(params.get("action") ?? "")
          }
          title={topupID ? "Your top-up" : "Your withdrawal"}
          fallbackFocus={topupID ? topupSummary : withdrawalSummary}
          onClose={() => {
            const next = new URLSearchParams(params);
            if (order) next.set("order", order);
            next.delete("topup");
            next.delete("withdrawal");
            setParams(next);
          }}
        >
          {selectedTopup ? (
            <>
              <TopupRow item={selectedTopup} />
              {order && selectedTopup.state === "settled" && (
                <p>
                  <Link
                    className="button"
                    to={`/orders/${order}?section=payment`}
                  >
                    Back to your order
                  </Link>
                </p>
              )}
            </>
          ) : selectedWithdrawal ? (
            <WithdrawalRow item={selectedWithdrawal} />
          ) : (
            <p role="status">
              {wallet.loading
                ? "Checking the request…"
                : "This request could not be found in your wallet. Contact support with its reference."}
            </p>
          )}
        </WorkspaceDialog>
      )}
      {/* 04 §12.4: pending top-ups and withdrawals, then history. They
          wait for the wallet; its failure is stated once, above. */}
      {(data || wallet.loading) && (
        <>
          <WalletHistory
            title="Recent top-ups"
            {...(data ? { count: data.topups.length } : {})}
            description="Payment status and receipts"
            triggerRef={topupSummary}
          >
            {!data ? (
              <p role="status">Loading top-ups…</p>
            ) : data.topups.length ? (
              data.topups.map((v) => (
                <WalletRecordLink
                  key={v.id}
                  title={`${usd(v.amount_minor)} top-up`}
                  description={<LocalTime value={v.created_at} />}
                  status={topupStatus[v.state] ?? v.state.replaceAll("_", " ")}
                  href={walletReceiptHref(params, "topup", v.id)}
                  action={
                    v.state === "awaiting_payment"
                      ? "Continue top-up"
                      : "View top-up"
                  }
                />
              ))
            ) : (
              <p>No top-ups yet.</p>
            )}
          </WalletHistory>
          <WalletHistory
            title="Withdrawal requests"
            {...(data ? { count: data.withdrawals.length } : {})}
            description="Held funds, transfer status and proof"
            triggerRef={withdrawalSummary}
          >
            {!data ? (
              <p role="status">Loading withdrawals…</p>
            ) : data.withdrawals.length ? (
              data.withdrawals.map((v) => (
                <WalletRecordLink
                  key={v.id}
                  title={`${usd(v.amount_minor)} withdrawal`}
                  description={
                    <>
                      <LocalTime value={v.created_at} /> · BNB Smart Chain
                    </>
                  }
                  status={
                    withdrawalStatus[v.state] ?? v.state.replaceAll("_", " ")
                  }
                  href={walletReceiptHref(params, "withdrawal", v.id)}
                  action="View withdrawal"
                />
              ))
            ) : (
              <p>No withdrawal requests yet.</p>
            )}
          </WalletHistory>
        </>
      )}
      {data && (
        <>
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint="/wallet"
              id={params.get("grant") ?? ""}
              fallbackFocus={returnFocus}
            />
          )}
          <WalletActivity />
          {data.grants.length > 0 && (
            <WalletHistory
              title="Your spending credit"
              count={data.grants.length}
              description="Grant amounts and eligible purchases"
            >
              {data.grants.map((grant) => (
                <WalletRecordLink
                  key={grant.id}
                  title={`${usd(grant.remaining_minor)} remaining of ${usd(grant.amount_minor)}`}
                  description={`For ${grant.categories.map(creditCategoryLabel).join(", ")} · No expiry · Cannot be withdrawn`}
                  href={walletReceiptHref(params, "grant", grant.id)}
                  action="View credit grant"
                />
              ))}
            </WalletHistory>
          )}
        </>
      )}
    </div>
  );
}
