import { useI18n } from "../i18n/provider";
import { useEffect, useRef } from "react";
import { Link } from "../portal-router";
import type { useWalletBalance } from "./balance";
import { usd } from "./model";
import { Icon } from "../ui/icon";

/**
 * The overview's Wallet card (canvas Account board): available cash in
 * champagne, spending credit and the amount held for withdrawals, and Top up,
 * which opens the wallet page's top-up. Money never moves (§6.8).
 */
export default function OverviewWallet({
  wallet,
  retry,
}: {
  wallet: ReturnType<typeof useWalletBalance>;
  retry: boolean;
}) {
  const { t, locale } = useI18n("wallet");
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
  return (
    <section className="ui-card ov-wallet" data-raised ref={card} tabIndex={-1}>
      <div className="ov-card-heading">
        <h2>{t("overviewWallet.wallet", { defaultValue: "Wallet" })}</h2>
        <Link className="ui-link" to="/account/wallet">
          {t("overviewWallet.openWallet", { defaultValue: "Open wallet" })}
        </Link>
      </div>
      {data ? (
        <>
          <p className="ov-wallet-cash">
            <span>
              {t("overviewWallet.availableCash", {
                defaultValue: "Available cash",
              })}
            </span>
            <strong className="money">
              {usd(data.available_minor, locale)}
            </strong>
          </p>
          <dl className="ov-wallet-lines">
            <div>
              <dt>
                {t("overviewWallet.spendingCredit", {
                  defaultValue: "Spending credit",
                })}
              </dt>
              <dd className="money">
                {usd(data.promo_available_minor, locale)}
              </dd>
            </div>
            <div>
              <dt>
                {t("overviewWallet.heldForWithdrawalsLabel", {
                  defaultValue: "Held for withdrawals",
                })}
              </dt>
              <dd className="money">{usd(data.held_minor, locale)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="ov-wallet-state" role="status">
          {failed
            ? t("overviewWallet.balanceUnavailable", {
                defaultValue: "Balance unavailable",
              })
            : t("overviewWallet.loadingBalance", {
                defaultValue: "Loading balance…",
              })}
        </p>
      )}
      {failed && retry && (
        <button
          className="btn"
          data-variant="quiet"
          data-size="sm"
          type="button"
          aria-disabled={refreshing || undefined}
          onClick={() => {
            if (refreshing) return;
            retried.current = true;
            reload();
          }}
        >
          {refreshing
            ? t("overviewWallet.refreshingBalance", {
                defaultValue: "Refreshing balance…",
              })
            : t("overviewWallet.refreshBalance", {
                defaultValue: "Refresh balance",
              })}
        </button>
      )}
      <span className="ui-visually-hidden" aria-live="polite">
        {refreshing
          ? t("overviewWallet.refreshingBalance", {
              defaultValue: "Refreshing balance…",
            })
          : ""}
      </span>
      {/* The overview leads with what needs the customer, so Top up is
          secondary here (one primary per view, §6.1). */}
      <Link
        className="btn"
        data-variant="secondary"
        to="/account/wallet?action=topup"
      >
        <Icon name="plus" />
        {t("actions.topUp", { defaultValue: "Top up" })}
      </Link>
    </section>
  );
}
