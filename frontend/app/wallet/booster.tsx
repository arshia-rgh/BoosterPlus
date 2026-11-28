import { pillText } from "../ui/list-rows";
import { Disclosure } from "../ui/primitives/disclosure";
import { ListSkeleton } from "../ui/list-rows";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useContext, useEffect, useRef } from "react";
import { LocalTime } from "../ui/local-time";
import { ErrorNotice } from "../catalog/controls";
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
  const heading = useRef<HTMLElement>(null);
  const withdrawalSummary = useRef<HTMLButtonElement>(null);
  const selected = params.get("withdrawal") ?? "";
  const resource = useResource(
    "/booster/wallet" + (uuid.test(selected) ? "?withdrawal=" + selected : ""),
    walletSchema,
  );
  const { reload } = resource;
  useRefreshOnReturn(reload);
  useEffect(() => {
    window.addEventListener(walletChanged, reload);
    return () => {
      window.removeEventListener(walletChanged, reload);
    };
  }, [reload]);
  const data = resource.data;
  const receipt = data?.withdrawals.find((row) => row.id === selected);
  // R-007: one placeholder until the wallet answers, so the balance and
  // notices never push the actions and history down after first paint.
  if (!data && !resource.error)
    return <ListSkeleton label="Loading your wallet…" variant="cards" />;
  return (
    <div className="wallet-page">
      <ErrorNotice error={resource.error} />
      {/* R-015: no panel h2 repeating the page title. */}
      <section
        ref={heading}
        tabIndex={-1}
        className="account-panel wallet-overview"
        aria-label="Your earnings wallet"
      >
        {/* R-096: one line under each figure; the rules sit in "How pay works". */}
        <div
          className="wallet-balance-grid"
          data-figures={data ? 3 : undefined}
        >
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
            {data && <p className="wallet-figure-note">Ready to withdraw</p>}
          </div>
          {data && (
            <div>
              <p className="wallet-caption">Held for withdrawals</p>
              <strong className="wallet-secondary-figure">
                {usd(data.held_minor)}
              </strong>
              <p className="wallet-figure-note">
                Held until your withdrawal is sent
              </p>
            </div>
          )}
          {data && (
            <div>
              <p className="wallet-caption">Awaiting release</p>
              <strong className="wallet-secondary-figure">
                {usd(data.pending_earnings_minor)}
              </strong>
              <p className="wallet-figure-note">
                Agreed pay, added when staff release it
              </p>
            </div>
          )}
        </div>
        {data && (
          <Disclosure className="wallet-pay-rules" summary="How pay works">
            <p>
              Each assignment has a pay you agreed to. When the work is
              accepted, staff approve a separate release, and only then does
              that pay reach your available earnings.
            </p>
            <p>
              Asking for a withdrawal holds the amount straight away. Held money
              is not counted in your available earnings. If a withdrawal fails,
              the hold is released.
            </p>
          </Disclosure>
        )}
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
        <WorkspaceDialog
          money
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
              status={withdrawalStatus[row.state] ?? pillText(row.state)}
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
