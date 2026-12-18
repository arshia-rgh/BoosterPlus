import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { useRef, useState } from "react";
import { z } from "../validation";
import { post, userSchema } from "../identity/api";
import { ErrorNotice, Select, Text } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { conversationSchema, type Conversation } from "./model";
const staffSchema = z.object({ users: z.array(userSchema) });
export default function StaffControls({
  thread,
  done,
}: {
  thread: Conversation;
  done: () => void;
}) {
  const { t } = useI18n("support");
  const staff = useResource("/admin/users", staffSchema),
    [state, setState] = useState(thread.state),
    [assigned, setAssigned] = useState(thread.assigned_to ?? ""),
    [order, setOrder] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [observed, setObserved] = useState(thread.version),
    [dirty, setDirty] = useState(false),
    // Which selects this person changed: a colleague's change to the other
    // one never shows (or reverts through) a save button here.
    [touched, setTouched] = useState({ state: false, assign: false });
  const root = useRef<HTMLDivElement>(null);
  // `same`: the select is back on the conversation's own value, so it is no
  // longer this person's change (a colleague's later change then shows).
  function editing(field?: "state" | "assign", same = false) {
    if (field) {
      const next = { ...touched, [field]: !same };
      setTouched(next);
      if (same && !next.state && !next.assign) {
        setDirty(false);
        return;
      }
    }
    if (!dirty) {
      setState(thread.state);
      setAssigned(thread.assigned_to ?? "");
      // A version just saved may be newer than the refresh still on its way.
      setObserved((seen) => Math.max(seen, thread.version));
    }
    setDirty(true);
  }
  async function change(action: string) {
    setBusy(true);
    setError(null);
    try {
      if (action === "link")
        rejectInvalidFields(
          /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(order)
            ? []
            : [
                {
                  path: "order_id",
                  message: localizedText(
                    "support:copy.enterTheCompleteOrderID",
                    {
                      defaultValue: "Enter the complete order ID.",
                    },
                  ),
                },
              ],
          t,
        );
      const saved = await post(
        `/admin/conversations/${thread.id}/${action}`,
        {
          version: dirty ? observed : thread.version,
          state:
            action === "state" ? (touched.state ? state : thread.state) : "",
          assigned_to:
            action === "assign"
              ? touched.assign
                ? assigned
                : (thread.assigned_to ?? "")
              : "",
          order_id: action === "link" ? order : "",
          ...(action === "sharing"
            ? { booster_shared: !thread.booster_shared }
            : {}),
        },
        conversationSchema,
      );
      // Only the saved select is done: a pending change in the other one
      // keeps its value and save button, against the version just saved.
      const left = {
        state: touched.state && action !== "state",
        assign: touched.assign && action !== "assign",
      };
      setTouched(left);
      setDirty(left.state || left.assign);
      setObserved(saved.version);
      done();
      // The save button goes away once saved: keep focus on what was saved.
      const field =
        action === "state" ? "state" : action === "assign" ? "assigned_to" : "";
      // After the busy fieldset re-enables (next task), not before.
      if (field)
        setTimeout(() => {
          root.current
            ?.querySelector<HTMLSelectElement>(`select[name="${field}"]`)
            ?.focus();
        }, 0);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const status = touched.state ? state : thread.state,
    assignee = touched.assign ? assigned : (thread.assigned_to ?? "");
  // Board AdmConversation: the selects stand alone; each one's save appears
  // only once its value differs, so arrowing through options never saves.
  return (
    <ActionFields error={error} busy={busy}>
      <div className="chat-staff-controls" ref={root}>
        {/* Only a newer server version is a colleague's change; a version
            this person just saved can arrive before the refresh does. */}
        {dirty && thread.version > observed && (
          <p role="status" className="staff-controls-conflict">
            {t("support:staffControls.changed", {
              defaultValue:
                "Conversation changed while you were editing. Review fresh controls before saving.",
            })}{" "}
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              onClick={() => {
                setDirty(false);
                setTouched({ state: false, assign: false });
                setOrder("");
                setError(null);
              }}
            >
              {t("staffControls.reloadConversationControls", {
                defaultValue: "Reload conversation controls",
              })}
            </button>
          </p>
        )}
        <fieldset disabled={busy}>
          {/* Named for screen readers; the standalone aside also shows it. */}
          <legend className="ui-visually-hidden">
            {t("staffControls.staffControls", {
              defaultValue: "Staff controls",
            })}
          </legend>
          <div className="staff-control">
            <Select
              name="state"
              label={t("staffControls.setConversationStatus", {
                defaultValue: "Set conversation status",
              })}
              value={status}
              change={(value) => {
                if (
                  value === "open" ||
                  value === "waiting" ||
                  value === "resolved"
                ) {
                  editing("state", value === thread.state);
                  setState(value);
                }
              }}
              options={[
                [
                  "open",
                  t("support:copy.needsStaffReply", {
                    defaultValue: "Needs staff reply",
                  }),
                ],
                [
                  "waiting",
                  t("support:copy.waitingForCustomer", {
                    defaultValue: "Waiting for customer",
                  }),
                ],
                [
                  "resolved",
                  t("support:copy.resolved", { defaultValue: "Resolved" }),
                ],
              ]}
            />
            {status !== thread.state && (
              <SmallButton onClick={() => void change("state")}>
                {t("staffControls.saveConversationStatus", {
                  defaultValue: "Save conversation status",
                })}
              </SmallButton>
            )}
          </div>
          <div className="staff-control">
            <Select
              name="assigned_to"
              label={t("staffControls.assignSupportStaff", {
                defaultValue: "Assign support staff",
              })}
              value={assignee}
              change={(value) => {
                editing("assign", value === (thread.assigned_to ?? ""));
                setAssigned(value);
              }}
              options={[
                [
                  "",
                  t("support:copy.unassigned", { defaultValue: "Unassigned" }),
                ],
                ...(staff.data?.users
                  .filter(
                    (user) =>
                      ["administrator", "owner"].includes(user.role) &&
                      user.mfa_enabled &&
                      !user.suspended,
                  )
                  .map(
                    (user) =>
                      [
                        user.id,
                        user.staff_alias || user.display_name || user.email,
                      ] as const,
                  ) ?? []),
              ]}
            />
            {assignee !== (thread.assigned_to ?? "") && (
              <SmallButton
                disabled={!staff.data}
                onClick={() => void change("assign")}
              >
                {t("staffControls.saveAssignment", {
                  defaultValue: "Save assignment",
                })}
              </SmallButton>
            )}
          </div>
          {thread.kind === "fulfillment" && (
            <div className="staff-control">
              <span className="staff-control-label">
                {t("staffControls.boosterSharing", {
                  defaultValue: "Booster sharing",
                })}
              </span>
              {thread.booster_shared ? (
                <span className="staff-control-note">
                  {t("staffControls.boosterCanRead", {
                    defaultValue: "The assigned booster can read this chat.",
                  })}
                </span>
              ) : (
                <span className="staff-control-note" data-tone="warning">
                  {t("staffControls.sharingPaused", {
                    defaultValue: "Sharing with the booster is paused.",
                  })}
                </span>
              )}
              <SmallButton onClick={() => void change("sharing")}>
                {thread.booster_shared
                  ? t("support:copy.pauseBoosterSharing", {
                      defaultValue: "Pause booster sharing",
                    })
                  : t("support:copy.resumeBoosterSharing", {
                      defaultValue: "Resume booster sharing",
                    })}
              </SmallButton>
            </div>
          )}
          {thread.kind === "presales" && !thread.linked_order_id && (
            <div className="staff-control staff-control-link">
              <Text
                name="order_id"
                dir="ltr"
                label={t("staffControls.linkToCustomerOrderID", {
                  defaultValue: "Link to customer order ID",
                })}
                value={order}
                change={(value) => {
                  editing();
                  setOrder(value);
                }}
                help={t("staffControls.theOrderMustBelongToThisConversationS", {
                  defaultValue:
                    "The order must belong to this conversation’s customer. The original conversation is preserved.",
                })}
              />
              <SmallButton onClick={() => void change("link")}>
                {t("staffControls.linkOrder", { defaultValue: "Link order" })}
              </SmallButton>
            </div>
          )}
        </fieldset>
        <ErrorNotice error={error ?? staff.error} />
      </div>
    </ActionFields>
  );
}

function SmallButton({
  onClick,
  disabled = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      data-size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
