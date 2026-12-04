import { roleLabel, portalLabel } from "./labels";
import { useI18n } from "../i18n/provider";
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
  const { t, locale } = useI18n("admin");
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
            user.display_name ||
              t("admin:copy.noDisplayName", {
                defaultValue: "No display name",
              }),
            pillText(roleLabel(user.role, t)),
            user.suspended
              ? t("admin:copy.suspended", { defaultValue: "Suspended" })
              : t("admin:copy.active", { defaultValue: "Active" }),
          ].join(" · "),
        )}
      </p>
      <p className="muted">
        {t("admin:userControls.internalID", {
          defaultValue: "Internal ID: {{id}}",
          id: user.id,
        })}{" "}
        ·{" "}
        {user.email_verified
          ? t("admin:copy.verifiedEmail", { defaultValue: "Verified email" })
          : t("admin:copy.unverifiedEmail", {
              defaultValue: "Unverified email",
            })}{" "}
        ·{" "}
        {user.deleted
          ? t("admin:copy.profileErased", { defaultValue: "Profile erased" })
          : t("admin:copy.profileRetained", {
              defaultValue: "Profile retained",
            })}
      </p>
      {user.portal === "customer" && (
        <p>
          <Link to={"/admin/orders?customer=" + user.id}>
            {t("userControls.orderHistory", { defaultValue: "Order history" })}
          </Link>{" "}
          ·{" "}
          <Link to={"/admin/support?customer=" + user.id}>
            {t("userControls.supportHistory", {
              defaultValue: "Support history",
            })}
          </Link>
        </p>
      )}
      {(user.portal === "customer" || user.portal === "booster") && (
        <p>
          <Link to={`/admin/finance/wallets/${user.id}`}>
            {t("userControls.walletAndFullActivity", {
              defaultValue: "Wallet and full activity",
            })}
          </Link>
          {user.portal === "booster" && (
            <>
              {" "}
              ·{" "}
              <Link to={`/admin/finance/booster-earnings?user_id=${user.id}`}>
                {t("userControls.earningsAgreements", {
                  defaultValue: "Earnings agreements",
                })}
              </Link>{" "}
              ·{" "}
              <Link to={`/admin/orders?assigned=${user.id}`}>
                {t("userControls.assignedWork", {
                  defaultValue: "Assigned work",
                })}
              </Link>
            </>
          )}
        </p>
      )}
      <p>
        {t("admin:userControls.separateIdentity", {
          defaultValue:
            "This {{portal}} account has its own profile, permissions, sessions and authenticator. A matching email in another workspace is a separate identity.",
          portal: portalLabel(user.portal, t),
        })}
      </p>
      <Form
        title={t("userControls.activeSessions", {
          defaultValue: "Active sessions",
        })}
        label={t("userControls.loadActiveSessions", {
          defaultValue: "Load active sessions",
        })}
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
            {t("admin:userControls.sessionTimes", {
              defaultValue: "Started {{start}} · last active {{last}}",
              start: localDateTime(session.created_at, locale),
              last: localDateTime(session.last_seen_at, locale),
            })}
          </li>
        ))}
      </ul>
      {!user.deleted && (
        <Form
          title={t("userControls.revokeAllActiveSessions", {
            defaultValue: "Revoke all active sessions",
          })}
          submit={async () => {
            await command("/admin/users/" + user.id + "/sessions/revoke", {});
            setSessions([]);
            await refresh(
              t("admin:copy.allActiveSessionsRevoked", {
                defaultValue: "All active sessions revoked.",
              }),
            );
          }}
        >
          <Confirmation>
            {t("userControls.confirmSignOutOnAllDevices", {
              defaultValue: "Confirm sign-out on all devices",
            })}
          </Confirmation>
        </Form>
      )}

      {owner && !user.deleted && user.portal === "admin" && (
        <Form
          title={t("userControls.changeRole", { defaultValue: "Change role" })}
          submit={async (data) => {
            await command(
              "/admin/users/" + encodeURIComponent(user.id) + "/role",
              { role: value(data, "role") },
            );
            await refresh(
              t("admin:copy.roleUpdatedAndActiveSessionsRevoked", {
                defaultValue: "Role updated and active sessions revoked.",
              }),
            );
          }}
        >
          <label>
            {t("admin:userControls.role", { defaultValue: "Role" })}
            <select name="role" defaultValue={user.role}>
              <option value="administrator">
                {t("userControls.administrator", {
                  defaultValue: "Administrator",
                })}
              </option>
              <option value="owner">
                {t("userControls.owner", { defaultValue: "Owner" })}
              </option>
            </select>
          </label>
          <Confirmation>
            {t("userControls.applyThisRoleAndRevokeTheirSessions", {
              defaultValue: "Apply this role and revoke their sessions",
            })}
          </Confirmation>
        </Form>
      )}
      {!user.deleted && (
        <Form
          title={
            user.suspended
              ? t("admin:copy.restoreAccount", {
                  defaultValue: "Restore account",
                })
              : t("admin:copy.suspendAccount", {
                  defaultValue: "Suspend account",
                })
          }
          submit={async () => {
            await command(
              "/admin/users/" + encodeURIComponent(user.id) + "/suspension",
              { suspended: !user.suspended },
            );
            await refresh(
              user.suspended
                ? t("admin:copy.accountAccessRestored", {
                    defaultValue: "Account access restored.",
                  })
                : t("admin:copy.accountSuspended", {
                    defaultValue: "Account suspended.",
                  }),
            );
          }}
        >
          <Confirmation>
            {t("userControls.confirmAccountAccessChange", {
              defaultValue: "Confirm account access change",
            })}
          </Confirmation>
        </Form>
      )}
    </div>
  );
}
