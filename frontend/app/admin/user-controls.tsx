import { pillText } from "../ui/list-rows";
import { joinSeparators } from "../ui/separators";
import { Confirmation } from "../ui/form-validation";
import { Link } from "../portal-router";
import { useState, type Ref } from "react";
import { localDateTime } from "../ui/data-table";
import { z } from "../validation";
import { Form, value } from "../identity/identity";
import { get, command, sessionsSchema, type User } from "../identity/api";
type Refresh = (message: string) => Promise<void>;
/**
 * One identity's access controls (sessions, role, suspension). Shown in the
 * person's access record view, opened from the Customers and Team tables;
 * staff have no record page of their own.
 */
export function UserAccess({
  user,
  owner,
  refresh,
  headingRef,
}: {
  user: User;
  owner: boolean;
  refresh: Refresh;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const [sessions, setSessions] = useState<
    z.infer<typeof sessionsSchema>["sessions"]
  >([]);
  return (
    <div className="staff-person">
      <h3 ref={headingRef} tabIndex={-1}>
        {user.email}
      </h3>
      <p>
        {joinSeparators(
          [
            user.display_name || "No display name",
            pillText(user.role),
            user.suspended ? "Suspended" : "Active",
          ].join(" · "),
        )}
      </p>
      <p className="muted">
        Internal ID: {user.id} ·{" "}
        {user.email_verified ? "Verified email" : "Unverified email"} ·{" "}
        {user.deleted ? "Profile erased" : "Profile retained"}
      </p>
      {user.portal === "customer" && (
        <p>
          <Link to={"/admin/orders?customer=" + user.id}>Order history</Link> ·{" "}
          <Link to={"/admin/support?customer=" + user.id}>Support history</Link>
        </p>
      )}
      {(user.portal === "customer" || user.portal === "booster") && (
        <p>
          <Link to={`/admin/finance/wallets/${user.id}`}>
            Wallet and full activity
          </Link>
          {user.portal === "booster" && (
            <>
              {" "}
              ·{" "}
              <Link to={`/admin/finance/booster-earnings?user_id=${user.id}`}>
                Earnings agreements
              </Link>{" "}
              ·{" "}
              <Link to={`/admin/orders?assigned=${user.id}`}>
                Assigned work
              </Link>
            </>
          )}
        </p>
      )}
      <p>
        This {user.portal} account has its own profile, permissions, sessions
        and authenticator. A matching email in another workspace is a separate
        identity.
      </p>
      <Form
        title="Active sessions"
        label="Load active sessions"
        submit={async () => {
          setSessions(
            (await get("/admin/users/" + user.id + "/sessions", sessionsSchema))
              .sessions,
          );
        }}
      />
      <ul>
        {sessions.map((session) => (
          <li key={session.id}>
            Started {localDateTime(session.created_at)} · last active{" "}
            {localDateTime(session.last_seen_at)}
          </li>
        ))}
      </ul>
      {!user.deleted && (
        <Form
          title="Revoke all active sessions"
          submit={async () => {
            await command("/admin/users/" + user.id + "/sessions/revoke", {});
            setSessions([]);
            await refresh("All active sessions revoked.");
          }}
        >
          <Confirmation>Confirm sign-out on all devices</Confirmation>
        </Form>
      )}

      {owner && !user.deleted && user.portal === "admin" && (
        <Form
          title="Change role"
          submit={async (data) => {
            await command(
              "/admin/users/" + encodeURIComponent(user.id) + "/role",
              { role: value(data, "role") },
            );
            await refresh("Role updated and active sessions revoked.");
          }}
        >
          <label>
            Role
            <select name="role" defaultValue={user.role}>
              <option value="administrator">Administrator</option>
              <option value="owner">Owner</option>
            </select>
          </label>
          <Confirmation>Apply this role and revoke their sessions</Confirmation>
        </Form>
      )}
      {!user.deleted && (
        <Form
          title={user.suspended ? "Restore account" : "Suspend account"}
          submit={async () => {
            await command(
              "/admin/users/" + encodeURIComponent(user.id) + "/suspension",
              { suspended: !user.suspended },
            );
            await refresh(
              user.suspended
                ? "Account access restored."
                : "Account suspended.",
            );
          }}
        >
          <Confirmation>Confirm account access change</Confirmation>
        </Form>
      )}
    </div>
  );
}
