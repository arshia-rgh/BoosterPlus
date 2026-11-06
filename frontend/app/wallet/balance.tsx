import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { balanceSchema, usd, walletChanged } from "./model";
import "./wallet.css";
import WalletActions from "./actions";
import { SpendingCreditSummary } from "./summary";

export function useWalletBalance(booster = false) {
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
  compactProfile = false,
}: {
  user?: string | undefined;
  booster?: boolean;
  compactProfile?: boolean;
}) {
  const { data, error, reload } = useWalletBalance(booster);
  return (
    <section
      className={`account-panel wallet-overview${compactProfile ? " wallet-profile-summary" : ""}`}
    >
      <div className="account-panel-heading">
        <h2>Your wallet</h2>
        <Link to={booster ? "/booster/wallet" : "/account/wallet"}>
          {compactProfile ? "Wallet details ↗" : "Activity ↗"}
        </Link>
      </div>
      {compactProfile ? (
        data ? (
          <>
            <dl className="wallet-profile-facts">
              <div>
                <dt>Available cash</dt>
                <dd>{usd(data.available_minor)}</dd>
              </div>
              <div>
                <dt>
                  Held for withdrawals{" "}
                  <small>Already excluded from available cash</small>
                </dt>
                <dd>{usd(data.held_minor)}</dd>
              </div>
              <div>
                <dt>
                  Spending credit <small>Cannot be withdrawn</small>
                </dt>
                <dd>{usd(data.promo_available_minor)}</dd>
              </div>
            </dl>
            {data.promo_available_minor !== "0" && (
              <details className="wallet-credit-details">
                <summary>Credit details</summary>
                <dl className="wallet-credit-categories">
                  {(
                    [
                      ["Shop", data.eligible_promo_by_category.shop],
                      ["Accounts", data.eligible_promo_by_category.accounts],
                      ["Boosting", data.eligible_promo_by_category.boosting],
                    ] as const
                  )
                    .filter(([, amount]) => amount !== "0")
                    .map(([label, amount]) => (
                      <div key={label}>
                        <dt>{label} category limit</dt>
                        <dd>Up to {usd(amount)}</dd>
                      </div>
                    ))}
                </dl>
                <p>
                  Categories may share the same credit. These limits are not
                  separate balances.
                </p>
                <p>
                  Used before cash for eligible purchases. Spending credit
                  cannot be withdrawn and has no expiry.
                </p>
              </details>
            )}
          </>
        ) : (
          <p role="status">
            {error
              ? "Wallet information is unavailable. Refresh before reviewing available funds."
              : "Loading wallet balance…"}
          </p>
        )
      ) : (
        <>
          <p className="wallet-caption">Available cash</p>
          <strong className="wallet-figure">
            {data
              ? usd(data.available_minor)
              : error
                ? "Unavailable"
                : "Loading…"}
          </strong>
          {data && <p>{usd(data.held_minor)} held for withdrawals</p>}
          {booster && data && (
            <p>
              {usd(data.pending_earnings_minor)} agreed earnings awaiting
              release. These funds are not available to withdraw.
            </p>
          )}
          {data && <SpendingCreditSummary balance={data} />}
        </>
      )}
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
