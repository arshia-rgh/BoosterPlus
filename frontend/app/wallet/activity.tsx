import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { useEffect, useRef } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import {
  usd,
  walletActivitySchema,
  walletEntrySchema,
  walletChanged,
  uuid,
  creditCategoryLabel,
  type WalletEntry,
} from "./model";

const labels: Record<string, string> = {
  purchase: "Purchase",
  refund: "Refund",
  topup: "Wallet top-up",
  seller_proceeds: "Account sale proceeds",
  booster_earnings: "Boost earnings",
  grant: "Spending credit",
  withdrawal_hold: "Withdrawal requested",
  withdrawal_capture: "Withdrawal sent",
  withdrawal_completed: "Withdrawal sent",
  withdrawal_release: "Withdrawal hold released",
};
const signedUSD = (value: string) =>
  (BigInt(value) > 0n ? "+" : "") + usd(value);
const safeSource = (href: string) =>
  href.startsWith("/") &&
  !href.startsWith("//") &&
  !/[\\\u0000-\u001f]/.test(href) &&
  /^\/(?:orders\/|sell\/|account\/wallet(?:\?|$)|booster\/(?:earnings\/|wallet(?:\?|$))|admin\/(?:orders\/|submissions\/|finance(?:[/?]|$)))/.test(
    href,
  );

export function WalletEntryReceipt({
  entry,
  receiptHref,
}: {
  entry: WalletEntry;
  receiptHref?: string | undefined;
}) {
  return (
    <article className="wallet-record wallet-entry">
      <div className="wallet-entry-heading">
        <div>
          <p className="eyebrow">{labels[entry.kind] ?? "Wallet activity"}</p>
          <h3>
            {safeSource(entry.source.href) ? (
              <Link to={entry.source.href}>{entry.source.title}</Link>
            ) : (
              entry.source.title || "Historical wallet activity"
            )}
          </h3>
          <p>{entry.description}</p>
          <time dateTime={entry.created_at}>
            <LocalTime value={entry.created_at} />
          </time>
        </div>
        <dl className="wallet-entry-amounts">
          {entry.cash_delta !== "0" && (
            <div>
              <dt>Cash</dt>
              <dd>{signedUSD(entry.cash_delta)}</dd>
            </div>
          )}
          {entry.promo_delta !== "0" && (
            <div>
              <dt>Spending credit</dt>
              <dd>{signedUSD(entry.promo_delta)}</dd>
            </div>
          )}
          {entry.held_delta !== "0" && (
            <div>
              <dt>Withdrawal hold</dt>
              <dd>{signedUSD(entry.held_delta)}</dd>
            </div>
          )}
        </dl>
      </div>
      {entry.sources && entry.sources.length > 0 && (
        <section aria-label="Original spending credit sources">
          <h4>Original spending credit sources</h4>
          <p>
            These amounts are included in the spending credit change above. Each
            keeps its original restrictions.
          </p>
          <ul>
            {entry.sources.map((source) => (
              <li key={source.grant_id}>
                <strong>{signedUSD(source.amount_minor)}</strong> · For{" "}
                {source.categories.map(creditCategoryLabel).join(", ")}
                {source.customer_message && <p>{source.customer_message}</p>}
                {safeSource(source.href) && (
                  <Link to={source.href}>View this credit grant</Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {receiptHref && (
        <Link
          to={receiptHref}
          aria-label={`View full receipt for ${entry.source.title || "wallet activity"}`}
        >
          View full receipt
        </Link>
      )}
      <Disclosure summary="Balance and reference">
        {entry.balance_after ? (
          <dl className="wallet-facts">
            <div>
              <dt>Cash after this activity</dt>
              <dd>{usd(entry.balance_after.cash_minor)}</dd>
            </div>
            <div>
              <dt>Spending credit after this activity</dt>
              <dd>{usd(entry.balance_after.promo_minor)}</dd>
            </div>
            <div>
              <dt>Held after this activity</dt>
              <dd>{usd(entry.balance_after.held_minor)}</dd>
            </div>
          </dl>
        ) : (
          <p>The balance after this older entry was not recorded.</p>
        )}
        {entry.source.id && (
          <p>
            Source reference: <code>{entry.source.id}</code>
          </p>
        )}
        <small>Wallet reference: {entry.id}</small>
      </Disclosure>
    </article>
  );
}

function SelectedEntry({
  endpoint,
  id,
  onClose,
  fallbackFocus,
}: {
  endpoint: string;
  id: string;
  onClose: () => void;
  fallbackFocus: React.RefObject<HTMLElement | null>;
}) {
  const resource = useResource(`${endpoint}/${id}`, walletEntrySchema);
  return (
    <WorkspaceDialog
      open
      title="Wallet receipt"
      onClose={onClose}
      fallbackFocus={fallbackFocus}
    >
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading this wallet receipt…</p>}
      {resource.data && !resource.error && (
        <WalletEntryReceipt entry={resource.data} />
      )}
      {!!resource.error && (
        <Action onClick={resource.reload}>Check this receipt again</Action>
      )}
    </WorkspaceDialog>
  );
}

export default function WalletActivity({
  endpoint = "/wallet/activity",
}: {
  endpoint?: string;
}) {
  const [params, setParams] = useSearchParams();
  const after = params.get("activity_after") ?? "";
  const selected = params.get("entry") ?? "";
  const summary = useRef<HTMLButtonElement>(null);
  const resource = useResource(
    endpoint +
      (endpoint.includes("?") ? "&" : "?") +
      "after=" +
      encodeURIComponent(after),
    walletActivitySchema,
  );
  const { reload } = resource;
  useEffect(() => {
    window.addEventListener(walletChanged, reload);
    return () => {
      window.removeEventListener(walletChanged, reload);
    };
  }, [reload]);
  function page(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("activity_after", value);
    else next.delete("activity_after");
    setParams(next);
  }
  return (
    <>
      {uuid.test(selected) &&
        !["topup", "withdraw"].includes(params.get("action") ?? "") && (
          <SelectedEntry
            key={selected}
            endpoint={endpoint}
            id={selected}
            fallbackFocus={summary}
            onClose={() => {
              const next = new URLSearchParams(params);
              next.delete("entry");
              setParams(next);
            }}
          />
        )}
      <WalletHistory
        title="Recent balance activity"
        count={resource.data?.entries.length}
        description="Purchases, refunds and wallet changes"
        triggerRef={summary}
      >
        <div className="account-panel-heading">
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            Refresh activity
          </Action>
        </div>
        <ErrorNotice error={resource.error} />
        {resource.loading && <p role="status">Loading wallet activity…</p>}
        {resource.data && !resource.error && (
          <>
            {resource.data.entries.length ? (
              resource.data.entries.map((entry) => (
                <WalletRecordLink
                  key={entry.id}
                  title={entry.source.title || "Historical wallet activity"}
                  description={
                    <>
                      {labels[entry.kind] ?? "Wallet activity"} ·{" "}
                      <LocalTime value={entry.created_at} />
                    </>
                  }
                  status={
                    <span className="wallet-row-amounts">
                      {entry.cash_delta !== "0" && (
                        <span>{signedUSD(entry.cash_delta)} cash</span>
                      )}
                      {entry.promo_delta !== "0" && (
                        <span>
                          {signedUSD(entry.promo_delta)} spending credit
                        </span>
                      )}
                      {entry.held_delta !== "0" && (
                        <span>
                          {signedUSD(entry.held_delta)} withdrawal hold
                        </span>
                      )}
                    </span>
                  }
                  href={walletReceiptHref(params, "entry", entry.id)}
                  action="View receipt"
                />
              ))
            ) : (
              <p>No wallet activity in this page.</p>
            )}
            <nav className="catalog-actions" aria-label="Wallet activity pages">
              {after && (
                <Action
                  onClick={() => {
                    page("");
                  }}
                >
                  Newest activity
                </Action>
              )}
              {resource.data.next && (
                <Action
                  onClick={() => {
                    page(resource.data?.next ?? "");
                  }}
                >
                  Older activity
                </Action>
              )}
            </nav>
          </>
        )}
      </WalletHistory>
    </>
  );
}
