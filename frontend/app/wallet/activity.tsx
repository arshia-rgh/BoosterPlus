import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useListRetry } from "../ui/list-retry";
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

const labels = new Map<string, string>(
  Object.entries({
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
    // Entries carried over from the pre-wallet transfers (backend
    // wallet_activity.go reads both kinds).
    legacy_refund: "Refund",
    legacy_seller_payout: "Account sale proceeds",
  }),
);
/** The entry kind in plain words, or nothing for a kind outside the map:
    never the page title "Wallet activity" (round 33). */
const kindLabel = (kind: string) => labels.get(kind);
const signedUSD = (value: string) =>
  (BigInt(value) > 0n ? "+" : "") + usd(value);
const safeSource = (href: string) =>
  href.startsWith("/") &&
  !href.startsWith("//") &&
  !/[\\\u0000-\u001f]/.test(href) &&
  /^\/(?:orders\/|sell\/|account\/wallet(?:\?|$)|booster\/(?:earnings\/|wallet(?:\?|$))|admin\/(?:orders\/|submissions\/|finance(?:[/?]|$)))/.test(
    href,
  );

/** `level` 2 when the entry sits straight under the page h1 (staff wallet
    activity, R-015); the D2 classes keep the h3/h4 look. */
export function WalletEntryReceipt({
  entry,
  receiptHref,
  level = 3,
}: {
  entry: WalletEntry;
  receiptHref?: string | undefined;
  level?: 2 | 3;
}) {
  const Title = level === 2 ? "h2" : "h3";
  const Sources = level === 2 ? "h3" : "h4";
  return (
    <article className="wallet-record wallet-entry">
      <div className="wallet-entry-heading">
        <div>
          {kindLabel(entry.kind) && (
            <p className="eyebrow">{kindLabel(entry.kind)}</p>
          )}
          <Title className={level === 2 ? "section-heading" : undefined}>
            {safeSource(entry.source.href) ? (
              <Link to={entry.source.href}>{entry.source.title}</Link>
            ) : (
              entry.source.title || "Historical wallet activity"
            )}
          </Title>
          <p>{entry.description}</p>
          <time dateTime={entry.created_at}>
            <LocalTime value={entry.created_at} />
          </time>
        </div>
        {/* AA2 (D1): amounts take the money style; labels stay neutral. */}
        <dl className="wallet-entry-amounts">
          {entry.cash_delta !== "0" && (
            <div>
              <dt>Cash</dt>
              <dd className="money">{signedUSD(entry.cash_delta)}</dd>
            </div>
          )}
          {entry.promo_delta !== "0" && (
            <div>
              <dt>Spending credit</dt>
              <dd className="money">{signedUSD(entry.promo_delta)}</dd>
            </div>
          )}
          {entry.held_delta !== "0" && (
            <div>
              <dt>Withdrawal hold</dt>
              <dd className="money">{signedUSD(entry.held_delta)}</dd>
            </div>
          )}
        </dl>
      </div>
      {entry.sources && entry.sources.length > 0 && (
        // A group inside the entry, not a landmark: every entry with sources
        // had one, all named alike (axe landmark-unique, as D13).
        <div>
          <Sources className={level === 2 ? "subsection-heading" : undefined}>
            Original spending credit sources
          </Sources>
          <p>
            These amounts are included in the spending credit change above. Each
            keeps its original restrictions.
          </p>
          <ul>
            {entry.sources.map((source) => (
              <li key={source.grant_id}>
                <strong className="money">
                  {signedUSD(source.amount_minor)}
                </strong>{" "}
                · For {source.categories.map(creditCategoryLabel).join(", ")}
                {source.customer_message && <p>{source.customer_message}</p>}
                {safeSource(source.href) && (
                  <Link to={source.href}>View this credit grant</Link>
                )}
              </li>
            ))}
          </ul>
        </div>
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
              <dd className="money">{usd(entry.balance_after.cash_minor)}</dd>
            </div>
            <div>
              <dt>Spending credit after this activity</dt>
              <dd className="money">{usd(entry.balance_after.promo_minor)}</dd>
            </div>
            <div>
              <dt>Held after this activity</dt>
              <dd className="money">{usd(entry.balance_after.held_minor)}</dd>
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
      money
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
  // Y4: after a keyboard retry, focus the first restored entry or the empty line.
  const { region, retry } = useListRetry<HTMLDivElement>(
    endpoint + "?after=" + after,
    resource,
  );
  useRefreshOnReturn(reload);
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
        bodyRef={region}
      >
        <ErrorNotice error={resource.error} />
        {/* R-013: no standing Refresh; a retry only after a failed read, and
            the history re-reads when the visitor returns. */}
        {!!resource.error && (
          <div className="account-panel-heading" data-list-retry>
            <Action
              variant="secondary"
              disabled={resource.loading}
              onClick={retry}
            >
              Refresh activity
            </Action>
          </div>
        )}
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
                      {kindLabel(entry.kind) && <>{kindLabel(entry.kind)} · </>}
                      <LocalTime value={entry.created_at} />
                    </>
                  }
                  status={
                    <span className="wallet-row-amounts">
                      {entry.cash_delta !== "0" && (
                        <span>
                          <span className="money">
                            {signedUSD(entry.cash_delta)}
                          </span>{" "}
                          cash
                        </span>
                      )}
                      {entry.promo_delta !== "0" && (
                        <span>
                          <span className="money">
                            {signedUSD(entry.promo_delta)}
                          </span>{" "}
                          spending credit
                        </span>
                      )}
                      {entry.held_delta !== "0" && (
                        <span>
                          <span className="money">
                            {signedUSD(entry.held_delta)}
                          </span>{" "}
                          withdrawal hold
                        </span>
                      )}
                    </span>
                  }
                  href={walletReceiptHref(params, "entry", entry.id)}
                  action="View receipt"
                />
              ))
            ) : (
              <p data-list-result tabIndex={-1}>
                No wallet activity in this page.
              </p>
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
