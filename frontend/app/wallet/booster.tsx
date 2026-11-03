import { useContext, useEffect } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import WalletActivity from "./activity";
import WalletActions from "./actions";
import { WithdrawalRow } from "./page";
import { usd, uuid, walletChanged, walletSchema } from "./model";
import "./wallet.css";
import { DataExport } from "../privacy/pages";

export default function BoosterWallet() {
  const identity = useContext(AuthorizedIdentity);
  const [params] = useSearchParams();
  const selected = params.get("withdrawal") ?? "";
  const resource = useResource(
    "/booster/wallet" + (uuid.test(selected) ? "?withdrawal=" + selected : ""),
    walletSchema,
  );
  const { reload } = resource;
  useEffect(() => {
    window.addEventListener(walletChanged, reload);
    return () => {
      window.removeEventListener(walletChanged, reload);
    };
  }, [reload]);
  const data = resource.data;
  const receipt = data?.withdrawals.find((row) => row.id === selected);
  return (
    <div className="wallet-page">
      <ErrorNotice error={resource.error} />
      <section className="account-panel wallet-overview">
        <div className="account-panel-heading">
          <h2>Available earnings</h2>
          <Action disabled={resource.loading} onClick={reload}>
            Refresh wallet
          </Action>
        </div>
        <strong className="wallet-figure">
          {data
            ? usd(data.available_minor)
            : resource.loading
              ? "Loading…"
              : "Unavailable"}
        </strong>
        {data && <p>{usd(data.held_minor)} held for withdrawals</p>}
        {data && (
          <p>
            {usd(data.pending_earnings_minor)} agreed earnings awaiting release
            · Not yet withdrawable
          </p>
        )}
        <p>
          Accepted work earnings enter your wallet after staff approve a
          separate release.
        </p>
        <Link to="/booster/earnings">View earnings and agreements</Link>
        {data?.frozen && (
          <p role="status">
            Withdrawals are paused while Finance reviews your wallet.
          </p>
        )}
        <WalletActions
          booster
          user={identity?.session.user?.id}
          frozen={data?.frozen}
        />
      </section>
      {uuid.test(selected) && (
        <section className="account-panel">
          <h2>Your withdrawal</h2>
          {receipt ? (
            <WithdrawalRow item={receipt} />
          ) : (
            <p role="status">
              {resource.loading
                ? "Checking this withdrawal…"
                : "This withdrawal could not be found in your wallet."}
            </p>
          )}
        </section>
      )}
      <WalletActivity endpoint="/booster/wallet/activity" />
      <details className="account-panel">
        <summary>Download earnings and wallet records</summary>
        <DataExport booster />
      </details>
      {data && (
        <section className="account-panel">
          <h2>Withdrawal requests</h2>
          {data.withdrawals.length ? (
            data.withdrawals.map((row) => (
              <WithdrawalRow key={row.id} item={row} />
            ))
          ) : (
            <p>No withdrawal requests yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
