import { useContext, useEffect, useRef, useState } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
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
import "../payments/workspace.css";
import "./wallet.css";

const topupStatus: Record<string, string> = {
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
const withdrawalStatus: Record<string, string> = {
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
        {new Date(item.created_at).toLocaleString()} · {item.id}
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
      <details>
        <summary>Destination and transfer details</summary>
        <p>
          Receiving address <code>{item.address}</code>
        </p>
        {item.sent_at && (
          <p>
            Transfer sent{" "}
            <time dateTime={item.sent_at}>
              {new Date(item.sent_at).toLocaleString()}
            </time>
          </p>
        )}
        {!!item.transaction_hash && (
          <p>
            Transaction hash recorded by staff{" "}
            <code>{item.transaction_hash}</code>
          </p>
        )}
      </details>
      {item.reason && <p>Reason from staff · {item.reason}</p>}
      <small>
        {new Date(item.created_at).toLocaleString()} · {item.id}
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
}: {
  id: string;
  user: string;
  topup?: Topup | undefined;
  error: unknown;
  returnFocus: React.RefObject<HTMLElement | null>;
  missing: boolean;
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
  const [params] = useSearchParams();
  const returnFocus = useRef<HTMLHeadingElement>(null);
  const topupID = params.get("topup") ?? "";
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
      {!!wallet.error && <ErrorNotice error={wallet.error} />}
      {!data && (
        <p role="status">
          {wallet.loading
            ? "Loading your wallet…"
            : "Wallet unavailable. Refresh to check again."}
        </p>
      )}
      <section
        className="account-panel wallet-overview"
        aria-label="Your wallet balance"
      >
        <div className="account-panel-heading">
          <h2>Available cash</h2>
          <button
            className="account-text-action"
            type="button"
            disabled={wallet.loading}
            onClick={reload}
          >
            Refresh wallet
          </button>
        </div>
        <strong className="wallet-figure">
          {data ? usd(data.available_minor) : "—"}
        </strong>
        {data && <p>{usd(data.held_minor)} held for withdrawals</p>}
        {data && <SpendingCreditSummary balance={data} />}
        {data?.frozen && (
          <p role="alert">
            Spending and withdrawals are paused while Finance reviews a payment.{" "}
            <Link to="/support">Contact support</Link>
          </p>
        )}
        <WalletActions user={user} frozen={data?.frozen} />
      </section>
      {order && (
        <p>
          <Link to={`/orders/${order}?section=payment`}>
            Return to order payment
          </Link>{" "}
          · Review the current price and confirm payment from your wallet.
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
        />
      )}
      {(topupID || withdrawalID) && (
        <section className="account-panel" aria-label="Selected wallet request">
          <h2 ref={returnFocus} tabIndex={-1}>
            Your request
          </h2>
          {selectedTopup ? (
            <TopupRow item={selectedTopup} />
          ) : selectedWithdrawal ? (
            <WithdrawalRow item={selectedWithdrawal} />
          ) : (
            <p role="status">
              {wallet.loading
                ? "Checking the request…"
                : "This request could not be found in your wallet. Contact support with its reference."}
            </p>
          )}
        </section>
      )}
      {data && (
        <>
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint="/wallet"
              id={params.get("grant") ?? ""}
            />
          )}
          <WalletActivity />
          {data.grants.length > 0 && (
            <section
              className="account-panel"
              aria-label="Spending credit grants"
            >
              <h2>Your spending credit</h2>
              {data.grants.map((grant) => (
                <article
                  className="wallet-record"
                  key={grant.id}
                  id={`grant-${grant.id}`}
                >
                  <h3>
                    {usd(grant.remaining_minor)} remaining of{" "}
                    {usd(grant.amount_minor)}
                  </h3>
                  <p>
                    For {grant.categories.map(creditCategoryLabel).join(", ")}.
                    One shared amount across these categories.
                  </p>
                  {grant.customer_message && <p>{grant.customer_message}</p>}
                  <p>No expiry · Cannot be withdrawn</p>
                  <small>
                    Added {new Date(grant.created_at).toLocaleString()}
                  </small>
                </article>
              ))}
            </section>
          )}
          <section className="account-panel">
            <h2>Recent top-ups</h2>
            {data.topups.length ? (
              data.topups.map((v) => <TopupRow key={v.id} item={v} />)
            ) : (
              <p>No top-ups yet.</p>
            )}
          </section>
          <section className="account-panel">
            <h2>Withdrawal requests</h2>
            {data.withdrawals.length ? (
              data.withdrawals.map((v) => <WithdrawalRow key={v.id} item={v} />)
            ) : (
              <p>No withdrawal requests yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
