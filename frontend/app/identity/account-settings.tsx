import { Trans } from "react-i18next";
import { notifySignedOut, signedOutEvent } from "./portal";
import { useI18n } from "../i18n/provider";
import { LanguageSelector } from "../i18n/selector";
import { separator } from "../ui/separators";
import { Text as EditableText } from "../catalog/controls";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { MFASetup } from "./mfa-setup";
import { MFADialog } from "./mfa-dialog";
import { parseMFAEnrollment, type MFAEnrollment } from "./mfa-enrollment";
import { RecoveryResult } from "./recovery-result";
import { Button } from "../ui/primitives";
import { Card } from "../ui/primitives/surfaces";
import { Dialog } from "../ui/primitives/dialog";
import { Switch } from "../ui/primitives/switch";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { TextField as Text } from "../ui/form-validation";
import { VerificationReturn } from "../account/return-path";
import { LocalTime } from "../ui/local-time";
import { useResource } from "../orders/resource";
import { Feedback, RegionError } from "../ui/feedback";
import { setMotionSetting, useMotionSetting } from "../ui/reduced-motion";
import "../ui/feedback.css";
import { revealInRow } from "../ui/primitives/tabs";
import "../ui/primitives/tabs.css";
import "./account-settings.css";
import {
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, NavLink } from "../portal-router";
import { z } from "../validation";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  post,
  command,
  codesSchema,
  errorMessage,
  sessionsSchema,
  type Session,
} from "./api";

import { Form, value } from "./identity";
import { EmailForm, Google } from "./sign-in-forms";

/** Account settings and the authenticator step (#344: loaded on demand). */
type Refresh = () => Promise<void>;
type Setup = ReturnType<typeof useEnrollment>;

/** Hands new codes to the page, which keeps them only for `owner`. */
type KeepCodes = (codes: string[], owner: string | undefined) => void;

/**
 * Authenticator enrollment, shared by the sign-in step and the Security tab:
 * a QR that expires after 10 minutes, is dropped on page exit and is never
 * requested again without an explicit click.
 */
function useEnrollment(
  session: Session,
  refresh: Refresh,
  onCodes: KeepCodes,
  // The element holding the setup button; focus returns there on cancel.
  trigger: RefObject<HTMLDivElement | null>,
) {
  const [enrollment, setEnrollment] = useState<{
    value: MFAEnrollment;
    expiresAt: number;
  } | null>(null);
  const [expired, setExpired] = useState(false);
  const [starting, setStarting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const presentation = useRef({ revision: 0 });
  useEffect(() => {
    const state = presentation.current;
    const leave = () => {
      state.revision++;
      setEnrollment(null);
      setExpired(false);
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
    const timer = window.setTimeout(
      () => {
        setEnrollment(null);
        setExpired(true);
      },
      Math.max(0, enrollment.expiresAt - Date.now()),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [enrollment]);
  async function begin() {
    if (!session.user) return;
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
        value: parseMFAEnrollment(result, session.user.email, session.portal),
        expiresAt: startedAt + 10 * 60 * 1000,
      });
      setExpired(false);
    } finally {
      if (current === presentation.current.revision) setStarting(false);
    }
  }
  function cancel() {
    if (verifying || starting) return;
    presentation.current.revision++;
    setEnrollment(null);
    setExpired(false);
    requestAnimationFrame(() =>
      trigger.current?.querySelector<HTMLButtonElement>("button")?.focus(),
    );
  }
  async function verify(code: string) {
    const current = presentation.current.revision;
    setVerifying(true);
    try {
      const result = await post("/auth/mfa/verify", { code }, codesSchema);
      if (current !== presentation.current.revision) return;
      setEnrollment(null);
      setExpired(false);
      onCodes(result.recovery_codes, session.user?.id);
      await refresh();
    } finally {
      if (current === presentation.current.revision) setVerifying(false);
    }
  }
  return {
    enrollment,
    expired,
    starting,
    verifying,
    begin,
    cancel,
    verify,
  };
}

/**
 * The enrollment dialog. On the sign-in step an expired setup is explained
 * inside it; the Security tab closes it and shows its own Setup expired card.
 */
function SetupDialog({
  setup,
  session,
  settings = false,
}: {
  setup: Setup;
  session: Session;
  settings?: boolean;
}) {
  const { t } = useI18n("identity");
  const expired = setup.expired && !settings;
  if (!setup.enrollment && !expired) return null;
  return (
    <MFADialog
      open={!setup.starting}
      title={
        expired
          ? t("identity.setupExpired", { defaultValue: "Setup expired" })
          : settings && session.portal === "customer"
            ? t("identity.setUpAuthenticator", {
                defaultValue: "Set up authenticator",
              })
            : t("identity.setUpYourAuthenticator", {
                defaultValue: "Set up your authenticator",
              })
      }
      closeLabel={t("identity.close", { defaultValue: "Close" })}
      busy={setup.verifying}
      dismiss={setup.cancel}
    >
      {expired ? (
        <>
          <p role="status">
            {t("identity.yourSetupCodeExpiredStartSetupAgain", {
              defaultValue:
                "Your setup code expired. Start setup again to get a new QR code.",
            })}
          </p>
          {setup.verifying ? (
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
              submit={setup.begin}
            />
          )}
        </>
      ) : (
        setup.enrollment && (
          <>
            <MFASetup
              key={setup.enrollment.expiresAt}
              enrollment={setup.enrollment.value}
              steps={settings && session.portal === "customer"}
            />
            <div className="mfa-enable">
              <Form
                compact
                title={
                  settings
                    ? t("identity.verifyAuthenticator", {
                        defaultValue: "Verify authenticator",
                      })
                    : t("identity.enableAuthenticator", {
                        defaultValue: "Enable authenticator",
                      })
                }
                busyLabel={t("identity.verifying", {
                  defaultValue: "Verifying…",
                })}
                failureField="code"
                submit={(data) => setup.verify(value(data, "code"))}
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
                  // The setup board draws "123456", as the staff sign-in step.
                  placeholder={t("identity.codePlaceholder", {
                    defaultValue: "123456",
                  })}
                />
              </Form>
            </div>
          </>
        )
      )}
      <div className="mfa-dialog-actions">
        <Button
          variant="text"
          disabled={setup.verifying}
          onClick={setup.cancel}
        >
          {settings
            ? t("identity.cancel", { defaultValue: "Cancel" })
            : t("identity.cancelSetup", { defaultValue: "Cancel setup" })}
        </Button>
      </div>
    </MFADialog>
  );
}

/** The authenticator step at sign-in (setup, or a code), shown while `mfa_required`. */
export function Security({
  session,
  refresh,
  onCodes,
}: {
  session: Session;
  refresh: Refresh;
  onCodes: KeepCodes;
}) {
  const { t, i18n } = useI18n("identity");
  const trigger = useRef<HTMLDivElement>(null);
  const setup = useEnrollment(session, refresh, onCodes, trigger);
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
  if (!user || !pending) return null;
  return (
    <section className="identity-section">
      {!user.mfa_enabled && (
        <div ref={trigger}>
          <Form
            title={t("identity.setUpAuthenticator", {
              defaultValue: "Set up authenticator",
            })}
            size="lg"
            success=""
            // The Form's own busy state covers `starting`; disabling it here
            // would drop focus from the busy submit (#637).
            disabled={!!setup.enrollment || setup.expired}
            submit={setup.begin}
          />
        </div>
      )}
      <SetupDialog setup={setup} session={session} />
      {user.mfa_enabled && (
        <>
          <div ref={codeStep}>
            <Form
              title={t("identity.verifyAuthenticator", {
                defaultValue: "Verify authenticator",
              })}
              label={t("identity.verify", { defaultValue: "Verify" })}
              size="lg"
              failureField="code"
              submit={async (data) => {
                const result = await post(
                  "/auth/mfa/verify",
                  { code: value(data, "code") },
                  codesSchema,
                );
                onCodes(result.recovery_codes, user.id);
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
                // AdmLogin and ProLogin authenticator steps draw "123456".
                placeholder={
                  session.portal === "customer"
                    ? undefined
                    : t("identity.codePlaceholder", { defaultValue: "123456" })
                }
                inputMode={recovery ? "text" : "numeric"}
                missing={t("identity.enterTheCodeFromYourAuthenticatorApp", {
                  defaultValue: "Enter the code from your authenticator app.",
                })}
              />
            </Form>
          </div>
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
        </>
      )}
    </section>
  );
}

/**
 * A confirmation before an action that signs sessions out or replaces
 * secrets. The action itself still asks "Confirm it's you" when the server
 * wants a recent factor (action-verification).
 */
function ConfirmDialog({
  title,
  body,
  confirm,
  cancel,
  busyLabel,
  variant = "destructive",
  submit,
  close,
}: {
  title: string;
  body: string;
  confirm: string;
  cancel?: string;
  busyLabel?: string;
  variant?: "primary" | "destructive";
  submit: () => Promise<void>;
  close: () => void;
}) {
  const { t } = useI18n("identity");
  return (
    <Dialog
      size="sm"
      className="settings-dialog"
      title={title}
      closeLabel={t("identity.close", { defaultValue: "Close" })}
      initialFocus="heading"
      returnFocus
      onCancel={close}
    >
      <p className="settings-muted">{body}</p>
      <div className="settings-dialog-actions">
        <Button variant="text" onClick={close}>
          {cancel ?? t("identity.cancel", { defaultValue: "Cancel" })}
        </Button>
        <Form
          compact
          title={confirm}
          variant={variant}
          success=""
          {...(busyLabel ? { busyLabel } : {})}
          submit={async () => {
            await submit();
            close();
          }}
        />
      </div>
    </Dialog>
  );
}

function portalName(
  t: ReturnType<typeof useI18n>["t"],
  portal: Session["portal"],
) {
  return portal === "admin"
    ? t("identity.admin", { defaultValue: "Admin" })
    : t("identity.booster", { defaultValue: "Booster" });
}

function SecurityTab({
  session,
  refresh,
  onCodes,
}: {
  session: Session;
  refresh: Refresh;
  onCodes: KeepCodes;
}) {
  const { t } = useI18n("identity");
  const trigger = useRef<HTMLDivElement>(null);
  const setup = useEnrollment(session, refresh, onCodes, trigger);
  const [disabling, setDisabling] = useState(false);
  const expiredHeading = useRef<HTMLHeadingElement>(null);
  // The dialog closes when a setup expires; its card takes focus instead.
  useEffect(() => {
    if (setup.expired) expiredHeading.current?.focus();
  }, [setup.expired]);
  const user = session.user;
  if (!user) return null;
  const customer = session.portal === "customer";
  const start = (
    <div ref={trigger}>
      <Form
        compact
        size={customer ? undefined : "sm"}
        title={
          customer
            ? t("identity.setUpAuthenticator", {
                defaultValue: "Set up authenticator",
              })
            : t("identity.setUpAnAuthenticator", {
                defaultValue: "Set up an authenticator",
              })
        }
        busyLabel={t("identity.preparing", { defaultValue: "Preparing…" })}
        success=""
        disabled={!!setup.enrollment}
        submit={setup.begin}
      />
    </div>
  );
  return (
    <>
      {!customer && <SignInMethods session={session} refresh={refresh} />}
      <Card className="settings-card">
        <div className="settings-card-head">
          <h2>
            {t("identity.authenticatorSecurity", {
              defaultValue: "Authenticator security",
            })}
          </h2>
          {!customer && (
            <p className="settings-muted">
              {t("identity.requiredAtEverySignIn", {
                defaultValue: "Required at every sign-in.",
              })}
            </p>
          )}
        </div>
        {customer && user.mfa_enabled && (
          <>
            <p className="settings-status">
              <ListPill tone="done">
                {t("identity.authenticatorOn", { defaultValue: "On" })}
              </ListPill>
              <span className="settings-muted">
                {t("identity.authenticatorOnDescription", {
                  defaultValue:
                    "Your account asks for an authenticator code on sensitive changes.",
                })}
              </span>
            </p>
            <Note tone="warning">
              {t("identity.turningItOffSignsOutAllSessions", {
                defaultValue: "Turning it off signs out all your sessions.",
              })}
            </Note>
            <div>
              <Button
                variant="destructive"
                onClick={() => {
                  setDisabling(true);
                }}
              >
                {t("identity.disableAuthenticator", {
                  defaultValue: "Disable authenticator",
                })}
              </Button>
            </div>
          </>
        )}
        {customer && !user.mfa_enabled && (
          <>
            <p className="settings-muted">
              {t("identity.addAnAuthenticatorApp", {
                defaultValue:
                  "Add an authenticator app for a second check on sensitive changes.",
              })}
            </p>
            {start}
          </>
        )}
        {!customer && user.mfa_enabled && (
          // Staff cannot turn the authenticator off (the API refuses it).
          <p className="settings-status" data-rule>
            <Icon name="shield-check" className="settings-ok" />
            <span role="status">
              {t("identity.authenticatorEnabledForThisAccount", {
                defaultValue: "Authenticator enabled for this account.",
              })}
            </span>
          </p>
        )}
        {!customer && !user.mfa_enabled && (
          <Note tone="warning" action={start}>
            {t("identity.youHaventSetUpAnAuthenticatorYet", {
              defaultValue:
                "You haven’t set up an authenticator for this account yet.",
            })}
          </Note>
        )}
      </Card>
      {setup.expired && (
        <Card className="settings-card">
          <h2 ref={expiredHeading} tabIndex={-1}>
            {t("identity.setupExpired", { defaultValue: "Setup expired" })}
          </h2>
          <Note
            tone="warning"
            action={
              <Form
                compact
                size="sm"
                variant="secondary"
                title={t("identity.startSetupAgain", {
                  defaultValue: "Start setup again",
                })}
                busyLabel={t("identity.preparing", {
                  defaultValue: "Preparing…",
                })}
                success=""
                submit={setup.begin}
              />
            }
          >
            {t("identity.theSetupCodeExpiredBeforeItWasVerified", {
              defaultValue: "The setup code expired before it was verified.",
            })}
          </Note>
        </Card>
      )}
      <SetupDialog setup={setup} session={session} settings />
      {disabling && (
        <ConfirmDialog
          title={t("identity.disableAuthenticatorQuestion", {
            defaultValue: "Disable authenticator?",
          })}
          body={t("identity.disableAuthenticatorDescription", {
            defaultValue:
              "This removes the second check and signs out all your sessions, including this one.",
          })}
          cancel={t("identity.keepItOn", { defaultValue: "Keep it on" })}
          confirm={t("identity.disableAndSignOut", {
            defaultValue: "Disable and sign out",
          })}
          submit={async () => {
            await command("/auth/mfa/disable");
            await refresh();
          }}
          close={() => {
            setDisabling(false);
          }}
        />
      )}
    </>
  );
}

/** Email change and the linked Google account. */
function SignInMethods({
  session,
  refresh,
}: {
  session: Session;
  refresh: Refresh;
}) {
  const { t } = useI18n("identity");
  const [changing, setChanging] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const emailForm = useId();
  const user = session.user;
  if (!user) return null;
  const customer = session.portal === "customer";
  const toggle = (label: string) => (
    <Button
      variant={customer ? "text" : "secondary"}
      data-size="sm"
      aria-expanded={changing}
      aria-controls={emailForm}
      onClick={() => {
        setChanging(!changing);
      }}
    >
      {label}
    </Button>
  );
  return (
    <Card className="settings-card">
      <h2>
        {t("identity.emailAndLinkedGoogleAccount", {
          defaultValue: "Email and linked Google account",
        })}
      </h2>
      {!customer && (
        <div className="settings-row" data-rule>
          <div className="settings-row-text">
            <span>{t("identity.email", { defaultValue: "Email" })}</span>
            <span className="settings-meta">
              <bdi dir="ltr">{user.email}</bdi>
              {separator}
              {t("identity.verified", { defaultValue: "Verified" })}
            </span>
          </div>
          {toggle(t("identity.changeEmail", { defaultValue: "Change email" }))}
        </div>
      )}
      {session.google_linked ? (
        <div className="settings-row" data-rule>
          <div className="settings-google">
            <img src="/brand/google-signin.png" alt="" width="20" height="20" />
            <div className="settings-row-text">
              <span>{t("identity.google", { defaultValue: "Google" })}</span>
              <span className="settings-meta">
                {t("identity.googleLinked", { defaultValue: "Linked" })}
              </span>
            </div>
          </div>
          <Button
            variant={customer ? "secondary" : "destructive"}
            data-size="sm"
            onClick={() => {
              setDisconnecting(true);
            }}
          >
            {t("identity.disconnectGoogle", {
              defaultValue: "Disconnect Google",
            })}
          </Button>
        </div>
      ) : (
        session.google_enabled && (
          <Google session={session} purpose="link" refresh={refresh} />
        )
      )}
      {customer && (
        <div>
          {toggle(
            t("identity.manageEmailAndSignInMethods", {
              defaultValue: "Manage email and sign-in methods",
            }),
          )}
        </div>
      )}
      {/* Kept mounted while closed, so a code already requested survives. */}
      <div id={emailForm} className="settings-email-change" hidden={!changing}>
        <EmailForm purpose="email_change" refresh={refresh} />
      </div>
      {disconnecting && (
        <ConfirmDialog
          title={t("identity.disconnectGoogleQuestion", {
            defaultValue: "Disconnect Google?",
          })}
          body={t("identity.yourVerifiedEmailRemainsAvailableAllSessions", {
            defaultValue:
              "Your verified email remains available. All sessions will end.",
          })}
          confirm={t("identity.disconnectGoogleAndSignOut", {
            defaultValue: "Disconnect Google and sign out",
          })}
          submit={async () => {
            await command("/me/google/unlink");
            await refresh();
          }}
          close={() => {
            setDisconnecting(false);
          }}
        />
      )}
    </Card>
  );
}

function SessionsTab({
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
  const [confirming, setConfirming] = useState(false);
  const customer = session.portal === "customer";
  const portal = portalName(t, session.portal);
  const wrongPortal =
    resource.data?.sessions.some((item) => item.portal !== session.portal) ??
    false;
  const rows = resource.data && !wrongPortal ? resource.data.sessions : null;
  // "Sign out everywhere" appears once the list has answered (round 12, L3).
  const answered = !!resource.data || resource.error != null;
  const everywhere = (
    <Button
      variant="destructive"
      data-size={customer ? "sm" : undefined}
      onClick={() => {
        setConfirming(true);
      }}
    >
      {t("identity.signOutEverywhere", {
        defaultValue: "Sign out everywhere",
      })}
    </Button>
  );
  const name = (current: boolean) =>
    current
      ? t("identity.thisDevice", { defaultValue: "This device" })
      : t("identity.otherSession", { defaultValue: "Other session" });
  // Card #564: the server's coarse browser and OS families (product names,
  // not translated). With neither known the row reads "Unknown device".
  const device = (item: {
    browser_family?: string | undefined;
    os_family?: string | undefined;
  }) => {
    const known = (family: string | undefined) =>
      family && family !== "Other" ? family : null;
    const browser = known(item.browser_family);
    const os = known(item.os_family);
    if (!browser && !os) return null;
    return {
      browser:
        browser ??
        t("identity.unknownBrowser", { defaultValue: "Unknown browser" }),
      os: os ?? t("identity.unknownDevice", { defaultValue: "Unknown device" }),
    };
  };
  const unknown = t("identity.unknownDevice", {
    defaultValue: "Unknown device",
  });
  const revoke = (item: { id: string; current: boolean }) => (
    <Form
      compact
      size="sm"
      variant="secondary"
      success=""
      title={
        item.current
          ? t("identity.signOutThisDevice", {
              defaultValue: "Sign out this device",
            })
          : t("identity.signOutThisSession", {
              defaultValue: "Sign out this session",
            })
      }
      submit={async () => {
        await command("/auth/sessions/revoke", { id: item.id, all: false });
        if (item.current) notifySignedOut(session.portal);
        resource.reload();
        await refresh();
      }}
    />
  );
  const labels = {
    session: t("identity.session", { defaultValue: "Session" }),
    started: t("identity.started", { defaultValue: "Started" }),
    lastActive: t("identity.lastActive", { defaultValue: "Last active" }),
    expires: t("identity.expires", { defaultValue: "Expires" }),
  };
  return (
    <>
      {!customer && (
        <Note tone="info">
          {t("identity.sessionsBelongToThisAccount", {
            defaultValue:
              "These sessions belong only to your {{portal}} account. Customer and other staff sessions are separate.",
            portal,
          })}
        </Note>
      )}
      <Card className="settings-card">
        <div className="settings-card-head" data-row>
          <h2>
            {t("identity.activeSessions", { defaultValue: "Active sessions" })}
          </h2>
          {customer && answered && everywhere}
        </div>
        {/* One PanelState when the list fails (§6.6). */}
        {resource.error != null && !resource.loading ? (
          <RegionError
            error={resource.error}
            message={t("identity.weCouldnTLoadYourSessions", {
              defaultValue: "We couldn’t load your sessions.",
            })}
            retry={resource.reload}
          />
        ) : (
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
        {rows?.length === 0 && (
          <p role="status">
            {t("identity.noActiveSessionsWereReturnedRefreshTo", {
              defaultValue:
                "No active sessions found. Refresh to check your sign-in.",
            })}
          </p>
        )}
        {!!rows?.length &&
          (customer ? (
            <ul className="settings-sessions">
              {rows.map((item) => {
                const label = device(item);
                return (
                  <li key={item.id} className="settings-session">
                    <Icon
                      name="user-circle"
                      className="settings-session-icon"
                    />
                    <div className="settings-row-text">
                      <span className="settings-session-title">
                        <span className="settings-session-name">
                          {label
                            ? t("identity.sessionDeviceName", {
                                defaultValue: "{{browser}} on {{os}}",
                                ...label,
                              })
                            : unknown}
                        </span>
                        <ListPill tone={item.current ? "done" : "closed"}>
                          {name(item.current)}
                        </ListPill>
                      </span>
                      <span className="settings-meta">
                        {labels.lastActive}{" "}
                        <LocalTime value={item.last_seen_at} />
                        {separator}
                        {labels.started} <LocalTime value={item.created_at} />
                        {separator}
                        {labels.expires} <LocalTime value={item.expires_at} />
                      </span>
                    </div>
                    {revoke(item)}
                  </li>
                );
              })}
            </ul>
          ) : (
            <table className="settings-table">
              <thead>
                <tr>
                  <th scope="col">{labels.session}</th>
                  <th scope="col">{labels.started}</th>
                  <th scope="col">{labels.lastActive}</th>
                  <th scope="col">{labels.expires}</th>
                  <th scope="col">
                    <span className="visually-hidden">
                      {t("identity.sessionActions", {
                        defaultValue: "Actions",
                      })}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const label = device(item);
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="settings-session-name">
                          {name(item.current)}
                        </span>
                        {item.current && (
                          <ListPill tone="done">
                            {t("identity.current", { defaultValue: "Current" })}
                          </ListPill>
                        )}
                        <p className="settings-meta">
                          {label ? (
                            <>
                              {label.browser}
                              {separator}
                              {label.os}
                            </>
                          ) : (
                            unknown
                          )}
                        </p>
                      </td>
                      <td data-label={labels.started}>
                        <LocalTime value={item.created_at} />
                      </td>
                      <td data-label={labels.lastActive}>
                        <LocalTime value={item.last_seen_at} />
                      </td>
                      <td data-label={labels.expires}>
                        <LocalTime value={item.expires_at} />
                      </td>
                      <td className="settings-table-action">{revoke(item)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
      </Card>
      {!customer && answered && (
        <Card className="settings-card">
          <div className="settings-card-head">
            <h2>
              {t("identity.signOutEverywhere", {
                defaultValue: "Sign out everywhere",
              })}
            </h2>
            <p className="settings-muted">
              {t("identity.endEverySessionForThisAccount", {
                defaultValue:
                  "End every session for this {{portal}} account, including this device.",
                portal,
              })}
            </p>
          </div>
          <div>{everywhere}</div>
        </Card>
      )}
      {confirming && (
        <ConfirmDialog
          title={
            customer
              ? t("identity.signOutEverywhereQuestion", {
                  defaultValue: "Sign out everywhere?",
                })
              : t("identity.signOutEverywhere", {
                  defaultValue: "Sign out everywhere",
                })
          }
          body={
            customer
              ? t("identity.everySessionEndsSignInAgain", {
                  defaultValue:
                    "Every session ends, including this one. You will need to sign in again.",
                })
              : t("identity.staffSignOutEverywhereDescription", {
                  defaultValue:
                    "End every session for this {{portal}} account, including this device. You will need your email and authenticator to sign in again.",
                  portal,
                })
          }
          confirm={t("identity.signOutEverywhere", {
            defaultValue: "Sign out everywhere",
          })}
          submit={async () => {
            await command("/auth/sessions/revoke", { id: "", all: true });
            notifySignedOut(session.portal);
            await refresh();
          }}
          close={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}

function RecoveryTab({
  session,
  base,
  onCodes,
}: {
  session: Session;
  base: string;
  onCodes: KeepCodes;
}) {
  const { t } = useI18n("identity");
  const [codes, setCodes] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const owner = session.user?.id;
  const request = useRef({ revision: 0, hidden: false, unmounted: false });
  const shown = useRef<string[]>([]);
  useEffect(() => {
    shown.current = codes;
  }, [codes]);
  useEffect(() => {
    const state = request.current;
    state.unmounted = false;
    const leave = () => {
      state.revision++;
      state.hidden = true;
      setCodes([]);
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener(signedOutEvent, leave);
    return () => {
      state.revision++;
      state.unmounted = true;
      window.removeEventListener("pagehide", leave);
      window.removeEventListener(signedOutEvent, leave);
      // The server has already replaced the old set: codes not yet
      // acknowledged move to the page-level panel, which outlives tab changes.
      if (shown.current.length > 0) onCodes(shown.current, owner);
    };
  }, [onCodes, owner]);
  const user = session.user;
  if (!user) return null;
  const customer = session.portal === "customer";
  const replaceText = t("identity.yourOldCodesStopWorkingAndYour", {
    defaultValue:
      "Your old codes stop working and your other sessions are signed out.",
  });
  return (
    <>
      <Card className="settings-card">
        <h2>
          {t("identity.recoveryForThisAccount", {
            defaultValue: "Recovery for this account",
          })}
        </h2>
        {!user.mfa_enabled ? (
          <>
            <p className="settings-muted">
              {t("identity.youHavenTSetUpAnAuthenticatorFor", {
                defaultValue:
                  "You haven’t set up an authenticator for this account, so there are no recovery codes yet.",
              })}
            </p>
            <div>
              <Link
                className="btn"
                data-variant="primary"
                to={`${base}/security`}
              >
                {t("identity.setUpAnAuthenticator", {
                  defaultValue: "Set up an authenticator",
                })}
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="settings-muted">
              {customer
                ? t("identity.recoveryCodesLetYouIn", {
                    defaultValue:
                      "Recovery codes let you in if you lose your authenticator. Each works once.",
                  })
                : t("identity.eachRecoveryCodeReplacesOneAuthenticatorCheck", {
                    defaultValue:
                      "Each recovery code replaces one authenticator check, once. Keep them private.",
                  })}
            </p>
            {codes.length > 0 ? (
              <RecoveryResult
                inline
                key={codes.join(":")}
                codes={codes}
                acknowledge={() => {
                  setCodes([]);
                }}
              />
            ) : (
              <div className="settings-row">
                <div className="settings-row-text">
                  <span>
                    {t("identity.replaceRecoveryCodes", {
                      defaultValue: "Replace recovery codes",
                    })}
                  </span>
                  <span className="settings-meta">{replaceText}</span>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setConfirming(true);
                  }}
                >
                  {t("identity.replaceRecoveryCodes", {
                    defaultValue: "Replace recovery codes",
                  })}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
      {user.mfa_enabled && (
        <Card className="settings-card">
          <h2>
            {t("identity.lostYourAuthenticatorAndRecoveryCodes", {
              defaultValue: "Lost your authenticator and recovery codes?",
            })}
          </h2>
          <p className="settings-muted">
            {customer
              ? t("identity.contactPLAYORASupportForAnIndependentOwnership", {
                  defaultValue:
                    "Contact PLAYORA support for an independent ownership review.",
                })
              : t("identity.contactYourAdministratorToRestoreAccess", {
                  defaultValue:
                    "Contact your PLAYORA administrator through your established staff channel. They verify your identity before restoring access.",
                })}{" "}
            {t("identity.emailDoesNotRemoveMfa", {
              defaultValue:
                "Email verification alone does not remove the second factor. Never send a setup key, password or recovery code.",
            })}
          </p>
          {customer && (
            <div>
              <Link
                className="btn"
                data-variant="text"
                data-size="sm"
                to="/support"
              >
                {t("identity.messagePLAYORA", {
                  defaultValue: "Message PLAYORA",
                })}
              </Link>
            </div>
          )}
        </Card>
      )}
      {confirming && (
        <ConfirmDialog
          title={t("identity.replaceRecoveryCodesQuestion", {
            defaultValue: "Replace recovery codes?",
          })}
          body={replaceText}
          variant="primary"
          confirm={t("identity.replaceRecoveryCodes", {
            defaultValue: "Replace recovery codes",
          })}
          busyLabel={t("identity.replacingCodes", {
            defaultValue: "Replacing codes…",
          })}
          submit={async () => {
            const state = request.current;
            // A page restored from the back/forward cache is visible again.
            state.hidden = false;
            const revision = state.revision;
            const result = await post(
              "/auth/mfa/recovery-codes",
              {},
              codesSchema,
            );
            if (revision === request.current.revision)
              setCodes(result.recovery_codes);
            else if (request.current.unmounted && !request.current.hidden)
              onCodes(result.recovery_codes, owner);
          }}
          close={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}

function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="settings-row settings-switch">
      <div className="settings-row-text">
        <span>{label}</span>
        <span className="settings-meta">{hint}</span>
      </div>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

/** Applies at once; a device that asks for reduced motion still wins. */
function MotionControl() {
  const { t } = useI18n("identity");
  return (
    <SegmentedControl
      label={t("displayPreferences.motion", { defaultValue: "Motion" })}
      value={useMotionSetting()}
      onChange={setMotionSetting}
      options={[
        {
          value: "device",
          label: t("displayPreferences.followDevice", {
            defaultValue: "Follow device",
          }),
        },
        {
          value: "reduce",
          label: t("displayPreferences.reduceMotion", {
            defaultValue: "Reduce motion",
          }),
        },
      ]}
    />
  );
}

function PreferencesTab({
  session,
  refresh,
}: {
  session: Session;
  refresh: Refresh;
}) {
  const { t } = useI18n("identity");
  const user = session.user;
  const [updates, setUpdates] = useState(user?.notify_updates ?? false);
  const [availability, setAvailability] = useState(user?.notify_availability);
  if (!user) return null;
  const customer = session.portal === "customer";
  return (
    <>
      <Card className="settings-card">
        <h2>
          {t("identity.emailPreferences", {
            defaultValue: "Email preferences",
          })}
        </h2>
        <Form
          compact
          title={t("identity.savePreferences", {
            defaultValue: "Save preferences",
          })}
          busyLabel={t("identity.saving", { defaultValue: "Saving…" })}
          success={t("identity.emailPreferencesSaved", {
            defaultValue: "Email preferences saved.",
          })}
          footer={
            customer && (
              <Link className="settings-link" to="/availability">
                {t("identity.managePackageAlerts", {
                  defaultValue: "Manage package alerts",
                })}
              </Link>
            )
          }
          submit={async () => {
            await command("/me/profile", {
              display_name: user.display_name,
              staff_alias: user.staff_alias,
              notify_updates: updates,
              // Left out, the saved value stays (card #557).
              ...(customer && availability !== undefined
                ? { notify_availability: availability }
                : {}),
            });
            await refresh();
          }}
        >
          <SwitchRow
            label={t("identity.emailOrderUpdates", {
              defaultValue: "Email me order updates",
            })}
            hint={
              customer
                ? t("identity.orderUpdatesHint", {
                    defaultValue: "Payments, progress, delivery and replies.",
                  })
                : t("identity.securityEmailsAreAlwaysSent", {
                    defaultValue: "Security emails are always sent.",
                  })
            }
            checked={updates}
            onChange={setUpdates}
          />
          {customer && (
            <>
              <SwitchRow
                label={t("identity.packageAvailabilityEmails", {
                  defaultValue: "Package availability emails",
                })}
                hint={t("identity.onlyForPackagesYouFollow", {
                  defaultValue: "Only for packages you follow.",
                })}
                checked={availability ?? false}
                onChange={setAvailability}
              />
              <p className="settings-meta">
                {t("identity.securityEmailsAreAlwaysSent", {
                  defaultValue: "Security emails are always sent.",
                })}
              </p>
            </>
          )}
        </Form>
      </Card>
      {!customer && (
        <>
          <Card className="settings-card">
            <div className="settings-card-head">
              <h2>
                {t("displayPreferences.languageAndTimes", {
                  defaultValue: "Language and times",
                })}
              </h2>
              <p className="settings-muted">
                {t("displayPreferences.datesAndTimesUseYourDeviceSTimezone", {
                  defaultValue:
                    "Dates and times use your device’s time zone unless labeled UTC.",
                })}
              </p>
            </div>
            <LanguageSelector
              id="settings-language"
              showLabel
              className="catalog-label settings-field"
            />
          </Card>
          <Card className="settings-card">
            <div className="settings-card-head">
              <h2>
                {t("displayPreferences.motion", { defaultValue: "Motion" })}
              </h2>
              <p className="settings-muted">
                {t("displayPreferences.appliesAtOnce", {
                  defaultValue: "Applies at once.",
                })}
              </p>
            </div>
            <div>
              <MotionControl />
            </div>
          </Card>
        </>
      )}
    </>
  );
}

/**
 * The customer's time zone for times in PLAYORA emails (card #557). Saved on
 * its own, like the language and motion beside it; a short pause lets arrow
 * keys move through the list without saving every step.
 */
function TimeZone({
  session,
  refresh,
}: {
  session: Session;
  refresh: Refresh;
}) {
  const { t, locale } = useI18n("identity");
  const id = useId();
  const saved = session.user?.time_zone ?? "";
  const [zone, setZone] = useState(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<unknown>(null);
  const timer = useRef<number | undefined>(undefined);
  // Saves run one after another so the latest choice always lands last, and
  // each reads the session's profile when it is sent, not when it was queued.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const queued = useRef(0);
  const pending = useRef<string | undefined>(undefined);
  const latest = useRef({ user: session.user, refresh });
  useEffect(() => {
    latest.current = { user: session.user, refresh };
  });
  const save = useRef((next: string) => {
    pending.current = undefined;
    const ticket = ++queued.current;
    setState("saving");
    setProblem(null);
    const run = queue.current.then(() => {
      const { user: current, refresh: reload } = latest.current;
      if (!current) return;
      return command("/me/profile", {
        display_name: current.display_name,
        staff_alias: current.staff_alias,
        notify_updates: current.notify_updates,
        time_zone: next,
      }).then(reload);
    });
    queue.current = run.catch(() => undefined);
    run.then(
      () => {
        if (ticket === queued.current) setState("saved");
      },
      (error: unknown) => {
        // A newer choice supersedes an older failure.
        if (ticket !== queued.current) return;
        setState("idle");
        setProblem(error);
      },
    );
  }).current;
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      // A choice made just before leaving the tab is still sent.
      if (pending.current !== undefined) save(pending.current);
    },
    [save],
  );
  const zones = useMemo(() => {
    let known: string[] = [];
    try {
      known = Intl.supportedValuesOf("timeZone");
    } catch {
      // Older engines: only the saved zone is offered (as catalog/timezone-input does).
    }
    return saved && !known.includes(saved) ? [saved, ...known] : known;
  }, [saved]);
  if (!session.user) return null;
  return (
    <div className="catalog-label settings-field">
      <label htmlFor={id}>
        {t("identity.timeZone", { defaultValue: "Time zone" })}
      </label>
      <span className="language-select-control">
        <select
          id={id}
          value={zone}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            const next = event.target.value;
            setZone(next);
            pending.current = next;
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => {
              save(next);
            }, 600);
          }}
        >
          <option value="">
            {t("identity.timeZoneNotChosen", { defaultValue: "Not chosen" })}
          </option>
          {zones.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </span>
      <span className="quiet" id={`${id}-hint`}>
        {t("identity.timeZoneHint", {
          defaultValue:
            "Used for times in our emails, or UTC when not chosen. This site shows your device’s time.",
        })}
      </span>
      {(state !== "idle" || problem != null) && (
        <Feedback kind={problem != null ? "error" : "status"}>
          {problem != null
            ? errorMessage(problem, t, locale)
            : state === "saving"
              ? t("identity.saving", { defaultValue: "Saving…" })
              : t("identity.timeZoneSaved", {
                  defaultValue: "Time zone saved.",
                })}
        </Feedback>
      )}
    </div>
  );
}

function ProfileTab({
  session,
  refresh,
  base,
}: {
  session: Session;
  refresh: Refresh;
  base: string;
}) {
  const { t } = useI18n("identity");
  const user = session.user;
  const [name, setName] = useState(user?.display_name ?? "");
  const [alias, setAlias] = useState(user?.staff_alias ?? "");
  const [reference, setReference] = useState(false);
  const emailId = useId();
  if (!user) return null;
  const customer = session.portal === "customer";
  const verified = (
    <ListPill tone="done">
      {t("identity.verified", { defaultValue: "Verified" })}
    </ListPill>
  );
  const displayName = (
    <EditableText
      name="display_name"
      label={t("identity.displayName", { defaultValue: "Display name" })}
      value={name}
      change={setName}
      maxLength={100}
      autoComplete="nickname"
      {...(customer
        ? {
            help: t("identity.displayNameHint", {
              defaultValue: "Shown to your booster and support.",
            }),
          }
        : {})}
    />
  );
  return (
    <>
      {!customer && (
        <Note tone="info">
          {t("identity.profileBelongsToThisWorkspace", {
            defaultValue:
              "Your {{portal}} profile, sign-in methods, authenticator and sessions belong to this workspace only.",
            portal: portalName(t, session.portal),
          })}
        </Note>
      )}
      <Card className="settings-card">
        <h2>{t("identity.profile", { defaultValue: "Profile" })}</h2>
        <Form
          compact
          title={t("identity.saveProfile", { defaultValue: "Save profile" })}
          busyLabel={t("identity.saving", { defaultValue: "Saving…" })}
          success={t("identity.profileSaved", {
            defaultValue: "Profile saved.",
          })}
          submit={async (data) => {
            await command("/me/profile", {
              display_name: value(data, "display_name"),
              staff_alias: customer
                ? user.staff_alias
                : value(data, "staff_alias"),
              notify_updates: user.notify_updates,
            });
            await refresh();
            setName(value(data, "display_name").trim());
            setAlias(
              customer ? user.staff_alias : value(data, "staff_alias").trim(),
            );
          }}
        >
          {customer ? (
            <div className="settings-grid">
              <div className="catalog-label settings-field">
                <label htmlFor={emailId}>
                  {t("identity.email", { defaultValue: "Email" })}
                </label>
                <div className="settings-inline">
                  <input id={emailId} value={user.email} dir="ltr" readOnly />
                  {verified}
                </div>
              </div>
              {displayName}
            </div>
          ) : (
            <>
              <div className="settings-row">
                <div className="settings-row-text">
                  <span className="settings-meta">
                    {t("identity.email", { defaultValue: "Email" })}
                  </span>
                  <span className="settings-inline">
                    <bdi dir="ltr">{user.email}</bdi>
                    {verified}
                  </span>
                </div>
                <Link className="settings-link" to={`${base}/security`}>
                  {t("identity.manageEmailAndSignInMethods", {
                    defaultValue: "Manage email and sign-in methods",
                  })}
                </Link>
              </div>
              <div className="settings-grid">
                {displayName}
                <EditableText
                  name="staff_alias"
                  label={t("identity.customerFacingStaffAlias", {
                    defaultValue: "Customer-facing staff alias",
                  })}
                  value={alias}
                  change={setAlias}
                  maxLength={80}
                  help={t("identity.staffAliasHint", {
                    defaultValue:
                      "Customers see this name in chat and on their order.",
                  })}
                />
              </div>
            </>
          )}
          <div
            className="settings-row settings-reference"
            data-panel={customer || undefined}
          >
            <div className="settings-row-text">
              <span className="settings-meta">
                {t("identity.accountReference", {
                  defaultValue: "Account reference",
                })}
              </span>
              {reference ? (
                <span className="settings-mono" dir="ltr">
                  {user.id}
                </span>
              ) : (
                <span className="settings-mono">
                  <span aria-hidden="true">••••••••</span>
                  <span className="visually-hidden">
                    {t("identity.referenceHidden", { defaultValue: "Hidden" })}
                  </span>
                </span>
              )}
            </div>
            <Button
              variant={customer ? "text" : "secondary"}
              data-size="sm"
              onClick={() => {
                setReference(!reference);
              }}
            >
              {reference
                ? t("identity.hideReference", {
                    defaultValue: "Hide reference",
                  })
                : t("identity.showReference", {
                    defaultValue: "Show reference",
                  })}
            </Button>
          </div>
        </Form>
      </Card>
      {customer && (
        <>
          <SignInMethods session={session} refresh={refresh} />
          <Card className="settings-card">
            <h2>
              {t("displayPreferences.languageAndTimes", {
                defaultValue: "Language and times",
              })}
            </h2>
            <div className="settings-grid">
              <LanguageSelector
                id="settings-language"
                showLabel
                className="catalog-label settings-field"
              />
              <TimeZone session={session} refresh={refresh} />
            </div>
            <div className="settings-motion">
              <span className="settings-label">
                {t("displayPreferences.motion", { defaultValue: "Motion" })}
              </span>
              <MotionControl />
              <p className="settings-meta">
                {t("displayPreferences.reduceMotionStopsScenes", {
                  defaultValue: "Reduce motion also stops animated scenes.",
                })}
              </p>
            </div>
          </Card>
        </>
      )}
    </>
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
  onCodes: KeepCodes;
  section?: "profile" | "security" | "preferences" | "sessions" | "recovery";
}) {
  const { t } = useI18n("identity");
  const portal = session.portal;
  const base = portal === "customer" ? "/account" : `/${portal}/account`;
  const tabs = useRef<HTMLElement>(null);
  // The row scrolls sideways at 390 px: bring the current tab clear of the fade.
  useEffect(() => {
    const row = tabs.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) revealInRow(row, tab);
  }, [section]);
  if (!session.user) return null;
  const leads = {
    profile: t("identity.settingsLead", {
      defaultValue: "Your profile, sign-in methods and display preferences.",
    }),
    security: t("identity.securityLead", {
      defaultValue: "A second check for sensitive changes.",
    }),
    sessions: t("identity.sessionsLead", {
      defaultValue: "Where your account is signed in.",
    }),
    recovery: t("identity.recoveryLead", {
      defaultValue: "Your way back in without an authenticator.",
    }),
    preferences: t("identity.preferencesLead", {
      defaultValue: "What we email you.",
    }),
  };
  return (
    <div className="settings" data-portal={portal}>
      {section === "security" && <VerificationReturn />}
      {portal === "customer" && (
        // eslint-disable-next-line security/detect-object-injection -- section is the closed tab union.
        <p className="settings-lead">{leads[section]}</p>
      )}
      <nav
        ref={tabs}
        className="tabs-list settings-tabs"
        aria-label={t("identity.accountSettings", {
          defaultValue: "Account settings",
        })}
      >
        <NavLink className="tab" to={`${base}/settings`}>
          {t("identity.profile", { defaultValue: "Profile" })}
        </NavLink>
        <NavLink className="tab" to={`${base}/security`}>
          {t("identity.security", { defaultValue: "Security" })}
        </NavLink>
        <NavLink className="tab" to={`${base}/sessions`}>
          {t("identity.sessions", { defaultValue: "Sessions" })}
        </NavLink>
        <NavLink className="tab" to={`${base}/recovery`}>
          {t("identity.recoveryCodes", { defaultValue: "Recovery codes" })}
        </NavLink>
        <NavLink className="tab" to={`${base}/preferences`}>
          {t("identity.preferences", { defaultValue: "Preferences" })}
        </NavLink>
      </nav>
      {section === "profile" && (
        <ProfileTab session={session} refresh={refresh} base={base} />
      )}
      {section === "security" && (
        <SecurityTab
          key={`${portal}:${session.user.id}:${session.user.email}:${String(session.user.mfa_enabled)}`}
          session={session}
          refresh={refresh}
          onCodes={onCodes}
        />
      )}
      {section === "sessions" && (
        <SessionsTab session={session} refresh={refresh} />
      )}
      {section === "recovery" && (
        <RecoveryTab session={session} base={base} onCodes={onCodes} />
      )}
      {section === "preferences" && (
        <PreferencesTab session={session} refresh={refresh} />
      )}
    </div>
  );
}
