import { useI18n } from "../i18n/provider";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ContextType,
} from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { AuthorizedIdentity } from "../identity/frame";
import { focusValidationTarget } from "../ui/form-validation";
import { userSchema, type User } from "../identity/api";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { DotStatus } from "../ui/primitives/surfaces";
import { localDateTime } from "../ui/data-table";
import { ChangeRoleDialog, ManageAccessDialog } from "./user-controls";
import {
  exposedSearch,
  personalSearch,
  recallSearch,
  rememberSearch,
} from "./directory-search";
import { useRecordParam } from "./record-dialog";
import AddStaffDialog from "./staff-invitation";
import {
  PageActions,
  StaffLead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "./staff-page";
// Card #150: the customer directory adds order activity to each person.
const directoryUser = userSchema.extend({
  order_count: z.number().int().min(0).optional(),
  last_order_at: z.string().optional(),
});
const pageSchema = z.object({
  users: z.array(directoryUser),
  next: z.string(),
});
type Audience = "customer" | "booster" | "admin";

/**
 * Old links into the customer directory (`?portal_filter=` or `?role=`)
 * still open the matching people list.
 */
function useAudience(audience: Audience): Audience {
  const [params] = useSearchParams();
  const legacy = params.get("portal_filter");
  const legacyRole = params.get("role");
  return legacy === "admin" || legacy === "booster"
    ? legacy
    : audience === "customer" &&
        (legacyRole === "administrator" || legacyRole === "owner")
      ? "admin"
      : audience === "customer" && legacyRole === "booster"
        ? "booster"
        : audience;
}

export function DirectoryLead(props: { audience: Audience }) {
  const { t } = useI18n("admin");
  const audience = useAudience(props.audience);
  return (
    <StaffLead>
      {audience === "customer"
        ? t("admin:copy.findCustomerWalletsOrdersAndSupportHistory", {
            defaultValue: "Find customer wallets, orders and support history.",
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
    </StaffLead>
  );
}

function DirectoryView({
  identity,
  audience,
}: {
  identity: NonNullable<ContextType<typeof AuthorizedIdentity>>;
  audience: Audience;
}) {
  const { t, locale, formatNumber } = useI18n("admin");
  const [params, setParams] = useSearchParams();
  const self = identity.session.user?.id;
  const actor = self ?? "";
  const access = useRecordParam("access");
  const roleRecord = useRecordParam("change-role");
  const address = params.get("search") ?? "";
  // A link opened in another tab or browser has no text behind its reference;
  // the record it opens is then found by ID, and the list starts at page 1.
  const recalled = recallSearch(actor, address);
  const lost = recalled === null;
  const record = access.id || roleRecord.id;
  const search = recalled ?? record;
  useEffect(() => {
    if (!lost) return;
    setParams(
      (next) => {
        for (const page of ["after", "offset", "pages"]) next.delete(page);
        if (!record) next.delete("search");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }, [lost, record, setParams]);
  const exposed = exposedSearch(address);
  useEffect(() => {
    if (!exposed) return;
    setParams(
      (next) => {
        next.set("search", rememberSearch(actor, address));
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }, [exposed, actor, address, setParams]);
  const filters = {
    search,
    state: params.get("state") ?? "",
    role: audience === "admin" ? (params.get("role") ?? "") : "",
    portal_filter: audience,
    after: lost ? "" : (params.get("after") ?? ""),
  };
  const personal = personalSearch(search);
  const resource = useResource(
    personal
      ? "/admin/users/search"
      : `/admin/users?${new URLSearchParams(filters).toString()}`,
    pageSchema,
    null,
    personal ? JSON.stringify(filters) : undefined,
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const adding = useRecordParam("add");
  const closeAccess = access.close;
  const pendingFocus = useRef<string | null>(null);
  const [completed, setCompleted] = useState<string | null>(null);
  const users = resource.error ? null : (resource.data?.users ?? null);
  const owner = identity.session.capabilities.includes("owner");
  // After an access change the record stays open while the person is still
  // on the page; when they are gone the record closes and focus returns to
  // the directory heading.
  useEffect(() => {
    if (resource.loading || pendingFocus.current === null) return;
    const present =
      !resource.error &&
      resource.data?.users.some((user) => user.id === pendingFocus.current);
    pendingFocus.current = null;
    if (!present) {
      closeAccess();
      focusValidationTarget(heading.current);
    }
  }, [resource.loading, resource.data, resource.error, closeAccess]);
  const w =
    audience === "customer"
      ? columnWidths.customer
      : audience === "booster"
        ? columnWidths.booster
        : columnWidths.admin;
  // An erased profile has neither: it is named by its state (designer r1).
  const name = (user: User) =>
    user.display_name ||
    user.email ||
    t("directory.erasedProfile", { defaultValue: "Erased profile" });
  const refresh = async (user: User, message: string) => {
    pendingFocus.current = user.id;
    setCompleted(`${name(user)}: ${message}`);
    resource.reload();
    await identity.refresh();
  };
  const missing = t("admin:directory.missing", {
    defaultValue:
      "This person is not on the current page. Change the search or page to find them.",
  });
  const apply = (key: string, value: string) => {
    setParams((next) => {
      if (value)
        next.set(key, key === "search" ? rememberSearch(actor, value) : value);
      else next.delete(key);
      for (const page of ["after", "offset", "pages"]) next.delete(page);
      if (audience !== "customer") next.set("portal_filter", audience);
      return next;
    });
  };
  // Customers open their profile (#527) and boosters their wallet record;
  // staff have neither.
  const personRecord = (user: User) =>
    user.portal === "customer"
      ? `/admin/customers/${user.id}`
      : user.portal === "booster"
        ? `/admin/finance/wallets/${user.id}`
        : null;
  const labels = {
    person:
      audience === "customer"
        ? t("directory.customer", { defaultValue: "Customer" })
        : audience === "booster"
          ? t("directory.booster", { defaultValue: "Booster" })
          : t("directory.staff", { defaultValue: "Staff" }),
    role: t("admin:copy.role", { defaultValue: "Role" }),
    account: t("admin:copy.account", { defaultValue: "Account" }),
    verified: t("admin:copy.verified", { defaultValue: "Verified" }),
    mfa: t("admin:copy.authenticator", { defaultValue: "Authenticator" }),
    orders: t("directory.orders", { defaultValue: "Paid orders" }),
    lastOrder: t("directory.lastOrder", { defaultValue: "Last paid order" }),
    id: t("admin:copy.userID", { defaultValue: "User ID" }),
    actions: t("directory.actions", { defaultValue: "Actions" }),
  };
  const title =
    audience === "customer"
      ? t("admin:copy.customerDirectory", {
          defaultValue: "Customer directory",
        })
      : audience === "booster"
        ? t("admin:copy.boosterDirectory", {
            defaultValue: "Booster directory",
          })
        : t("admin:copy.staffDirectory", { defaultValue: "Staff directory" });
  const stateOptions = [
    ["", t("admin:copy.allAccounts", { defaultValue: "All accounts" })],
    ["active", t("admin:copy.active", { defaultValue: "Active" })],
    ["suspended", t("admin:copy.suspended", { defaultValue: "Suspended" })],
    ...(audience === "customer"
      ? [
          [
            "deleted",
            t("admin:copy.erasedProfiles", {
              defaultValue: "Erased profiles",
            }),
          ] as const,
        ]
      : []),
  ] as const;
  const selected = (id: string) => users?.find((user) => user.id === id);
  const accessUser = selected(access.id);
  const roleUser = selected(roleRecord.id);
  return (
    <div className="staff-page">
      <PageActions>
        <div className="staff-row-buttons">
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
          {audience !== "customer" && owner && (
            <span className="staff-row-buttons" data-edit-entry>
              <Pill tone="closed">
                {t("administration.owner", { defaultValue: "Owner" })}
              </Pill>
              <Link
                className="btn"
                data-variant="primary"
                to={adding.href("staff")}
                preventScrollReset
              >
                {t("admin:copy.addStaffAccess", {
                  defaultValue: "Add staff access",
                })}
              </Link>
            </span>
          )}
        </div>
      </PageActions>
      <section className="staff-section" aria-labelledby="directory-heading">
        <h2
          id="directory-heading"
          ref={heading}
          tabIndex={-1}
          className="staff-h3"
        >
          {title}
        </h2>
        <StaffFilters
          label={t("directory.filterThisList", {
            defaultValue: "Filter this list",
          })}
          search={{
            key: "search",
            label: t("admin:copy.searchEmailDisplayNameOrFullUserID", {
              defaultValue: "Search email, display name or full user ID",
            }),
            value: search,
          }}
          selects={[
            ...(audience === "admin"
              ? [
                  {
                    key: "role",
                    label: labels.role,
                    value: params.get("role") ?? "",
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
                      [
                        "owner",
                        t("admin:copy.owner", { defaultValue: "Owner" }),
                      ],
                    ] as const,
                  },
                ]
              : []),
            {
              key: "state",
              label: t("admin:copy.accountState", {
                defaultValue: "Account state",
              }),
              value: params.get("state") ?? "",
              options: stateOptions,
            },
          ]}
          apply={apply}
        />
        {completed && <Note tone="info">{completed}</Note>}
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("directory.couldNotLoad", {
              defaultValue: "We couldn't load the directory.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !users ? (
          <p className="staff-panel-line" role="status">
            {t("directory.loadingIdentities", {
              defaultValue: "Loading identities…",
            })}
          </p>
        ) : users.length === 0 ? (
          <StaffEmpty
            title={t("admin:copy.noMatchingIdentities", {
              defaultValue: "No matching identities",
            })}
          >
            {t("admin:copy.adjustTheSearchRoleOrAccountState", {
              defaultValue: "Adjust the search, role or account state.",
            })}
          </StaffEmpty>
        ) : (
          <div className="staff-table-wrap">
            <table className="staff-t" aria-busy={resource.loading}>
              <caption>{title}</caption>
              <thead>
                <tr>
                  <th scope="col" data-w={w.person}>
                    {labels.person}
                  </th>
                  {audience === "admin" && (
                    <th scope="col" data-w={w.role}>
                      {labels.role}
                    </th>
                  )}
                  <th scope="col" data-w={w.account}>
                    {labels.account}
                  </th>
                  {audience !== "admin" && (
                    <th scope="col" data-w={w.verified}>
                      {labels.verified}
                    </th>
                  )}
                  <th scope="col" data-w={w.mfa}>
                    {labels.mfa}
                  </th>
                  {audience === "customer" && (
                    <>
                      <th scope="col" data-w={w.orders}>
                        {labels.orders}
                      </th>
                      <th scope="col" data-w={w.lastOrder}>
                        {labels.lastOrder}
                      </th>
                    </>
                  )}
                  {audience !== "admin" && (
                    <th scope="col" data-w={w.id}>
                      {labels.id}
                    </th>
                  )}
                  <th scope="col" data-w={w.actions}>
                    <span className="ui-visually-hidden">{labels.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const record = personRecord(user);
                  return (
                    <tr key={user.id}>
                      <td data-label={labels.person}>
                        <span className="staff-cell">
                          {record ? (
                            <Link
                              className="staff-name staff-name-link"
                              to={record}
                            >
                              {name(user)}
                            </Link>
                          ) : (
                            <span className="staff-name">{name(user)}</span>
                          )}
                          <span className="staff-small staff-subtle">
                            {user.email}
                          </span>
                        </span>
                      </td>
                      {audience === "admin" && (
                        <td data-label={labels.role}>
                          {user.role === "owner" ? (
                            <Pill tone="done">
                              {t("admin:copy.owner", { defaultValue: "Owner" })}
                            </Pill>
                          ) : (
                            <Pill tone="closed">
                              {t("admin:copy.administrator", {
                                defaultValue: "Administrator",
                              })}
                            </Pill>
                          )}
                        </td>
                      )}
                      <td data-label={labels.account}>
                        {user.deleted ? (
                          <Pill tone="closed">
                            {t("directory.erasedProfile", {
                              defaultValue: "Erased profile",
                            })}
                          </Pill>
                        ) : user.suspended ? (
                          <Pill tone="problem">
                            {t("directory.suspended", {
                              defaultValue: "Suspended",
                            })}
                          </Pill>
                        ) : (
                          <Pill tone="done">
                            {t("admin:copy.active", { defaultValue: "Active" })}
                          </Pill>
                        )}
                      </td>
                      {audience !== "admin" && (
                        <td data-label={labels.verified}>
                          {user.deleted ? (
                            <span
                              aria-label={t("directory.notApplicable", {
                                defaultValue: "Not applicable",
                              })}
                            >
                              —
                            </span>
                          ) : user.email_verified ? (
                            <DotStatus tone="ok">
                              {t("admin:copy.verified", {
                                defaultValue: "Verified",
                              })}
                            </DotStatus>
                          ) : (
                            <DotStatus tone="warn">
                              {t("admin:copy.unverified", {
                                defaultValue: "Unverified",
                              })}
                            </DotStatus>
                          )}
                        </td>
                      )}
                      <td data-label={labels.mfa}>
                        {user.mfa_enabled ? (
                          <DotStatus tone="ok">
                            {t("admin:copy.on", { defaultValue: "On" })}
                          </DotStatus>
                        ) : audience === "customer" ? (
                          <DotStatus>
                            {t("admin:copy.off", { defaultValue: "Off" })}
                          </DotStatus>
                        ) : (
                          <DotStatus tone="warn">
                            {t("directory.notSetUp", {
                              defaultValue: "Not set up",
                            })}
                          </DotStatus>
                        )}
                      </td>
                      {audience === "customer" && (
                        <>
                          <td data-label={labels.orders}>
                            <span className="staff-num">
                              {user.order_count === undefined
                                ? "—"
                                : formatNumber(user.order_count)}
                            </span>
                          </td>
                          <td data-label={labels.lastOrder}>
                            {user.last_order_at ? (
                              <time
                                className="staff-num staff-small"
                                dateTime={user.last_order_at}
                              >
                                {localDateTime(user.last_order_at, locale)}
                              </time>
                            ) : (
                              "—"
                            )}
                          </td>
                        </>
                      )}
                      {audience !== "admin" && (
                        <td data-label={labels.id}>
                          <span className="staff-mono staff-small">
                            {user.id}
                          </span>
                        </td>
                      )}
                      <td data-label="" data-end>
                        {audience === "admin" ? (
                          <span className="staff-row-buttons">
                            <Link
                              className="btn"
                              data-variant="quiet"
                              data-size="sm"
                              to={access.href(user.id)}
                              preventScrollReset
                              aria-label={t("directory.manageAccessFor", {
                                defaultValue: "Manage access for {{name}}",
                                name: name(user),
                              })}
                            >
                              {t("admin:copy.manageAccess", {
                                defaultValue: "Manage access",
                              })}
                            </Link>
                            {owner &&
                              !user.deleted &&
                              user.email_verified &&
                              user.id !== self && (
                                <Link
                                  className="btn"
                                  data-variant="secondary"
                                  data-size="sm"
                                  data-edit-entry
                                  to={roleRecord.href(user.id)}
                                  preventScrollReset
                                  aria-label={t("directory.changeRoleFor", {
                                    defaultValue: "Change role for {{name}}",
                                    name: name(user),
                                  })}
                                >
                                  {t("userControls.changeRole", {
                                    defaultValue: "Change role",
                                  })}
                                </Link>
                              )}
                          </span>
                        ) : (
                          <span className="staff-row-actions">
                            <Link
                              to={access.href(user.id)}
                              preventScrollReset
                              aria-label={t("directory.manageAccessFor", {
                                defaultValue: "Manage access for {{name}}",
                                name: name(user),
                              })}
                            >
                              {t("admin:copy.manageAccess", {
                                defaultValue: "Manage access",
                              })}
                            </Link>
                            {audience === "customer" ? (
                              <>
                                <Link
                                  to={`/admin/orders?customer=${user.id}`}
                                  aria-label={t("directory.orderHistoryFor", {
                                    defaultValue: "Order history for {{name}}",
                                    name: name(user),
                                  })}
                                >
                                  {t("admin:copy.orderHistory", {
                                    defaultValue: "Order history",
                                  })}
                                </Link>
                                <Link
                                  to={`/admin/support?customer=${user.id}`}
                                  aria-label={t("directory.supportHistoryFor", {
                                    defaultValue:
                                      "Support history for {{name}}",
                                    name: name(user),
                                  })}
                                >
                                  {t("admin:copy.supportHistory", {
                                    defaultValue: "Support history",
                                  })}
                                </Link>
                              </>
                            ) : (
                              <>
                                <Link
                                  to={`/admin/finance/booster-earnings?user_id=${user.id}`}
                                  aria-label={t("directory.earningsFor", {
                                    defaultValue:
                                      "Earnings agreements for {{name}}",
                                    name: name(user),
                                  })}
                                >
                                  {t("admin:copy.earningsAgreements", {
                                    defaultValue: "Earnings agreements",
                                  })}
                                </Link>
                                <Link
                                  to={`/admin/orders?assigned=${user.id}`}
                                  aria-label={t("directory.assignedWorkFor", {
                                    defaultValue: "Assigned work for {{name}}",
                                    name: name(user),
                                  })}
                                >
                                  {t("admin:copy.assignedWork", {
                                    defaultValue: "Assigned work",
                                  })}
                                </Link>
                              </>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {users && (
          <StaffPager
            label={t("directory.directoryPages", {
              defaultValue: "Directory pages",
            })}
            count={users.length}
            next={resource.data?.next ?? ""}
            nextLabel={
              audience === "customer"
                ? t("directory.nextCustomers", {
                    defaultValue: "Next customers",
                  })
                : audience === "booster"
                  ? t("directory.nextBoosters", {
                      defaultValue: "Next boosters",
                    })
                  : t("directory.nextStaff", { defaultValue: "Next staff" })
            }
          />
        )}
      </section>
      {/* After the list loads: below a loading line it would be pushed
          down by the rows (a 0.10 layout shift at 390). */}
      {audience === "booster" && users && (
        <Note tone="info">
          {t("directory.boosterNeedsAuthenticator", {
            defaultValue:
              "A booster needs an active account with an authenticator set up before they can take orders.",
          })}
        </Note>
      )}
      {access.id && users && (
        <ManageAccessDialog
          key={`${access.id}:${String(accessUser?.suspended)}`}
          user={accessUser}
          missing={missing}
          onClose={access.close}
          fallbackFocus={heading}
          refresh={(message) =>
            accessUser ? refresh(accessUser, message) : Promise.resolve()
          }
        />
      )}
      {owner && audience === "admin" && roleRecord.id && users && (
        <ChangeRoleDialog
          key={roleRecord.id}
          user={roleUser}
          missing={missing}
          onClose={roleRecord.close}
          fallbackFocus={heading}
          refresh={(message) =>
            roleUser ? refresh(roleUser, message) : Promise.resolve()
          }
        />
      )}
      {owner && audience !== "customer" && adding.id && (
        <AddStaffDialog
          workspace={audience === "booster" ? "booster" : "admin"}
          onClose={adding.close}
          fallbackFocus={heading}
          refresh={resource.reload}
        />
      )}
    </div>
  );
}

/** Column widths (%) from the AdmCustomers, AdmBoosters and AdmStaff boards. */
const columnWidths: Record<
  "customer" | "booster" | "admin",
  Partial<Record<string, number>>
> = {
  customer: {
    person: 22,
    account: 11,
    verified: 10,
    mfa: 11,
    orders: 9,
    lastOrder: 12,
    id: 12,
    actions: 13,
  },
  booster: {
    person: 28,
    account: 12,
    verified: 12,
    mfa: 14,
    id: 16,
    actions: 18,
  },
  admin: { person: 30, role: 14, account: 12, mfa: 14, actions: 30 },
};

export default function Directory({
  audience = "customer",
}: {
  audience?: Audience;
}) {
  const identity = useContext(AuthorizedIdentity);
  const selected = useAudience(audience);
  return identity ? (
    <DirectoryView key={selected} identity={identity} audience={selected} />
  ) : null;
}
