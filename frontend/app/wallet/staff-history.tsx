import { depositLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import {
  topupSchema,
  usd,
  walletEntrySchema,
  walletPersonSchema,
} from "./model";
import { WalletEntryReceipt } from "./activity";
import { ListFilters } from "../ui/list-filters";
import { joinSeparators, separator } from "../ui/separators";
import { SegmentedControl } from "../ui/primitives/segmented-control";

const depositsSchema = z.object({
  topups: z.array(
    topupSchema
      .omit({ checkout_url: true })
      .extend({ user_id: z.string(), person: walletPersonSchema }),
  ),
  next: z.string(),
});
export const staffActivitySchema = z.object({
  entries: z.array(
    walletEntrySchema.extend({
      person: walletPersonSchema,
      actor_id: z.string().default(""),
      reason: z.string().default(""),
    }),
  ),
  next: z.string(),
});
const statusLabels: Record<string, string> = {
  new: "Preparing invoice",
  creating: "Preparing invoice",
  awaiting_payment: "Awaiting payment",
  confirming: "Verifying payment",
  settled: "Credited",
  review: "Finance review",
  uncertain: "Needs investigation",
  terms_review: "Terms review",
  failed: "Failed",
  expired: "Expired",
};
export function PersonLink({
  person,
}: {
  person: z.infer<typeof walletPersonSchema>;
}) {
  const { t } = useI18n("wallet");
  return (
    <Link to={`/admin/finance/wallets/${person.id}`}>
      {person.display_name || person.email || person.id} ·{" "}
      {person.portal === "booster"
        ? t("staffHistory.booster", { defaultValue: "Booster" })
        : t("staffHistory.customer", { defaultValue: "Customer" })}
    </Link>
  );
}
export function Deposits() {
  const [params] = useSearchParams();
  return <DepositsView key={params.toString()} />;
}
function DepositsView() {
  const { t, locale, i18n } = useI18n("wallet");
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({
    state: params.get("state") ?? "",
    user_id: params.get("user_id") ?? "",
    after: params.get("after") ?? "",
    topup: params.get("topup") ?? "",
  });
  const resource = useResource(
    "/admin/finance/deposits?" + query.toString(),
    depositsSchema,
  );
  return (
    <section className="catalog-section wallet-admin">
      <h2>
        {t("staffHistory.walletDeposits", { defaultValue: "Wallet deposits" })}
      </h2>
      <p>
        {t("staffHistory.allWalletTopUpRequestsIncludingWaitingCredited", {
          defaultValue:
            "All wallet top-up requests, including waiting, credited and review states. A requested deposit is not available wallet cash until confirmed.",
        })}
      </p>
      {params.get("topup") && (
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="staffHistory.showingTheSelectedDeposit"
            defaults="Showing the selected deposit. <link/>"
            values={{}}
            components={{
              link: (
                <Link to={financeViewPath("deposits")}>
                  {t("staffHistory.viewAllDeposits", {
                    defaultValue: "View all deposits",
                  })}
                </Link>
              ),
            }}
          />
        </p>
      )}
      {/* ListFilters (§6.9): customer ID search, status filter, chips and
          Clear all; Refresh is one secondary action. */}
      <ListFilters
        title={t("staffHistory.filterDeposits", {
          defaultValue: "Filter deposits",
        })}
        values={Object.fromEntries(
          (["user_id", "state"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{
          key: "user_id",
          label: t("staffHistory.customerID", { defaultValue: "Customer ID" }),
        }}
        fields={[
          {
            key: "state",
            label: t("staffHistory.depositStatus", {
              defaultValue: "Deposit status",
            }),
            options: [
              [
                "",
                t("staffHistory.allStatuses", { defaultValue: "All statuses" }),
              ],
              ...Object.entries(statusLabels).map(
                ([key]) => [key, depositLabel(key, t)] as const,
              ),
            ],
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <div className="admin-list-actions">
        <Action
          variant="secondary"
          onClick={resource.reload}
          disabled={resource.loading}
        >
          {t("staffHistory.refreshDeposits", {
            defaultValue: "Refresh deposits",
          })}
        </Action>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("staffHistory.loadingDeposits", {
            defaultValue: "Loading deposits…",
          })}
        </p>
      )}
      {resource.data && !resource.error && (
        <>
          {!resource.data.topups.length && (
            <p>
              {t("staffHistory.noDepositsMatchTheseFilters", {
                defaultValue: "No deposits match these filters.",
              })}
            </p>
          )}
          {resource.data.topups.map((item) => (
            <article
              className="wallet-record"
              key={item.id}
              id={`topup-${item.id}`}
            >
              <h3>
                {/* AA2 (D1): only the amount takes the money style. */}
                <span className="money">{usd(item.amount_minor, locale)}</span>
                {separator}
                {/* AA3: unmapped states read in sentence case; saved values are unchanged. */}
                {depositLabel(item.state, t)}
              </h3>
              <PersonLink person={item.person} />
              <p>
                <LocalTime value={item.created_at} />
              </p>
              <p>
                {joinSeparators(
                  t("staffHistory.ratePaysProcessingFee", {
                    defaultValue:
                      "{{value}} rate · {{value1}} pays processing fee",
                    value:
                      item.rate_mode === "fixed"
                        ? t("staffHistory.fixed", { defaultValue: "Fixed" })
                        : t("staffHistory.floating", {
                            defaultValue: "Floating",
                          }),
                    value1:
                      item.fee_mode === "customer"
                        ? t("staffHistory.customer", {
                            defaultValue: "Customer",
                          })
                        : "PLAYORA",
                  }),
                )}
              </p>
              {/* AA4: no wrapped line starts with "·". */}
              <small>
                {joinSeparators(
                  t("staffHistory.topUpAcceptedSettings", {
                    defaultValue:
                      "Top-up {{id}} · Accepted settings {{settingsVersion}}",
                    id: item.id,
                    settingsVersion: item.settings_version,
                  }),
                )}
              </small>
              {["review", "uncertain", "terms_review"].includes(item.state) && (
                <Link to={financeViewPath("reconcile")}>
                  {t("staffHistory.openReconciliation", {
                    defaultValue: "Open reconciliation",
                  })}
                </Link>
              )}
            </article>
          ))}
          <HistoryPages
            next={resource.data.next}
            params={params}
            change={setParams}
          />
        </>
      )}
    </section>
  );
}
function HistoryPages({
  next,
  params,
  change,
}: {
  next: string;
  params: URLSearchParams;
  change: (update: (previous: URLSearchParams) => URLSearchParams) => void;
}) {
  const { t } = useI18n("wallet");
  function page(after: string) {
    change((value) => {
      value.set("after", after);
      return value;
    });
  }
  return (
    <nav
      className="catalog-actions"
      aria-label={t("staffHistory.financeHistoryPages", {
        defaultValue: "Finance history pages",
      })}
    >
      {params.get("after") && (
        <Action
          onClick={() => {
            page("");
          }}
        >
          {t("staffHistory.newestRecords", { defaultValue: "Newest records" })}
        </Action>
      )}
      {next && (
        <Action
          onClick={() => {
            page(next);
          }}
        >
          {t("staffHistory.olderRecords", { defaultValue: "Older records" })}
        </Action>
      )}
    </nav>
  );
}
export function FinanceWalletActivity() {
  const [params] = useSearchParams();
  return <FinanceWalletActivityView key={params.toString()} />;
}
function FinanceWalletActivityView() {
  const { t } = useI18n("wallet");
  const [params, setParams] = useSearchParams();
  const portal = params.get("portal") ?? "";
  const query = new URLSearchParams({
    person_portal: params.get("portal") ?? "",
    user_id: params.get("user_id") ?? "",
    kind: params.get("kind") ?? "",
    after: params.get("after") ?? "",
  });
  const resource = useResource(
    "/admin/finance/wallet-activity?" + query.toString(),
    staffActivitySchema,
  );
  return (
    // R-015: no h2 repeating the page's h1 "Wallet activity"; each entry is
    // an h2 under it instead (level 2).
    <section className="catalog-section wallet-admin">
      {/* Which wallets: a segmented view switch that applies at once
          (§6.3); person and type are ListFilters (§6.9). */}
      <SegmentedControl
        label={t("staffHistory.walletIdentity", {
          defaultValue: "Wallet identity",
        })}
        value={portal}
        onChange={(value) => {
          setParams((previous) =>
            Object.fromEntries(
              Object.entries({
                portal: value,
                user_id: previous.get("user_id") ?? "",
                kind: previous.get("kind") ?? "",
              }).filter(([, entry]) => !!entry),
            ),
          );
        }}
        options={[
          {
            value: "",
            label: t("staffHistory.customersAndBoosters", {
              defaultValue: "Customers and boosters",
            }),
          },
          {
            value: "customer",
            label: t("staffHistory.customers", { defaultValue: "Customers" }),
          },
          {
            value: "booster",
            label: t("staffHistory.boosters", { defaultValue: "Boosters" }),
          },
        ]}
      />
      <ListFilters
        title={t("staffHistory.filterWalletActivity", {
          defaultValue: "Filter wallet activity",
        })}
        values={Object.fromEntries(
          (["user_id", "kind"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{
          key: "user_id",
          label: t("staffHistory.personID", { defaultValue: "Person ID" }),
        }}
        fields={[
          {
            key: "kind",
            label: t("staffHistory.activityType", {
              defaultValue: "Activity type",
            }),
            options: [
              [
                "",
                t("staffHistory.allActivity", { defaultValue: "All activity" }),
              ],
              [
                "purchase",
                t("staffHistory.purchases", { defaultValue: "Purchases" }),
              ],
              [
                "refund",
                t("staffHistory.refunds", { defaultValue: "Refunds" }),
              ],
              [
                "topup",
                t("staffHistory.deposits", { defaultValue: "Deposits" }),
              ],
              [
                "grant",
                t("staffHistory.spendingCredit", {
                  defaultValue: "Spending credit",
                }),
              ],
              [
                "seller_proceeds",
                t("staffHistory.sellerProceeds", {
                  defaultValue: "Seller proceeds",
                }),
              ],
              [
                "booster_earnings",
                t("staffHistory.boosterEarnings", {
                  defaultValue: "Booster earnings",
                }),
              ],
              [
                "withdrawal_hold",
                t("staffHistory.withdrawalHolds", {
                  defaultValue: "Withdrawal holds",
                }),
              ],
              [
                "withdrawal_completed",
                t("staffHistory.completedWithdrawals", {
                  defaultValue: "Completed withdrawals",
                }),
              ],
              [
                "withdrawal_release",
                t("staffHistory.releasedHolds", {
                  defaultValue: "Released holds",
                }),
              ],
            ],
          },
        ]}
        apply={(next) => {
          setParams((previous) => {
            const portal = previous.get("portal") ?? "";
            return { ...(portal ? { portal } : {}), ...next };
          });
        }}
      />
      <div className="admin-list-actions">
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("staffHistory.refreshActivity", {
            defaultValue: "Refresh activity",
          })}
        </Action>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("staffHistory.loadingWalletActivity", {
            defaultValue: "Loading wallet activity…",
          })}
        </p>
      )}
      {resource.data && !resource.error && (
        <>
          {!resource.data.entries.length && (
            <p>
              {t("staffHistory.noWalletActivityMatchesTheseFilters", {
                defaultValue: "No wallet activity matches these filters.",
              })}
            </p>
          )}
          {resource.data.entries.map((item) => (
            <section key={item.id}>
              <PersonLink person={item.person} />
              <WalletEntryReceipt
                level={2}
                entry={item}
                receiptHref={`/admin/finance/wallets/${item.person.id}?entry=${encodeURIComponent(item.id)}`}
              />
              {item.reason && (
                <p>
                  {t("staffHistory.internalReason", {
                    defaultValue: "Internal reason: {{reason}}",
                    reason: item.reason,
                  })}
                </p>
              )}
              {item.actor_id && (
                <small>
                  {t("staffHistory.recordedBy", {
                    defaultValue: "Recorded by {{actorId}}",
                    actorId: item.actor_id,
                  })}
                </small>
              )}
            </section>
          ))}
          <HistoryPages
            next={resource.data.next}
            params={params}
            change={setParams}
          />
        </>
      )}
    </section>
  );
}
