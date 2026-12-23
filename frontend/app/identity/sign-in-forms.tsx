// Sign-in by email and Google, loaded on the sign-in page and account
// settings only (Identity loads it there; #344 order-page budget).
import { StepList } from "../orders/purchase-steps";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Confirmation } from "../ui/form-validation";
import { EmailRecoveryDialog } from "./email-recovery-dialog";
import { countdownLabel, useCountdown } from "./countdown";
import {
  portalFromPath,
  portalHome,
  portalSecurity,
  type Portal,
} from "./portal";
import { Loading } from "../ui/loading";
import { LanguageSelector } from "../i18n/selector";
import { Button } from "../ui/primitives";
import { Icon } from "../ui/icon";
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
          {/* The same icon as every other field error (§6.3). */}
          <Icon name="warning-circle" />
          <span>
            {t("identity.tickThisBoxToContinue", {
              defaultValue: "Tick this box to continue.",
            })}
          </span>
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
  /** Told whether a code has been sent (the sign-in card hides Google then). */
  onCodeSent?: (sent: boolean) => void;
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
  onCodeSent,
}: EmailFormProps) {
  const { t, locale, i18n } = useI18n("identity");
  const portal = portalFromPath(useLocation().pathname);
  // The sign-in boards: SignIn (customer), ProLogin and AdmLogin (staff).
  const signIn = purpose === "login";
  const customerSignIn = signIn && portal === "customer";
  // "Can’t sign in?" shares the sign-in page's code step (card #866); an
  // email change in settings keeps its own.
  const recovery = purpose === "recovery";
  const entryCode = signIn || recovery;
  const entry = useContext(EntryProgress);
  const [challenge, setChallenge] = useState("");
  const [done, setDone] = useState(false);
  // True only while the session read after a verified sign-in code runs; if
  // it ends without a session (e.g. a suspended account) the card falls back
  // to the "Email verified." status instead of spinning forever.
  const [signingIn, setSigningIn] = useState(false);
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
    onCodeSent?.(!!challenge);
  }, [challenge, onCodeSent]);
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
  // Sign-in and recovery put it beside the resend.
  const changeEmail = !email && (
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
      {signIn
        ? t("identity.changeEmail", {
            defaultValue: "Change email",
          })
        : t("identity.changeEmailAddress", {
            defaultValue: "Change email address",
          })}
    </button>
  );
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
              placeholder={
                !signIn
                  ? undefined
                  : customerSignIn
                    ? t("identity.emailPlaceholder", {
                        defaultValue: "you@example.com",
                      })
                    : t("identity.workEmailPlaceholder", {
                        defaultValue: "name@company.com",
                      })
              }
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
        <div
          ref={codeContainer}
          className={
            signIn ? "sign-in-code" : recovery ? "recovery-code" : undefined
          }
        >
          <Form
            key={challenge}
            size={signIn ? "lg" : undefined}
            title={t("identity.checkYourInbox", {
              defaultValue: "Check your inbox",
            })}
            success={t("identity.emailVerified", {
              defaultValue: "Email verified.",
            })}
            label={
              customerSignIn
                ? t("identity.verifyEmail", { defaultValue: "Verify email" })
                : t("identity.verifyEmailCode", {
                    defaultValue: "Verify email code",
                  })
            }
            disabled={expired || sending}
            submit={async (data) => {
              await post(
                "/auth/email/verify",
                { challenge_id: challenge, code: value(data, "code") },
                z.object({ purpose: z.string() }),
              );
              setDone(true);
              setSigningIn(signIn);
              try {
                await refresh();
              } finally {
                setSigningIn(false);
              }
            }}
          >
            <p className={signIn ? "sign-in-sent" : undefined}>
              {customerSignIn ? (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="identity.weSentASixDigitCode"
                  defaults="We sent a six-digit code to <email>{{email}}</email>."
                  values={{ email: request?.email }}
                  components={{
                    email: <bdi dir="ltr" className="sign-in-address" />,
                  }}
                />
              ) : signIn ? (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="identity.weSentACodeCheckSpam"
                  defaults="We sent a code to <email>{{email}}</email>. Not there? Check spam."
                  values={{ email: request?.email }}
                  components={{ email: <bdi dir="ltr" /> }}
                />
              ) : (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="identity.codeOnItsWay"
                  defaults="If eligible, a code is on its way to <email>{{email}}</email>."
                  values={{ email: request?.email }}
                  components={{ email: <bdi dir="ltr" /> }}
                />
              )}
            </p>
            <Text
              name="code"
              label={t("identity.emailVerificationCode", {
                defaultValue: "Email verification code",
              })}
              placeholder={
                entryCode
                  ? t("identity.codePlaceholder", { defaultValue: "123456" })
                  : undefined
              }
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
            <div className="identity-resend-row">
              <Button
                className="button"
                type="button"
                // A quiet ghost at sign-in and recovery; elsewhere secondary, since
                // Verify is the one primary (DESIGN §6.1).
                variant={entryCode ? "text" : "secondary"}
                data-size={entryCode ? "sm" : undefined}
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
              {entryCode && changeEmail}
            </div>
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
            {/* Staff boards say it in the code step's sentence. */}
            {(!signIn || customerSignIn) && (
              <p className="quiet">
                {t("identity.notThereCheckSpam", {
                  defaultValue: "Not there? Check spam.",
                })}
              </p>
            )}
            {!entryCode && changeEmail}
          </div>
        </div>
      )}
      {done && signingIn ? (
        // The session read that follows (SignIn "Signing you in", staff
        // "Loading your workspace…").
        <Loading
          label={
            customerSignIn
              ? t("identity.signingYouIn", { defaultValue: "Signing you in" })
              : t("identity.loadingYourWorkspace", {
                  defaultValue: "Loading your workspace…",
                })
          }
        />
      ) : (
        done && (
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
        )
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
            : purpose === "link"
              ? // Linking starts from the tab that shows the Google row
                // (Profile for customers, Security for staff; card #564).
                location.pathname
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
  // The code step draws neither Google nor its "or" (SignIn, AdmLogin and
  // ProLogin code states).
  const [codeSent, setCodeSent] = useState(false);
  const google = shown.google_enabled && !codeSent && (
    <Google session={shown} purpose="login" refresh={refresh} />
  );
  return (
    <>
      {/* The boards' order (DESIGN §7.4). Customer (SignIn):
        Google, "or", email with the terms above its primary.
        Staff (AdmLogin, ProLogin): the steps, email, the terms
        (owner, 21 December 2026) and its primary, "or", Google.
        The card's foot is SignInFooter. */}
      <AuthEntryProgress requireConsent>
        <div className="identity-grid">
          {portal === "customer" && google}
          <EmailForm
            purpose="login"
            refresh={refresh}
            onCodeSent={setCodeSent}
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
          {portal !== "customer" && google}
        </div>
      </AuthEntryProgress>
    </>
  );
}

/**
 * The sign-in card's foot, under every step. Staff: the rule and "Need
 * access to this workspace?". Then the row: customer "Account terms" and
 * "Can’t sign in?", booster "Can’t sign in?", admin its board's "Request
 * account recovery" ghost, and the language picker on all three (owner,
 * 21 December 2026).
 * Recovery is the email recovery dialog.
 */
export function SignInFooter({
  portal,
  refresh,
}: {
  portal: Portal;
  refresh: Refresh;
}) {
  const { t } = useI18n("identity");
  const recovery = (ghost: boolean) => (
    <EmailRecoveryDialog
      ghost={ghost}
      label={
        ghost
          ? t("identity.requestAccountRecovery", {
              defaultValue: "Request account recovery",
            })
          : t("emailRecoveryDialog.cantSignIn", {
              defaultValue: "Can’t sign in?",
            })
      }
    >
      <EmailForm purpose="recovery" refresh={refresh} />
    </EmailRecoveryDialog>
  );
  return (
    <>
      {portal !== "customer" && (
        <div className="sign-in-access">
          <p className="sign-in-access-title">
            {t("identity.needAccessToThisWorkspace", {
              defaultValue: "Need access to this workspace?",
            })}
          </p>
          <p>
            {/* Names the owner's actual menu path (People →
                Boosters/Staff), not a stale label. */}
            {t("identity.askOwnerToAddAccount", {
              defaultValue:
                "Ask the owner to add your invited {{portal}} account in {{group}} → {{section}}.",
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
                  ? t("identity.booster", { defaultValue: "Booster" })
                  : t("identity.admin", { defaultValue: "Admin" }),
            })}
          </p>
        </div>
      )}
      <div className="sign-in-footer">
        {portal === "customer" && (
          <Link to="/terms">
            {t("identity.accountTerms", { defaultValue: "Account terms" })}
          </Link>
        )}
        {recovery(portal === "admin")}
        <LanguageSelector className="language-selector sign-in-language" />
      </div>
    </>
  );
}

/**
 * Signed in on the sign-in page, until SignInReturn moves on. Customer
 * (SignIn): the drawn check, "You are signed in" and "Continue". Staff
 * (ProLogin, AdmLogin): "Opening your workspace…" and "Open PLAYORA Pro" or
 * "Admin". A first sign-in waits for the recovery codes to be saved.
 */
export function SignInDone({
  portal,
  saving,
}: {
  portal: Portal;
  saving: boolean;
}) {
  const { t } = useI18n("identity");
  const { search } = useLocation();
  if (saving)
    return (
      <p role="status">
        {t("identity.saveYourRecoveryCodesToFinishSigning", {
          defaultValue: "Save your recovery codes to finish signing in.",
        })}
      </p>
    );
  const target =
    safeReturnPath(new URLSearchParams(search).get("returnTo"), portal) ??
    portalHome(portal);
  return portal === "customer" ? (
    <div className="sign-in-done">
      <svg
        className="sign-in-check"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l2.6 2.6L16 9.7" />
      </svg>
      <h2 role="status">
        {t("identity.youAreSignedIn", { defaultValue: "You are signed in" })}
      </h2>
      <Link className="btn" data-variant="primary" data-size="lg" to={target}>
        {t("identity.continue", { defaultValue: "Continue" })}
      </Link>
    </div>
  ) : (
    <div className="sign-in-done">
      <p role="status">
        {t("identity.openingYourWorkspace", {
          defaultValue: "Opening your workspace…",
        })}
      </p>
      <Link className="btn" data-variant="primary" to={target}>
        {portal === "admin"
          ? t("identity.openPLAYORAAdmin", {
              defaultValue: "Open PLAYORA Admin",
            })
          : t("identity.openPLAYORAPro", {
              defaultValue: "Open PLAYORA Pro",
            })}
      </Link>
    </div>
  );
}
