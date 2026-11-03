import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { balanceSchema, usd, walletChanged } from "./model";
import "./wallet.css";
import WalletActions from "./actions";

function useWalletBalance() {
  const resource = useResource("/wallet/balance", balanceSchema);
  const { reload } = resource;
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener(walletChanged, reload);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(visible, 60000);
    return () => {
      window.removeEventListener(walletChanged, reload);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(timer);
    };
  }, [reload]);
  return resource;
}
const subscribe = () => () => undefined;
const walletSlot = () => document.getElementById("customer-wallet-slot");
const noServerSlot = () => null;
export function WalletHeader() {
  const host = useSyncExternalStore(subscribe, walletSlot, noServerSlot);
  return host ? createPortal(<WalletNavBalance />, host) : null;
}
function WalletNavBalance() {
  const { data, error } = useWalletBalance();
  return (
    <Link
      className="wallet-nav"
      to="/account/wallet"
      aria-label={
        data
          ? `Wallet, available ${usd(data.available_minor)}`
          : "Open wallet. Balance unavailable"
      }
    >
      <span>Wallet</span>
      <strong>
        {data ? usd(data.available_minor) : error ? "Unavailable" : "Loading…"}
      </strong>
    </Link>
  );
}
export function WalletOverviewCard({ user }: { user?: string | undefined }) {
  const { data, error, reload } = useWalletBalance();
  return (
    <section className="account-panel wallet-overview">
      <div className="account-panel-heading">
        <h2>Your wallet</h2>
        <Link to="/account/wallet">Activity ↗</Link>
      </div>
      <p className="wallet-caption">Available to spend</p>
      <strong className="wallet-figure">
        {data ? usd(data.available_minor) : error ? "Unavailable" : "Loading…"}
      </strong>
      {data && <p>{usd(data.held_minor)} held for withdrawals</p>}
      {data?.frozen && (
        <p role="status">
          Spending and withdrawals are paused for a payment review.
        </p>
      )}
      {!!error && (
        <button className="account-text-action" type="button" onClick={reload}>
          Refresh balance
        </button>
      )}
      <WalletActions user={user} frozen={data?.frozen} />
    </section>
  );
}
