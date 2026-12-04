import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { Text as EditableText } from "../catalog/controls";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Confirmation } from "../ui/form-validation";
import { SignInLayout } from "./sign-in-layout";
import { Loading } from "../ui/loading";
import { ListSkeleton } from "../ui/list-rows";
import { Anchor } from "../portal-router";
import { DisplayPreferences } from "./display-preferences";
import { MFASetup } from "./mfa-setup";
import { MFADialog } from "./mfa-dialog";
import { RecoveryResult } from "./recovery-result";
import { EmailRecoveryDialog } from "./email-recovery-dialog";
import { countdownLabel, useCountdown } from "./countdown";
import { parseMFAEnrollment, type MFAEnrollment } from "./mfa-enrollment";
import {
  portalFromPath,
  portalLogin,
  portalHome,
  portalSecurity,
  sessionEventMatches,
  type Portal,
} from "./portal";
import { Button } from "../ui/primitives";
import {
  FieldValidation,
  nativeFieldIssues,
  TextField as Text,
  ValidationSummary,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
export { TextField as Text } from "../ui/form-validation";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import {
  SignInReturn,
  VerificationLink,
  VerificationReturn,
  rememberGoogleReturn,
  clearGoogleReturn,
  safeReturnPath,
} from "../account/return-path";
import AccountNavigation from "../account/navigation";
import AccountOverview from "../account/overview";
import { LocalTime } from "../ui/local-time";
import { useResource } from "../orders/resource";
import { RetryButton, useRetryPending } from "../ui/retry-button";
import { Feedback, PanelState, RegionError } from "../ui/feedback";
import "../ui/feedback.css";
import {
  PageDocumentTitle,
  PageHeader,
  PageTitleProvider,
} from "../ui/page-header";
import { createContext, createElement, useContext } from "react";
import { AuthorizedIdentity, IdentityFrame } from "./frame";
import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from "react";
import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useSearchParams,
} from "../portal-router";
import { z } from "../validation";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  get,
  post,
  command,
  apiProblemText,
  errorMessage,
  APIError,
  sessionSchema,
  codesSchema,
  sessionsSchema,
  type Session,
} from "./api";

type Refresh = () => Promise<void>;
// Email and Google share entry progression, including a server-supplied cooldown.
const EntryProgress = createContext<{
  busy: boolean;
  acquire: () => boolean;
  release: () => void;
  retryAt: number | undefined;
  setRetryAt: (time: number | undefined) => void;
  consent?: boolean;
  checkConsent?: () => boolean;
  /** The shared terms checkbox, drawn by the email form above its primary (R-010). */
  consentField?: ReactNode;
} | null>(null);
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
export function Form({
  title,
  children,
  submit,
  label = title,
  compact = false,
  success,
  disabled = false,
  google = false,
  entryMethod = false,
  titleRef,
  variant = "primary",
  footer,
  busyLabel,
  failureField,
  revealField,
  submitPosition = "end",
}: {
  title: string;
  children?: ReactNode;
  submit: (data: FormData) => Promise<void>;
  label?: string;
  compact?: boolean;
  success?: string;
  disabled?: boolean;
  google?: boolean;
  entryMethod?: boolean;
  titleRef?: RefObject<HTMLHeadingElement | null>;
  variant?: "primary" | "secondary" | "destructive";
  footer?: ReactNode;
  busyLabel?: string;
  failureField?: string;
  revealField?: (target: HTMLElement) => void;
  submitPosition?: "start" | "end";
}) {
  const { t, locale } = useI18n("identity");
  const entry = useContext(EntryProgress);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState<LocalizedText>(""),
    [failed, setFailed] = useState(false),
    [problem, setProblem] = useState<unknown>(null);
  const cooling = useRetryPending(
    Math.max(
      problem instanceof APIError ? (problem.retryAt ?? 0) : 0,
      entry?.retryAt ?? 0,
    ) || undefined,
  );
  const retrySeconds = useCountdown(
    Math.max(
      problem instanceof APIError ? (problem.retryAt ?? 0) : 0,
      entry?.retryAt ?? 0,
    ) || undefined,
  );
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const correct = useCallback(
    (name: string) => {
      if (!issues.some((issue) => issue.path === name)) return;
      const remaining = issues.filter((issue) => issue.path !== name);
      setIssues(remaining);
      if (remaining.length === 0) {
        setFailed(false);
        setMessage("");
        setProblem(null);
      }
    },
    [issues],
  );
  const validation = useFormValidation(
    issues,
    correct,
    revealField,
    !busy && !entry?.busy,
  );
  const fields = validation.fields;
  // A form with one field shows its error inline only, once (R-011).
  const singleField = fields.length <= 1;
  const inlineFailure =
    (singleField && issues.length > 0) ||
    Boolean(
      failureField &&
      issues.length > 0 &&
      issues.every((issue) => issue.path === failureField),
    );
  const lock = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (failed && issues.length === 0) {
      const field = failureField
        ? feedback.current?.closest("form")?.elements.namedItem(failureField)
        : null;
      if (field instanceof HTMLElement) field.focus();
      else feedback.current?.focus();
    }
  }, [failed, issues.length, failureField]);
  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || cooling || disabled) return;
    const invalid = nativeFieldIssues(event.currentTarget, t, true);
    if (invalid.length) {
      setIssues(invalid);
      setMessage(
        singleField
          ? ""
          : localizedText("identity:identity.checkTheHighlightedFields", {
              defaultValue: "Check the highlighted fields.",
            }),
      );
      setFailed(true);
      return;
    }
    if (entryMethod && entry?.checkConsent && !entry.checkConsent()) return;
    if (entry && !entry.acquire()) return;
    lock.current = true;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    setFailed(false);
    setProblem(null);
    setIssues([]);
    try {
      await submit(data);
      setMessage(
        success ??
          localizedText("identity:identity.requestCompleted", {
            defaultValue: "Request completed.",
          }),
      );
    } catch (error) {
      setMessage("");
      setFailed(true);
      setProblem(error);
      if (error instanceof APIError && error.retryAt !== undefined)
        entry?.setRetryAt(error.retryAt);
      const returnedIssues = error instanceof APIError ? error.issues : [];
      setIssues(
        failureField &&
          returnedIssues.length === 0 &&
          error instanceof APIError &&
          error.status === 400
          ? [{ path: failureField, message: apiProblemText(error) }]
          : returnedIssues,
      );
    } finally {
      lock.current = false;
      entry?.release();
      setBusy(false);
    }
  }
  const submitButton = (
    <Button
      variant={variant}
      className={`button${google ? " google-sign-in" : ""}`}
      type="submit"
      disabled={cooling}
      busy={busy}
      {...(busyLabel ? { busyLabel } : {})}
    >
      {google && !cooling && (
        <img src="/brand/google-signin.png" alt="" width="20" height="20" />
      )}
      {cooling
        ? t("identity.waitBeforeTryingAgain", {
            defaultValue: "Wait before trying again",
          })
        : label}
    </Button>
  );
  return (
    <FieldValidation value={validation}>
      <form
        method="post"
        noValidate
        className={
          compact
            ? "identity-session-action"
            : `identity-card${entryMethod ? " sign-in-method" : ""}`
        }
        data-method-divider={
          google && entryMethod
            ? t("identity.methodDivider", { defaultValue: "or" })
            : undefined
        }
        onSubmit={(event) => void send(event)}
      >
        {!compact && (
          <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined}>
            {title}
          </h2>
        )}
        <fieldset disabled={busy || entry?.busy || disabled}>
          {submitPosition === "start" && submitButton}
          {children}
          {submitPosition === "end" && submitButton}
        </fieldset>
        {footer}
        {cooling && (
          <p role="timer" aria-live="off">
            {t("identity.tryAgainIn", {
              defaultValue: "Try again in {{time}}.",
              time: countdownLabel(retrySeconds, locale),
            })}
          </p>
        )}
        <Feedback feedbackRef={feedback} kind={failed ? "error" : "status"}>
          {inlineFailure
            ? ""
            : problem
              ? errorMessage(problem, t, locale)
              : resolveLocalizedText(message, t, locale)}
        </Feedback>
        {!inlineFailure && (
          <ValidationSummary
            issues={issues}
            fields={fields}
            focus={revealField ? validation.focus : undefined}
            autoFocusUnknown
          />
        )}
        <VerificationLink error={problem} />
      </form>
    </FieldValidation>
  );
}
export const value = (data: FormData, name: string) => {
  const field = data.get(name);
  return typeof field === "string" ? field : "";
};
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
function EmailForm(props: EmailFormProps) {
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
              disabled={retrySeconds > 0 || entry?.busy || sending}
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

function Google({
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
function Security({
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
            disabled={!!enrollment || setupExpired || starting}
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

function Account({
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
type IdentityProps = {
  title: string;
  /** Above the h1, in the page header: a back link (round 8, F4). */
  before?: ReactNode;
  /** A reserved line under the h1 that the page fills (usePageHeaderAfter). */
  afterSlot?: boolean;
  /**
   * Round 12 (L3): a record page whose record names itself (RecordShell's
   * h1). Its route heading stays in the accessibility tree but out of the
   * layout from the first paint, so the record arriving never pulls the
   * page up by the heading's height.
   */
  record?: boolean;
  view?:
    | "overview"
    | "profile"
    | "security"
    | "preferences"
    | "sessions"
    | "recovery";
  capability?: "self" | "account" | "admin" | "booster" | "owner";
  children?: ReactNode;
  /**
   * The page's primary action, beside the h1 (DESIGN §7.1 admin page
   * header, 04 §14.1). Shown only once the page itself is shown.
   */
  action?: ReactNode;
  /**
   * The document title when it needs more context than the h1, e.g.
   * "Withdrawals · Finance" for the h1 "Withdrawals". Defaults to the title.
   */
  documentTitle?: string;
};
export default function Identity(props: IdentityProps) {
  const portal = portalFromPath(useLocation().pathname);
  return <PortalIdentity key={portal} {...props} portal={portal} />;
}
/** "Not you? Sign out" under the sign-in primary (R-009): the existing sign-out, as a text link. */
function NotYou({ signOut }: { signOut: () => Promise<void> }) {
  const { t, locale } = useI18n("identity");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  return (
    <div className="sign-in-switch">
      <p>
        {t("identity.notYou", { defaultValue: "Not you?" })}{" "}
        <button
          type="button"
          className="account-text-action"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setProblem(null);
            signOut()
              .catch((error: unknown) => {
                setProblem(error);
              })
              .finally(() => {
                setBusy(false);
              });
          }}
        >
          {busy
            ? t("identity.signingOut", { defaultValue: "Signing out…" })
            : t("identity.signOut", { defaultValue: "Sign out" })}
        </button>
      </p>
      {problem != null && (
        <p role="alert">{errorMessage(problem, t, locale)}</p>
      )}
    </div>
  );
}
function PortalIdentity({
  title,
  before,
  afterSlot,
  record = false,
  capability = "account",
  children,
  action,
  documentTitle,
  view = "profile",
  portal,
}: IdentityProps & { portal: Portal }) {
  const { t, locale, i18n } = useI18n("identity");
  const location = useLocation();
  const entry = location.pathname === portalLogin(portal);
  if (entry) {
    if (portal === "admin") {
      title = t("identity.signInToPLAYORAAdmin", {
        defaultValue: "Sign in to PLAYORA Admin",
      });
    } else if (portal === "booster") {
      title = t("identity.signInToPLAYORAPro", {
        defaultValue: "Sign in to PLAYORA Pro",
      });
    } else {
      title = t("identity.signInToPLAYORA", {
        defaultValue: "Sign in to PLAYORA",
      });
    }
  }
  const Frame = useContext(IdentityFrame);
  const [search] = useSearchParams();
  const googleError = new Map([
    [
      "verification",
      t("identity.googleVerificationFailedStartAgainOrUse", {
        defaultValue: "Google sign-in didn’t finish. Try again or use email.",
      }),
    ],
    [
      "staff_access",
      t("identity.googleWorkspaceUnavailable", {
        defaultValue:
          "{{portal}} access is not available for this Google account. Ask the owner to add or restore your account in this workspace.",
        portal: t(`portal.${portal}`, { defaultValue: portal }),
      }),
    ],
    [
      "link_conflict",
      t("identity.signInToYourExistingAccountWith", {
        defaultValue:
          "Sign in to your existing account with email, then link Google from account security.",
      }),
    ],
    [
      "terms",
      t("identity.acceptTheCurrentAccountTermsBeforeContinuing", {
        defaultValue:
          "Accept the current account terms before continuing with Google.",
      }),
    ],
  ]).get(search.get("error") ?? "");
  const [session, setSession] = useState<Session | null>(null),
    [failure, setFailure] = useState<unknown>(null),
    [failureStatus, setFailureStatus] = useState<number | undefined>(undefined),
    [retryAt, setRetryAt] = useState<number | undefined>(undefined),
    [refreshing, setRefreshing] = useState(false),
    [codes, setCodes] = useState<string[]>([]);
  useEffect(() => {
    const leave = () => {
      setCodes([]);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  const revision = useRef(0);
  const currentUser = useRef<string | null>(null);
  const pending = useRef(false);
  const cooldown = useRef<number | undefined>(undefined);
  const refresh = useCallback(
    async (sessionChanged = true) => {
      // Focus and manual retry share the same lock. A completed auth mutation can
      // supersede an older read, but even that must respect the server cooldown.
      if (cooldown.current !== undefined && cooldown.current > Date.now())
        return;
      if (pending.current && !sessionChanged) return;
      const requestRevision = ++revision.current;
      pending.current = true;
      setRefreshing(true);
      try {
        const result = await get("/auth/session", sessionSchema, portal);
        if (requestRevision !== revision.current) return;
        setSession(result);
        if ((result.user?.id ?? null) !== currentUser.current) setCodes([]);
        currentUser.current = result.user?.id ?? null;
        setFailure(null);
        setFailureStatus(undefined);
        cooldown.current = undefined;
        setRetryAt(undefined);
      } catch (error) {
        if (requestRevision !== revision.current) return;
        setSession(null);
        setFailure(error);
        setFailureStatus(error instanceof APIError ? error.status : undefined);
        cooldown.current =
          error instanceof APIError ? error.retryAt : undefined;
        setRetryAt(cooldown.current);
      } finally {
        if (requestRevision === revision.current) {
          pending.current = false;
          setRefreshing(false);
        }
      }
    },
    [portal],
  );
  const cancelRefresh = useCallback(() => {
    revision.current++;
    pending.current = false;
  }, []);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, portal)) void refresh();
    };
    const focused = () => {
      void refresh(false);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    window.addEventListener("focus", focused);
    let active = true;
    // Start the bootstrap read asynchronously; unmount cancels queued work and
    // invalidates any read already in flight without changing another session.
    void Promise.resolve().then(async () => {
      if (active) await refresh();
    });
    return () => {
      active = false;
      window.removeEventListener("boosterplus:session-changed", changed);
      window.removeEventListener("focus", focused);
      cancelRefresh();
    };
  }, [refresh, cancelRefresh, portal]);
  // Round 12 (L3): a signed-out visit to a private page is sent to sign-in,
  // and until that navigation lands the page keeps its pending frame (the
  // workspace skeleton) instead of rendering nothing. The empty frame let
  // the footer jump up into view for a frame (CLS 0.08–0.14).
  const redirect =
    !entry && session && (!session.user || session.mfa_required)
      ? `${portalLogin(portal)}?returnTo=${encodeURIComponent(
          safeReturnPath(location.pathname + location.search, portal) ??
            portalHome(portal),
        )}`
      : null;
  const shown = redirect ? null : session;
  const frame = createElement(Frame, {
    session: entry ? null : shown,
    pending: !entry && !session && !failure,
    title,
    navigation:
      shown?.user && !entry && portal !== "admin" ? (
        <AccountNavigation
          key={`${portal}:${shown.user.id}`}
          session={shown}
          action={
            <Form
              compact
              title={t("identity.signOut", { defaultValue: "Sign out" })}
              submit={async () => {
                await command("/auth/logout");
                clearGoogleReturn(portal);
                if (portal === "customer") clearConfigurationDraft();
                setCodes([]);
                await refresh();
              }}
            />
          }
        />
      ) : !shown && !failure && !entry && portal !== "admin" ? (
        // R-007: the workspace frame renders from first paint, before the
        // shown answers; its links are the same static destinations.
        <AccountNavigation
          key={`${portal}:pending`}
          session={null}
          action={null}
        />
      ) : shown?.user && !entry && portal === "admin" ? (
        <Form
          compact
          title={t("identity.signOut", { defaultValue: "Sign out" })}
          submit={async () => {
            await command("/auth/logout");
            clearGoogleReturn(portal);
            setCodes([]);
            await refresh();
          }}
        />
      ) : null,
    children: (
      <main
        id="main"
        className={`page identity-page${entry ? " portal-sign-in" : ""}`}
        data-portal={portal}
        data-register={entry ? "world" : "ledger"}
      >
        <SignInReturn
          ready={
            !!shown?.user &&
            !shown.mfa_required &&
            shown.capabilities.includes(capability) &&
            codes.length === 0
          }
        />
        {codes.length > 0 && (
          <RecoveryResult
            key={codes.join(":")}
            codes={codes}
            acknowledge={() => {
              setCodes([]);
            }}
          />
        )}
        <PageTitleProvider>
          {/* Round 12 (L4): inside the provider, so a record can name the
              document once its data has loaded. */}
          <PageDocumentTitle
            fallback={entry ? title : (documentTitle ?? title)}
          />
          <SignInLayout
            enabled={entry}
            ready={Boolean(shown) || Boolean(failure)}
            portal={portal}
          >
            <PageHeader
              title={title}
              before={entry ? undefined : before}
              afterSlot={!entry && !!afterSlot}
              concealed={!entry && record}
              // 04 §1.2–1.3: the page header is the h1 (and a primary action);
              // the shell header already names the workspace.
              eyebrow=""
            >
              {!entry &&
                !failure &&
                !!children &&
                !!shown?.user &&
                !shown.mfa_required &&
                shown.capabilities.includes(capability) &&
                action}
            </PageHeader>
            {entry && portal !== "customer" && (
              // The staff portal label (R-010): which workspace, and that the
              // authenticator follows email or Google.
              <p className="sign-in-portal">
                {t("identity.staffSignInInstructions", {
                  defaultValue:
                    "Use your invited {{portal}} account. Email or Google verification is followed by your authenticator.",
                  portal: t(`portal.${portal}`, { defaultValue: portal }),
                })}
              </p>
            )}
            {googleError && <p role="alert">{googleError}</p>}
            {failure ? (
              <PanelState
                kind="error"
                title={
                  failureStatus === 429
                    ? t("identity.pleaseWaitBeforeTryingAgain", {
                        defaultValue: "Please wait before trying again",
                      })
                    : t("identity.connectionUnavailable", {
                        defaultValue: "Connection unavailable",
                      })
                }
                description={errorMessage(failure, t, locale)}
              >
                <RetryButton
                  deadline={retryAt}
                  busy={refreshing}
                  onRetry={() => {
                    void refresh(false);
                  }}
                >
                  {refreshing
                    ? t("identity.checkingConnection", {
                        defaultValue: "Checking connection…",
                      })
                    : t("identity.retryConnection", {
                        defaultValue: "Retry connection",
                      })}
                </RetryButton>
              </PanelState>
            ) : !shown ? (
              entry ? (
                <Loading
                  label={t("identity.loadingYourWorkspace", {
                    defaultValue: "Loading your workspace…",
                  })}
                />
              ) : (
                // Content placeholders only; the frame and the h1 are real.
                <ListSkeleton
                  label={t("identity.loadingYourWorkspace", {
                    defaultValue: "Loading your workspace…",
                  })}
                  variant="cards"
                />
              )
            ) : (
              <>
                {!shown.user ? (
                  <>
                    {/* R-010 order: email, terms above the primary, primary;
                      then Google, then "Lost access to your email?". */}
                    <AuthEntryProgress requireConsent>
                      <div className="identity-grid">
                        <EmailForm
                          purpose="login"
                          refresh={refresh}
                          termsVersion={shown.terms_version}
                          note={
                            shown.google_enabled ? undefined : (
                              <p className="sign-in-note">
                                {t(
                                  "identity.googleSignInIsUnavailableRightNow",
                                  {
                                    defaultValue:
                                      "Google sign-in is unavailable right now.",
                                  },
                                )}
                              </p>
                            )
                          }
                        />
                        {shown.google_enabled && (
                          <Google
                            session={shown}
                            purpose="login"
                            refresh={refresh}
                          />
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
                ) : (
                  <>
                    {shown.mfa_required ? (
                      <>
                        <p role="status">
                          {t(
                            "identity.enterYourAuthenticatorCodeToFinishSigning",
                            {
                              defaultValue:
                                "Enter your authenticator code to finish signing in.",
                            },
                          )}
                        </p>
                        <Security
                          key={`${shown.portal}:${shown.user.id}:${shown.user.email}:${String(shown.user.mfa_enabled)}`}
                          session={shown}
                          refresh={refresh}
                          onCodes={setCodes}
                        />
                      </>
                    ) : !shown.capabilities.includes(capability) ? (
                      <p role="alert">
                        {t("identity.youDoNotHaveAccessToThis", {
                          defaultValue:
                            "You do not have access to this portal.",
                        })}
                      </p>
                    ) : entry ? (
                      <p role="status">
                        {codes.length
                          ? t("identity.saveYourRecoveryCodesToFinishSigning", {
                              defaultValue:
                                "Save your recovery codes to finish signing in.",
                            })
                          : t("identity.openingYourWorkspace", {
                              defaultValue: "Opening your workspace…",
                            })}
                      </p>
                    ) : children ? (
                      <AuthorizedIdentity
                        key={`${portal}:${shown.user.id}`}
                        value={{ session: shown, refresh }}
                      >
                        {children}
                      </AuthorizedIdentity>
                    ) : capability === "booster" && view === "overview" ? (
                      <section
                        className="booster-start"
                        aria-label={t("identity.boosterWorkspaceShortcuts", {
                          defaultValue: "Booster workspace shortcuts",
                        })}
                      >
                        <h2>
                          {t("identity.yourWorkInFocus", {
                            defaultValue: "Your work, in focus.",
                          })}
                        </h2>
                        <p>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="identity.boosterDestinations"
                            defaults="Open your <orders>assigned-order workspace</orders> or your <calendar>availability calendar</calendar>."
                            components={{
                              orders: <Link to="/booster/orders" />,
                              calendar: <Link to="/booster/calendar" />,
                            }}
                          />
                        </p>
                        <div className="catalog-cards">
                          <Link
                            className="workspace-shortcut"
                            to="/booster/orders"
                          >
                            <span className="eyebrow">
                              {t("identity.01AssignedWork", {
                                defaultValue: "01 · Assigned work",
                              })}
                            </span>
                            <h3>
                              {t("identity.pickUpWhereYouLeftOff", {
                                defaultValue: "Pick up where you left off ↗",
                              })}
                            </h3>
                            <p>
                              {t(
                                "identity.reviewTheAgreedScopeUpdateProgressAnd",
                                {
                                  defaultValue:
                                    "Review the agreed scope, update progress and coordinate in the fulfillment conversation.",
                                },
                              )}
                            </p>
                          </Link>
                          <Link
                            className="workspace-shortcut"
                            to="/booster/calendar"
                          >
                            <span className="eyebrow">
                              {t("identity.02YourSchedule", {
                                defaultValue: "02 · Your schedule",
                              })}
                            </span>
                            <h3>
                              {t("identity.makeRoomForGoodWork", {
                                defaultValue: "Make room for good work ↗",
                              })}
                            </h3>
                            <p>
                              {t(
                                "identity.manageAvailabilityAndProposedSessionsWithAn",
                                {
                                  defaultValue:
                                    "Manage availability and proposed sessions with an explicit time zone.",
                                },
                              )}
                            </p>
                          </Link>
                        </div>
                      </section>
                    ) : view === "overview" ? (
                      <AccountOverview
                        key={`${portal}:${shown.user.id}`}
                        user={shown.user.id}
                      />
                    ) : (
                      <>
                        <Account
                          key={`${portal}:${shown.user.id}`}
                          section={view}
                          session={shown}
                          refresh={refresh}
                          onCodes={setCodes}
                        />
                      </>
                    )}
                    {entry && (
                      <NotYou
                        signOut={async () => {
                          await command("/auth/logout");
                          clearGoogleReturn(portal);
                          if (portal === "customer") clearConfigurationDraft();
                          setCodes([]);
                          await refresh();
                        }}
                      />
                    )}
                  </>
                )}
              </>
            )}
            {entry && portal !== "customer" && (
              <p className="portal-entry-help">
                <Anchor href="/">
                  {t("identity.visitThePLAYORAWebsite", {
                    defaultValue: "Visit the PLAYORA website ↗",
                  })}
                </Anchor>
              </p>
            )}
          </SignInLayout>
        </PageTitleProvider>
      </main>
    ),
  });
  return redirect ? (
    <>
      <Navigate replace to={redirect} />
      {frame}
    </>
  ) : (
    frame
  );
}
