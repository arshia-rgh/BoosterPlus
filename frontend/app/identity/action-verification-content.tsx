import { ConnectionNotice } from "../ui/connection-notice";
import { useConnection } from "../ui/connection-notice-store";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { countdownLabel } from "./countdown";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { z } from "../validation";
import {
  APIError,
  codesSchema,
  errorMessage,
  get,
  post,
  sessionSchema,
} from "./api";
import { activePortal } from "./portal";
import {
  actionRoute,
  localizeActionLabel,
  type VerificationRequest,
} from "./action-verification";
import { Icon } from "../ui/icon";
import { Dialog, DialogClose } from "../ui/primitives/dialog";
import { useRecoverFocus } from "../ui/recover-focus";
import "./action-verification.css";
import { Button } from "../ui/primitives";

type Prompt = VerificationRequest & { resolve: () => void; reject: () => void };
const challengeSchema = z.object({
  challenge_id: z.string(),
  retry_after_seconds: z.number(),
  expires_in_seconds: z.number(),
});

export default function VerificationDialog({
  prompt,
  finish,
}: {
  prompt: Prompt;
  finish: (verified: boolean) => void;
}) {
  const { t, locale, i18n, formatNumber } = useI18n("identity");
  const connection = useConnection();
  const closing = !!connection?.closesAt && connection.phase !== "back";
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const alive = useRef(true);
  const restoreFocus = useRef(true);
  const returnFocus = prompt.returnFocus;
  const originalRoute = prompt.route;
  const [method, setMethod] = useState<"authenticator" | "email">(
    prompt.authenticator ? "authenticator" : "email",
  );
  const [challenge, setChallenge] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [verifyRetryAt, setVerifyRetryAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  // Which request is working, so only its own button shows busy (#681).
  const [phase, setPhase] = useState<"send" | "verify">("verify");
  const sending = busy && phase === "send";
  const verifying = busy && phase === "verify";
  const [problem, setProblem] = useState<LocalizedText>("");
  const [requestError, setRequestError] = useState<unknown>(null);
  const [code, setCode] = useState("");
  useEffect(() => {
    alive.current = true;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
    };
  }, []);
  // The dialog captures its opener before opening; focus goes back there
  // only while the protected action's route is still the current one.
  function restore(opener: Element | null) {
    const previous = returnFocus ?? opener;
    window.setTimeout(() => {
      if (
        restoreFocus.current &&
        actionRoute() === originalRoute &&
        previous instanceof HTMLElement &&
        previous.isConnected
      )
        previous.focus();
    }, 0);
  }
  useEffect(() => {
    if (method === "authenticator" || challenge) input.current?.focus();
  }, [method, challenge]);
  useEffect(() => {
    if (!busy && (problem || requestError)) input.current?.focus();
  }, [busy, problem, requestError]);
  // A cooldown disables the button that was pressed. Before the first code is
  // sent there is no field, so focus goes to the error (#753).
  useRecoverFocus(busy, () =>
    busy
      ? null
      : (input.current ?? document.getElementById("action-verification-error")),
  );
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const expired = Boolean(challenge) && now >= expiresAt;
  const verifyRemaining = Math.max(0, Math.ceil((verifyRetryAt - now) / 1000));
  const expiresRemaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  async function assertIdentity() {
    const session = await get("/auth/session", sessionSchema, prompt.portal);
    if (
      !alive.current ||
      activePortal() !== prompt.portal ||
      actionRoute() !== prompt.route ||
      session.user?.id !== prompt.userId
    ) {
      finish(false);
      throw new Error("Sign-in changed");
    }
  }
  async function perform(
    work: () => Promise<void>,
    phase: "send" | "verify" = "verify",
  ) {
    if (lock.current) return;
    lock.current = true;
    setPhase(phase);
    setBusy(true);
    setProblem("");
    setRequestError(null);
    try {
      await assertIdentity();
      await work();
    } catch (error) {
      if (alive.current) {
        setRequestError(error);
        if (error instanceof APIError && error.retryAt) {
          if (phase === "send") setRetryAt(error.retryAt);
          else setVerifyRetryAt(error.retryAt);
        }
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function sendEmail() {
    const started = Date.now();
    const value = await post(
      "/auth/email/request",
      { email: prompt.email, purpose: "reauth" },
      challengeSchema,
      prompt.portal,
    );
    if (!alive.current) return;
    setChallenge(value.challenge_id);
    setCode("");
    setRetryAt(started + value.retry_after_seconds * 1000);
    setExpiresAt(started + value.expires_in_seconds * 1000);
    setNow(Date.now());
  }
  const methods = [
    [
      "authenticator",
      t("actionVerificationContent.authenticator", {
        defaultValue: "Authenticator",
      }),
    ],
    [
      "email",
      t("actionVerificationContent.emailCode", { defaultValue: "Email code" }),
    ],
  ] as const;
  return (
    <Dialog
      className="action-verification"
      returnFocus={restore}
      data-kind="verify"
      aria-labelledby="action-verification-title"
      aria-describedby="action-verification-description"
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), a[href], [tabindex='0']",
          ),
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onCancel={() => {
        finish(false);
      }}
    >
      <header className="action-verification-header">
        <h2 id="action-verification-title">
          {t("actionVerificationContent.confirmItSYou", {
            defaultValue: "Confirm it’s you",
          })}
        </h2>
        <DialogClose
          className="action-verification-close"
          label={t("actionVerificationContent.close", {
            defaultValue: "Close",
          })}
          onClick={() => {
            finish(false);
          }}
        />
      </header>
      <ConnectionNotice />
      <div className="action-verification-body">
        {/* The body names the protected action (DESIGN §6.9). */}
        <p id="action-verification-description">
          {t("actionVerificationContent.verifyAction", {
            defaultValue: "To {{action}}, enter a verification code.",
            action: sentenceCase(localizeActionLabel(prompt.action, t)),
          })}
        </p>
        {prompt.authenticator && (
          <fieldset className="action-verification-methods" disabled={busy}>
            <legend className="sr-only">
              {t("actionVerificationContent.verificationMethod", {
                defaultValue: "Verification method",
              })}
            </legend>
            {methods.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="action-verification-method"
                  value={value}
                  checked={method === value}
                  onChange={() => {
                    setMethod(value);
                    setCode("");
                    setProblem("");
                    setRequestError(null);
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {method === "email" && (
          <p className="action-verification-address">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={
                challenge
                  ? "actionVerificationContent.sentToEmail"
                  : "actionVerificationContent.sendToEmail"
              }
              defaults={
                challenge
                  ? "Sent to <email>{{email}}</email>"
                  : "We’ll send a code to <email>{{email}}</email>"
              }
              values={{ email: prompt.email }}
              components={{ email: <strong dir="ltr" /> }}
            />
          </p>
        )}
        {method === "email" && !challenge ? (
          <Button
            className="btn"
            data-size="lg"
            // Busy stays focusable; perform() ignores a second press (#681).
            disabled={remaining > 0}
            onClick={() => {
              void perform(sendEmail, "send");
            }}
            busy={busy}
            busyLabel={t("actionVerificationContent.requestingCode", {
              defaultValue: "Requesting code…",
            })}
          >
            {remaining > 0
              ? t("actionVerificationContent.requestCodeIn", {
                  defaultValue: "Request code in {{seconds}}s",
                  seconds: formatNumber(remaining),
                })
              : t("actionVerificationContent.sendEmailCode", {
                  defaultValue: "Send email code",
                })}
          </Button>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (busy) return;
              if (verifyRemaining > 0 || (expired && method === "email"))
                return;
              // The code field locks while verifying: Enter in it moves focus
              // to the busy submit, which stays focusable (#681).
              const submit = event.currentTarget.querySelector<HTMLElement>(
                'button[type="submit"]',
              );
              if (!/^[0-9]{6}$/.test(code)) {
                setProblem(
                  localizedText(
                    "identity:actionVerificationContent.enterTheSixDigitCodeToContinue",
                    { defaultValue: "Enter the six-digit code to continue." },
                  ),
                );
                input.current?.focus();
                return;
              }
              if (document.activeElement === input.current) submit?.focus();
              void perform(async () => {
                if (method === "authenticator")
                  await post(
                    "/auth/mfa/verify",
                    { code },
                    codesSchema,
                    prompt.portal,
                  );
                else
                  await post(
                    "/auth/email/verify",
                    { challenge_id: challenge, code },
                    z.object({ purpose: z.string() }),
                    prompt.portal,
                  );
                await assertIdentity();
                restoreFocus.current = false;
                finish(true);
              });
            }}
          >
            <label htmlFor="action-verification-code">
              {method === "authenticator"
                ? t("actionVerificationContent.sixDigitAuthenticatorCode", {
                    defaultValue: "Six-digit authenticator code",
                  })
                : t("actionVerificationContent.emailVerificationCode", {
                    defaultValue: "Email verification code",
                  })}
            </label>
            <input
              ref={input}
              id="action-verification-code"
              className="action-verification-code"
              dir="ltr"
              name="code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
              }}
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              spellCheck={false}
              disabled={busy}
              required
              aria-invalid={Boolean(problem)}
              aria-describedby={
                problem ? "action-verification-error" : undefined
              }
            />
            {Boolean(problem || requestError) && (
              <p
                id="action-verification-error"
                className="action-verification-error"
                role="alert"
              >
                <Icon name="warning-circle" size="sm" />
                {requestError
                  ? errorMessage(requestError, t, locale)
                  : resolveLocalizedText(problem, t, locale)}
              </p>
            )}
            {method === "email" && (
              <>
                <p className="action-verification-help" role="status">
                  {expired
                    ? t(
                        "actionVerificationContent.codeExpiredRequestANewOneBelow",
                        {
                          defaultValue:
                            "Code expired. Request a new one below.",
                        },
                      )
                    : t(
                        "actionVerificationContent.codeRequestedCheckYourSpamFolderIf",
                        {
                          defaultValue:
                            "Code requested. Check your spam folder if it hasn’t arrived.",
                        },
                      )}
                </p>
                {!expired && (
                  <p
                    className="action-verification-help"
                    role="timer"
                    aria-live="off"
                  >
                    {t("actionVerificationContent.codeExpiresIn", {
                      defaultValue: "Code expires in {{time}}.",
                      time: countdownLabel(expiresRemaining, locale),
                    })}
                  </p>
                )}
              </>
            )}
            <Button
              className="btn"
              data-size="lg"
              type="submit"
              disabled={
                sending ||
                verifyRemaining > 0 ||
                (method === "email" && expired)
              }
              busy={verifying}
              busyLabel={t("actionVerificationContent.verifying", {
                defaultValue: "Verifying…",
              })}
            >
              {verifyRemaining > 0
                ? t("actionVerificationContent.tryAgainIn", {
                    defaultValue: "Try again in {{seconds}}s",
                    seconds: formatNumber(verifyRemaining),
                  })
                : t("actionVerificationContent.verifyAndContinue", {
                    defaultValue: "Verify and continue",
                  })}
            </Button>
          </form>
        )}
        {method === "email" && challenge && (
          <Button
            className="btn action-verification-resend"
            variant="text"
            disabled={remaining > 0 || verifying}
            busy={sending}
            busyLabel={t("actionVerificationContent.requestingCode", {
              defaultValue: "Requesting code…",
            })}
            onClick={() => {
              void perform(sendEmail, "send");
            }}
          >
            {remaining > 0
              ? t("actionVerificationContent.resendCodeIn", {
                  defaultValue: "Resend code in {{seconds}}s",
                  seconds: formatNumber(remaining),
                })
              : t("actionVerificationContent.resendCode", {
                  defaultValue: "Resend code",
                })}
          </Button>
        )}
        {Boolean(problem || requestError) &&
          !(method === "authenticator" || challenge) && (
            <p
              id="action-verification-error"
              className="action-verification-error"
              role="alert"
            >
              <Icon name="warning-circle" size="sm" />
              {requestError
                ? errorMessage(requestError, t, locale)
                : resolveLocalizedText(problem, t, locale)}
            </p>
          )}
      </div>
      <footer className="action-verification-footer">
        <p className="action-verification-note">
          {/* The notice above says when this page and its text go. */}
          {closing
            ? t("actionVerificationContent.neverShareACode", {
                defaultValue: "Never share a code with support.",
              })
            : t("actionVerificationContent.yourDraftStaysOnThisPageNever", {
                defaultValue:
                  "Your draft stays on this page. Never share a code with support.",
              })}
        </p>
        <button
          className="btn"
          data-variant="secondary"
          type="button"
          onClick={() => {
            finish(false);
          }}
        >
          {t("actionVerificationContent.cancelAndKeepEditing", {
            defaultValue: "Cancel and keep editing",
          })}
        </button>
      </footer>
    </Dialog>
  );
}

/** "Request this wallet withdrawal" → "request this wallet withdrawal". */
function sentenceCase(action: string) {
  return action.charAt(0).toLowerCase() + action.slice(1);
}
