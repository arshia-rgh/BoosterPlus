import { Confirmation } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { useState, type RefObject } from "react";
import { Link } from "../portal-router";
import { APIError, post, userSchema, type User } from "../identity/api";
import { Form, Text, value } from "../identity/identity";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Note } from "../ui/note";
import { PhoneEditNote } from "../ui/editor-lock";
import { Icon } from "../ui/icon";

/**
 * Add staff access (canvas Boosters and Staff boards). Provisioning creates
 * an independent realm identity; it never sends email.
 */
export default function AddStaffDialog({
  workspace,
  onClose,
  refresh,
  fallbackFocus,
}: {
  /** The workspace preselected: the page the owner opened it from. */
  workspace: "admin" | "booster";
  onClose: () => void;
  refresh: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n("admin");
  const [portal, setPortal] = useState(workspace);
  const [created, setCreated] = useState<User | null>(null);
  const closeButton = (
    <button
      type="button"
      className="btn"
      data-variant="quiet"
      onClick={onClose}
    >
      {t("userControls.close", { defaultValue: "Close" })}
    </button>
  );
  return (
    <Dialog
      open
      size="md"
      className="staff-dialog"
      title={t("staffInvitation.addAStaffAccount", {
        defaultValue: "Add a staff account",
      })}
      closeLabel={t("userControls.close", { defaultValue: "Close" })}
      initialFocus="first-field"
      returnFocus
      fallbackFocus={fallbackFocus}
      onCancel={onClose}
    >
      {created ? (
        <>
          <Note
            tone="info"
            title={t("admin:staffInvitation.success", {
              defaultValue:
                "Staff access created. No invitation email was sent.",
            })}
          >
            {t("staffInvitation.shareTheWorkspaceSignInAddressThroughYour", {
              defaultValue:
                "Share the workspace sign-in address through your established staff channel. They must verify that email or Google account and set up a separate authenticator before accessing staff work.",
            })}
          </Note>
          <div className="ui-panel staff-recovery">
            <div className="staff-recovery-head">
              <span className="staff-recovery-title">
                {created.portal === "admin"
                  ? t("admin:staffInvitation.adminReady", {
                      defaultValue: "Admin account ready for first sign-in",
                    })
                  : t("admin:staffInvitation.boosterReady", {
                      defaultValue: "Booster account ready for first sign-in",
                    })}
              </span>
              <span className="staff-small staff-subtle">
                {created.email} ·{" "}
                <span className="staff-mono">{created.id}</span>
              </span>
            </div>
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to={
                created.portal === "admin" ? "/admin/login" : "/booster/login"
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("staffInvitation.openTheSignInPage", {
                defaultValue: "Open the sign-in page",
              })}
              <span className="ui-visually-hidden">
                {" "}
                {t("ui:navigation.opensNewTab", {
                  defaultValue: "(opens in a new tab)",
                })}
              </span>
              <Icon name="arrow-square-out" size="sm" />
            </Link>
          </div>
          <div className="staff-dialog-foot">{closeButton}</div>
        </>
      ) : (
        <>
          <PhoneEditNote />
          <div data-edit-entry>
            <Form
              compact
              title={t("staffInvitation.addAStaffAccount", {
                defaultValue: "Add a staff account",
              })}
              label={t("staffInvitation.createStaffAccess", {
                defaultValue: "Create staff access",
              })}
              busyLabel={t("userControls.saving", { defaultValue: "Saving…" })}
              submit={async (data) => {
                const role = portal === "admin" ? "administrator" : "booster";
                const account = await post(
                  "/admin/staff/invitations",
                  {
                    email: value(data, "email"),
                    portal,
                    role,
                    display_name: value(data, "display_name"),
                  },
                  userSchema,
                );
                if (account.portal !== portal || account.role !== role)
                  throw new APIError(
                    t(
                      "admin:copy.theReturnedAccountDidNotMatchThisInvitationRefreshTheDirectoryBeforeTryingAgain",
                      {
                        defaultValue:
                          "The returned account did not match this invitation. Refresh the directory before trying again.",
                      },
                    ),
                  );
                setCreated(account);
                refresh();
              }}
            >
              <p className="staff-muted">
                {t("staffInvitation.createASeparateAdminOrBoosterIdentity", {
                  defaultValue:
                    "Create a separate admin or booster identity. The same email may already have a customer account; its profile, authenticator, sessions and permissions remain independent.",
                })}
              </p>
              <Text
                name="email"
                label={t("staffInvitation.staffEmailAddress", {
                  defaultValue: "Staff email address",
                })}
                type="email"
                autoComplete="off"
              />
              <Text
                name="display_name"
                label={t("staffInvitation.displayNameOptional", {
                  defaultValue: "Display name (optional)",
                })}
                required={false}
                maxLength={100}
                autoComplete="off"
              />
              <div className="staff-field-group">
                <span className="catalog-label">
                  {t("admin:staffInvitation.workspace", {
                    defaultValue: "Workspace",
                  })}
                </span>
                <SegmentedControl
                  label={t("admin:staffInvitation.workspace", {
                    defaultValue: "Workspace",
                  })}
                  value={portal}
                  onChange={setPortal}
                  options={[
                    {
                      value: "booster",
                      label: t("staffInvitation.boosterWorkspace", {
                        defaultValue: "Booster workspace",
                      }),
                    },
                    {
                      value: "admin",
                      label: t("staffInvitation.adminWorkspace", {
                        defaultValue: "Admin workspace",
                      }),
                    },
                  ]}
                />
                <p className="staff-small staff-muted">
                  {portal === "admin"
                    ? t(
                        "admin:copy.administratorsReceiveAdminWorkspaceAccessThisDoesNotGrantTheOwnerRole",
                        {
                          defaultValue:
                            "Administrators receive admin workspace access. This does not grant the owner role.",
                        },
                      )
                    : t(
                        "admin:copy.boostersReceiveBoosterWorkspaceAccessThisDoesNotGrantAdminAccess",
                        {
                          defaultValue:
                            "Boosters receive booster workspace access. This does not grant admin access.",
                        },
                      )}
                </p>
              </div>
              <Note tone="info">
                {t("staffInvitation.onlyAnOwnerCanCreateStaffAccess", {
                  defaultValue:
                    "Only an owner can create staff access. If needed, a dialog asks for an authenticator or email code before creating the account.",
                })}
              </Note>
              <Confirmation>
                {t("staffInvitation.createThisIndependentStaffAccount", {
                  defaultValue: "Create this independent staff account",
                })}
              </Confirmation>
            </Form>
          </div>
        </>
      )}
    </Dialog>
  );
}
