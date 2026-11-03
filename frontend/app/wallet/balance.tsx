import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { balanceSchema, usd, walletChanged } from "./model";
import "./wallet.css";
import WalletActions from "./actions";
import { SpendingCreditSummary } from "./summary";

function useWalletBalance(booster = false) {
  const resource = useResource(
    (booster ? "/booster" : "") + "/wallet/balance",
    balanceSchema,
  );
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
export function WalletHeader({ booster = false }: { booster?: boolean }) {
  const host = useSyncExternalStore(subscribe, walletSlot, noServerSlot);
  return host
    ? createPortal(<WalletNavBalance booster={booster} />, host)
    : null;
}
function WalletNavBalance({ booster }: { booster: boolean }) {
  const { data, error } = useWalletBalance(booster);
  return (
    <Link
      className="wallet-nav"
      to={booster ? "/booster/wallet" : "/account/wallet"}
      aria-label={
        data
          ? `Wallet, cash ${usd(data.available_minor)}, spending credit ${usd(data.promo_available_minor)}`
          : error
            ? "Open wallet. Balance unavailable"
            : "Open wallet. Loading balance"
      }
    >
      <span className="wallet-nav-label">Wallet</span>
      <span className="wallet-nav-cash">
        <strong>
          {data
            ? usd(data.available_minor)
            : error
              ? "Unavailable"
              : "Loading…"}
        </strong>
        {data && <span> cash</span>}
      </span>
      {data && data.promo_available_minor !== "0" && (
        <small className="wallet-nav-credit">
          {usd(data.promo_available_minor)} credit
        </small>
      )}
    </Link>
  );
}
export function WalletOverviewCard({
  user,
  booster = false,
}: {
  user?: string | undefined;
  booster?: boolean;
}) {
  const { data, error, reload } = useWalletBalance(booster);
  return (
    <section className="account-panel wallet-overview">
      <div className="account-panel-heading">
        <h2>Your wallet</h2>
        <Link to={booster ? "/booster/wallet" : "/account/wallet"}>
          Activity ↗
        </Link>
      </div>
      <p className="wallet-caption">Available cash</p>
      <strong className="wallet-figure">
        {data ? usd(data.available_minor) : error ? "Unavailable" : "Loading…"}
      </strong>
      {data && <p>{usd(data.held_minor)} held for withdrawals</p>}
      {booster && data && (
        <p>
          {usd(data.pending_earnings_minor)} agreed earnings awaiting release.
          These funds are not available to withdraw.
        </p>
      )}
      {data && <SpendingCreditSummary balance={data} />}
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
      <WalletActions user={user} frozen={data?.frozen} booster={booster} />
    </section>
  );
}
