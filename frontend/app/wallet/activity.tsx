import type { Locale } from "../i18n/locale";
import {
  activityKindLabel,
  walletDescription,
  walletSourceTitle,
} from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useListRetry } from "../ui/list-retry";
import { Disclosure } from "../ui/primitives/disclosure";
import "./wallet.css";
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

const signedUSD = (value: string, locale: Locale = "en") =>
  (BigInt(value) > 0n ? "+" : "") + usd(value, locale);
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
  const { t, locale, i18n } = useI18n("wallet");
  const Title = level === 2 ? "h2" : "h3";
  const Sources = level === 2 ? "h3" : "h4";
  const kind = activityKindLabel(entry.kind, t);
  return (
    <article className="wallet-record wallet-entry">
      <div className="wallet-entry-heading">
        <div>
          {kind && <p className="eyebrow">{kind}</p>}
          <Title className={level === 2 ? "section-heading" : undefined}>
            {safeSource(entry.source.href) ? (
              <Link to={entry.source.href}>
                {walletSourceTitle(entry.source, t)}
              </Link>
            ) : (
              walletSourceTitle(entry.source, t) ||
              t("activity.historicalWalletActivity", {
                defaultValue: "Historical wallet activity",
              })
            )}
          </Title>
          <p>{walletDescription(entry.description, t)}</p>
          <time dateTime={entry.created_at}>
            <LocalTime value={entry.created_at} />
          </time>
        </div>
        {/* AA2 (D1): amounts take the money style; labels stay neutral. */}
        <dl className="wallet-entry-amounts">
          {entry.cash_delta !== "0" && (
            <div>
              <dt>{t("activity.cash", { defaultValue: "Cash" })}</dt>
              <dd className="money">{signedUSD(entry.cash_delta, locale)}</dd>
            </div>
          )}
          {entry.promo_delta !== "0" && (
            <div>
              <dt>
                {t("activity.spendingCredit", {
                  defaultValue: "Spending credit",
                })}
              </dt>
              <dd className="money">{signedUSD(entry.promo_delta, locale)}</dd>
            </div>
          )}
          {entry.held_delta !== "0" && (
            <div>
              <dt>
                {t("activity.withdrawalHold", {
                  defaultValue: "Withdrawal hold",
                })}
              </dt>
              <dd className="money">{signedUSD(entry.held_delta, locale)}</dd>
            </div>
          )}
        </dl>
      </div>
      {entry.sources && entry.sources.length > 0 && (
        // A group inside the entry, not a landmark: every entry with sources
        // had one, all named alike (axe landmark-unique, as D13).
        <div>
          <Sources className={level === 2 ? "subsection-heading" : undefined}>
            {t("activity.originalSpendingCreditSources", {
              defaultValue: "Original spending credit sources",
            })}
          </Sources>
          <p>
            {t("activity.theseAmountsAreIncludedInTheSpending", {
              defaultValue:
                "These amounts are included in the spending credit change above. Each keeps its original restrictions.",
            })}
          </p>
          <ul>
            {entry.sources.map((source) => (
              <li key={source.grant_id}>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="activity.forCategories"
                  defaults="<amount/> · For {{categories}}"
                  components={{
                    amount: (
                      <strong className="money">
                        {signedUSD(source.amount_minor, locale)}
                      </strong>
                    ),
                  }}
                  values={{
                    categories: source.categories
                      .map((category) => creditCategoryLabel(category, t))
                      .join(", "),
                  }}
                />
                {source.customer_message && <p>{source.customer_message}</p>}
                {safeSource(source.href) && (
                  <Link to={source.href}>
                    {t("activity.viewThisCreditGrant", {
                      defaultValue: "View this credit grant",
                    })}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {receiptHref && (
        <Link
          to={receiptHref}
          aria-label={t("activity.viewFullReceiptFor", {
            defaultValue: "View full receipt for {{value}}",
            value:
              walletSourceTitle(entry.source, t) ||
              t("activity.walletActivity", { defaultValue: "wallet activity" }),
          })}
        >
          {t("activity.viewFullReceipt", { defaultValue: "View full receipt" })}
        </Link>
      )}
      <Disclosure
        summary={t("activity.balanceAndReference", {
          defaultValue: "Balance and reference",
        })}
      >
        {entry.balance_after ? (
          <dl className="wallet-facts">
            <div>
              <dt>
                {t("activity.cashAfterThisActivity", {
                  defaultValue: "Cash after this activity",
                })}
              </dt>
              <dd className="money">
                {usd(entry.balance_after.cash_minor, locale)}
              </dd>
            </div>
            <div>
              <dt>
                {t("activity.spendingCreditAfterThisActivity", {
                  defaultValue: "Spending credit after this activity",
                })}
              </dt>
              <dd className="money">
                {usd(entry.balance_after.promo_minor, locale)}
              </dd>
            </div>
            <div>
              <dt>
                {t("activity.heldAfterThisActivity", {
                  defaultValue: "Held after this activity",
                })}
              </dt>
              <dd className="money">
                {usd(entry.balance_after.held_minor, locale)}
              </dd>
            </div>
          </dl>
        ) : (
          <p>
            {t("activity.theBalanceAfterThisOlderEntryWas", {
              defaultValue:
                "The balance after this older entry was not recorded.",
            })}
          </p>
        )}
        {entry.source.id && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="activity.sourceReference"
              defaults="Source reference: <code/>"
              values={{}}
              components={{ code: <code dir="ltr">{entry.source.id}</code> }}
            />
          </p>
        )}
        <small>
          {t("activity.walletReference", {
            defaultValue: "Wallet reference: {{id}}",
            id: entry.id,
          })}
        </small>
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
  const { t } = useI18n("wallet");
  const resource = useResource(`${endpoint}/${id}`, walletEntrySchema);
  return (
    <WorkspaceDialog
      money
      open
      title={t("activity.walletReceipt", { defaultValue: "Wallet receipt" })}
      onClose={onClose}
      fallbackFocus={fallbackFocus}
    >
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("activity.loadingThisWalletReceipt", {
            defaultValue: "Loading this wallet receipt…",
          })}
        </p>
      )}
      {resource.data && !resource.error && (
        <WalletEntryReceipt entry={resource.data} />
      )}
      {!!resource.error && (
        <Action variant="primary" onClick={resource.reload}>
          {t("activity.checkThisReceiptAgain", {
            defaultValue: "Check this receipt again",
          })}
        </Action>
      )}
    </WorkspaceDialog>
  );
}

export default function WalletActivity({
  endpoint = "/wallet/activity",
}: {
  endpoint?: string;
}) {
  const { t, locale, i18n } = useI18n("wallet");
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
        title={t("activity.recentBalanceActivity", {
          defaultValue: "Recent balance activity",
        })}
        count={resource.data?.entries.length}
        description={t("activity.purchasesRefundsAndWalletChanges", {
          defaultValue: "Purchases, refunds and wallet changes",
        })}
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
              {t("activity.refreshActivity", {
                defaultValue: "Refresh activity",
              })}
            </Action>
          </div>
        )}
        {resource.loading && (
          <p role="status">
            {t("activity.loadingWalletActivity", {
              defaultValue: "Loading wallet activity…",
            })}
          </p>
        )}
        {resource.data && !resource.error && (
          <>
            {resource.data.entries.length ? (
              resource.data.entries.map((entry) => (
                <WalletRecordLink
                  key={entry.id}
                  title={
                    walletSourceTitle(entry.source, t) ||
                    t("activity.historicalWalletActivity", {
                      defaultValue: "Historical wallet activity",
                    })
                  }
                  description={
                    <>
                      {activityKindLabel(entry.kind, t) && (
                        <>{activityKindLabel(entry.kind, t)} · </>
                      )}
                      <LocalTime value={entry.created_at} />
                    </>
                  }
                  status={
                    <span className="wallet-row-amounts">
                      {entry.cash_delta !== "0" && (
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="activity.cash2"
                            defaults="<money>{{value}}</money> cash"
                            values={{
                              value: signedUSD(entry.cash_delta, locale),
                            }}
                            components={{ money: <span className="money" /> }}
                          />
                        </span>
                      )}
                      {entry.promo_delta !== "0" && (
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="activity.spendingCredit2"
                            defaults="<money>{{value}}</money> spending credit"
                            values={{
                              value: signedUSD(entry.promo_delta, locale),
                            }}
                            components={{ money: <span className="money" /> }}
                          />
                        </span>
                      )}
                      {entry.held_delta !== "0" && (
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="activity.withdrawalHold2"
                            defaults="<money>{{value}}</money> withdrawal hold"
                            values={{
                              value: signedUSD(entry.held_delta, locale),
                            }}
                            components={{ money: <span className="money" /> }}
                          />
                        </span>
                      )}
                    </span>
                  }
                  href={walletReceiptHref(params, "entry", entry.id)}
                  action={t("activity.viewReceipt", {
                    defaultValue: "View receipt",
                  })}
                />
              ))
            ) : (
              <p data-list-result tabIndex={-1}>
                {t("activity.noWalletActivityInThisPage", {
                  defaultValue: "No wallet activity in this page.",
                })}
              </p>
            )}
            <nav
              className="catalog-actions"
              aria-label={t("activity.walletActivityPages", {
                defaultValue: "Wallet activity pages",
              })}
            >
              {after && (
                <Action
                  onClick={() => {
                    page("");
                  }}
                >
                  {t("activity.newestActivity", {
                    defaultValue: "Newest activity",
                  })}
                </Action>
              )}
              {resource.data.next && (
                <Action
                  onClick={() => {
                    page(resource.data?.next ?? "");
                  }}
                >
                  {t("activity.olderActivity", {
                    defaultValue: "Older activity",
                  })}
                </Action>
              )}
            </nav>
          </>
        )}
      </WalletHistory>
    </>
  );
}
