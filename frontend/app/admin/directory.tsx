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
  type Column,
  type RowAction,
} from "../ui/data-table";
import { UserAccess } from "./user-controls";
import { RecordDialog, useRecordParam } from "./record-dialog";
import StaffInvitation from "./staff-invitation";
import { Disclosure } from "../ui/primitives/disclosure";
const pageSchema = z.object({ users: z.array(userSchema), next: z.string() });
function DirectoryView({
  identity,
  audience,
  showAudience,
}: {
  identity: NonNullable<ContextType<typeof AuthorizedIdentity>>;
  audience: "customer" | "booster" | "admin";
  showAudience: boolean;
}) {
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
  const columns: Column<User>[] = [
    { key: "name", header: "Name", cell: name },
    { key: "email", header: "Email", cell: (user) => user.email },
    {
      key: "role",
      header: "Role",
      // AB1: a role in plain words, never a raw key.
      cell: (user) => pillText(user.role),
      defaultHidden: audience !== "admin",
    },
    {
      key: "state",
      header: "Account",
      // Admin tables omit the default state (R-004): an active account
      // shows nothing; only the exceptions carry a status.
      cell: (user) =>
        user.deleted ? (
          <ListPill tone="closed">Profile erased</ListPill>
        ) : user.suspended ? (
          <StatusBadge tone="warning">Suspended</StatusBadge>
        ) : null,
      sortValue: (user) =>
        user.deleted ? "erased" : user.suspended ? "suspended" : "active",
    },
    {
      key: "verified",
      header: "Email",
      cell: (user) => (user.email_verified ? "Verified" : "Unverified"),
      defaultHidden: true,
    },
    {
      key: "mfa",
      header: "Authenticator",
      cell: (user) => (user.mfa_enabled ? "On" : "Off"),
      defaultHidden: audience === "customer",
    },
    {
      key: "id",
      header: "User ID",
      cell: (user) => <span className="data-table-mono">{user.id}</span>,
      defaultHidden: true,
    },
  ];
  // Customers and boosters have a person record (wallet, orders, work);
  // staff do not, so their row opens the access record view.
  const personRecord = (user: User) =>
    user.portal === "admin" ? null : `/admin/finance/wallets/${user.id}`;
  const rowActions = (user: User): RowAction[] => [
    ...(personRecord(user)
      ? [{ label: "Manage access", to: record.href(user.id) }]
      : []),
    ...(user.portal === "customer"
      ? [
          { label: "Order history", to: `/admin/orders?customer=${user.id}` },
          {
            label: "Support history",
            to: `/admin/support?customer=${user.id}`,
          },
        ]
      : user.portal === "booster"
        ? [
            {
              label: "Earnings agreements",
              to: `/admin/finance/booster-earnings?user_id=${user.id}`,
            },
            { label: "Assigned work", to: `/admin/orders?assigned=${user.id}` },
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
          ? "Customer directory"
          : audience === "booster"
            ? "Booster directory"
            : "Staff directory"}
      </h2>
      <p>
        {audience === "customer"
          ? "Find customer wallets, orders and support history."
          : audience === "booster"
            ? "Find booster work, earnings agreements and separate wallets."
            : "Manage staff authority and account security. Staff access identities do not have wallets."}
      </p>
      {audience !== "customer" &&
        identity.session.capabilities.includes("owner") && (
          <Disclosure
            className="staff-invitation-disclosure"
            data-edit-entry
            summary="Add staff access"
          >
            <StaffInvitation refresh={resource.reload} />
          </Disclosure>
        )}
      <ListFilters
        title={`Filter ${audience === "customer" ? "customers" : audience === "booster" ? "boosters" : "staff"}`}
        values={values}
        search={{
          key: "search",
          label: "Search email, display name or full user ID",
        }}
        fields={[
          {
            key: "state",
            label: "Account state",
            options: [
              ["", "All accounts"],
              ["active", "Active"],
              ["suspended", "Suspended"],
              ["deleted", "Erased profiles"],
            ],
          },
          ...(audience === "admin"
            ? [
                {
                  key: "role",
                  label: "Role",
                  options: [
                    ["", "All roles"],
                    ["administrator", "Administrator"],
                    ["owner", "Owner"],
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
          Loading identities…
        </p>
      )}
      <DataTable<User>
        id={`admin-directory-${audience}`}
        label={
          audience === "customer"
            ? "Customers"
            : audience === "booster"
              ? "Boosters"
              : "Staff"
        }
        columns={columns}
        rows={users}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(user) => user.id}
        rowName={name}
        // R-091 (round 9, G4): below 1024 a card: the name link, an
        // account-state pill only for an exception, then the facts that
        // have a value (no empty "Account" row).
        card={(user) => ({
          badge: user.deleted ? (
            <ListPill tone="closed">Profile erased</ListPill>
          ) : user.suspended ? (
            <StatusBadge tone="warning">Suspended</StatusBadge>
          ) : undefined,
          lines: [
            [
              user.email,
              audience === "admin" ? pillText(user.role) : "",
              audience === "customer"
                ? ""
                : `Authenticator ${user.mfa_enabled ? "on" : "off"}`,
            ]
              .filter(Boolean)
              .join(" · "),
          ],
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
            Refresh directory
          </button>
        }
        empty={{
          title: "No matching identities",
          description: "Adjust the search, role or account state.",
        }}
      />
      {users && (
        <TablePagination
          count={users.length}
          next={resource.data?.next ?? ""}
          noun={["identity", "identities"]}
          label="Directory pages"
        />
      )}
      <RecordDialog
        open={!!record.id && !!users}
        found={!!selected}
        title={selected ? `Access: ${name(selected)}` : "Access"}
        missing="This person is not on the current page. Change the search or page to find them."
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
