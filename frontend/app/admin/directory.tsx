import { roleLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ContextType,
} from "react";
import { useSearchParams } from "../portal-router";
import { z } from "../validation";
import { AuthorizedIdentity } from "../identity/frame";
import { focusValidationTarget } from "../ui/form-validation";
import { errorMessage, userSchema, type User } from "../identity/api";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { useResource } from "../orders/resource";
import { StatusBadge } from "../ui/primitives";
import { ListPill, pillText } from "../ui/list-rows";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
  type RowAction,
} from "../ui/data-table";
import { UserAccess } from "./user-controls";
import { RecordDialog, useRecordParam } from "./record-dialog";
import StaffInvitation from "./staff-invitation";
import { Disclosure } from "../ui/primitives/disclosure";
// Card #150: the customer directory adds order activity to each person.
const directoryUser = userSchema.extend({
  order_count: z.number().int().min(0).optional(),
  last_order_at: z.string().optional(),
});
type DirectoryUser = z.infer<typeof directoryUser>;
const pageSchema = z.object({
  users: z.array(directoryUser),
  next: z.string(),
});
function DirectoryView({
  identity,
  audience,
  showAudience,
}: {
  identity: NonNullable<ContextType<typeof AuthorizedIdentity>>;
  audience: "customer" | "booster" | "admin";
  showAudience: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("admin");
  const [params, setParams] = useSearchParams();
  // Applied filters live in the URL (§6.9 ListFilters).
  const values: FilterValues = Object.fromEntries(
    (["search", "state", "role"] as const).flatMap((key) => {
      const value = params.get(key);
      return value && (key !== "role" || audience === "admin")
        ? [[key, value]]
        : [];
    }),
  );
  const query = new URLSearchParams({
    search: params.get("search") ?? "",
    state: params.get("state") ?? "",
    role: params.get("role") ?? "",
    portal_filter: audience,
    after: params.get("after") ?? "",
  });
  const resource = useResource(`/admin/users?${query.toString()}`, pageSchema);
  const heading = useRef<HTMLHeadingElement>(null);
  const accessHeading = useRef<HTMLHeadingElement>(null);
  const record = useRecordParam("access");
  const closeRecord = record.close;
  const pendingFocus = useRef<string | null>(null);
  const [completed, setCompleted] = useState<{
    id: string;
    message: string;
    revision: number;
  } | null>(null);
  const users = resource.error ? null : (resource.data?.users ?? null);
  const selected = users?.find((user) => user.id === record.id);
  // After an access change the refreshed identity keeps focus in its record
  // view; when it is gone (or the read failed) the record closes and focus
  // returns to the directory heading.
  useEffect(() => {
    if (resource.loading || pendingFocus.current === null) return;
    const present =
      !resource.error &&
      resource.data?.users.some((user) => user.id === pendingFocus.current);
    pendingFocus.current = null;
    if (present) focusValidationTarget(accessHeading.current);
    else {
      closeRecord();
      focusValidationTarget(heading.current);
    }
  }, [resource.loading, resource.data, resource.error, closeRecord]);
  const owner = identity.session.capabilities.includes("owner");
  const name = (user: User) => user.display_name || user.email;
  const columns: Column<DirectoryUser>[] = [
    {
      key: "name",
      header: t("admin:copy.name", { defaultValue: "Name" }),
      cell: name,
    },
    {
      key: "email",
      header: t("admin:copy.email", { defaultValue: "Email" }),
      cell: (user) => user.email,
    },
    {
      key: "role",
      header: t("admin:copy.role", { defaultValue: "Role" }),
      // AB1: a role in plain words, never a raw key.
      cell: (user) => pillText(roleLabel(user.role, t)),
      defaultHidden: audience !== "admin",
    },
    {
      key: "state",
      header: t("admin:copy.account", { defaultValue: "Account" }),
      // Admin tables omit the default state (R-004): an active account
      // shows nothing; only the exceptions carry a status.
      cell: (user) =>
        user.deleted ? (
          <ListPill tone="closed">
            {t("directory.profileErased", { defaultValue: "Profile erased" })}
          </ListPill>
        ) : user.suspended ? (
          <StatusBadge tone="warning">
            {t("directory.suspended", { defaultValue: "Suspended" })}
          </StatusBadge>
        ) : null,
    },
    {
      key: "verified",
      header: t("admin:copy.email", { defaultValue: "Email" }),
      cell: (user) =>
        user.email_verified
          ? t("admin:copy.verified", { defaultValue: "Verified" })
          : t("admin:copy.unverified", { defaultValue: "Unverified" }),
      defaultHidden: true,
    },
    {
      key: "mfa",
      header: t("admin:copy.authenticator", { defaultValue: "Authenticator" }),
      cell: (user) =>
        user.mfa_enabled
          ? t("admin:copy.on", { defaultValue: "On" })
          : t("admin:copy.off", { defaultValue: "Off" }),
      defaultHidden: audience === "customer",
    },
    // Card #150: what a customer has bought, and when they last did.
    ...(audience === "customer"
      ? ([
          {
            key: "orders",
            header: t("directory.orders", { defaultValue: "Paid orders" }),
            numeric: true,
            cell: (user) =>
              user.order_count === undefined
                ? null
                : formatNumber(user.order_count),
          },
          {
            key: "lastOrder",
            header: t("directory.lastOrder", {
              defaultValue: "Last paid order",
            }),
            // Empty with no orders: the Orders cell already says 0.
            cell: (user) =>
              user.last_order_at ? (
                <time dateTime={user.last_order_at}>
                  {localDateTime(user.last_order_at, locale)}
                </time>
              ) : null,
          },
        ] satisfies Column<DirectoryUser>[])
      : []),
    {
      key: "id",
      header: t("admin:copy.userID", { defaultValue: "User ID" }),
      cell: (user) => <span className="data-table-mono">{user.id}</span>,
      defaultHidden: true,
    },
  ];
  // Customers open their profile (#527) and boosters their wallet record;
  // staff have neither, so their row opens the access record view.
  const personRecord = (user: User) =>
    user.portal === "admin"
      ? null
      : user.portal === "customer"
        ? `/admin/customers/${user.id}`
        : `/admin/finance/wallets/${user.id}`;
  const rowActions = (user: User): RowAction[] => [
    ...(personRecord(user)
      ? [
          {
            label: t("admin:copy.manageAccess", {
              defaultValue: "Manage access",
            }),
            to: record.href(user.id),
          },
        ]
      : []),
    ...(user.portal === "customer"
      ? [
          {
            label: t("admin:copy.orderHistory", {
              defaultValue: "Order history",
            }),
            to: `/admin/orders?customer=${user.id}`,
          },
          {
            label: t("admin:copy.supportHistory", {
              defaultValue: "Support history",
            }),
            to: `/admin/support?customer=${user.id}`,
          },
        ]
      : user.portal === "booster"
        ? [
            {
              label: t("admin:copy.earningsAgreements", {
                defaultValue: "Earnings agreements",
              }),
              to: `/admin/finance/booster-earnings?user_id=${user.id}`,
            },
            {
              label: t("admin:copy.assignedWork", {
                defaultValue: "Assigned work",
              }),
              to: `/admin/orders?assigned=${user.id}`,
            },
          ]
        : []),
  ];
  return (
    <section className="staff-directory">
      <h2
        ref={heading}
        tabIndex={-1}
        className={showAudience ? undefined : "sr-only"}
      >
        {audience === "customer"
          ? t("admin:copy.customerDirectory", {
              defaultValue: "Customer directory",
            })
          : audience === "booster"
            ? t("admin:copy.boosterDirectory", {
                defaultValue: "Booster directory",
              })
            : t("admin:copy.staffDirectory", {
                defaultValue: "Staff directory",
              })}
      </h2>
      <p>
        {audience === "customer"
          ? t("admin:copy.findCustomerWalletsOrdersAndSupportHistory", {
              defaultValue:
                "Find customer wallets, orders and support history.",
            })
          : audience === "booster"
            ? t(
                "admin:copy.findBoosterWorkEarningsAgreementsAndSeparateWallets",
                {
                  defaultValue:
                    "Find booster work, earnings agreements and separate wallets.",
                },
              )
            : t(
                "admin:copy.manageStaffAuthorityAndAccountSecurityStaffAccessIdentitiesDoNotHaveWallets",
                {
                  defaultValue:
                    "Manage staff authority and account security. Staff access identities do not have wallets.",
                },
              )}
      </p>
      {audience !== "customer" &&
        identity.session.capabilities.includes("owner") && (
          <Disclosure
            className="staff-invitation-disclosure"
            data-edit-entry
            summary={t("admin:copy.addStaffAccess", {
              defaultValue: "Add staff access",
            })}
          >
            <StaffInvitation refresh={resource.reload} />
          </Disclosure>
        )}
      <ListFilters
        title={
          audience === "customer"
            ? t("admin:directory.filterCustomers", {
                defaultValue: "Filter customers",
              })
            : audience === "booster"
              ? t("admin:directory.filterBoosters", {
                  defaultValue: "Filter boosters",
                })
              : t("admin:directory.filterStaff", {
                  defaultValue: "Filter staff",
                })
        }
        values={values}
        search={{
          key: "search",
          label: t("admin:copy.searchEmailDisplayNameOrFullUserID", {
            defaultValue: "Search email, display name or full user ID",
          }),
        }}
        fields={[
          {
            key: "state",
            label: t("admin:copy.accountState", {
              defaultValue: "Account state",
            }),
            options: [
              [
                "",
                t("admin:copy.allAccounts", { defaultValue: "All accounts" }),
              ],
              ["active", t("admin:copy.active", { defaultValue: "Active" })],
              [
                "suspended",
                t("admin:copy.suspended", { defaultValue: "Suspended" }),
              ],
              [
                "deleted",
                t("admin:copy.erasedProfiles", {
                  defaultValue: "Erased profiles",
                }),
              ],
            ],
          },
          ...(audience === "admin"
            ? [
                {
                  key: "role",
                  label: t("admin:copy.role", { defaultValue: "Role" }),
                  options: [
                    [
                      "",
                      t("admin:copy.allRoles", { defaultValue: "All roles" }),
                    ],
                    [
                      "administrator",
                      t("admin:copy.administrator", {
                        defaultValue: "Administrator",
                      }),
                    ],
                    ["owner", t("admin:copy.owner", { defaultValue: "Owner" })],
                  ] as const,
                },
              ]
            : []),
        ]}
        apply={(next) => {
          setParams({ ...next, portal_filter: audience });
        }}
      />
      {completed && <p role="status">{completed.message}</p>}
      {/* Round 12 (L3): announced, not painted. The line took a row above
          the table until the read answered, then went, pulling the table up
          (CLS 0.01–0.02); the table shows its own skeleton meanwhile. */}
      {resource.loading && (
        <p role="status" className="ui-visually-hidden">
          {t("directory.loadingIdentities", {
            defaultValue: "Loading identities…",
          })}
        </p>
      )}
      <DataTable<DirectoryUser>
        id={`admin-directory-${audience}`}
        label={
          audience === "customer"
            ? t("admin:copy.customers", { defaultValue: "Customers" })
            : audience === "booster"
              ? t("ui:workspaceNavigation.boosters", {
                  defaultValue: "Boosters",
                })
              : t("ui:workspaceNavigation.staff", { defaultValue: "Staff" })
        }
        columns={columns}
        rows={users}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error, t, locale) : null}
        onRetry={resource.reload}
        rowKey={(user) => user.id}
        rowName={name}
        // R-091 (round 9, G4): below 1024 a card: the name link, an
        // account-state pill only for an exception, then the facts that
        // have a value (no empty "Account" row).
        card={(user) => ({
          badge: user.deleted ? (
            <ListPill tone="closed">
              {t("directory.profileErased", { defaultValue: "Profile erased" })}
            </ListPill>
          ) : user.suspended ? (
            <StatusBadge tone="warning">
              {t("directory.suspended", { defaultValue: "Suspended" })}
            </StatusBadge>
          ) : undefined,
          lines: [
            [
              user.email,
              audience === "admin" ? pillText(roleLabel(user.role, t)) : "",
              audience === "customer"
                ? ""
                : user.mfa_enabled
                  ? t("directory.authenticatorOn", {
                      defaultValue: "Authenticator on",
                    })
                  : t("directory.authenticatorOff", {
                      defaultValue: "Authenticator off",
                    }),
            ]
              .filter(Boolean)
              .join(" · "),
            // Card #150: the Orders and Last order facts, as on the table.
            audience === "customer" && user.order_count !== undefined
              ? [
                  t("directory.orderCount", {
                    defaultValue: "{{countLabel}} paid orders",
                    count: user.order_count,
                    countLabel: formatNumber(user.order_count),
                  }),
                  user.last_order_at
                    ? t("directory.lastOrderOn", {
                        defaultValue: "Last paid order {{date}}",
                        date: localDateTime(user.last_order_at, locale),
                      })
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "",
          ].filter(Boolean),
        })}
        rowLink={(user) => ({
          to: personRecord(user) ?? record.href(user.id),
          label: name(user),
        })}
        rowActions={rowActions}
        toolbar={
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            {t("directory.refreshDirectory", {
              defaultValue: "Refresh directory",
            })}
          </button>
        }
        empty={{
          title: t("admin:copy.noMatchingIdentities", {
            defaultValue: "No matching identities",
          }),
          description: t("admin:copy.adjustTheSearchRoleOrAccountState", {
            defaultValue: "Adjust the search, role or account state.",
          }),
        }}
      />
      {users && (
        <TablePagination
          count={users.length}
          next={resource.data?.next ?? ""}
          noun={["identity", "identities"]}
          label={t("directory.directoryPages", {
            defaultValue: "Directory pages",
          })}
        />
      )}
      <RecordDialog
        open={!!record.id && !!users}
        found={!!selected}
        title={
          selected
            ? t("admin:directory.accessName", {
                defaultValue: "Access: {{name}}",
                name: name(selected),
              })
            : t("admin:copy.access", { defaultValue: "Access" })
        }
        missing={t("admin:directory.missing", {
          defaultValue:
            "This person is not on the current page. Change the search or page to find them.",
        })}
        onClose={record.close}
        fallbackFocus={heading}
      >
        {selected && (
          <UserAccess
            key={`${selected.id}:${selected.role}:${String(selected.suspended)}:${completed?.id === selected.id ? String(completed.revision) : "0"}`}
            user={selected}
            owner={owner}
            headingRef={accessHeading}
            refresh={async (message) => {
              pendingFocus.current = selected.id;
              setCompleted((previous) => ({
                id: selected.id,
                message: `${name(selected)}: ${message}`,
                revision: (previous?.revision ?? 0) + 1,
              }));
              resource.reload();
              await identity.refresh();
            }}
          />
        )}
      </RecordDialog>
    </section>
  );
}

export default function Directory({
  audience = "customer",
}: {
  audience?: "customer" | "booster" | "admin";
}) {
  const identity = useContext(AuthorizedIdentity);
  const [params] = useSearchParams();
  const legacy = params.get("portal_filter");
  const legacyRole = params.get("role");
  const selected =
    legacy === "admin" || legacy === "booster"
      ? legacy
      : audience === "customer" &&
          (legacyRole === "administrator" || legacyRole === "owner")
        ? "admin"
        : audience === "customer" && legacyRole === "booster"
          ? "booster"
          : audience;
  return identity ? (
    <DirectoryView
      key={selected}
      identity={identity}
      audience={selected}
      showAudience={selected !== audience}
    />
  ) : null;
}
