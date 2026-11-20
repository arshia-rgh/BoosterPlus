import { useI18n } from "../i18n/provider";
import { Confirmation } from "../ui/form-validation";
import { useState } from "react";
import { Link } from "../portal-router";
import { APIError, post, userSchema, type User } from "../identity/api";
import { Form, Text, value } from "../identity/identity";
import { Disclosure } from "../ui/primitives/disclosure";

/** Provisioning creates an independent realm identity; it never sends email. */
export default function StaffInvitation({ refresh }: { refresh: () => void }) {
  const { t } = useI18n("admin");
  const [portal, setPortal] = useState<"admin" | "booster">("booster");
  const [created, setCreated] = useState<User | null>(null);
  return (
    <section
      className="identity-section"
      aria-label={t("staffInvitation.createStaffAccess", {
        defaultValue: "Create staff access",
      })}
    >
      <Form
        title={t("staffInvitation.addAStaffAccount", {
          defaultValue: "Add a staff account",
        })}
        label={t("staffInvitation.createStaffAccess", {
          defaultValue: "Create staff access",
        })}
        success={t("admin:staffInvitation.success", {
          defaultValue: "Staff access created. No invitation email was sent.",
        })}
        submit={async (data) => {
          const role = portal === "admin" ? "administrator" : "booster";
          setCreated(null);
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
        <p>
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
        <label>
          {t("admin:staffInvitation.workspace", { defaultValue: "Workspace" })}
          <select
            name="portal"
            value={portal}
            onChange={(event) => {
              setPortal(event.target.value === "admin" ? "admin" : "booster");
              setCreated(null);
            }}
          >
            <option value="booster">
              {t("staffInvitation.boosterWorkspace", {
                defaultValue: "Booster workspace",
              })}
            </option>
            <option value="admin">
              {t("staffInvitation.adminWorkspace", {
                defaultValue: "Admin workspace",
              })}
            </option>
          </select>
        </label>
        <p>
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
        <p>
          {t("staffInvitation.onlyAnOwnerCanCreateStaffAccess", {
            defaultValue:
              "Only an owner can create staff access. If needed, a dialog asks for an authenticator or email code before creating the account.",
          })}
        </p>
        <Confirmation>
          {t("staffInvitation.createThisIndependentStaffAccount", {
            defaultValue: "Create this independent staff account",
          })}
        </Confirmation>
      </Form>
      {created && (
        <div className="account-panel" role="status">
          <h3>
            {created.portal === "admin"
              ? t("admin:staffInvitation.adminReady", {
                  defaultValue: "Admin account ready for first sign-in",
                })
              : t("admin:staffInvitation.boosterReady", {
                  defaultValue: "Booster account ready for first sign-in",
                })}
          </h3>
          <p>{created.email}</p>
          <p>
            {t("staffInvitation.shareTheWorkspaceSignInAddressThroughYour", {
              defaultValue:
                "Share the workspace sign-in address through your established staff channel. They must verify that email or Google account and set up a separate authenticator before accessing staff work.",
            })}
          </p>
          <Link
            to={created.portal === "admin" ? "/admin/login" : "/booster/login"}
            target="_blank"
            rel="noopener noreferrer"
          >
            {created.portal === "admin"
              ? t("admin:staffInvitation.openAdmin", {
                  defaultValue: "Open the admin sign-in page in a new tab",
                })
              : t("admin:staffInvitation.openBooster", {
                  defaultValue: "Open the booster sign-in page in a new tab",
                })}
          </Link>
          <Disclosure
            summary={t("admin:copy.accountReference", {
              defaultValue: "Account reference",
            })}
          >
            <p>{created.id}</p>
          </Disclosure>
        </div>
      )}
    </section>
  );
}
