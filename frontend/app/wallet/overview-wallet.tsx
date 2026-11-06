import { useEffect, useRef } from "react";
import { Link } from "../portal-router";
import WalletActions from "./actions";
import type { useWalletBalance } from "./balance";
import { usd } from "./model";
import "./wallet.css";

export default function OverviewWallet({
  user,
  wallet,
  retry,
}: {
  user?: string | undefined;
  wallet: ReturnType<typeof useWalletBalance>;
  retry: boolean;
}) {
  const { data, error, loading, reload } = wallet;
  const failed = !data && !!error;
  const refreshing = failed && loading;
  const card = useRef<HTMLElement>(null);
  const retried = useRef(false);
  useEffect(() => {
    if (failed || !retried.current) return;
    retried.current = false;
    // The retry button has gone with the failure; keep keyboard users here.
    if (document.activeElement === document.body)
      card.current?.focus({ preventScroll: true });
  }, [failed]);
  const credit = data && data.promo_available_minor !== "0";
  return (
    <section className="account-panel overview-wallet" ref={card} tabIndex={-1}>
      <div className="account-panel-heading overview-panel-heading">
        <h2>Your wallet</h2>
        <Link to="/account/wallet">View wallet</Link>
      </div>
      {data ? (
        <>
          <p className="overview-wallet-caption">Available cash</p>
          <strong
            className={`overview-wallet-figure${data.available_minor === "0" ? " is-zero" : ""}`}
          >
            {usd(data.available_minor)}
          </strong>
          {data.held_minor !== "0" && (
            <p className="overview-wallet-caption">
              {usd(data.held_minor)} held for withdrawals
            </p>
          )}
        </>
      ) : failed ? (
        <p className="overview-wallet-state">Balance unavailable</p>
      ) : (
        <p className="overview-wallet-state is-loading" role="status">
          Loading balance…
        </p>
      )}
      {credit && (
        <div className="overview-wallet-credit">
          <dl>
            <div>
              <dt>Spending credit</dt>
              <dd>{usd(data.promo_available_minor)}</dd>
            </div>
          </dl>
          <p className="overview-wallet-caption">Cannot be withdrawn</p>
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
                    <dt>{label}</dt>
                    <dd>Up to {usd(amount)}</dd>
                  </div>
                ))}
            </dl>
            <p>
              Categories may share the same credit. These limits are not
              separate balances.
            </p>
            <p>
              Used before cash for eligible purchases. Spending credit cannot be
              withdrawn and has no expiry.
            </p>
          </details>
        </div>
      )}
      {failed && retry && (
        <button
          className="button compact secondary overview-wallet-retry"
          type="button"
          aria-disabled={refreshing || undefined}
          onClick={() => {
            if (refreshing) return;
            retried.current = true;
            reload();
          }}
        >
          {refreshing ? "Refreshing balance…" : "Refresh balance"}
        </button>
      )}
      {failed && retry && (
        <span className="ui-visually-hidden" aria-live="polite">
          {refreshing ? "Refreshing balance…" : ""}
        </span>
      )}
      <WalletActions user={user} frozen={data?.frozen ?? true} />
      {data?.frozen && (
        <p className="overview-wallet-caption overview-wallet-paused">
          Withdrawals are paused for a payment review.
        </p>
      )}
    </section>
  );
}
