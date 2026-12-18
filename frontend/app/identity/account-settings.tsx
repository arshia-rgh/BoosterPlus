import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { Text as EditableText } from "../catalog/controls";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Confirmation } from "../ui/form-validation";
import { ListSkeleton } from "../ui/list-rows";
import { DisplayPreferences } from "./display-preferences";
import { MFASetup } from "./mfa-setup";
import { MFADialog } from "./mfa-dialog";
import { parseMFAEnrollment, type MFAEnrollment } from "./mfa-enrollment";
import { Button } from "../ui/primitives";
import { TextField as Text } from "../ui/form-validation";
import { VerificationReturn } from "../account/return-path";
import { LocalTime } from "../ui/local-time";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import "../ui/feedback.css";
import { useEffect, useState, useRef } from "react";
import { Link, NavLink } from "../portal-router";
import { z } from "../validation";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  post,
  command,
  codesSchema,
  sessionsSchema,
  type Session,
} from "./api";

import { Form, value } from "./identity";
import { EmailForm, Google } from "./sign-in-forms";

/** Account settings and the authenticator step (#344: loaded on demand). */
type Refresh = () => Promise<void>;
export function Security({
  session,
  refresh,
  onCodes,
  showRecoveryTools = true,
}: {
  session: Session;
  refresh: Refresh;
  onCodes: (codes: string[]) => void;
  showRecoveryTools?: boolean;
}) {
  const { t, i18n } = useI18n("identity");
  const [enrollment, setEnrollment] = useState<{
    value: MFAEnrollment;
    expiresAt: number;
  } | null>(null);
  const [setupExpired, setSetupExpired] = useState(false);
  const [starting, setStarting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const setupTrigger = useRef<HTMLDivElement>(null);
  const presentation = useRef({ revision: 0 });
  useEffect(() => {
    const state = presentation.current;
    const leave = () => {
      state.revision++;
      setEnrollment(null);
      setSetupExpired(false);
      setStarting(false);
      setVerifying(false);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      state.revision++;
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  useEffect(() => {
    if (!enrollment) return;
    const expire = () => {
      setEnrollment(null);
      setSetupExpired(true);
    };
    const timer = window.setTimeout(
      expire,
      Math.max(0, enrollment.expiresAt - Date.now()),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [enrollment]);
  const codeStep = useRef<HTMLDivElement>(null);
  const pending = session.mfa_required;
  // The authenticator step puts focus in the code field (R-009).
  useEffect(() => {
    if (pending)
      codeStep.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [pending]);
  // Numbers by default; letters only once the visitor opens the recovery-code
  // help, because recovery codes are typed into the same field.
  const [recovery, setRecovery] = useState(false);
  const user = session.user;
  if (!user) return null;
  async function begin() {
    if (!user) return;
    const current = ++presentation.current.revision;
    const startedAt = Date.now();
    setStarting(true);
    try {
      const result = await post(
        "/auth/mfa/enroll",
        {},
        z.object({
          secret: z.string(),
          url: z.string(),
          qr_code: z.string().max(131072),
        }),
      );
      if (current !== presentation.current.revision) return;
      setEnrollment({
        value: parseMFAEnrollment(result, user.email, session.portal),
        expiresAt: startedAt + 10 * 60 * 1000,
      });
      setSetupExpired(false);
    } finally {
      if (current === presentation.current.revision) setStarting(false);
    }
  }
  function cancelSetup() {
    if (verifying || starting) return;
    presentation.current.revision++;
    setEnrollment(null);
    setSetupExpired(false);
    requestAnimationFrame(() =>
      setupTrigger.current
        ?.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.focus(),
    );
  }
  return (
    <section className="identity-section">
      {!pending && (
        <>
          <h2>
            {t("identity.authenticatorSecurity", {
              defaultValue: "Authenticator security",
            })}
          </h2>
          <p>
            {session.portal === "customer"
              ? t("identity.addsACodeFromYourAuthenticatorApp", {
                  defaultValue:
                    "Adds a code from your authenticator app at sign-in.",
                })
              : t("identity.requiredAtEverySignIn", {
                  defaultValue: "Required at every sign-in.",
                })}
          </p>
        </>
      )}
      {user.mfa_enabled && !pending && (
        <p role="status">
          {t("identity.authenticatorEnabledForThisAccount", {
            defaultValue: "Authenticator enabled for this account.",
          })}
        </p>
      )}
      {!user.mfa_enabled && (
        <div ref={setupTrigger}>
          <Form
            title={t("identity.setUpAuthenticator", {
              defaultValue: "Set up authenticator",
            })}
            success=""
            // The Form's own busy state covers `starting`; disabling it here
            // would drop focus from the busy submit (#637).
            disabled={!!enrollment || setupExpired}
            submit={begin}
          />
        </div>
      )}
      {(enrollment || setupExpired) && (
        <MFADialog
          open={!starting}
          title={
            setupExpired
              ? t("identity.setupExpired", { defaultValue: "Setup expired" })
              : t("identity.setUpYourAuthenticator", {
                  defaultValue: "Set up your authenticator",
                })
          }
          closeLabel={t("identity.close", { defaultValue: "Close" })}
          busy={verifying}
          dismiss={cancelSetup}
        >
          {setupExpired ? (
            <>
              <p role="status">
                {t("identity.yourSetupCodeExpiredStartSetupAgain", {
                  defaultValue:
                    "Your setup code expired. Start setup again to get a new QR code.",
                })}
              </p>
              {verifying ? (
                <p role="status">
                  {t("identity.verifyingYourCode", {
                    defaultValue: "Verifying your code…",
                  })}
                </p>
              ) : (
                <Form
                  compact
                  title={t("identity.startSetupAgain", {
                    defaultValue: "Start setup again",
                  })}
                  busyLabel={t("identity.preparing", {
                    defaultValue: "Preparing…",
                  })}
                  success=""
                  submit={begin}
                />
              )}
            </>
          ) : (
            enrollment && (
              <>
                <MFASetup
                  key={enrollment.expiresAt}
                  enrollment={enrollment.value}
                />
                <div className="mfa-enable">
                  <Form
                    compact
                    title={t("identity.enableAuthenticator", {
                      defaultValue: "Enable authenticator",
                    })}
                    busyLabel={t("identity.verifying", {
                      defaultValue: "Verifying…",
                    })}
                    failureField="code"
                    submit={async (data) => {
                      const current = presentation.current.revision;
                      setVerifying(true);
                      try {
                        const result = await post(
                          "/auth/mfa/verify",
                          { code: value(data, "code") },
                          codesSchema,
                        );
                        if (current !== presentation.current.revision) return;
                        setEnrollment(null);
                        setSetupExpired(false);
                        onCodes(result.recovery_codes);
                        await refresh();
                      } finally {
                        if (current === presentation.current.revision)
                          setVerifying(false);
                      }
                    }}
                  >
                    <Text
                      name="code"
                      label={t("identity.sixDigitAuthenticatorCode", {
                        defaultValue: "Six-digit authenticator code",
                      })}
                      autoComplete="one-time-code"
                      maxLength={6}
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                    />
                  </Form>
                </div>
              </>
            )
          )}
          <div className="mfa-dialog-actions">
            <Button variant="text" disabled={verifying} onClick={cancelSetup}>
              {t("identity.cancelSetup", { defaultValue: "Cancel setup" })}
            </Button>
          </div>
        </MFADialog>
      )}
      {pending && user.mfa_enabled && (
        <div ref={codeStep}>
          <Form
            title={t("identity.verifyAuthenticator", {
              defaultValue: "Verify authenticator",
            })}
            label={t("identity.verify", { defaultValue: "Verify" })}
            failureField="code"
            submit={async (data) => {
              const result = await post(
                "/auth/mfa/verify",
                { code: value(data, "code") },
                codesSchema,
              );
              onCodes(result.recovery_codes);
              await refresh();
            }}
          >
            <Text
              name="code"
              label={t("identity.authenticatorOrRecoveryCode", {
                defaultValue: "Authenticator or recovery code",
              })}
              autoComplete="one-time-code"
              maxLength={26}
              inputMode={recovery ? "text" : "numeric"}
              missing={t("identity.enterTheCodeFromYourAuthenticatorApp", {
                defaultValue: "Enter the code from your authenticator app.",
              })}
            />
          </Form>
        </div>
      )}
      {session.mfa_required && user.mfa_enabled && (
        <Disclosure
          className="auth-recovery-help"
          summary={t("identity.canTUseYourAuthenticator", {
            defaultValue: "Can’t use your authenticator?",
          })}
          onToggle={setRecovery}
        >
          <p>
            {t("identity.useOneOfYourUnusedRecoveryCodes", {
              defaultValue:
                "Use one of your unused recovery codes in the field above. Each code works once, after your email or Google verification.",
            })}
          </p>
          <p>
            {session.portal === "customer" ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="identity.customerRecoveryAssistance"
                defaults="If you have no codes left, PLAYORA support must review your recovery. See the <terms>account terms</terms>, or reply to an earlier email from PLAYORA, for help."
                components={{ terms: <Link to="/terms" /> }}
              />
            ) : (
              t("identity.ifYouHaveNoRemainingCodesContact", {
                defaultValue:
                  "If you have no remaining codes, contact your PLAYORA administrator through your established staff contact channel for an access review.",
              })
            )}{" "}
            {t("identity.keepRecoverySecretsPrivate", {
              defaultValue:
                "Do not send your setup key, verification codes or recovery codes. Email verification alone cannot remove the authenticator requirement.",
            })}
          </p>
        </Disclosure>
      )}
      {user.mfa_enabled && !session.mfa_required && (
        <>
          {showRecoveryTools && (
            <RecoveryCodes session={session} onCodes={onCodes} />
          )}
          {session.portal === "customer" && (
            <Form
              title={t("identity.disableAuthenticator", {
                defaultValue: "Disable authenticator",
              })}
              variant="destructive"
              submit={async () => {
                await command("/auth/mfa/disable");
                await refresh();
              }}
            >
              <p>
                {t("identity.thisSignsOutAllYourSessions", {
                  defaultValue: "This signs out all your sessions.",
                })}
              </p>
              <Confirmation>
                {t("identity.disableMySecondFactor", {
                  defaultValue: "Disable my second factor",
                })}
              </Confirmation>
            </Form>
          )}
        </>
      )}
    </section>
  );
}
function RecoveryCodes({
  session,
  onCodes,
}: {
  session: Session;
  onCodes: (codes: string[]) => void;
}) {
  const { t } = useI18n("identity");
  const request = useRef({ revision: 0 });
  useEffect(() => {
    const state = request.current;
    const leave = () => {
      state.revision++;
    };
    window.addEventListener("pagehide", leave);
    return () => {
      state.revision++;
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  if (!session.user?.mfa_enabled || session.mfa_required) return null;
  return (
    <Form
      title={t("identity.replaceRecoveryCodes", {
        defaultValue: "Replace recovery codes",
      })}
      submit={async () => {
        const revision = request.current.revision;
        const result = await post("/auth/mfa/recovery-codes", {}, codesSchema);
        if (revision === request.current.revision)
          onCodes(result.recovery_codes);
      }}
    >
      <p>
        {t("identity.yourOldCodesStopWorkingAndYour", {
          defaultValue:
            "Your old codes stop working and your other sessions are signed out.",
        })}
      </p>
      <Confirmation>
        {t("identity.replaceMyExistingRecoveryCodes", {
          defaultValue: "Replace my existing recovery codes",
        })}
      </Confirmation>
    </Form>
  );
}
function SessionList({
  session,
  refresh,
}: {
  session: Session;
  refresh: Refresh;
}) {
  const { t } = useI18n("identity");
  const resource = useResource("/me/sessions", sessionsSchema);
  // R-013: no standing refresh; the list re-reads on return and after actions.
  useRefreshOnReturn(resource.reload);
  const wrongPortal =
    resource.data?.sessions.some((item) => item.portal !== session.portal) ??
    false;
  return (
    <section className="identity-section">
      <h2>
        {t("identity.activeSessions", { defaultValue: "Active sessions" })}
      </h2>
      {session.portal !== "customer" && (
        <p>
          {t("identity.workspaceSessions", {
            defaultValue:
              "These sessions belong only to your {{portal}} account. Separate PLAYORA accounts have their own sessions.",
            portal: t(`portal.${session.portal}`, {
              defaultValue: session.portal,
            }),
          })}
        </p>
      )}
      {/* One PanelState when the list fails (§6.6); Refresh only beside a
          loaded list. */}
      {resource.error != null && !resource.loading ? (
        <RegionError
          error={resource.error}
          message={t("identity.weCouldnTLoadYourSessions", {
            defaultValue: "We couldn’t load your sessions.",
          })}
          retry={resource.reload}
        />
      ) : (
        // Round 12 (L3): one skeleton until the list answers, and "Sign out
        // everywhere" painted only after it, so the sessions arriving never
        // push it down (CLS 0.12 at 1024).
        !resource.data && (
          <ListSkeleton
            label={t("identity.loadingSessions", {
              defaultValue: "Loading sessions…",
            })}
            variant="cards"
          />
        )
      )}
      {wrongPortal && (
        <p role="alert">
          {t("identity.sessionInformationDidNotMatchThisWorkspace", {
            defaultValue:
              "Session information did not match this workspace. Refresh this page before trying again.",
          })}
        </p>
      )}
      {resource.data && !wrongPortal && (
        <>
          {resource.data.sessions.length === 0 && (
            <p role="status">
              {t("identity.noActiveSessionsWereReturnedRefreshTo", {
                defaultValue:
                  "No active sessions found. Refresh to check your sign-in.",
              })}
            </p>
          )}
          {resource.data.sessions.map((item) => (
            <Form
              key={item.id}
              title={
                item.current
                  ? t("identity.thisDevice", { defaultValue: "This device" })
                  : t("identity.otherSession", {
                      defaultValue: "Other session",
                    })
              }
              label={
                item.current
                  ? t("identity.signOutThisDevice", {
                      defaultValue: "Sign out this device",
                    })
                  : t("identity.signOutThisSession", {
                      defaultValue: "Sign out this session",
                    })
              }
              variant="secondary"
              submit={async () => {
                await command("/auth/sessions/revoke", {
                  id: item.id,
                  all: false,
                });
                resource.reload();
                await refresh();
              }}
            >
              <p>
                {t("identity.lastActive", { defaultValue: "Last active" })}{" "}
                <LocalTime value={item.last_seen_at} />
                {separator}
                {t("identity.started", { defaultValue: "Started" })}{" "}
                <LocalTime value={item.created_at} />
                {separator}
                {t("identity.expires", { defaultValue: "Expires" })}{" "}
                <LocalTime value={item.expires_at} />
              </p>
            </Form>
          ))}
        </>
      )}
      {(!!resource.data || !!resource.error) && (
        <Form
          title={t("identity.signOutEverywhere", {
            defaultValue: "Sign out everywhere",
          })}
          label={t("identity.signOutThisAccountEverywhere", {
            defaultValue: "Sign out this account everywhere",
          })}
          variant="destructive"
          submit={async () => {
            await command("/auth/sessions/revoke", { id: "", all: true });
            await refresh();
          }}
        >
          <Confirmation>
            {t("identity.endWorkspaceSessions", {
              defaultValue:
                "End every session for this {{portal}} account, including this device",
              portal: t(`portal.${session.portal}`, {
                defaultValue: session.portal,
              }),
            })}
          </Confirmation>
        </Form>
      )}
    </section>
  );
}

export function Account({
  session,
  refresh,
  onCodes,
  section = "profile",
}: {
  session: Session;
  refresh: Refresh;
  onCodes: (codes: string[]) => void;
  section?: "profile" | "security" | "preferences" | "sessions" | "recovery";
}) {
  const { t } = useI18n("identity");
  const portal = session.portal;
  const base = portal === "customer" ? "/account" : `/${portal}/account`;
  const user = session.user;
  const [name, setName] = useState(user?.display_name ?? "");
  const [alias, setAlias] = useState(user?.staff_alias ?? "");
  if (!user) return null;
  return (
    <div className="account-settings">
      {section === "security" && <VerificationReturn />}
      <nav
        className="settings-navigation"
        aria-label={t("identity.accountSettings", {
          defaultValue: "Account settings",
        })}
      >
        <NavLink to={`${base}/settings`}>
          {t("identity.profile", { defaultValue: "Profile" })}
        </NavLink>
        <NavLink to={`${base}/security`}>
          {t("identity.security", { defaultValue: "Security" })}
        </NavLink>
        <NavLink to={`${base}/sessions`}>
          {t("identity.sessions", { defaultValue: "Sessions" })}
        </NavLink>
        <NavLink to={`${base}/recovery`}>
          {t("identity.recoveryCodes", { defaultValue: "Recovery codes" })}
        </NavLink>
        <NavLink to={`${base}/preferences`}>
          {t("identity.preferences", { defaultValue: "Preferences" })}
        </NavLink>
        {portal === "customer" && (
          <Link to="/privacy">
            {t("identity.privacy", { defaultValue: "Privacy" })}
          </Link>
        )}
      </nav>
      {portal !== "customer" && (
        <p className="quiet">
          {t("identity.workspaceIsolation", {
            defaultValue:
              "Your {{portal}} profile, sign-in methods, authenticator and sessions belong to this workspace only, even if you use the same email for another PLAYORA account.",
            portal: t(`portal.${portal}`, { defaultValue: portal }),
          })}
        </p>
      )}
      {section === "sessions" && (
        <SessionList session={session} refresh={refresh} />
      )}
      {section === "recovery" && (
        <section className="identity-section">
          <h2>
            {t("identity.recoveryForThisAccount", {
              defaultValue: "Recovery for this account",
            })}
          </h2>
          {!user.mfa_enabled ? (
            <>
              <p>
                {t("identity.youHavenTSetUpAnAuthenticatorFor", {
                  defaultValue:
                    "You haven’t set up an authenticator for this account, so there are no recovery codes yet.",
                })}
              </p>
              <Link className="button" to={`${base}/security`}>
                {t("identity.setUpAnAuthenticator", {
                  defaultValue: "Set up an authenticator",
                })}
              </Link>
            </>
          ) : (
            <>
              <p>
                {t("identity.eachRecoveryCodeReplacesOneAuthenticatorCheck", {
                  defaultValue:
                    "Each recovery code replaces one authenticator check, once. Keep them private.",
                })}
              </p>
              <RecoveryCodes session={session} onCodes={onCodes} />
              <Disclosure
                summary={t("identity.lostYourAuthenticatorAndRecoveryCodes", {
                  defaultValue: "Lost your authenticator and recovery codes?",
                })}
              >
                <p>
                  {portal === "customer"
                    ? t(
                        "identity.contactPLAYORASupportForAnIndependentOwnership",
                        {
                          defaultValue:
                            "Contact PLAYORA support for an independent ownership review.",
                        },
                      )
                    : t(
                        "identity.contactYourPLAYORAAdministratorThroughYourEstablished",
                        {
                          defaultValue:
                            "Contact your PLAYORA administrator through your established staff channel for an independent ownership review.",
                        },
                      )}{" "}
                  {t("identity.emailDoesNotRemoveMfa", {
                    defaultValue:
                      "Email verification alone does not remove the second factor. Never send a setup key, password or recovery code.",
                  })}
                </p>
              </Disclosure>
            </>
          )}
        </section>
      )}
      {section === "profile" && (
        <Form
          title={t("identity.profile", { defaultValue: "Profile" })}
          label={t("identity.saveProfile", { defaultValue: "Save profile" })}
          success={t("identity.profileSaved", {
            defaultValue: "Profile saved.",
          })}
          footer={
            <dl className="profile-facts">
              <div>
                <dt>{t("identity.email", { defaultValue: "Email" })}</dt>
                <dd>
                  <bdi dir="ltr">{user.email}</bdi> ·{" "}
                  {t("identity.verified", { defaultValue: "Verified" })} ·{" "}
                  <Link to={`${base}/security`}>
                    {t("identity.manageEmailAndSignInMethods", {
                      defaultValue: "Manage email and sign-in methods",
                    })}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>
                  {t("identity.accountReference", {
                    defaultValue: "Account reference",
                  })}
                </dt>
                <dd>
                  <Disclosure
                    summary={t("identity.showReference", {
                      defaultValue: "Show reference",
                    })}
                  >
                    <p className="quiet" dir="ltr">
                      {user.id}
                    </p>
                  </Disclosure>
                </dd>
              </div>
            </dl>
          }
          submit={async (data) => {
            await command("/me/profile", {
              display_name: value(data, "display_name"),
              staff_alias:
                portal === "customer"
                  ? user.staff_alias
                  : value(data, "staff_alias"),
              notify_updates: user.notify_updates,
            });
            await refresh();
            setName(value(data, "display_name").trim());
            setAlias(
              portal === "customer"
                ? user.staff_alias
                : value(data, "staff_alias").trim(),
            );
          }}
        >
          <EditableText
            name="display_name"
            label={t("identity.displayName", { defaultValue: "Display name" })}
            value={name}
            change={setName}
            maxLength={100}
            autoComplete="nickname"
          />
          {portal !== "customer" && (
            <EditableText
              name="staff_alias"
              label={t("identity.customerFacingStaffAlias", {
                defaultValue: "Customer-facing staff alias",
              })}
              value={alias}
              change={setAlias}
              maxLength={80}
            />
          )}
        </Form>
      )}
      {section === "preferences" && (
        <>
          <DisplayPreferences />
          <Form
            title={t("identity.emailPreferences", {
              defaultValue: "Email preferences",
            })}
            label={t("identity.savePreferences", {
              defaultValue: "Save preferences",
            })}
            success={t("identity.emailPreferencesSaved", {
              defaultValue: "Email preferences saved.",
            })}
            submit={async (data) => {
              await command("/me/profile", {
                display_name: user.display_name,
                staff_alias: user.staff_alias,
                notify_updates: data.get("notify_updates") === "on",
              });
              await refresh();
            }}
          >
            <div>
              <label className="check">
                <input
                  type="checkbox"
                  name="notify_updates"
                  aria-describedby="notify-updates-hint"
                  defaultChecked={user.notify_updates}
                />
                {t("identity.emailOrderUpdates", {
                  defaultValue: "Email me order updates",
                })}
              </label>
              <p id="notify-updates-hint" className="check-hint">
                {t("identity.securityEmailsAreAlwaysSent", {
                  defaultValue: "Security emails are always sent.",
                })}
              </p>
            </div>
            {portal === "customer" && (
              <p>
                <Link to="/availability">
                  {t("identity.managePackageAlerts", {
                    defaultValue: "Manage package alerts",
                  })}
                </Link>
              </p>
            )}
          </Form>
        </>
      )}
      {section === "security" && (
        <>
          <Security
            key={`${session.portal}:${user.id}:${user.email}:${String(user.mfa_enabled)}`}
            session={session}
            refresh={refresh}
            onCodes={onCodes}
            showRecoveryTools={false}
          />
          {portal === "customer" ? (
            <Disclosure
              summary={t("identity.activeSessionsAndSignOutOptions", {
                defaultValue: "Active sessions and sign-out options",
              })}
            >
              <SessionList session={session} refresh={refresh} />
            </Disclosure>
          ) : (
            <p>
              <Link to={`${base}/sessions`}>
                {t("identity.manageThisWorkspaceSSessions", {
                  defaultValue: "Manage this workspace’s sessions",
                })}
              </Link>{" "}
              ·{" "}
              <Link to={`${base}/recovery`}>
                {t("identity.manageRecoveryCodes", {
                  defaultValue: "Manage recovery codes",
                })}
              </Link>
            </p>
          )}
          <Disclosure
            summary={t("identity.emailAndLinkedGoogleAccount", {
              defaultValue: "Email and linked Google account",
            })}
          >
            <EmailForm purpose="email_change" refresh={refresh} />
            {session.google_enabled && !session.google_linked && (
              <Google session={session} purpose="link" refresh={refresh} />
            )}
            {session.google_linked && (
              <Form
                title={t("identity.disconnectGoogle", {
                  defaultValue: "Disconnect Google",
                })}
                submit={async () => {
                  await command("/me/google/unlink");
                  await refresh();
                }}
              >
                <p>
                  {t("identity.yourVerifiedEmailRemainsAvailableAllSessions", {
                    defaultValue:
                      "Your verified email remains available. All sessions will end.",
                  })}
                </p>
                <Confirmation>
                  {t("identity.disconnectGoogleAndSignOut", {
                    defaultValue: "Disconnect Google and sign out",
                  })}
                </Confirmation>
              </Form>
            )}
          </Disclosure>
        </>
      )}
    </div>
  );
}
