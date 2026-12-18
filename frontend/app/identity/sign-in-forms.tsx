// Sign-in by email and Google, loaded on the sign-in page and account
// settings only (Identity loads it there; #344 order-page budget).
import { StepList } from "../orders/purchase-steps";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Confirmation } from "../ui/form-validation";
import { EmailRecoveryDialog } from "./email-recovery-dialog";
import { countdownLabel, useCountdown } from "./countdown";
import { portalFromPath, portalSecurity, type Portal } from "./portal";
import { Button } from "../ui/primitives";
import { TextField as Text } from "../ui/form-validation";
import {
  VerificationLink,
  rememberGoogleReturn,
  safeReturnPath,
} from "../account/return-path";
import {
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { Link, useLocation } from "../portal-router";
import { z } from "../validation";
import { Disclosure } from "../ui/primitives/disclosure";
import { post, errorMessage, APIError, type Session } from "./api";
import { EntryProgress, Form, value, type Refresh } from "./identity";

function AuthEntryProgress({
  children,
  requireConsent = false,
}: {
  children: ReactNode;
  requireConsent?: boolean;
}) {
  const { t, i18n } = useI18n("identity");
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);
  function checkConsent() {
    if (!requireConsent || consent) return true;
    setConsentError(true);
    consentRef.current?.focus();
    if (typeof consentRef.current?.scrollIntoView === "function")
      consentRef.current.scrollIntoView({
        block: "center",
        behavior: "instant",
      });
    return false;
  }
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState<number | undefined>();
  const lock = useRef(false);
  const acquire = useCallback(() => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    return true;
  }, []);
  const release = useCallback(() => {
    lock.current = false;
    setBusy(false);
  }, []);
  const consentField = requireConsent ? (
    <div className="sign-in-consent">
      <label>
        <input
          ref={consentRef}
          type="checkbox"
          name="terms"
          checked={consent}
          disabled={busy}
          aria-invalid={consentError || undefined}
          aria-describedby={consentError ? "sign-in-terms-error" : undefined}
          onChange={(event) => {
            setConsent(event.target.checked);
            setConsentError(false);
          }}
        />
        <span>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="identity.acceptAccountTerms"
            defaults="I accept the <terms>account terms</terms>."
            components={{
              terms: <Link to="/terms" target="_blank" rel="noreferrer" />,
            }}
          />
        </span>
      </label>
      {consentError && (
        <p className="field-error" id="sign-in-terms-error">
          {t("identity.acceptTheAccountTermsToContinue", {
            defaultValue: "Accept the account terms to continue.",
          })}
        </p>
      )}
    </div>
  ) : undefined;
  return (
    <EntryProgress
      value={{
        busy,
        acquire,
        release,
        retryAt,
        setRetryAt,
        ...(requireConsent ? { consent, checkConsent, consentField } : {}),
      }}
    >
      {children}
    </EntryProgress>
  );
}
const challengeSchema = z.object({
  challenge_id: z.string().min(1),
  retry_after_seconds: z.number().int().min(0).max(86400),
  expires_in_seconds: z.number().int().min(1).max(86400),
});
type EmailRequest = {
  email: string;
  account_email: string;
  purpose: "login" | "reauth" | "email_change" | "recovery";
  accept_terms: boolean;
  terms_version: string;
};
type EmailFormProps = {
  purpose: EmailRequest["purpose"];
  termsVersion?: string;
  email?: string;
  refresh: Refresh;
  /** A note under the first step only, hidden once a code is sent (R-009). */
  note?: ReactNode;
};
/** Staff sign-in: Email · Code · Authenticator (AdmLogin, ProLogin, §7.4). */
export function StaffSignInSteps({ current }: { current: 0 | 1 | 2 }) {
  const { t } = useI18n("identity");
  const labels = [
    t("identity.stepEmail", { defaultValue: "Email" }),
    t("identity.stepCode", { defaultValue: "Code" }),
    t("identity.stepAuthenticator", { defaultValue: "Authenticator" }),
  ];
  return (
    <StepList
      name={t("identity.signInSteps", { defaultValue: "Sign-in steps" })}
      labels={labels}
      current={labels.at(current) ?? ""}
    />
  );
}

export function EmailForm(props: EmailFormProps) {
  const entry = useContext(EntryProgress);
  return entry ? (
    <EmailFormFields {...props} />
  ) : (
    <AuthEntryProgress>
      <EmailFormFields {...props} />
    </AuthEntryProgress>
  );
}
function EmailFormFields({
  termsVersion = "",
  purpose,
  email = "",
  refresh,
  note,
}: EmailFormProps) {
  const { t, locale, i18n } = useI18n("identity");
  const portal = portalFromPath(useLocation().pathname);
  const entry = useContext(EntryProgress);
  const [challenge, setChallenge] = useState("");
  const [done, setDone] = useState(false);
  const [request, setRequest] = useState<EmailRequest | null>(null);
  const [retryAt, setRetryAt] = useState<number | undefined>();
  const [expiresAt, setExpiresAt] = useState<number | undefined>();
  const [sending, setSending] = useState(false);
  const [resendProblem, setResendProblem] = useState<unknown>(null);
  const [resent, setResent] = useState(false);
  const sendLock = useRef(false);
  const retrySeconds = useCountdown(
    Math.max(retryAt ?? 0, entry?.retryAt ?? 0) || undefined,
  );
  const expiresSeconds = useCountdown(expiresAt);
  const expired = expiresAt !== undefined && expiresSeconds === 0;
  const codeContainer = useRef<HTMLDivElement>(null);
  const entryFeedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (challenge) codeContainer.current?.querySelector("input")?.focus();
  }, [challenge]);
  useEffect(() => {
    if (!challenge && resendProblem) entryFeedback.current?.focus();
  }, [challenge, resendProblem]);
  async function requestCode(body: EmailRequest) {
    const startedAt = Date.now();
    const result = await post("/auth/email/request", body, challengeSchema);
    setRequest(body);
    setChallenge(result.challenge_id);
    setRetryAt(Date.now() + result.retry_after_seconds * 1000);
    setExpiresAt(startedAt + result.expires_in_seconds * 1000);
    setDone(false);
  }
  async function resend() {
    if (!request || retrySeconds > 0 || sendLock.current || entry?.busy) return;
    if (entry && !entry.acquire()) return;
    sendLock.current = true;
    setSending(true);
    setResendProblem(null);
    setResent(false);
    try {
      await requestCode(request);
      setResent(true);
    } catch (error) {
      setResendProblem(error);
      if (error instanceof APIError && error.code === "staff_access_required") {
        setChallenge("");
        setDone(false);
        setRetryAt(undefined);
        setExpiresAt(undefined);
      }
      if (error instanceof APIError && error.retryAt !== undefined) {
        setRetryAt(error.retryAt);
        entry?.setRetryAt(error.retryAt);
      }
    } finally {
      sendLock.current = false;
      entry?.release();
      setSending(false);
    }
  }
  const title =
    new Map([
      [
        "login",
        t("identity.continueWithEmail", {
          defaultValue: "Continue with email",
        }),
      ],
      [
        "reauth",
        t("identity.verifyYourEmailAgain", {
          defaultValue: "Verify your email again",
        }),
      ],
      [
        "email_change",
        t("identity.changeEmail", { defaultValue: "Change email" }),
      ],
      [
        "recovery",
        t("identity.requestAccountRecovery", {
          defaultValue: "Request account recovery",
        }),
      ],
    ]).get(purpose) ??
    t("identity.verifyEmail", { defaultValue: "Verify email" });
  return (
    <section className="identity-section">
      {purpose === "login" && portal !== "customer" && (
        <StaffSignInSteps current={challenge ? 1 : 0} />
      )}
      {!challenge && resendProblem !== null && (
        <p role="alert" ref={entryFeedback} tabIndex={-1}>
          {errorMessage(resendProblem, t, locale)}
        </p>
      )}
      {!challenge && (
        <Form
          title={title}
          entryMethod={purpose === "login"}
          success={t("identity.checkYourInboxForTheVerificationCode", {
            defaultValue: "Check your inbox for the verification code.",
          })}
          disabled={retrySeconds > 0}
          label={
            purpose === "recovery"
              ? t("identity.sendRecoveryVerificationCode", {
                  defaultValue: "Send recovery verification code",
                })
              : purpose === "login"
                ? t("identity.continueWithEmail", {
                    defaultValue: "Continue with email",
                  })
                : t("identity.sendVerificationCode", {
                    defaultValue: "Send verification code",
                  })
          }
          submit={async (data) => {
            setResendProblem(null);
            setResent(false);
            await requestCode({
              email: email || value(data, "email"),
              account_email: value(data, "account_email"),
              purpose,
              accept_terms: entry?.consent ?? data.get("terms") === "on",
              terms_version: termsVersion,
            });
          }}
        >
          {purpose === "recovery" && (
            <>
              <p>
                {t("identity.ownerReviewsRecovery", {
                  defaultValue: "An owner reviews every recovery request.",
                })}{" "}
                {portal === "customer"
                  ? t("identity.yourAuthenticatorStaysRequiredIfYouSet", {
                      defaultValue:
                        "Your authenticator stays required if you set one up.",
                    })
                  : t("identity.yourAuthenticatorStaysRequired", {
                      defaultValue: "Your authenticator stays required.",
                    })}
              </p>
              <Text
                name="account_email"
                label={t("identity.currentAccountEmail", {
                  defaultValue: "Current account email",
                })}
                type="email"
              />
            </>
          )}
          {email ? (
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="identity.sendCodeTo"
                defaults="Send a code to <email>{{email}}</email>."
                values={{ email }}
                components={{ email: <bdi dir="ltr" /> }}
              />
            </p>
          ) : (
            <Text
              name="email"
              label={
                purpose === "recovery" || purpose === "email_change"
                  ? t("identity.newEmailAddress", {
                      defaultValue: "New email address",
                    })
                  : portal === "customer"
                    ? t("identity.emailAddress", {
                        defaultValue: "Email address",
                      })
                    : t("identity.workEmailAddress", {
                        defaultValue: "Work email address",
                      })
              }
              type="email"
              autoComplete="email"
              defaultValue={request?.email}
              missing={
                purpose === "login" && portal !== "customer"
                  ? t("identity.enterYourWorkEmail", {
                      defaultValue: "Enter your work email.",
                    })
                  : t("identity.enterYourEmailAddress", {
                      defaultValue: "Enter your email address.",
                    })
              }
            />
          )}
          {purpose === "login" && entry?.consentField}
          {purpose === "login" && entry?.consent === undefined && (
            <Confirmation name="terms">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="identity.acceptAccountTerms"
                defaults="I accept the <terms>account terms</terms>."
                components={{
                  terms: <Link to="/terms" target="_blank" rel="noreferrer" />,
                }}
              />
            </Confirmation>
          )}
          {retrySeconds > 0 && (
            <p role="timer" aria-live="off">
              {t("identity.requestAnotherCodeIn", {
                defaultValue: "Request another code in {{time}}.",
                time: countdownLabel(retrySeconds, locale),
              })}
            </p>
          )}
        </Form>
      )}
      {!challenge && note}
      {challenge && !done && (
        <div ref={codeContainer}>
          <Form
            key={challenge}
            title={t("identity.checkYourInbox", {
              defaultValue: "Check your inbox",
            })}
            success={t("identity.emailVerified", {
              defaultValue: "Email verified.",
            })}
            label={t("identity.verifyEmailCode", {
              defaultValue: "Verify email code",
            })}
            disabled={expired || sending}
            submit={async (data) => {
              await post(
                "/auth/email/verify",
                { challenge_id: challenge, code: value(data, "code") },
                z.object({ purpose: z.string() }),
              );
              setDone(true);
              await refresh();
            }}
          >
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="identity.codeOnItsWay"
                defaults="If eligible, a code is on its way to <email>{{email}}</email>."
                values={{ email: request?.email }}
                components={{ email: <bdi dir="ltr" /> }}
              />
            </p>
            <Text
              name="code"
              label={t("identity.emailVerificationCode", {
                defaultValue: "Email verification code",
              })}
              autoComplete="one-time-code"
              maxLength={6}
              inputMode="numeric"
              pattern="[0-9]{6}"
            />
            {expired ? (
              <p role="status">
                {t("identity.thisCodeHasExpiredRequestANew", {
                  defaultValue:
                    "This code has expired. Request a new code below.",
                })}
              </p>
            ) : (
              <p role="timer" aria-live="off">
                {t("identity.codeExpiresIn", {
                  defaultValue: "Code expires in {{time}}.",
                  time: countdownLabel(expiresSeconds, locale),
                })}
              </p>
            )}
          </Form>
          <div className="identity-resend">
            <Button
              className="button"
              type="button"
              busy={sending}
              // Sending is busy (focusable, clicks ignored), not disabled (#637).
              disabled={retrySeconds > 0 || (entry?.busy && !sending)}
              onClick={() => {
                void resend();
              }}
            >
              {retrySeconds > 0
                ? t("identity.resendCodeIn", {
                    defaultValue: "Resend code in {{time}}",
                    time: countdownLabel(retrySeconds, locale),
                  })
                : t("identity.resendCode", { defaultValue: "Resend code" })}
            </Button>
            {resent && (
              <p role="status">
                {t("identity.newCodeRequestedUseTheNewestEmail", {
                  defaultValue: "New code requested. Use the newest email.",
                })}
              </p>
            )}
            {resendProblem !== null && (
              <>
                <p role="alert">{errorMessage(resendProblem, t, locale)}</p>
                <VerificationLink error={resendProblem} />
              </>
            )}
            <p className="quiet">
              {t("identity.notThereCheckSpam", {
                defaultValue: "Not there? Check spam.",
              })}
            </p>
            {!email && (
              <button
                className="account-text-action"
                type="button"
                disabled={sending || entry?.busy}
                onClick={() => {
                  setChallenge("");
                  setDone(false);
                  setResendProblem(null);
                  setResent(false);
                }}
              >
                {t("identity.changeEmailAddress", {
                  defaultValue: "Change email address",
                })}
              </button>
            )}
          </div>
        </div>
      )}
      {done && (
        <p role="status">
          {purpose === "recovery"
            ? t("identity.emailVerifiedAnOwnerWillReviewYour", {
                defaultValue:
                  "Email verified. An owner will review your request; no access has been granted yet.",
              })
            : purpose === "email_change"
              ? t("identity.emailChangedSignInAgainWithYour", {
                  defaultValue:
                    "Email changed. Sign in again with your new email address.",
                })
              : t("identity.emailVerified", {
                  defaultValue: "Email verified.",
                })}
          {purpose === "reauth" && (
            <button
              className="account-text-action"
              type="button"
              onClick={() => {
                setChallenge("");
                setDone(false);
              }}
            >
              {t("identity.verifyAgain", { defaultValue: "Verify again" })}
            </button>
          )}
        </p>
      )}
    </section>
  );
}

export function Google({
  session,
  purpose,
  refresh,
}: {
  session: Session;
  purpose: "login" | "link" | "reauth";
  refresh: Refresh;
}) {
  const { t, i18n } = useI18n("identity");
  const location = useLocation();
  const entry = useContext(EntryProgress);
  return (
    <Form
      google
      entryMethod={purpose === "login"}
      title={
        purpose === "login"
          ? t("identity.continueWithGoogle", {
              defaultValue: "Continue with Google",
            })
          : purpose === "link"
            ? t("identity.linkGoogle", { defaultValue: "Link Google" })
            : t("identity.verifyGoogleAgain", {
                defaultValue: "Verify Google again",
              })
      }
      submit={async (data) => {
        const result = await post(
          "/auth/google/start",
          {
            purpose,
            accept_terms: entry?.consent ?? data.get("terms") === "on",
            terms_version: session.terms_version,
          },
          z.object({ url: z.url() }),
        );
        const target = new URL(result.url);
        if (target.origin !== "https://accounts.google.com")
          throw new Error("Unexpected provider");
        await refresh();
        const requested = safeReturnPath(
          new URLSearchParams(location.search).get("returnTo"),
          session.portal,
        );
        rememberGoogleReturn(
          purpose === "login"
            ? (requested ?? location.pathname)
            : portalSecurity(session.portal),
          purpose === "login" ? undefined : (requested ?? undefined),
          session.portal,
        );
        window.location.assign(target.href);
      }}
    >
      {purpose === "login" && entry?.consent === undefined && (
        <Confirmation name="terms">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="identity.acceptAccountTerms"
            defaults="I accept the <terms>account terms</terms>."
            components={{
              terms: <Link to="/terms" target="_blank" rel="noreferrer" />,
            }}
          />
        </Confirmation>
      )}
    </Form>
  );
}
/** The sign-in methods on /login (DESIGN §7.4), shown once the session read says nobody is signed in. */
export function SignInEntry({
  shown,
  refresh,
  portal,
}: {
  shown: Session;
  refresh: Refresh;
  portal: Portal;
}) {
  const { t } = useI18n("identity");
  return (
    <>
      {/* The boards' order (DESIGN §7.4). Customer (SignIn):
        Google, "or", email with the terms above its primary.
        Staff (AdmLogin, ProLogin): the steps, email and its
        primary, "or", Google. Then "Lost access to your
        email?". */}
      <AuthEntryProgress requireConsent>
        <div className="identity-grid">
          {portal === "customer" && shown.google_enabled && (
            <Google session={shown} purpose="login" refresh={refresh} />
          )}
          <EmailForm
            purpose="login"
            refresh={refresh}
            termsVersion={shown.terms_version}
            note={
              shown.google_enabled ? undefined : (
                <p className="sign-in-note">
                  {t("identity.googleSignInIsUnavailableRightNow", {
                    defaultValue: "Google sign-in is unavailable right now.",
                  })}
                </p>
              )
            }
          />
          {portal !== "customer" && shown.google_enabled && (
            <Google session={shown} purpose="login" refresh={refresh} />
          )}
        </div>
      </AuthEntryProgress>
      <EmailRecoveryDialog>
        <EmailForm purpose="recovery" refresh={refresh} />
      </EmailRecoveryDialog>
      {portal !== "customer" && (
        <Disclosure
          summary={t("identity.needAccessToThisWorkspace", {
            defaultValue: "Need access to this workspace?",
          })}
        >
          <p>
            {/* Names the owner's actual menu path (People →
                Boosters/Staff), not a stale label. */}
            {t("identity.askWorkspaceAccess", {
              defaultValue:
                "Ask the owner to add your email through {{group}} → {{section}}, selecting the {{portal}} workspace. An account in another workspace does not give access here.",
              group: t("ui:workspaceNavigation.people", {
                defaultValue: "People",
              }),
              section:
                portal === "booster"
                  ? t("ui:workspaceNavigation.boosters", {
                      defaultValue: "Boosters",
                    })
                  : t("ui:workspaceNavigation.staff", {
                      defaultValue: "Staff",
                    }),
              portal:
                portal === "booster"
                  ? t("identity.booster", {
                      defaultValue: "Booster",
                    })
                  : t("identity.admin", {
                      defaultValue: "Admin",
                    }),
            })}
          </p>
        </Disclosure>
      )}
    </>
  );
}
