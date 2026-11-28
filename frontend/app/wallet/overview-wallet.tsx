import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useRef } from "react";
import { Link } from "../portal-router";
import WalletActions from "./actions";
import type { useWalletBalance } from "./balance";
import { usd, walletSchema } from "./model";
import { useResource } from "../orders/resource";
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
  // Customers always see their credit, including USD 0.00 (DESIGN §6.8);
  // the category terms appear only when there is credit to spend.
  const credit = data && data.promo_available_minor !== "0";
  // 04 §12.1: Withdraw only while cash is above the published minimum, which
  // comes with the wallet's settings. Unknown, it says so instead.
  const settings = useResource("/wallet", walletSchema);
  const minimum = settings.data?.settings.min_withdraw_minor;
  const withdrawable =
    !!data &&
    minimum !== undefined &&
    BigInt(data.available_minor) > BigInt(minimum);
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
              <span className="money">{usd(data.held_minor)}</span> held for
              withdrawals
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
      {data && (
        <div className="overview-wallet-credit">
          <dl>
            <div>
              <dt>Spending credit</dt>
              <dd
                className={
                  data.promo_available_minor === "0" ? "is-zero" : undefined
                }
              >
                {usd(data.promo_available_minor)}
              </dd>
            </div>
          </dl>
          <p className="overview-wallet-caption">Cannot be withdrawn</p>
        </div>
      )}
      {credit && (
        <div className="overview-wallet-credit-terms">
          <Disclosure
            className="wallet-credit-details"
            summary="Credit details"
          >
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
                    <dd>
                      Up to <span className="money">{usd(amount)}</span>
                    </dd>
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
          </Disclosure>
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
      {/* The overview leads with what needs the customer, so Top up is
          secondary here (one primary per view, §6.1). */}
      <WalletActions
        user={user}
        frozen={data?.frozen ?? true}
        withdraw={withdrawable}
        topupVariant="secondary"
      />
      {data &&
        !withdrawable &&
        (minimum !== undefined ? (
          <p className="overview-wallet-caption">
            You can withdraw once your cash is above {usd(minimum)}.
          </p>
        ) : (
          !!settings.error && (
            <p className="overview-wallet-caption">
              We couldn’t check the minimum withdrawal. You can withdraw from
              your wallet page.
            </p>
          )
        ))}
      {data?.frozen && withdrawable && (
        <p className="overview-wallet-caption overview-wallet-paused">
          Withdrawals are paused for a payment review.
        </p>
      )}
    </section>
  );
}
