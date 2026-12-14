import { useI18n } from "../i18n/provider";
import { useEffect, useState, type SubmitEvent, type RefObject } from "react";
import { Dialog } from "../ui/primitives/dialog";
import { Button } from "../ui/primitives";
import { Note } from "../ui/note";
import { PhoneEditNote } from "../ui/editor-lock";
import { RegionError } from "../ui/feedback";
import { localDateTime } from "../ui/data-table";
import { Select } from "../catalog/controls";
import { useResource } from "../orders/resource";
import {
  command,
  errorMessage,
  sessionsSchema,
  type User,
} from "../identity/api";

type Refresh = (message: string) => Promise<void>;
type Person = Pick<
  User,
  "id" | "email" | "display_name" | "role" | "suspended" | "deleted"
>;

const personName = (user: Person) => user.display_name || user.email;

/** "[Name] · [USER-ID]" under a dialog's title (canvas `.muted` line). */
function PersonLine({ user }: { user: Person }) {
  return (
    <p className="staff-muted">
      {personName(user)} · <span className="staff-mono">{user.id}</span>
    </p>
  );
}

/** One person's signed-in sessions, read when the dialog opens. */
function Sessions({ id, revision }: { id: string; revision: number }) {
  const { t, locale } = useI18n("admin");
  const sessions = useResource(
    `/admin/users/${encodeURIComponent(id)}/sessions`,
    sessionsSchema,
  );
  const { reload } = sessions;
  // After a revoke or suspension the list is read again.
  useEffect(() => {
    if (revision) reload();
  }, [revision, reload]);
  if (sessions.error)
    return (
      <RegionError
        error={sessions.error}
        message={t("userControls.sessionsCouldNotLoad", {
          defaultValue: "We couldn't load the active sessions.",
        })}
        retry={sessions.reload}
        busy={sessions.loading}
      />
    );
  if (!sessions.data)
    return (
      <p className="staff-panel-line" role="status">
        {t("userControls.loadingSessions", {
          defaultValue: "Loading sessions…",
        })}
      </p>
    );
  if (!sessions.data.sessions.length)
    return (
      <p className="staff-panel-line">
        {t("userControls.noActiveSessions", {
          defaultValue: "No active sessions.",
        })}
      </p>
    );
  return (
    <ul className="staff-sessions">
      {sessions.data.sessions.map((session) => (
        <li key={session.id} className="staff-session">
          {/* No device details are stored, so a session is named by when it
              started (card #573 owner question 1). */}
          <span>
            {t("userControls.signedInAt", {
              defaultValue: "Signed in {{date}}",
              date: localDateTime(session.created_at, locale),
            })}
          </span>
          <span className="staff-small staff-subtle">
            {t("userControls.lastActive", {
              defaultValue: "Last active {{date}}",
              date: localDateTime(session.last_seen_at, locale),
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Manage access (canvas Customers, Boosters and Staff boards): the person's
 * sessions, then sign-out everywhere and suspend or restore, each behind an
 * inline confirmation. `user` is undefined when the record is not on the
 * loaded page.
 */
export function ManageAccessDialog({
  user,
  missing,
  onClose,
  refresh,
  fallbackFocus,
}: {
  user: Person | undefined;
  missing: string;
  onClose: () => void;
  refresh: Refresh;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t, locale } = useI18n("admin");
  const [confirm, setConfirm] = useState<"none" | "out" | "access">("none");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const close = () => {
    if (!busy) onClose();
  };
  async function run(action: "out" | "access") {
    if (!user) return;
    setBusy(true);
    setProblem(null);
    try {
      if (action === "out") {
        await command(
          `/admin/users/${encodeURIComponent(user.id)}/sessions/revoke`,
          {},
        );
        setRevision((value) => value + 1);
        setConfirm("none");
        await refresh(
          t("admin:copy.allActiveSessionsRevoked", {
            defaultValue: "All active sessions revoked.",
          }),
        );
      } else {
        await command(
          `/admin/users/${encodeURIComponent(user.id)}/suspension`,
          { suspended: !user.suspended },
        );
        setRevision((value) => value + 1);
        setConfirm("none");
        await refresh(
          user.suspended
            ? t("admin:copy.accountAccessRestored", {
                defaultValue: "Account access restored.",
              })
            : t("admin:copy.accountSuspended", {
                defaultValue: "Account suspended.",
              }),
        );
      }
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      size="md"
      className="staff-dialog"
      title={t("admin:copy.manageAccess", { defaultValue: "Manage access" })}
      closeLabel={t("userControls.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      fallbackFocus={fallbackFocus}
      onCancel={close}
    >
      {!user ? (
        <p className="staff-panel-line" role="status">
          {missing}
        </p>
      ) : (
        <>
          <PersonLine user={user} />
          <h3 className="staff-h4">
            {t("userControls.activeSessions", {
              defaultValue: "Active sessions",
            })}
          </h3>
          <Sessions id={user.id} revision={revision} />
          {!user.deleted && <PhoneEditNote />}
          {!user.deleted && (
            <div className="staff-dialog-actions" data-edit-entry>
              {confirm === "none" ? (
                <div className="staff-row-buttons">
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setProblem(null);
                      setConfirm("out");
                    }}
                  >
                    {t("userControls.revokeAllActiveSessions", {
                      defaultValue: "Revoke all active sessions",
                    })}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-variant={user.suspended ? "secondary" : "danger"}
                    onClick={() => {
                      setProblem(null);
                      setConfirm("access");
                    }}
                  >
                    {user.suspended
                      ? t("admin:copy.restoreAccount", {
                          defaultValue: "Restore account",
                        })
                      : t("admin:copy.suspendAccount", {
                          defaultValue: "Suspend account",
                        })}
                  </button>
                </div>
              ) : confirm === "out" ? (
                <Note
                  tone="warning"
                  title={t("userControls.confirmSignOutOnAllDevices", {
                    defaultValue: "Confirm sign-out on all devices",
                  })}
                  action={
                    <Button
                      variant="secondary"
                      data-size="sm"
                      busy={busy}
                      busyLabel={t("userControls.saving", {
                        defaultValue: "Saving…",
                      })}
                      onClick={() => void run("out")}
                    >
                      {t("userControls.confirmSignOutOnAllDevices", {
                        defaultValue: "Confirm sign-out on all devices",
                      })}
                    </Button>
                  }
                >
                  {t("userControls.everyDeviceSignsOut", {
                    defaultValue:
                      "Every device signs out at once. They must verify again to sign in.",
                  })}
                </Note>
              ) : (
                <Note
                  tone="warning"
                  title={t("userControls.confirmAccountAccessChange", {
                    defaultValue: "Confirm account access change",
                  })}
                  action={
                    <Button
                      variant={user.suspended ? "secondary" : "destructive"}
                      data-size="sm"
                      busy={busy}
                      busyLabel={t("userControls.saving", {
                        defaultValue: "Saving…",
                      })}
                      onClick={() => void run("access")}
                    >
                      {t("userControls.confirmAccountAccessChange", {
                        defaultValue: "Confirm account access change",
                      })}
                    </Button>
                  }
                >
                  {user.suspended
                    ? t("userControls.restoringLetsThemSignIn", {
                        defaultValue:
                          "Restoring lets them sign in again. Their sessions stay signed out.",
                      })
                    : t("userControls.suspendingSignsThemOut", {
                        defaultValue:
                          "Suspending signs them out and blocks sign-in until an administrator restores the account.",
                      })}
                </Note>
              )}
              {problem != null && (
                <Note tone="danger">{errorMessage(problem, t, locale)}</Note>
              )}
            </div>
          )}
        </>
      )}
      <div className="staff-dialog-foot">
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {t("userControls.close", { defaultValue: "Close" })}
        </button>
      </div>
    </Dialog>
  );
}

/**
 * Change role (canvas Staff board): owners move an administrator to owner
 * or back. Applying it revokes the person's sessions.
 */
export function ChangeRoleDialog({
  user,
  missing,
  onClose,
  refresh,
  fallbackFocus,
}: {
  user: Person | undefined;
  missing: string;
  onClose: () => void;
  refresh: Refresh;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t, locale } = useI18n("admin");
  const [role, setRole] = useState<string>(user?.role ?? "administrator");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const close = () => {
    if (!busy) onClose();
  };
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await command(`/admin/users/${encodeURIComponent(user.id)}/role`, {
        role,
      });
      await refresh(
        t("admin:copy.roleUpdatedAndActiveSessionsRevoked", {
          defaultValue: "Role updated and active sessions revoked.",
        }),
      );
      onClose();
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      size="sm"
      className="staff-dialog"
      title={t("userControls.changeRole", { defaultValue: "Change role" })}
      closeLabel={t("userControls.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      fallbackFocus={fallbackFocus}
      onCancel={close}
    >
      {!user ? (
        <p className="staff-panel-line" role="status">
          {missing}
        </p>
      ) : (
        <form className="staff-dialog-form" onSubmit={(e) => void submit(e)}>
          <PersonLine user={user} />
          <Select
            label={t("admin:userControls.role", { defaultValue: "Role" })}
            value={role}
            change={setRole}
            disabled={busy}
            options={[
              [
                "administrator",
                t("userControls.administrator", {
                  defaultValue: "Administrator",
                }),
              ],
              ["owner", t("userControls.owner", { defaultValue: "Owner" })],
            ]}
          />
          <Note tone="warning">
            {t("userControls.changingTheRoleSignsThemOut", {
              defaultValue:
                "Changing the role signs this person out everywhere. They sign in again with their authenticator.",
            })}
          </Note>
          {problem != null && (
            <Note tone="danger">{errorMessage(problem, t, locale)}</Note>
          )}
          <PhoneEditNote />
          <div className="staff-dialog-foot">
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              disabled={busy}
              onClick={close}
            >
              {t("userControls.cancel", { defaultValue: "Cancel" })}
            </button>
            <Button
              data-edit-entry
              type="submit"
              busy={busy}
              busyLabel={t("userControls.saving", { defaultValue: "Saving…" })}
            >
              {t("userControls.applyThisRoleAndRevokeTheirSessions", {
                defaultValue: "Apply this role and revoke their sessions",
              })}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
