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
import { userSchema } from "../identity/api";
import { Action, ErrorNotice, Text, Select } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { UserControls } from "./user-controls";
import StaffInvitation from "./staff-invitation";
import "./directory.css";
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
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [state, setState] = useState(params.get("state") ?? "");
  const [role, setRole] = useState(params.get("role") ?? "");
  const filters = JSON.stringify([
    params.get("search"),
    params.get("state"),
    params.get("role"),
    params.get("portal_filter"),
  ]);
  const [previous, setPrevious] = useState(filters);
  if (previous !== filters) {
    setPrevious(filters);
    setSearch(params.get("search") ?? "");
    setState(params.get("state") ?? "");
    setRole(params.get("role") ?? "");
  }
  const query = new URLSearchParams({
    search: params.get("search") ?? "",
    state: params.get("state") ?? "",
    role: params.get("role") ?? "",
    portal_filter: audience,
    after: params.get("after") ?? "",
  });
  const resource = useResource(`/admin/users?${query.toString()}`, pageSchema);
  const heading = useRef<HTMLHeadingElement>(null);
  const summaries = useRef(new Map<string, HTMLElement>());
  const pendingFocus = useRef<string | null>(null);
  const [completed, setCompleted] = useState<{
    id: string;
    message: string;
    revision: number;
  } | null>(null);
  useEffect(() => {
    if (resource.loading || pendingFocus.current === null) return;
    const summary = resource.error
      ? null
      : summaries.current.get(pendingFocus.current);
    focusValidationTarget(summary ?? heading.current);
    pendingFocus.current = null;
  }, [resource.loading, resource.data, resource.error]);
  return (
    <section className="staff-directory">
      <Link to="/admin">← Operations overview</Link>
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
          <details className="staff-invitation-disclosure">
            <summary>Add staff access</summary>
            <StaffInvitation refresh={resource.reload} />
          </details>
        )}
      <form
        className={`orders-filters staff-directory-filters${audience === "admin" ? " has-role" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ search, state, role, portal_filter: audience });
        }}
      >
        <Text
          label="Search email, display name or full user ID"
          value={search}
          change={setSearch}
        />
        <Select
          label="Account state"
          value={state}
          change={setState}
          options={[
            ["", "All accounts"],
            ["active", "Active"],
            ["suspended", "Suspended"],
            ["deleted", "Erased profiles"],
          ]}
        />
        {audience === "admin" && (
          <Select
            label="Role"
            value={role}
            change={setRole}
            options={[
              ["", "All roles"],
              ["administrator", "Administrator"],
              ["owner", "Owner"],
            ]}
          />
        )}
        <button className="button" type="submit">
          Load users
        </button>
      </form>
      <div className="staff-directory-utilities">
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          Refresh directory
        </Action>
        {(search || state || role || params.get("after")) && (
          <Action
            variant="secondary"
            onClick={() => {
              setSearch("");
              setState("");
              setRole("");
              setParams({ portal_filter: audience });
            }}
          >
            Clear filters
          </Action>
        )}
      </div>
      {completed && <p role="status">{completed.message}</p>}
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading identities…</p>}
      {resource.data && !resource.error && (
        <>
          <p role="status">
            {resource.data.users.length
              ? `${String(resource.data.users.length)} identities in this page`
              : "No matching identities. Adjust the search, role or account state."}
          </p>
          <div className="staff-directory-results">
            {resource.data.users.map((user) => (
              <UserControls
                key={`${user.id}:${user.role}:${String(user.suspended)}:${completed?.id === user.id ? String(completed.revision) : "0"}`}
                user={user}
                owner={identity.session.capabilities.includes("owner")}
                summaryRef={(element) => {
                  if (element) summaries.current.set(user.id, element);
                  else summaries.current.delete(user.id);
                }}
                refresh={async (message) => {
                  pendingFocus.current = user.id;
                  setCompleted((previous) => ({
                    id: user.id,
                    message: `${user.display_name || user.email}: ${message}`,
                    revision: (previous?.revision ?? 0) + 1,
                  }));
                  resource.reload();
                  await identity.refresh();
                }}
              />
            ))}
          </div>
          <div className="catalog-actions">
            {params.get("after") && (
              <Link
                to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
              >
                First users
              </Link>
            )}
            {resource.data.next && (
              <Link
                to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: resource.data.next }).toString()}`}
              >
                Next users
              </Link>
            )}
          </div>
        </>
      )}
      {identity.session.capabilities.includes("owner") && (
        <Link to="/admin?view=audit">Audit & recovery review</Link>
      )}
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
