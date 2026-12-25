import { depositLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { financeViewLink } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { Link, useSearchParams } from "../portal-router";
import { Note } from "../ui/note";
import { z } from "../validation";
import { useResource } from "../orders/resource";
import { PaymentReview, PaymentStatus, depositState } from "./payment-review";
import {
  depositsSchema,
  usd,
  walletEntrySchema,
  walletPersonSchema,
} from "./model";
import { EntryAmounts } from "./activity";
import { activityKindLabel, walletDescription } from "./labels";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { CardHead, Pill, StaffFilters } from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "../payments/finance.css";

export const staffActivitySchema = z.object({
  entries: z.array(
    walletEntrySchema.extend({
      person: walletPersonSchema,
      actor_id: z.string().default(""),
      actor_name: z.string().default(""),
      actor_staff: z.boolean().default(false),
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
  taken_back: "Taken back",
  uncertain: "Needs investigation",
  terms_review: "Terms review",
  failed: "Failed",
  expired: "Expired",
};
const depositTones: Record<string, ListTone> = {
  new: "working",
  creating: "working",
  awaiting_payment: "closed",
  confirming: "working",
  settled: "done",
  review: "action",
  taken_back: "closed",
  uncertain: "action",
  terms_review: "action",
  failed: "problem",
  expired: "closed",
};
const activityTones: Record<string, ListTone> = {
  purchase: "closed",
  refund: "done",
  legacy_refund: "done",
  topup: "working",
  topup_takeback: "closed",
  grant: "closed",
  seller_proceeds: "done",
  legacy_seller_payout: "done",
  booster_earnings: "done",
  withdrawal_hold: "action",
  withdrawal_capture: "closed",
  withdrawal_completed: "closed",
  withdrawal_release: "working",
};

/** Sets URL filters on the latest params; a new filter starts at page one. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  return [
    params,
    (values: Record<string, string>) => {
      setParams((previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        if (!("after" in values)) next.delete("after");
        return next;
      });
    },
  ] as const;
}

/** The board's ledger card body: error, loading, empty or the table. */
function LedgerBody({
  resource,
  loading,
  failed,
  empty,
  count,
  children,
  pager,
}: {
  resource: { error: unknown; loading: boolean; reload: () => void };
  loading: string;
  failed: string;
  empty: string;
  count: number | undefined;
  children: ReactNode;
  pager: ReactNode;
}) {
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={failed}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (count === undefined)
    return (
      <p className="staff-panel-line finance-loading" role="status">
        <Icon name="hourglass-medium" />
        <span>{loading}</span>
      </p>
    );
  // The pager stays on an empty later page so staff can return to the first.
  if (!count)
    return (
      <>
        <p className="staff-panel-line">{empty}</p>
        {pager}
      </>
    );
  return (
    <>
      {children}
      {pager}
    </>
  );
}

function Head({
  heads,
  widths,
  end,
}: {
  heads: string[];
  widths: string[];
  end: number;
}) {
  return (
    <thead>
      <tr>
        {heads.map((head, index) => (
          <th
            key={head}
            scope="col"
            data-w={widths.at(index)}
            data-end={index === end ? "" : undefined}
          >
            {head}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function HistoryPages({
  next,
  after,
  page,
}: {
  next: string;
  after: string;
  page: (after: string) => void;
}) {
  const { t } = useI18n("wallet");
  return (
    <nav
      className="staff-pager"
      aria-label={t("staffHistory.financeHistoryPages", {
        defaultValue: "Finance history pages",
      })}
    >
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        disabled={!after}
        onClick={() => {
          page("");
        }}
      >
        <Icon name="arrow-left" size="sm" directional />
        {t("staffHistory.newestRecords", { defaultValue: "Newest records" })}
      </button>
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        disabled={!next}
        onClick={() => {
          page(next);
        }}
      >
        {t("staffHistory.olderRecords", { defaultValue: "Older records" })}
        <Icon name="arrow-right" size="sm" directional />
      </button>
    </nav>
  );
}

function WalletLink({
  person,
}: {
  person: z.infer<typeof walletPersonSchema>;
}) {
  const { t } = useI18n("wallet");
  return (
    <Link
      to={`/admin/finance/wallets/${person.id}`}
      aria-label={t("staffHistory.walletOfPerson", {
        defaultValue: "Wallet of {{name}}",
        name: person.display_name || person.email || person.id,
      })}
    >
      <bdi dir="ltr" className="staff-mono">
        {person.id.slice(0, 8)}
      </bdi>
    </Link>
  );
}

export function Deposits() {
  const [params] = useSearchParams();
  return <DepositsView key={params.toString()} />;
}
function DepositsView() {
  const { t, locale, i18n } = useI18n("wallet");
  const [params, update] = useFilters();
  const [reviewing, setReviewing] = useState("");
  const [asked, setAsked] = useState(0);
  const table = useRef<HTMLTableElement>(null);
  const list = useRef<HTMLElement>(null);
  const after = params.get("after") ?? "";
  const query = new URLSearchParams({
    state: params.get("state") ?? "",
    user_id: params.get("user_id") ?? "",
    after,
    topup: params.get("topup") ?? "",
  });
  const resource = useResource(
    "/admin/finance/deposits?" + query.toString(),
    depositsSchema,
  );
  const heads = [
    t("staffHistory.topUpColumn", { defaultValue: "Top-up" }),
    t("staffHistory.customerColumn", { defaultValue: "Customer" }),
    t("staffHistory.amountColumn", { defaultValue: "Amount" }),
    t("staffHistory.acceptedTermsColumn", { defaultValue: "Accepted terms" }),
    t("staffHistory.statusColumn", { defaultValue: "Status" }),
    t("staffHistory.createdColumn", { defaultValue: "Created" }),
  ];
  const rows = resource.error ? undefined : resource.data?.topups;
  return (
    <>
      <section
        ref={list}
        tabIndex={-1}
        className="ui-card finance-card"
        aria-labelledby="finance-deposits-heading"
      >
        <CardHead
          id="finance-deposits-heading"
          title={t("staffHistory.walletDeposits", {
            defaultValue: "Wallet deposits",
          })}
          note={t(
            "staffHistory.allWalletTopUpRequestsIncludingWaitingCredited",
            {
              defaultValue:
                "All wallet top-up requests, including waiting, credited and review states. A requested deposit is not available wallet cash until confirmed.",
            },
          )}
        >
          <Link
            to={financeViewLink("reconcile", params)}
            className="btn"
            data-variant="secondary"
          >
            {t("staffHistory.openReconciliation", {
              defaultValue: "Open reconciliation",
            })}
          </Link>
        </CardHead>
        {params.get("topup") && (
          <Note tone="info">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="staffHistory.showingTheSelectedDeposit"
              defaults="Showing the selected deposit. <link/>"
              components={{
                link: (
                  <Link to={financeViewLink("deposits", params)}>
                    {t("staffHistory.viewAllDeposits", {
                      defaultValue: "View all deposits",
                    })}
                  </Link>
                ),
              }}
            />
          </Note>
        )}
        <div className="finance-filters finance-filter-row">
          <StaffFilters
            label={t("staffHistory.filterDeposits", {
              defaultValue: "Filter deposits",
            })}
            search={{
              key: "user_id",
              id: true,
              label: t("staffHistory.customerID", {
                defaultValue: "Customer ID",
              }),
              placeholder: t("staffHistory.fullCustomerID", {
                defaultValue: "Full customer ID",
              }),
              value: params.get("user_id") ?? "",
            }}
            selects={[
              {
                key: "state",
                label: t("staffHistory.depositStatus", {
                  defaultValue: "Deposit status",
                }),
                value: params.get("state") ?? "",
                options: [
                  [
                    "",
                    t("staffHistory.allStatuses", {
                      defaultValue: "All statuses",
                    }),
                  ],
                  ...Object.keys(statusLabels)
                    .filter((key) => key !== "new")
                    .map((key) => [key, depositLabel(key, t)] as const),
                ],
              },
            ]}
            apply={(key, value) => {
              update({ [key]: value, topup: "" });
            }}
          />
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            {t("staffHistory.refreshDeposits", {
              defaultValue: "Refresh deposits",
            })}
          </button>
        </div>
        <LedgerBody
          pager={
            <HistoryPages
              next={resource.data?.next ?? ""}
              after={after}
              page={(value) => {
                update({ after: value });
              }}
            />
          }
          resource={resource}
          count={rows?.length}
          failed={t("staffHistory.depositsCouldNotLoad", {
            defaultValue: "We couldn't load the deposits.",
          })}
          loading={t("staffHistory.loadingDeposits", {
            defaultValue: "Loading deposits…",
          })}
          empty={t("staffHistory.noDepositsMatchTheseFilters", {
            defaultValue: "No deposits match these filters.",
          })}
        >
          <div className="staff-table-wrap">
            <table className="staff-t finance-t" ref={table}>
              <caption className="visually-hidden">
                {t("staffHistory.walletDeposits", {
                  defaultValue: "Wallet deposits",
                })}
              </caption>
              <Head
                heads={heads}
                widths={["19", "16", "12", "17", "22", "14"]}
                end={2}
              />
              <tbody>
                {rows?.map((item) => (
                  <tr key={item.id} id={`topup-${item.id}`}>
                    <td data-label={heads[0]}>
                      <div className="finance-cell">
                        <span>
                          {t("staffHistory.topUpLabel", {
                            defaultValue: "Top-up",
                          })}{" "}
                          <bdi
                            dir="ltr"
                            className="staff-mono"
                            id={`topup-ref-${item.id}`}
                          >
                            {item.id.slice(0, 8)}
                          </bdi>
                        </span>
                        <span className="staff-small staff-subtle">
                          {t("staffHistory.acceptedSettings", {
                            defaultValue: "Accepted settings {{version}}",
                            version: item.settings_version,
                          })}
                        </span>
                      </div>
                    </td>
                    <td data-label={heads[1]}>
                      <WalletLink person={item.person} />
                    </td>
                    <td data-label={heads[2]} data-end="">
                      <span className="staff-money">
                        {usd(item.amount_minor, locale)}
                      </span>
                    </td>
                    <td data-label={heads[3]}>
                      {t(
                        `staffHistory.terms.${item.rate_mode}.${item.fee_mode}`,
                        {
                          defaultValue: `${
                            item.rate_mode === "fixed" ? "Fixed" : "Floating"
                          } rate · ${
                            item.fee_mode === "customer"
                              ? "Customer"
                              : "PLAYORA"
                          } pays processing fee`,
                        },
                      )}
                    </td>
                    <td data-label={heads[4]}>
                      <div className="finance-cell finance-review-status">
                        <Pill
                          tone={depositTones[depositState(item)] ?? "working"}
                        >
                          {depositLabel(depositState(item), t)}
                        </Pill>
                        <PaymentStatus
                          item={item}
                          review={() => {
                            setReviewing(item.id);
                            setAsked((count) => count + 1);
                          }}
                        />
                      </div>
                    </td>
                    <td data-label={heads[5]}>
                      <span className="staff-small staff-subtle staff-num">
                        <LocalTime value={item.created_at} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LedgerBody>
      </section>
      {reviewing && (
        <PaymentReview
          key={reviewing}
          id="payment-review"
          topup={reviewing}
          asked={asked}
          changed={resource.reload}
          close={() => {
            // Back to the button that opened this section, or to the list when
            // the credited top-up has left the filtered table.
            const opener = table.current?.querySelector<HTMLElement>(
              `[id="topup-${reviewing}"] button`,
            );
            (opener ?? list.current)?.focus();
            setReviewing("");
          }}
        />
      )}
    </>
  );
}

export function FinanceWalletActivity() {
  const [params] = useSearchParams();
  return <FinanceWalletActivityView key={params.toString()} />;
}
type Person = { id: string; portal: string };
/** One wallet's activity on its wallet page (AdmFinWallet): no filters. */
export function PersonActivity({
  person,
  onAnswered,
}: {
  person: Person;
  /** The first answer, rows or error: cards below wait for it (no jump). */
  onAnswered: () => void;
}) {
  const [params] = useSearchParams();
  return (
    <FinanceWalletActivityView
      key={params.get("activity_after") ?? ""}
      person={person}
      onAnswered={onAnswered}
    />
  );
}
function FinanceWalletActivityView({
  person,
  onAnswered,
}: {
  person?: Person;
  onAnswered?: () => void;
}) {
  const { t } = useI18n("wallet");
  const [params, update] = useFilters();
  // Empty is both wallet identities (kept from before #570; the board draws two).
  const chosen = person?.portal ?? params.get("portal") ?? "";
  const portal = ["customer", "booster"].includes(chosen) ? chosen : "";
  // The wallet page keeps its own page key beside the receipt's ?entry=.
  const pageKey = person ? "activity_after" : "after";
  const after = params.get(pageKey) ?? "";
  const query = new URLSearchParams({
    person_portal: portal,
    user_id: person?.id ?? params.get("user_id") ?? "",
    kind: person ? "" : (params.get("kind") ?? ""),
    after,
  });
  const resource = useResource(
    "/admin/finance/wallet-activity?" + query.toString(),
    staffActivitySchema,
  );
  const answered = !!resource.data || !!resource.error;
  useEffect(() => {
    if (answered) onAnswered?.();
  }, [answered, onAnswered]);
  const heads = [
    t("staffHistory.activityColumn", { defaultValue: "Activity" }),
    ...(person
      ? []
      : [t("staffHistory.personColumn", { defaultValue: "Person" })]),
    t("staffHistory.amountColumn", { defaultValue: "Amount" }),
    t("staffHistory.detailsColumn", { defaultValue: "Details" }),
    t("staffHistory.recordedColumn", { defaultValue: "Recorded" }),
  ];
  // Column offset once the Person column is left out.
  const at = (index: number) => heads[person && index > 0 ? index - 1 : index];
  const rows = resource.error ? undefined : resource.data?.entries;
  return (
    <section
      className="ui-card finance-card"
      aria-labelledby="finance-activity-heading"
    >
      <CardHead
        id="finance-activity-heading"
        title={t("staffHistory.walletActivity", {
          defaultValue: "Wallet activity",
        })}
      />
      {!person && (
        <>
          <div className="finance-toolbar">
            <SegmentedControl
              className="finance-identity"
              label={t("staffHistory.walletIdentity", {
                defaultValue: "Wallet identity",
              })}
              value={portal}
              onChange={(value) => {
                update({ portal: value });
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
                  label: t("staffHistory.customers", {
                    defaultValue: "Customers",
                  }),
                },
                {
                  value: "booster",
                  label: t("staffHistory.boosters", {
                    defaultValue: "Boosters",
                  }),
                },
              ]}
            />
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("staffHistory.refreshActivity", {
                defaultValue: "Refresh activity",
              })}
            </button>
          </div>
          <div className="finance-filters">
            <StaffFilters
              label={t("staffHistory.filterWalletActivity", {
                defaultValue: "Filter wallet activity",
              })}
              search={{
                key: "user_id",
                id: true,
                label: t("staffHistory.personID", {
                  defaultValue: "Person ID",
                }),
                placeholder: t("staffHistory.fullPersonID", {
                  defaultValue: "Full person ID",
                }),
                value: params.get("user_id") ?? "",
              }}
              selects={[
                {
                  key: "kind",
                  label: t("staffHistory.activityType", {
                    defaultValue: "Activity type",
                  }),
                  value: params.get("kind") ?? "",
                  options: [
                    [
                      "",
                      t("staffHistory.allActivity", {
                        defaultValue: "All activity",
                      }),
                    ],
                    [
                      "purchase",
                      t("staffHistory.purchases", {
                        defaultValue: "Purchases",
                      }),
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
              apply={(key, value) => {
                update({ [key]: value });
              }}
            />
          </div>
        </>
      )}
      <LedgerBody
        pager={
          <HistoryPages
            next={resource.data?.next ?? ""}
            after={after}
            page={(value) => {
              update(
                person
                  ? { activity_after: value, after: "" }
                  : { after: value },
              );
            }}
          />
        }
        resource={resource}
        count={rows?.length}
        failed={t("staffHistory.activityCouldNotLoad", {
          defaultValue: "We couldn't load the wallet activity.",
        })}
        loading={t("staffHistory.loadingWalletActivity", {
          defaultValue: "Loading wallet activity…",
        })}
        empty={
          person
            ? t("staffHistory.noWalletActivityYet", {
                defaultValue: "No wallet activity yet.",
              })
            : t("staffHistory.noWalletActivityMatchesTheseFilters", {
                defaultValue: "No wallet activity matches these filters.",
              })
        }
      >
        <div className="staff-table-wrap">
          <table className="staff-t finance-t">
            <caption className="visually-hidden">
              {t("staffHistory.walletActivity", {
                defaultValue: "Wallet activity",
              })}
            </caption>
            <Head
              heads={heads}
              widths={
                person
                  ? ["18", "22", "45", "15"]
                  : ["16", "11", "22", "36", "15"]
              }
              end={person ? 1 : 2}
            />
            <tbody>
              {rows?.map((item) => (
                <tr key={item.id}>
                  <td data-label={heads[0]}>
                    <Pill tone={activityTones[item.kind] ?? "closed"}>
                      {item.kind === "topup_takeback"
                        ? t("sourceTitles.topupRefunded", {
                            defaultValue: "Refunded top-up",
                          })
                        : (activityKindLabel(item.kind, t) ??
                          t("staffHistory.walletMovement", {
                            defaultValue: "Wallet movement",
                          }))}
                    </Pill>
                  </td>
                  {!person && (
                    <td data-label={heads[1]}>
                      <WalletLink person={item.person} />
                    </td>
                  )}
                  <td data-label={at(2)} data-end="">
                    <div className="finance-cell">
                      <EntryAmounts
                        entry={item}
                        quiet="staff-small staff-subtle"
                      />
                    </div>
                  </td>
                  <td data-label={at(3)} data-prose="">
                    <div className="finance-cell">
                      {item.kind === "topup_takeback" && (
                        <span>{walletDescription(item.description, t)}</span>
                      )}
                      <span id={`entry-${item.id}`}>
                        {item.reason
                          ? t("staffHistory.internalReason", {
                              defaultValue: "Internal reason: {{reason}}",
                              // Staff text keeps its own direction in Arabic (FSI…PDI).
                              reason: `\u2068${item.reason}\u2069`,
                            })
                          : walletDescription(item.description, t)}
                      </span>
                      <span className="staff-small staff-subtle">
                        {item.actor_staff && (
                          <>
                            {t("staffHistory.recordedBy", {
                              defaultValue: "Recorded by {{actorId}}",
                              actorId:
                                item.actor_name || item.actor_id.slice(0, 8),
                            })}{" "}
                          </>
                        )}
                        <span className="finance-receipt">
                          {item.actor_staff && <span>· </span>}
                          <Link
                            to={`/admin/finance/wallets/${item.person.id}?entry=${encodeURIComponent(item.id)}`}
                            id={`receipt-${item.id}`}
                            aria-labelledby={`receipt-${item.id} entry-${item.id}`}
                            className="staff-link"
                          >
                            {t("staffHistory.viewReceipt", {
                              defaultValue: "View receipt",
                            })}
                          </Link>
                        </span>
                      </span>
                    </div>
                  </td>
                  <td data-label={at(4)}>
                    <span className="staff-small staff-subtle staff-num">
                      <LocalTime value={item.created_at} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LedgerBody>
    </section>
  );
}
