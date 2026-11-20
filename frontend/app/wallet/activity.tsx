import type { Locale } from "../i18n/locale";
import {
  activityKindLabel,
  walletDescription,
  walletSourceTitle,
} from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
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

const signedUSD = (value: string, locale: Locale = "en") =>
  (BigInt(value) > 0n ? "+" : "") + usd(value, locale);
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
  const { t, locale, i18n } = useI18n("wallet");
  return (
    <article className="wallet-record wallet-entry">
      <div className="wallet-entry-heading">
        <div>
          <p className="eyebrow">{activityKindLabel(entry.kind, t)}</p>
          <h3>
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
          </h3>
          <p>{walletDescription(entry.description, t)}</p>
          <time dateTime={entry.created_at}>
            <LocalTime value={entry.created_at} />
          </time>
        </div>
        <dl className="wallet-entry-amounts">
          {entry.cash_delta !== "0" && (
            <div>
              <dt>{t("activity.cash", { defaultValue: "Cash" })}</dt>
              <dd>{signedUSD(entry.cash_delta, locale)}</dd>
            </div>
          )}
          {entry.promo_delta !== "0" && (
            <div>
              <dt>
                {t("activity.spendingCredit", {
                  defaultValue: "Spending credit",
                })}
              </dt>
              <dd>{signedUSD(entry.promo_delta, locale)}</dd>
            </div>
          )}
          {entry.held_delta !== "0" && (
            <div>
              <dt>
                {t("activity.withdrawalHold", {
                  defaultValue: "Withdrawal hold",
                })}
              </dt>
              <dd>{signedUSD(entry.held_delta, locale)}</dd>
            </div>
          )}
        </dl>
      </div>
      {entry.sources && entry.sources.length > 0 && (
        <section
          aria-label={t("activity.originalSpendingCreditSources", {
            defaultValue: "Original spending credit sources",
          })}
        >
          <h4>
            {t("activity.originalSpendingCreditSources", {
              defaultValue: "Original spending credit sources",
            })}
          </h4>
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
                      <strong>{signedUSD(source.amount_minor, locale)}</strong>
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
        </section>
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
              <dd>{usd(entry.balance_after.cash_minor, locale)}</dd>
            </div>
            <div>
              <dt>
                {t("activity.spendingCreditAfterThisActivity", {
                  defaultValue: "Spending credit after this activity",
                })}
              </dt>
              <dd>{usd(entry.balance_after.promo_minor, locale)}</dd>
            </div>
            <div>
              <dt>
                {t("activity.heldAfterThisActivity", {
                  defaultValue: "Held after this activity",
                })}
              </dt>
              <dd>{usd(entry.balance_after.held_minor, locale)}</dd>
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
        <Action onClick={resource.reload}>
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
  const { t, locale } = useI18n("wallet");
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
        title={t("activity.recentBalanceActivity", {
          defaultValue: "Recent balance activity",
        })}
        count={resource.data?.entries.length}
        description={t("activity.purchasesRefundsAndWalletChanges", {
          defaultValue: "Purchases, refunds and wallet changes",
        })}
        triggerRef={summary}
      >
        <div className="account-panel-heading">
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            {t("activity.refreshActivity", {
              defaultValue: "Refresh activity",
            })}
          </Action>
        </div>
        <ErrorNotice error={resource.error} />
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
                      {activityKindLabel(entry.kind, t)} ·{" "}
                      <LocalTime value={entry.created_at} />
                    </>
                  }
                  status={
                    <span className="wallet-row-amounts">
                      {entry.cash_delta !== "0" && (
                        <span>
                          {t("activity.cash2", {
                            defaultValue: "{{value}} cash",
                            value: signedUSD(entry.cash_delta, locale),
                          })}
                        </span>
                      )}
                      {entry.promo_delta !== "0" && (
                        <span>
                          {t("activity.spendingCredit2", {
                            defaultValue: "{{value}} spending credit",
                            value: signedUSD(entry.promo_delta, locale),
                          })}
                        </span>
                      )}
                      {entry.held_delta !== "0" && (
                        <span>
                          {t("activity.withdrawalHold2", {
                            defaultValue: "{{value}} withdrawal hold",
                            value: signedUSD(entry.held_delta, locale),
                          })}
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
              <p>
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
