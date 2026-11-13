import { useContext, useEffect, useRef } from "react";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import WalletActivity from "./activity";
import WalletActions from "./actions";
import { WithdrawalRow, withdrawalStatus } from "./page";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import { usd, uuid, walletChanged, walletSchema } from "./model";
import "./wallet.css";
import { DataExport } from "../privacy/pages";

export default function BoosterWallet() {
  const identity = useContext(AuthorizedIdentity);
  const [params, setParams] = useSearchParams();
  const heading = useRef<HTMLHeadingElement>(null);
  const withdrawalSummary = useRef<HTMLButtonElement>(null);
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
          <h2 ref={heading} tabIndex={-1}>
            Your earnings wallet
          </h2>
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            Refresh wallet
          </Action>
        </div>
        <div className="wallet-balance-grid">
          <div>
            <p className="wallet-caption">Available earnings</p>
            <strong
              className="wallet-figure"
              data-state={
                data ? undefined : resource.loading ? "loading" : "unavailable"
              }
            >
              {data
                ? usd(data.available_minor)
                : resource.loading
                  ? "Loading…"
                  : "Unavailable"}
            </strong>
          </div>
          {data && (
            <div>
              <p className="wallet-caption">Held for withdrawals</p>
              <strong className="wallet-secondary-figure">
                {usd(data.held_minor)}
              </strong>
              <p className="wallet-caption">
                Already excluded from available earnings
              </p>
            </div>
          )}
        </div>
        {data && (
          <div className="wallet-pending-notice">
            <p>
              <strong>
                {usd(data.pending_earnings_minor)} agreed earnings awaiting
                release
              </strong>
              <br />
              Not yet withdrawable
            </p>
            <p>
              Accepted work earnings enter your wallet after staff approve a
              separate release.
            </p>
            <Link to="/booster/earnings">View earnings and agreements</Link>
          </div>
        )}
        {!data && (
          <Link to="/booster/earnings">View earnings and agreements</Link>
        )}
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
        <WorkspaceDialog
          open={
            !uuid.test(params.get("entry") ?? "") &&
            params.get("action") !== "withdraw"
          }
          title="Your withdrawal"
          fallbackFocus={withdrawalSummary}
          onClose={() => {
            const next = new URLSearchParams(params);
            next.delete("withdrawal");
            setParams(next);
          }}
        >
          {receipt ? (
            <WithdrawalRow item={receipt} />
          ) : (
            <p role="status">
              {resource.loading
                ? "Checking this withdrawal…"
                : "This withdrawal could not be found in your wallet."}
            </p>
          )}
        </WorkspaceDialog>
      )}
      <WalletActivity endpoint="/booster/wallet/activity" />
      <WalletHistory title="Download earnings and wallet records">
        <DataExport booster />
      </WalletHistory>
      <WalletHistory
        title="Withdrawal requests"
        {...(data ? { count: data.withdrawals.length } : {})}
        description="Held funds, transfer status and proof"
        triggerRef={withdrawalSummary}
      >
        {!data ? (
          <p role="status">
            {resource.loading
              ? "Loading withdrawals…"
              : "Refresh your wallet to check withdrawals."}
          </p>
        ) : data.withdrawals.length ? (
          data.withdrawals.map((row) => (
            <WalletRecordLink
              key={row.id}
              title={`${usd(row.amount_minor)} withdrawal`}
              description={
                <>
                  <LocalTime value={row.created_at} /> · BNB Smart Chain
                </>
              }
              status={
                withdrawalStatus[row.state] ?? row.state.replaceAll("_", " ")
              }
              href={walletReceiptHref(params, "withdrawal", row.id)}
              action="View withdrawal"
            />
          ))
        ) : (
          <p>No withdrawal requests yet.</p>
        )}
      </WalletHistory>
    </div>
  );
}
