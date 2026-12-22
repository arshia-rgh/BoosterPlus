import { useI18n } from "../i18n/provider";
import { useRef, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { useResource } from "../orders/resource";
import { sessionsSchema, userSchema } from "../identity/api";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { DotStatus, GameTag } from "../ui/primitives/surfaces";
import { localDateTime } from "../ui/data-table";
import { staffTone as orderStaffTone } from "../orders/admin-list";
import { staffTone as threadStaffTone } from "../support/inbox";
import { submissionTone } from "../submissions/admin-list";
import type { ListTone } from "../ui/list-rows";

/** The AdmCustomer board draws finished work (Resolved, Completed) neutral. */
const finished = (tone: ListTone): ListTone =>
  tone === "done" ? "closed" : tone;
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
import { ManageAccessDialog } from "./user-controls";
import { useRecordParam } from "./record-dialog";
import { CardHead, CardLink, Pill, StaffEmpty, ViewTabs } from "./staff-page";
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
const sections = [
  "account",
  "wallet",
  "conversations",
  "orders",
  "offered",
] as const;
type Section = (typeof sections)[number];
/** The account tab previews the first rows; each list has its own tab. */
const preview = 5;

/** A card's loading, error and empty states, then its table. */
function CardBody({
  error,
  loading,
  retry,
  failed,
  pending,
  empty,
  children,
}: {
  error: unknown;
  loading: boolean;
  retry: () => void;
  failed: string;
  pending: string;
  empty: ReactNode;
  children: ReactNode;
}) {
  if (error)
    return (
      <RegionError
        error={error}
        message={failed}
        retry={retry}
        busy={loading}
      />
    );
  if (children === null)
    return (
      <p className="staff-panel-line" role="status">
        {pending}
      </p>
    );
  return children === false ? empty : children;
}

function Conversations({ path, limit }: { path: string; limit?: number }) {
  const { t, locale } = useI18n("admin");
  const threads = useResource(
    `/admin/conversations?customer=${path}`,
    conversationsSchema,
  );
  const rows = threads.data?.conversations.slice(0, limit);
  const label = t("customerProfile.conversations", {
    defaultValue: "Conversations",
  });
  const columns = {
    subject: t("customerProfile.conversation", {
      defaultValue: "Conversation",
    }),
    kind: t("customerProfile.type", { defaultValue: "Type" }),
    status: t("customerProfile.status", { defaultValue: "Status" }),
    updated: t("customerProfile.updated", { defaultValue: "Updated" }),
  };
  return (
    <section className="ui-card" aria-labelledby="profile-conversations">
      <CardHead id="profile-conversations" title={label}>
        <CardLink to={`/admin/support?customer=${path}`}>
          {t("customerProfile.allConversations", {
            defaultValue: "All conversations with this customer",
          })}
        </CardLink>
      </CardHead>
      <CardBody
        error={threads.error}
        loading={threads.loading}
        retry={threads.reload}
        failed={t("customerProfile.conversationsCouldNotLoad", {
          defaultValue: "We couldn't load the conversations.",
        })}
        pending={t("customerProfile.loadingConversations", {
          defaultValue: "Loading conversations…",
        })}
        empty={
          <p className="staff-panel-line">
            {t("customerProfile.noConversations", {
              defaultValue: "No conversations yet",
            })}
          </p>
        }
      >
        {!rows
          ? null
          : rows.length > 0 && (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>{label}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{columns.subject}</th>
                      <th scope="col">{columns.kind}</th>
                      <th scope="col">{columns.status}</th>
                      <th scope="col">{columns.updated}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((thread) => (
                      <tr key={thread.id}>
                        <td data-label={columns.subject}>
                          <Link to={`/admin/support/${thread.id}`}>
                            <bdi>{thread.subject}</bdi>
                          </Link>
                        </td>
                        <td data-label={columns.kind}>
                          {threadKindLabel(thread.kind, t)}
                        </td>
                        <td data-label={columns.status}>
                          <Pill tone={finished(threadStaffTone(thread.state))}>
                            {threadStateLabel(thread.state, t)}
                          </Pill>
                        </td>
                        <td data-label={columns.updated}>
                          <time
                            className="staff-num staff-small"
                            dateTime={thread.updated_at}
                          >
                            {localDateTime(thread.updated_at, locale)}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </CardBody>
    </section>
  );
}

function Orders({ path, limit }: { path: string; limit?: number }) {
  const { t, locale, formatMoney } = useI18n("admin");
  const orders = useResource(
    `/admin/orders?customer=${path}`,
    orderListingSchema,
  );
  const rows = orders.data?.orders.slice(0, limit);
  const label = t("customerProfile.orders", { defaultValue: "Orders" });
  const columns = {
    order: t("customerProfile.order", { defaultValue: "Order" }),
    product: t("customerProfile.product", { defaultValue: "Product" }),
    game: t("customerProfile.game", { defaultValue: "Game" }),
    status: t("customerProfile.status", { defaultValue: "Status" }),
    total: t("customerProfile.total", { defaultValue: "Total" }),
    updated: t("customerProfile.updated", { defaultValue: "Updated" }),
  };
  return (
    <section className="ui-card" aria-labelledby="profile-orders">
      <CardHead id="profile-orders" title={label}>
        <CardLink to={`/admin/orders?customer=${path}`}>
          {t("customerProfile.allOrders", {
            defaultValue: "All orders from this customer",
          })}
        </CardLink>
      </CardHead>
      <CardBody
        error={orders.error}
        loading={orders.loading}
        retry={orders.reload}
        failed={t("customerProfile.ordersCouldNotLoad", {
          defaultValue: "We couldn't load the orders.",
        })}
        pending={t("customerProfile.loadingOrders", {
          defaultValue: "Loading orders…",
        })}
        empty={
          <p className="staff-panel-line">
            {t("customerProfile.noOrders", { defaultValue: "No orders yet" })}
          </p>
        }
      >
        {!rows
          ? null
          : rows.length > 0 && (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>{label}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{columns.order}</th>
                      <th scope="col">{columns.product}</th>
                      <th scope="col">{columns.game}</th>
                      <th scope="col">{columns.status}</th>
                      <th scope="col" data-end>
                        {columns.total}
                      </th>
                      <th scope="col">{columns.updated}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((order) => (
                      <tr key={order.id}>
                        <td data-label={columns.order}>
                          {/* As the orders list: the reference names the
                              link, never the product (§2.1 mono ID). */}
                          <Link
                            className="staff-mono"
                            to={`/admin/orders/${order.id}`}
                            aria-label={t("customerProfile.orderReference", {
                              defaultValue: "Order {{reference}}",
                              reference: order.id.slice(0, 8),
                            })}
                          >
                            {order.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td data-label={columns.product}>
                          <bdi>{productName(order, undefined, t)}</bdi>
                        </td>
                        <td data-label={columns.game}>
                          <GameTag game={order.slug}>{order.game_name}</GameTag>
                        </td>
                        <td data-label={columns.status}>
                          <Pill tone={finished(orderStaffTone(order))}>
                            {orderStatusName(order, t)}
                          </Pill>
                        </td>
                        <td data-label={columns.total} data-end>
                          {order.accepted_price ? (
                            <span className="staff-money">
                              {formatMoney(
                                order.accepted_price.amount_minor,
                                order.accepted_price.currency,
                              )}
                            </span>
                          ) : (
                            <span className="staff-subtle">
                              {t("customerProfile.notAgreed", {
                                defaultValue: "Not agreed",
                              })}
                            </span>
                          )}
                        </td>
                        <td data-label={columns.updated}>
                          <time
                            className="staff-num staff-small"
                            dateTime={order.updated_at}
                          >
                            {localDateTime(order.updated_at, locale)}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </CardBody>
    </section>
  );
}

function Offered({ path }: { path: string }) {
  const { t, locale } = useI18n("admin");
  const sold = useResource(
    `/admin/submissions?customer=${path}`,
    submissionListingSchema,
  );
  const rows = sold.data?.items;
  const label = t("customerProfile.accountsSold", {
    defaultValue: "Accounts offered for sale",
  });
  const columns = {
    title: t("customerProfile.listing", { defaultValue: "Account" }),
    game: t("customerProfile.game", { defaultValue: "Game" }),
    status: t("customerProfile.status", { defaultValue: "Status" }),
    updated: t("customerProfile.updated", { defaultValue: "Updated" }),
  };
  return (
    <section className="ui-card" aria-labelledby="profile-offered">
      <CardHead id="profile-offered" title={label}>
        <CardLink to={`/admin/submissions?state=&customer=${path}`}>
          {t("customerProfile.allSubmissions", {
            defaultValue: "All account submissions",
          })}
        </CardLink>
      </CardHead>
      <CardBody
        error={sold.error}
        loading={sold.loading}
        retry={sold.reload}
        failed={t("customerProfile.submissionsCouldNotLoad", {
          defaultValue: "We couldn't load the accounts offered for sale.",
        })}
        pending={t("customerProfile.loadingSubmissions", {
          defaultValue: "Loading accounts offered for sale…",
        })}
        empty={
          <StaffEmpty
            icon="tag"
            title={t("customerProfile.noAccountsSold", {
              defaultValue: "No accounts offered",
            })}
          >
            {t("customerProfile.noAccountsSoldDescription", {
              defaultValue:
                "Accounts this customer submits for sale appear here.",
            })}
          </StaffEmpty>
        }
      >
        {!rows
          ? null
          : rows.length > 0 && (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>{label}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{columns.title}</th>
                      <th scope="col">{columns.game}</th>
                      <th scope="col">{columns.status}</th>
                      <th scope="col">{columns.updated}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr key={item.id}>
                        <td data-label={columns.title}>
                          <Link to={`/admin/submissions/${item.id}`}>
                            <bdi>{item.title}</bdi>
                          </Link>
                        </td>
                        <td data-label={columns.game}>{item.game}</td>
                        <td data-label={columns.status}>
                          <Pill tone={submissionTone(item.state)}>
                            {submissionStateLabel(item.state, t)}
                          </Pill>
                        </td>
                        <td data-label={columns.updated}>
                          <time
                            className="staff-num staff-small"
                            dateTime={item.updated_at}
                          >
                            {localDateTime(item.updated_at, locale)}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </CardBody>
    </section>
  );
}

function Wallet({ path }: { path: string }) {
  const { t, locale, formatNumber } = useI18n("admin");
  const wallet = useResource(`/admin/finance/wallets/${path}`, walletSchema);
  const kpi = (label: string, value: string, note?: string) => (
    <div className="staff-kpi">
      <span className="staff-kpi-label">{label}</span>
      <span className="staff-kpi-value staff-money">{value}</span>
      {note && <span className="staff-small staff-subtle">{note}</span>}
    </div>
  );
  return (
    <>
      {wallet.error ? (
        <RegionError
          error={wallet.error}
          message={t("customerProfile.walletCouldNotLoad", {
            defaultValue: "We couldn't load the wallet.",
          })}
          retry={wallet.reload}
          busy={wallet.loading}
        />
      ) : !wallet.data ? (
        <p className="staff-panel-line" role="status">
          {t("customerProfile.loadingWallet", {
            defaultValue: "Loading wallet…",
          })}
        </p>
      ) : (
        <>
          {wallet.data.balance.frozen && (
            <Note tone="warning">
              {t("customerProfile.frozen", {
                defaultValue:
                  "Spending and withdrawals paused for Finance review.",
              })}
            </Note>
          )}
          <div className="staff-kpis">
            {kpi(
              t("customerProfile.availableCash", {
                defaultValue: "Available cash",
              }),
              usd(wallet.data.balance.available_minor, locale),
            )}
            {kpi(
              t("customerProfile.heldForWithdrawals", {
                defaultValue: "Held for withdrawals",
              }),
              usd(wallet.data.balance.held_minor, locale),
            )}
            {kpi(
              t("customerProfile.spendingCredit", {
                defaultValue: "Spending credit",
              }),
              usd(wallet.data.balance.promo_available_minor, locale),
              t("customerProfile.cannotBeWithdrawn", {
                defaultValue: "Cannot be withdrawn",
              }),
            )}
          </div>
          <div className="staff-links">
            <CardLink to={`/admin/finance/wallets/${path}`}>
              {t("customerProfile.walletRecord", {
                defaultValue: "Wallet record and credit grants",
              })}
            </CardLink>
            <CardLink to={`${financeViewPath("deposits")}?user_id=${path}`}>
              {t("customerProfile.deposits", {
                defaultValue: "All deposits, including unfinished",
              })}
            </CardLink>
            {wallet.data.withdrawals.length > 0 && (
              <CardLink
                to={`${financeViewPath("withdrawals")}?portal=customer&state=all&user_id=${path}`}
              >
                {t("customerProfile.withdrawals", {
                  count: wallet.data.withdrawals.length,
                  countLabel: formatNumber(wallet.data.withdrawals.length),
                  defaultValue_one: "{{countLabel}} withdrawal",
                  defaultValue_other: "{{countLabel}} withdrawals",
                })}
              </CardLink>
            )}
          </div>
        </>
      )}
      {/* Kept from card #527 (not drawn on the board): the wallet ledger. */}
      <WalletActivity endpoint={`/admin/finance/wallets/${path}/activity`} />
    </>
  );
}

/**
 * The staff customer profile (canvas AdmCustomer): the identity, then one
 * section at a time behind link tabs (`?section=`). Refunds and grants stay
 * on their own pages, linked here; access is managed in place.
 */
export default function CustomerProfile() {
  const { t, locale, formatNumber } = useI18n("admin");
  const id = useParams().id ?? "";
  const path = encodeURIComponent(id);
  const [params] = useSearchParams();
  const requested = params.get("section");
  const section: Section =
    sections.find((name) => name === requested) ?? "account";
  const profile = useResource(`/admin/customers/${path}`, profileSchema);
  const sessions = useResource(`/admin/users/${path}/sessions`, sessionsSchema);
  const access = useRecordParam("access");
  const heading = useRef<HTMLHeadingElement>(null);
  const [completed, setCompleted] = useState<string | null>(null);
  const account = profile.data;
  const name = account
    ? account.display_name || account.email
    : t("customerProfile.customer", { defaultValue: "Customer" });
  const tab = (name: Section) => {
    const next = new URLSearchParams(params);
    next.delete("access");
    if (name === "account") next.delete("section");
    else next.set("section", name);
    return next.size ? `?${next.toString()}` : "?";
  };
  const status = !account ? null : account.deleted ? (
    <Pill tone="closed">
      {t("customerProfile.erased", { defaultValue: "Profile erased" })}
    </Pill>
  ) : account.suspended ? (
    <Pill tone="problem">
      {t("customerProfile.suspended", { defaultValue: "Suspended" })}
    </Pill>
  ) : (
    <Pill tone="done">
      {t("customerProfile.active", { defaultValue: "Active" })}
    </Pill>
  );
  if (profile.error)
    return (
      <div className="staff-page">
        <RegionError
          error={profile.error}
          message={t("customerProfile.couldNotLoad", {
            defaultValue: "We couldn't load this customer.",
          })}
          retry={profile.reload}
          busy={profile.loading}
        />
      </div>
    );
  if (!account)
    return (
      <div className="staff-page">
        <p className="staff-panel-line" role="status">
          {t("customerProfile.loading", { defaultValue: "Loading customer…" })}
        </p>
      </div>
    );
  return (
    <div className="staff-page">
      <div className="customer-identity">
        <span className="customer-avatar" aria-hidden="true">
          {Array.from(name)[0]?.toLocaleUpperCase(locale)}
        </span>
        <span className="staff-cell customer-identity-name">
          <h2 ref={heading} tabIndex={-1} className="staff-name">
            <bdi>{name}</bdi>
          </h2>
          <bdi dir="ltr" className="staff-small staff-subtle">
            {account.email}
          </bdi>
        </span>
        {status}
        <span className="staff-mono staff-small staff-subtle">
          {account.id}
        </span>
      </div>
      <ViewTabs
        label={t("customerProfile.sections", {
          defaultValue: "Profile sections",
        })}
        items={[
          {
            to: tab("account"),
            current: section === "account",
            label: t("customerProfile.account", { defaultValue: "Account" }),
          },
          {
            to: tab("wallet"),
            current: section === "wallet",
            label: t("customerProfile.wallet", { defaultValue: "Wallet" }),
          },
          {
            to: tab("conversations"),
            current: section === "conversations",
            label: t("customerProfile.conversations", {
              defaultValue: "Conversations",
            }),
          },
          {
            to: tab("orders"),
            current: section === "orders",
            label: t("customerProfile.orders", { defaultValue: "Orders" }),
          },
          {
            to: tab("offered"),
            current: section === "offered",
            label: t("customerProfile.accountsSold", {
              defaultValue: "Accounts offered for sale",
            }),
          },
        ]}
      />
      {completed && <Note tone="info">{completed}</Note>}
      {section === "account" && (
        <>
          <section className="ui-card" aria-labelledby="profile-account">
            <CardHead
              id="profile-account"
              title={t("customerProfile.account", { defaultValue: "Account" })}
            >
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to={access.href(account.id)}
                preventScrollReset
              >
                {t("customerProfile.manageAccess", {
                  defaultValue: "Manage access and sessions",
                })}
              </Link>
            </CardHead>
            <dl className="staff-facts">
              <div>
                <dt>{t("customerProfile.email", { defaultValue: "Email" })}</dt>
                <dd>
                  <bdi dir="ltr">{account.email}</bdi>
                </dd>
              </div>
              <div>
                <dt>
                  {t("customerProfile.verified", { defaultValue: "Verified" })}
                </dt>
                <dd>
                  {account.email_verified ? (
                    <DotStatus tone="ok">
                      {t("customerProfile.verified", {
                        defaultValue: "Verified",
                      })}
                    </DotStatus>
                  ) : (
                    <DotStatus tone="warn">
                      {t("customerProfile.unverified", {
                        defaultValue: "Unverified",
                      })}
                    </DotStatus>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {t("customerProfile.signIn", { defaultValue: "Sign-in" })}
                </dt>
                <dd>
                  {account.sign_in_methods.length
                    ? account.sign_in_methods
                        .map((method) =>
                          method === "google"
                            ? t("customerProfile.google", {
                                defaultValue: "Google",
                              })
                            : t("customerProfile.emailCode", {
                                defaultValue: "Email code",
                              }),
                        )
                        .join(" · ")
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
                  <time className="staff-num" dateTime={account.created_at}>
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
                <dd>{status}</dd>
              </div>
              <div>
                <dt>
                  {t("customerProfile.sessions", {
                    defaultValue: "Signed-in sessions",
                  })}
                </dt>
                <dd className="staff-num">
                  {sessions.error
                    ? t("customerProfile.sessionsUnavailable", {
                        defaultValue: "Unavailable",
                      })
                    : sessions.data
                      ? formatNumber(sessions.data.sessions.length)
                      : "…"}
                </dd>
              </div>
            </dl>
          </section>
          <Conversations path={path} limit={preview} />
          <Orders path={path} limit={preview} />
        </>
      )}
      {section === "wallet" && <Wallet path={path} />}
      {section === "conversations" && <Conversations path={path} />}
      {section === "orders" && <Orders path={path} />}
      {section === "offered" && <Offered path={path} />}
      {access.id && (
        <ManageAccessDialog
          key={`${access.id}:${String(account.suspended)}`}
          user={access.id === account.id ? account : undefined}
          missing={t("customerProfile.accessMissing", {
            defaultValue: "This link is for another account.",
          })}
          onClose={access.close}
          fallbackFocus={heading}
          refresh={async (message) => {
            setCompleted(`${name}: ${message}`);
            profile.reload();
            sessions.reload();
            await Promise.resolve();
          }}
        />
      )}
    </div>
  );
}
