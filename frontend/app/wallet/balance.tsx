import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useId, useSyncExternalStore, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { balanceSchema, usd, walletChanged } from "./model";
import "./wallet.css";
import "./balance.css";
import { Icon } from "../ui/icon";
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
/** Cash plus credit, for the compact chip below 1024 (DESIGN §6.9). */
function walletTotal(cash: string, credit: string) {
  try {
    return String(BigInt(cash) + BigInt(credit));
  } catch {
    return cash;
  }
}
/**
 * The wallet chip (DESIGN §6.9): one button, wallet icon plus
 * "USD 120.00 cash · USD 5.00 credit" (total only below 1024), opening a
 * popover breakdown with Top up. Customers always see credit, including
 * USD 0.00; boosters only when it is not zero. The accessible name names
 * both balances and is unchanged from the earlier chip.
 */
function WalletNavBalance({ booster }: { booster: boolean }) {
  const { data, error } = useWalletBalance(booster);
  const id = useId().replace(/:/g, "");
  const popover = `wallet-breakdown-${id}`;
  const credit = !!data && (!booster || data.promo_available_minor !== "0");
  const wallet = booster ? "/booster/wallet" : "/account/wallet";
  const close = (event: MouseEvent<HTMLElement>) => {
    try {
      event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    } catch {
      // Already hidden.
    }
  };
  return (
    <div className="wallet-chip">
      <button
        type="button"
        className="wallet-chip-button"
        popoverTarget={popover}
        aria-label={
          data
            ? `Wallet, cash ${usd(data.available_minor)}, spending credit ${usd(data.promo_available_minor)}`
            : error
              ? "Open wallet. Balance unavailable"
              : "Open wallet. Loading balance"
        }
      >
        <Icon name="wallet" />
        {data ? (
          <>
            <span className="wallet-chip-full" aria-hidden="true">
              <span className="wallet-chip-amount">
                {usd(data.available_minor)}
              </span>{" "}
              cash
              {credit && (
                <>
                  <span className="wallet-chip-dot"> · </span>
                  <span className="wallet-chip-amount">
                    {usd(data.promo_available_minor)}
                  </span>{" "}
                  credit
                </>
              )}
            </span>
            <span className="wallet-chip-compact" aria-hidden="true">
              <span className="wallet-chip-amount">
                {usd(
                  credit
                    ? walletTotal(
                        data.available_minor,
                        data.promo_available_minor,
                      )
                    : data.available_minor,
                )}
              </span>
            </span>
          </>
        ) : (
          <span className="wallet-chip-status" aria-hidden="true">
            {error ? "Balance unavailable" : "Loading balance…"}
          </span>
        )}
      </button>
      <div
        id={popover}
        className="wallet-chip-popover"
        popover="auto"
        role="dialog"
        aria-label="Wallet balance"
      >
        {data ? (
          <dl className="wallet-chip-breakdown">
            <div>
              <dt>Cash</dt>
              <dd className="wallet-chip-amount">
                {usd(data.available_minor)}
              </dd>
            </div>
            {credit && (
              <div>
                <dt>
                  Credit <small>Can’t be withdrawn</small>
                </dt>
                <dd className="wallet-chip-amount">
                  {usd(data.promo_available_minor)}
                </dd>
              </div>
            )}
            {data.held_minor !== "0" && (
              <div>
                <dt>Held for withdrawals</dt>
                <dd className="wallet-chip-amount">{usd(data.held_minor)}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="wallet-chip-state">
            {error ? "Balance unavailable." : "Loading balance…"}
          </p>
        )}
        {data?.frozen && (
          <p className="wallet-chip-state">
            Spending and withdrawals are paused for a payment review.
          </p>
        )}
        <div className="wallet-chip-actions">
          {!booster && (
            <Link
              className="btn"
              data-variant="primary"
              to={`${wallet}?action=topup`}
              onClick={close}
            >
              Top up
            </Link>
          )}
          <Link
            className="btn"
            data-variant={booster ? "primary" : "quiet"}
            to={wallet}
            onClick={close}
          >
            Open wallet
          </Link>
        </div>
      </div>
    </div>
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
          {compactProfile ? "Wallet details" : "Activity"}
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
              </Disclosure>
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
          {/* Not money until there is an amount: no champagne (D1). */}
          <strong
            className="wallet-figure"
            data-state={data ? undefined : error ? "unavailable" : "loading"}
          >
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
