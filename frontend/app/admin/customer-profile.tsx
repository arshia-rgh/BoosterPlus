import { useI18n } from "../i18n/provider";
import { Link, useParams } from "../portal-router";
import { z } from "../validation";
import { useResource } from "../orders/resource";
import { errorMessage, sessionsSchema, userSchema } from "../identity/api";
import { ErrorNotice } from "../catalog/controls";
import { DataTable, localDateTime, type Column } from "../ui/data-table";
import { ListPill } from "../ui/list-rows";
import { staffTone as orderStaffTone } from "../orders/admin-list";
import { staffTone as threadStaffTone } from "../support/inbox";
import { submissionTone } from "../submissions/admin-list";
import { StatusBadge } from "../ui/primitives";
import { usePageTitle } from "../ui/page-header";
import { RecordReturn } from "../ui/record-return";
import { financeViewPath } from "../payments/finance-views";
import {
  listingSchema as orderListingSchema,
  orderStatusName,
} from "../orders/model";
import { productName } from "../orders/product-names";
import { conversationsSchema } from "../support/model";
import {
  kindLabel as threadKindLabel,
  stateLabel as threadStateLabel,
} from "../support/chat-state";
import {
  listingSchema as submissionListingSchema,
  stateLabel as submissionStateLabel,
} from "../submissions/model";
import {
  balanceSchema,
  grantSchema,
  usd,
  walletActivitySchema,
  walletPersonSchema,
  withdrawalSchema,
} from "../wallet/model";
import WalletActivity from "../wallet/activity";
import "./customer-profile.css";

const profileSchema = userSchema.extend({
  created_at: z.string(),
  sign_in_methods: z.array(z.enum(["email", "google"])),
});
const walletSchema = z.object({
  person: walletPersonSchema,
  balance: balanceSchema,
  grants: z.array(grantSchema),
  activity: walletActivitySchema,
  withdrawals: z.array(withdrawalSchema),
});
type Order = z.infer<typeof orderListingSchema>["orders"][number];
type Thread = z.infer<typeof conversationsSchema>["conversations"][number];
type Submission = z.infer<typeof submissionListingSchema>["items"][number];

/**
 * The staff customer profile (card #527): one read-only page with the
 * account, wallet and ledger, orders, conversations and accounts sold.
 * Actions (access, refunds, grants) stay on their own pages, linked here.
 */
export default function CustomerProfile() {
  const { t, locale, formatMoney, formatNumber } = useI18n("admin");
  const id = useParams().id ?? "";
  const path = encodeURIComponent(id);
  const profile = useResource(`/admin/customers/${path}`, profileSchema);
  const sessions = useResource(`/admin/users/${path}/sessions`, sessionsSchema);
  const wallet = useResource(`/admin/finance/wallets/${path}`, walletSchema);
  const orders = useResource(
    `/admin/orders?customer=${path}`,
    orderListingSchema,
  );
  const threads = useResource(
    `/admin/conversations?customer=${path}`,
    conversationsSchema,
  );
  const sold = useResource(
    `/admin/submissions?customer=${path}`,
    submissionListingSchema,
  );
  const account = profile.data;
  const name = account
    ? account.display_name ||
      account.email ||
      t("customerProfile.customer", { defaultValue: "Customer" })
    : t("customerProfile.customer", { defaultValue: "Customer" });
  // The standard admin header (32 px h1) names the customer once loaded.
  usePageTitle(account ? name : null);
  const problem = (error: unknown) =>
    error ? errorMessage(error, t, locale) : null;
  const more = (to: string, label: string) => (
    <p className="customer-profile-more">
      <Link to={to}>{label}</Link>
    </p>
  );

  const orderColumns: Column<Order>[] = [
    {
      key: "order",
      header: t("customerProfile.order", { defaultValue: "Order" }),
      cell: (order) => order.id.slice(0, 8),
    },
    {
      key: "product",
      header: t("customerProfile.product", { defaultValue: "Product" }),
      cell: (order) => <bdi>{productName(order, undefined, t)}</bdi>,
    },
    {
      key: "game",
      header: t("customerProfile.game", { defaultValue: "Game" }),
      cell: (order) => order.game_name,
    },
    {
      key: "status",
      header: t("customerProfile.status", { defaultValue: "Status" }),
      cell: (order) => (
        <ListPill tone={orderStaffTone(order)}>
          {orderStatusName(order, t)}
        </ListPill>
      ),
    },
    {
      key: "total",
      header: t("customerProfile.total", { defaultValue: "Total" }),
      numeric: true,
      cell: (order) =>
        order.accepted_price ? (
          <span className="data-table-money">
            {formatMoney(
              order.accepted_price.amount_minor,
              order.accepted_price.currency,
            )}
          </span>
        ) : (
          <span className="data-table-quiet">
            {t("customerProfile.notAgreed", { defaultValue: "Not agreed" })}
          </span>
        ),
    },
    {
      key: "updated",
      header: t("customerProfile.updated", { defaultValue: "Updated" }),
      cell: (order) => (
        <time dateTime={order.updated_at}>
          {localDateTime(order.updated_at, locale)}
        </time>
      ),
    },
  ];
  const threadColumns: Column<Thread>[] = [
    {
      key: "subject",
      header: t("customerProfile.conversation", {
        defaultValue: "Conversation",
      }),
      cell: (thread) => thread.subject,
    },
    {
      key: "kind",
      header: t("customerProfile.type", { defaultValue: "Type" }),
      cell: (thread) => threadKindLabel(thread.kind, t),
    },
    {
      key: "status",
      header: t("customerProfile.status", { defaultValue: "Status" }),
      cell: (thread) => (
        <ListPill tone={threadStaffTone(thread.state)}>
          {threadStateLabel(thread.state, t)}
        </ListPill>
      ),
    },
    {
      key: "updated",
      header: t("customerProfile.updated", { defaultValue: "Updated" }),
      cell: (thread) => (
        <time dateTime={thread.updated_at}>
          {localDateTime(thread.updated_at, locale)}
        </time>
      ),
    },
  ];
  const submissionColumns: Column<Submission>[] = [
    {
      key: "title",
      header: t("customerProfile.listing", { defaultValue: "Account" }),
      cell: (item) => item.title,
    },
    {
      key: "game",
      header: t("customerProfile.game", { defaultValue: "Game" }),
      cell: (item) => item.game,
    },
    {
      key: "status",
      header: t("customerProfile.status", { defaultValue: "Status" }),
      cell: (item) => (
        <ListPill tone={submissionTone(item.state)}>
          {submissionStateLabel(item.state, t)}
        </ListPill>
      ),
    },
    {
      key: "updated",
      header: t("customerProfile.updated", { defaultValue: "Updated" }),
      cell: (item) => (
        <time dateTime={item.updated_at}>
          {localDateTime(item.updated_at, locale)}
        </time>
      ),
    },
  ];

  return (
    <div className="customer-profile">
      <RecordReturn to="/admin/customers">
        {t("customerProfile.backToCustomers", {
          defaultValue: "← Customers",
        })}
      </RecordReturn>
      <ErrorNotice error={profile.error} />
      {profile.loading && !account && (
        <p role="status">
          {t("customerProfile.loading", {
            defaultValue: "Loading customer…",
          })}
        </p>
      )}

      {account && (
        <nav
          className="customer-profile-jump"
          // As the record tabs (record-shell, L6): a tab reached by keyboard
          // in the scrolling row is brought fully into view.
          onFocus={(event) => {
            const tab = event.target;
            if (
              tab !== event.currentTarget &&
              typeof tab.scrollIntoView === "function" &&
              event.currentTarget.scrollWidth > event.currentTarget.clientWidth
            )
              tab.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}
          aria-label={t("customerProfile.sections", {
            defaultValue: "Profile sections",
          })}
        >
          {(
            [
              [
                "account",
                t("customerProfile.account", { defaultValue: "Account" }),
              ],
              [
                "wallet",
                t("customerProfile.wallet", { defaultValue: "Wallet" }),
              ],
              [
                "conversations",
                t("customerProfile.conversations", {
                  defaultValue: "Conversations",
                }),
              ],
              [
                "orders",
                t("customerProfile.orders", { defaultValue: "Orders" }),
              ],
              ...(sold.data?.items.length || sold.error
                ? [
                    [
                      "accountsSold",
                      t("customerProfile.accountsSold", {
                        defaultValue: "Accounts offered for sale",
                      }),
                    ] as const,
                  ]
                : []),
            ] as const
          ).map(([section, label]) => (
            <a key={section} href={`#profile-${section}`}>
              {label}
            </a>
          ))}
        </nav>
      )}
      {account && (
        <section className="customer-profile-section" id="profile-account">
          <h2 className="section-heading">
            {t("customerProfile.account", { defaultValue: "Account" })}
          </h2>
          <dl className="admin-record-facts">
            <div>
              <dt>{t("customerProfile.email", { defaultValue: "Email" })}</dt>
              <dd>
                <bdi dir="ltr">{account.email}</bdi>{" "}
                <span className="customer-profile-quiet">
                  {account.email_verified
                    ? t("customerProfile.verified", {
                        defaultValue: "Verified",
                      })
                    : t("customerProfile.unverified", {
                        defaultValue: "Unverified",
                      })}
                </span>
              </dd>
            </div>
            <div>
              <dt>
                {t("customerProfile.signIn", { defaultValue: "Sign-in" })}
              </dt>
              <dd>
                {account.sign_in_methods.length
                  ? new Intl.ListFormat(locale, { type: "conjunction" }).format(
                      account.sign_in_methods.map((method) =>
                        method === "google"
                          ? t("customerProfile.google", {
                              defaultValue: "Google",
                            })
                          : t("customerProfile.emailCode", {
                              defaultValue: "Email code",
                            }),
                      ),
                    )
                  : t("customerProfile.noSignIn", {
                      defaultValue: "None (profile erased)",
                    })}
              </dd>
            </div>
            <div>
              <dt>
                {t("customerProfile.created", { defaultValue: "Created" })}
              </dt>
              <dd>
                <time dateTime={account.created_at}>
                  {localDateTime(account.created_at, locale)}
                </time>
              </dd>
            </div>
            <div>
              <dt>
                {t("customerProfile.accountStatus", {
                  defaultValue: "Status",
                })}
              </dt>
              <dd>
                {account.deleted ? (
                  <ListPill tone="closed">
                    {t("customerProfile.erased", {
                      defaultValue: "Profile erased",
                    })}
                  </ListPill>
                ) : account.suspended ? (
                  <StatusBadge tone="warning">
                    {t("customerProfile.suspended", {
                      defaultValue: "Suspended",
                    })}
                  </StatusBadge>
                ) : (
                  t("customerProfile.active", { defaultValue: "Active" })
                )}
              </dd>
            </div>
            <div>
              <dt>
                {t("customerProfile.sessions", {
                  defaultValue: "Signed-in sessions",
                })}
              </dt>
              <dd>
                {sessions.error
                  ? problem(sessions.error)
                  : sessions.data
                    ? sessions.data.sessions.length
                      ? t("customerProfile.sessionCount", {
                          count: sessions.data.sessions.length,
                          countLabel: formatNumber(
                            sessions.data.sessions.length,
                          ),
                          last: localDateTime(
                            sessions.data.sessions.reduce(
                              (last, session) =>
                                Date.parse(session.last_seen_at) >
                                Date.parse(last)
                                  ? session.last_seen_at
                                  : last,
                              sessions.data.sessions[0]?.last_seen_at ?? "",
                            ),
                            locale,
                          ),
                          defaultValue_one:
                            "{{countLabel}} session · last active {{last}}",
                          defaultValue_other:
                            "{{countLabel}} sessions · last active {{last}}",
                        })
                      : t("customerProfile.noSessions", {
                          defaultValue: "None",
                        })
                    : "…"}
              </dd>
            </div>
          </dl>
          <p className="customer-profile-links">
            <Link
              to={`/admin/customers?${new URLSearchParams({ search: account.id, access: account.id }).toString()}`}
            >
              {t("customerProfile.manageAccess", {
                defaultValue: "Manage access and sessions",
              })}
            </Link>
          </p>
        </section>
      )}

      {account && (
        <>
          <section className="customer-profile-section" id="profile-wallet">
            <h2 className="section-heading">
              {t("customerProfile.wallet", { defaultValue: "Wallet" })}
            </h2>
            <ErrorNotice error={wallet.error} />
            {wallet.data && (
              <>
                <dl className="admin-record-facts">
                  <div>
                    <dt>
                      {t("customerProfile.availableCash", {
                        defaultValue: "Available cash",
                      })}
                    </dt>
                    <dd className="money">
                      {usd(wallet.data.balance.available_minor, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      {t("customerProfile.heldForWithdrawals", {
                        defaultValue: "Held for withdrawals",
                      })}
                    </dt>
                    <dd className="money">
                      {usd(wallet.data.balance.held_minor, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      {t("customerProfile.spendingCredit", {
                        defaultValue: "Spending credit",
                      })}
                    </dt>
                    <dd className="money">
                      {usd(wallet.data.balance.promo_available_minor, locale)}
                    </dd>
                  </div>
                </dl>
                {wallet.data.balance.frozen && (
                  <p role="status">
                    {t("customerProfile.frozen", {
                      defaultValue:
                        "Spending and withdrawals paused for Finance review.",
                    })}
                  </p>
                )}
                <p className="customer-profile-links">
                  <Link to={`/admin/finance/wallets/${path}`}>
                    {t("customerProfile.walletRecord", {
                      defaultValue: "Wallet record and credit grants",
                    })}
                  </Link>
                  <Link to={`${financeViewPath("deposits")}?user_id=${path}`}>
                    {t("customerProfile.deposits", {
                      defaultValue: "All deposits, including unfinished",
                    })}
                  </Link>
                  {wallet.data.withdrawals.length > 0 && (
                    <Link
                      to={`${financeViewPath("withdrawals")}?portal=customer&user_id=${path}`}
                    >
                      {t("customerProfile.withdrawals", {
                        count: wallet.data.withdrawals.length,
                        countLabel: formatNumber(
                          wallet.data.withdrawals.length,
                        ),
                        defaultValue_one: "{{countLabel}} withdrawal",
                        defaultValue_other: "{{countLabel}} withdrawals",
                      })}
                    </Link>
                  )}
                </p>
              </>
            )}
            <WalletActivity
              endpoint={`/admin/finance/wallets/${path}/activity`}
            />
          </section>

          <section
            className="customer-profile-section"
            id="profile-conversations"
          >
            <h2 className="section-heading">
              {t("customerProfile.conversations", {
                defaultValue: "Conversations",
              })}
            </h2>
            <DataTable<Thread>
              id="customer-profile-conversations"
              label={t("customerProfile.conversations", {
                defaultValue: "Conversations",
              })}
              columns={threadColumns}
              rows={threads.data?.conversations ?? null}
              loading={threads.loading}
              error={problem(threads.error)}
              onRetry={threads.reload}
              rowKey={(thread) => thread.id}
              rowLink={(thread) => ({
                to: `/admin/support/${thread.id}`,
                label: <bdi>{thread.subject}</bdi>,
              })}
              rowName={(thread) => thread.subject}
              empty={{
                title: t("customerProfile.noConversations", {
                  defaultValue: "No conversations yet",
                }),
                description: t("customerProfile.noConversationsDescription", {
                  defaultValue:
                    "Support and order chats with this customer appear here.",
                }),
              }}
            />
            {!!threads.data?.next &&
              more(
                `/admin/support?customer=${path}`,
                t("customerProfile.allConversations", {
                  defaultValue: "All conversations with this customer",
                }),
              )}
          </section>

          <section className="customer-profile-section" id="profile-orders">
            <h2 className="section-heading">
              {t("customerProfile.orders", { defaultValue: "Orders" })}
            </h2>
            <DataTable<Order>
              id="customer-profile-orders"
              label={t("customerProfile.orders", { defaultValue: "Orders" })}
              columns={orderColumns}
              rows={orders.data?.orders ?? null}
              loading={orders.loading}
              error={problem(orders.error)}
              onRetry={orders.reload}
              rowKey={(order) => order.id}
              rowLink={(order) => ({
                to: `/admin/orders/${order.id}`,
                // As the orders list: the reference, so a product name is never
                // the link's name (house pattern, §2.1 mono ID).
                label: (
                  <>
                    {t("customerProfile.order", { defaultValue: "Order" })}{" "}
                    <span className="data-table-mono">
                      {order.id.slice(0, 8)}
                    </span>
                  </>
                ),
              })}
              rowName={(order) => productName(order, undefined, t)}
              empty={{
                title: t("customerProfile.noOrders", {
                  defaultValue: "No orders yet",
                }),
                description: t("customerProfile.noOrdersDescription", {
                  defaultValue: "Orders this customer places appear here.",
                }),
              }}
            />
            {!!orders.data?.next &&
              more(
                `/admin/orders?customer=${path}`,
                t("customerProfile.allOrders", {
                  defaultValue: "All orders from this customer",
                }),
              )}
          </section>

          {(!!sold.error || !!sold.data?.items.length) && (
            <section
              className="customer-profile-section"
              id="profile-accountsSold"
            >
              <h2 className="section-heading">
                {t("customerProfile.accountsSold", {
                  defaultValue: "Accounts offered for sale",
                })}
              </h2>
              <DataTable<Submission>
                id="customer-profile-submissions"
                label={t("customerProfile.accountsSold", {
                  defaultValue: "Accounts offered for sale",
                })}
                columns={submissionColumns}
                rows={sold.data?.items ?? null}
                loading={sold.loading}
                error={problem(sold.error)}
                onRetry={sold.reload}
                rowKey={(item) => item.id}
                rowLink={(item) => ({
                  to: `/admin/submissions/${item.id}`,
                  label: <bdi>{item.title}</bdi>,
                })}
                rowName={(item) => item.title}
                empty={{
                  title: t("customerProfile.noAccountsSold", {
                    defaultValue: "No accounts offered",
                  }),
                  description: "",
                }}
              />
              {!!sold.data?.next &&
                more(
                  `/admin/submissions?state=&customer=${path}`,
                  t("customerProfile.allSubmissions", {
                    defaultValue: "All account submissions",
                  }),
                )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
