import {
  activityKindLabel,
  walletDescription,
  walletSourceTitle,
} from "./labels";
import { Trans } from "react-i18next";
import { localeDirection, type Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useListRetry } from "../ui/list-retry";
import { Disclosure } from "../ui/primitives/disclosure";
import "./wallet.css";
import { LocalTime } from "../ui/local-time";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { RegionError } from "../ui/feedback";
import { LedgerCard, LedgerTable } from "./ledger";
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

// A gain takes the formatter's own minus position, so both signs sit the same way in every script.
// Right to left, the signed figure is isolated left-to-right inside the plain amount, so it keeps
// the code-first order every other amount on the page has (DESIGN §2.4).
export const signedUSD = (value: string, locale: Locale = "en") => {
  const negative = BigInt(value) < 0n;
  if (localeDirection(locale) === "rtl" && value !== "0")
    return usd(negative ? value.slice(1) : value, locale).replace(
      // Latin, Arabic-Indic or Persian digits: the engine picks the locale's numbering.
      /[\d\u0660-\u0669\u06f0-\u06f9][\d\u0660-\u0669\u06f0-\u06f9.,\u00a0\u202f\u066b\u066c]*/,
      (run) => {
        const figure = run.trimEnd();
        return (
          "\u2066" +
          (negative ? "-" : "+") +
          figure +
          "\u2069" +
          run.slice(figure.length)
        );
      },
    );
  return BigInt(value) > 0n
    ? usd("-" + value, locale).replace(/[-\u2212]/, "+")
    : usd(value, locale);
};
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
  table,
  action,
}: {
  endpoint?: string;
  /** The Wallet and ProWallet boards' table (card #569); staff keep the list. */
  table?: "customer" | "booster";
  /** A control at the end of the table card's head. */
  action?: ReactNode;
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
    setParams((next) => {
      if (value) next.set("activity_after", value);
      else next.delete("activity_after");
      return next;
    });
  }
  const dialog = uuid.test(selected) &&
    !["topup", "withdraw"].includes(params.get("action") ?? "") && (
      <SelectedEntry
        key={selected}
        endpoint={endpoint}
        id={selected}
        fallbackFocus={table ? region : summary}
        onClose={() => {
          setParams((next) => {
            next.delete("entry");
            return next;
          });
        }}
      />
    );
  if (table) {
    const customer = table === "customer";
    const columns = {
      change:
        table === "customer"
          ? t("canvas.columnChange", { defaultValue: "Change" })
          : t("canvas.columnActivity", { defaultValue: "Activity" }),
      reference: t("canvas.columnReference", { defaultValue: "Reference" }),
      amount: t("canvas.columnAmount", { defaultValue: "Amount" }),
      after: t("canvas.columnBalanceAfter", { defaultValue: "Balance after" }),
      date: t("canvas.columnDate", { defaultValue: "Date" }),
    };
    const title =
      table === "customer"
        ? t("activity.recentBalanceActivity", {
            defaultValue: "Recent balance activity",
          })
        : t("canvas.walletActivity", { defaultValue: "Wallet activity" });
    return (
      <>
        {dialog}
        <LedgerCard title={title} action={action} bodyRef={region}>
          {!!resource.error && (
            <RegionError
              error={resource.error}
              message={t("canvas.activityFailed", {
                defaultValue: "Your wallet activity couldn’t load.",
              })}
              retry={retry}
              busy={resource.loading}
            />
          )}
          {resource.loading && !resource.data && (
            <p role="status" className="wl-muted">
              {t("activity.loadingWalletActivity", {
                defaultValue: "Loading wallet activity…",
              })}
            </p>
          )}
          {resource.data && !resource.error && (
            <>
              {resource.data.entries.length ? (
                <LedgerTable label={title}>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        data-primary
                        data-w={customer ? "40" : "30"}
                      >
                        {columns.change}
                      </th>
                      <th scope="col" data-w={customer ? "20" : "26"}>
                        {columns.reference}
                      </th>
                      <th
                        scope="col"
                        data-numeric
                        data-w={customer ? "20" : "22"}
                      >
                        {columns.amount}
                      </th>
                      <th
                        scope="col"
                        data-numeric={customer || undefined}
                        data-w={customer ? "20" : "22"}
                      >
                        {table === "customer" ? columns.after : columns.date}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.entries.map((entry) => {
                      const name =
                        walletSourceTitle(entry.source, t) ||
                        t("activity.historicalWalletActivity", {
                          defaultValue: "Historical wallet activity",
                        });
                      const kind = activityKindLabel(entry.kind, t);
                      // Cash leads; credit can't be withdrawn, so it stays named apart.
                      const credit = entry.promo_delta !== "0";
                      const cashFirst = entry.cash_delta !== "0" || !credit;
                      const after = entry.balance_after;
                      // A top-up's or withdrawal's source title only names its kind again.
                      const generic = ["topup", "withdrawal"].includes(
                        entry.source.kind,
                      );
                      // A booster row's title is its kind; the source line drops what that already says,
                      // in the page's language and in the server's English.
                      const said = [kind, activityKindLabel(entry.kind)]
                        .filter(Boolean)
                        .map((label) => label?.toLocaleLowerCase(locale) ?? "");
                      const detail =
                        kind && !generic
                          ? name.split(" · ").filter((part) => {
                              const word = part.toLocaleLowerCase(locale);
                              return !said.some((label) =>
                                label.includes(word),
                              );
                            })
                          : [];
                      return (
                        <tr key={entry.id}>
                          <td data-primary>
                            <span className="wl-cell">
                              <Link
                                data-list-result
                                className="data-table-row-link"
                                to={walletReceiptHref(
                                  params,
                                  "entry",
                                  entry.id,
                                )}
                                aria-haspopup="dialog"
                              >
                                {!customer && kind ? kind : name}
                              </Link>
                              {/* The kind is named once: not again when the title already says it. */}
                              {customer ? (
                                <span className="wl-subtle">
                                  {kind && kind !== name && !generic && (
                                    <>{kind} · </>
                                  )}
                                  <LocalTime value={entry.created_at} />
                                </span>
                              ) : (
                                detail.length > 0 && (
                                  <span className="wl-subtle">
                                    {/* Each part keeps its words together, so "Order 0d…" never splits. */}
                                    {detail.map((part, index) => (
                                      <Fragment key={index}>
                                        {/* The separator travels with the part after it, so no line ends on "·". */}
                                        {index > 0 && " "}
                                        <span className="wl-nowrap">
                                          {index > 0 && "· "}
                                          {part}
                                        </span>
                                      </Fragment>
                                    ))}
                                  </span>
                                )
                              )}
                            </span>
                          </td>
                          <td data-label={columns.reference}>
                            <span className="wl-mono">
                              {entry.id.slice(0, 8)}
                            </span>
                          </td>
                          <td data-label={columns.amount} data-numeric>
                            <span className="wl-cell">
                              {cashFirst && (
                                <span className="money">
                                  {signedUSD(entry.cash_delta, locale)}
                                </span>
                              )}
                              {credit && (
                                <span
                                  className={
                                    cashFirst ? "wl-subtle" : undefined
                                  }
                                >
                                  {/* Label first, as in Balance after, so the pair reads the same in both columns. */}
                                  <Trans
                                    i18n={i18n}
                                    t={t}
                                    i18nKey="canvas.creditAfter"
                                    defaults="Spending credit <money>{{value}}</money>"
                                    values={{
                                      value: signedUSD(
                                        entry.promo_delta,
                                        locale,
                                      ),
                                    }}
                                    components={{
                                      money: <span className="money" />,
                                    }}
                                  />
                                </span>
                              )}
                              {entry.held_delta !== "0" && (
                                <span className="wl-subtle">
                                  <Trans
                                    i18n={i18n}
                                    t={t}
                                    i18nKey="canvas.holdAfter"
                                    defaults="Withdrawal hold <money>{{value}}</money>"
                                    values={{
                                      value: signedUSD(
                                        entry.held_delta,
                                        locale,
                                      ),
                                    }}
                                    components={{
                                      money: <span className="money" />,
                                    }}
                                  />
                                </span>
                              )}
                            </span>
                          </td>
                          {table === "customer" ? (
                            <td data-label={columns.after} data-numeric>
                              {after ? (
                                <span className="wl-cell">
                                  <span className="money">
                                    {usd(after.cash_minor, locale)}
                                  </span>
                                  {after.promo_minor !== "0" && (
                                    <span className="wl-subtle">
                                      <Trans
                                        i18n={i18n}
                                        t={t}
                                        i18nKey="canvas.creditAfter"
                                        defaults="Spending credit <money>{{value}}</money>"
                                        values={{
                                          value: usd(after.promo_minor, locale),
                                        }}
                                        components={{
                                          money: <span className="money" />,
                                        }}
                                      />
                                    </span>
                                  )}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                          ) : (
                            <td data-label={columns.date}>
                              <LocalTime value={entry.created_at} />
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </LedgerTable>
              ) : (
                <p data-list-result tabIndex={-1} className="wl-muted">
                  {after
                    ? t("activity.noWalletActivityInThisPage", {
                        defaultValue: "No wallet activity in this page.",
                      })
                    : t("canvas.noActivity", {
                        defaultValue: "No wallet activity yet.",
                      })}
                </p>
              )}
              {(after || resource.data.next) && (
                <nav
                  className="wl-pager"
                  aria-label={t("activity.walletActivityPages", {
                    defaultValue: "Wallet activity pages",
                  })}
                >
                  {after && (
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                      onClick={() => {
                        page("");
                      }}
                    >
                      {t("activity.newestActivity", {
                        defaultValue: "Newest activity",
                      })}
                    </button>
                  )}
                  {resource.data.next && (
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                      onClick={() => {
                        page(resource.data?.next ?? "");
                      }}
                    >
                      {t("activity.olderActivity", {
                        defaultValue: "Older activity",
                      })}
                    </button>
                  )}
                </nav>
              )}
            </>
          )}
        </LedgerCard>
      </>
    );
  }
  return (
    <>
      {dialog}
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
