import { Icon } from "../../ui/icon";
import type { FieldIssue } from "../../ui/form-validation";
import type { Locale } from "../../i18n/locale";
import { formatDate, useTimeZone } from "../../ui/format";
import { type Translator } from "../../i18n/runtime";
import { useI18n } from "../../i18n/provider";
import { focusValidationTarget } from "../../ui/form-validation";
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Action, ErrorNotice } from "../../catalog/controls";
import { APIError, post } from "../../identity/api";
import {
  useProtectedReveal,
  useProtectedRevealFocus,
} from "../../identity/protected-reveal";
import { useResource } from "../../orders/resource";
import { denied, uncertain, type ChatViewer } from "../chat-state";
import { FormDialog, useFormGuard } from "./dialog";
import { AnswerInput } from "./answers";
import {
  answerIssues,
  chatFormSchema,
  secureAnswersSchema,
  type ChatForm,
} from "./model";
import "./forms.css";
import { Button } from "../../ui/primitives";
import { DialogOpen } from "../../ui/connection-notice-store";

/** The API says who may see a form only through `audience`. */
const boosterSees = (row: ChatForm) => /booster/i.test(row.audience);
const addressedToBooster = (row: ChatForm) => /booster/i.test(row.recipient);
function addressedToViewer(row: ChatForm, viewer: ChatViewer) {
  return viewer === "booster"
    ? addressedToBooster(row)
    : viewer === "customer" && !addressedToBooster(row);
}
/** Who it is for and who sees it, in the words of whoever is reading. */
function audienceWording(row: ChatForm, viewer: ChatViewer, t: Translator) {
  const mine = addressedToViewer(row, viewer);
  const recipient = recipientLabel(row.recipient, t, true);
  if (viewer === "customer") {
    if (!mine)
      return {
        card: t("support:copy.forYourBooster", {
          defaultValue: "For your booster.",
        }),
        dialog: t("support:card.yourboosterandPLAYORAsupport", {
          defaultValue: "your booster and PLAYORA support",
        }),
      };
    const also = boosterSees(row)
      ? t("support:copy.yourBoosterAndPLAYORASupport", {
          defaultValue: "Your booster and PLAYORA support",
        })
      : t("support:copy.pLAYORASupport", { defaultValue: "PLAYORA support" });
    return {
      card:
        row.mode === "share"
          ? t("support:copy.forYou", { defaultValue: "For you." })
          : t("support:card.forYouAudience", {
              defaultValue: "For you. {{audience}} can see your answers.",
              audience: also,
            }),
      dialog: boosterSees(row)
        ? t("support:card.youyourboosterandPLAYORAsupport", {
            defaultValue: "you, your booster and PLAYORA support",
          })
        : t("support:card.youandPLAYORAsupport", {
            defaultValue: "you and PLAYORA support",
          }),
    };
  }
  if (viewer === "booster") {
    if (mine)
      return {
        card:
          row.mode === "share"
            ? t("support:copy.forYou", { defaultValue: "For you." })
            : t("support:copy.forYouPLAYORASupportCanSeeYourAnswers", {
                defaultValue: "For you. PLAYORA support can see your answers.",
              }),
        dialog: t("support:card.youandPLAYORAsupport", {
          defaultValue: "you and PLAYORA support",
        }),
      };
    return boosterSees(row)
      ? {
          card: t("support:card.forRecipientYou", {
            defaultValue:
              "For {{recipient}}. You and PLAYORA support can see the answers.",
            recipient: recipient,
          }),
          dialog: t("support:card.recipientYou", {
            defaultValue: "{{recipient}}, you and PLAYORA support",
            recipient: recipient,
          }),
        }
      : {
          card: t("support:card.forRecipient", {
            defaultValue: "For {{recipient}}.",
            recipient: recipient,
          }),
          dialog: t("support:card.recipientSupport", {
            defaultValue: "{{recipient}} and PLAYORA support",
            recipient: recipient,
          }),
        };
  }
  return boosterSees(row)
    ? {
        card: t("support:card.forRecipientBooster", {
          defaultValue:
            "For {{recipient}}. The assigned booster and PLAYORA support can see the answers.",
          recipient: recipient,
        }),
        dialog: t("support:card.recipientBooster", {
          defaultValue:
            "{{recipient}}, the assigned booster and PLAYORA support",
          recipient: recipient,
        }),
      }
    : {
        card: t("support:card.forRecipientSupport", {
          defaultValue:
            "For {{recipient}}. PLAYORA support can see the answers.",
          recipient: recipient,
        }),
        dialog: t("support:card.recipientSupport", {
          defaultValue: "{{recipient}} and PLAYORA support",
          recipient: recipient,
        }),
      };
}
function stateWording(row: ChatForm, viewer: ChatViewer, t: Translator) {
  const mine = addressedToViewer(row, viewer);
  if (row.state === "open")
    return row.mode === "share"
      ? t("support:copy.detailsSent", { defaultValue: "Details sent" })
      : mine
        ? t("support:copy.waitingForYourAnswer", {
            defaultValue: "Waiting for your answer",
          })
        : t("support:card.waitingRecipient", {
            defaultValue: "Waiting for {{recipient}}",
            recipient: recipientLabel(
              row.recipient.replace(/^Assigned /, ""),
              t,
              true,
            ),
          });
  if (row.state === "answered")
    return mine
      ? t("support:copy.answerSent", { defaultValue: "Answer sent" })
      : t("support:copy.responseReceived", {
          defaultValue: "Response received",
        });
  return row.state === "cancelled"
    ? t("support:copy.formCancelled", { defaultValue: "Form cancelled" })
    : t("support:copy.formExpired", { defaultValue: "Form expired" });
}
const shortDate = (value: string, locale: Locale, timeZone: string) =>
  formatDate(value, { style: "date-time", timeZone, locale });
export function ChatFormCard({
  base,
  id,
  revision,
  changed,
  viewer = "customer",
  suspended = false,
}: {
  base: string;
  id: string;
  revision: number;
  changed: () => void;
  viewer?: ChatViewer;
  /** The chat is hidden: an open form steps aside with its answers (#970). */
  suspended?: boolean;
}) {
  const { t } = useI18n("support");
  const [open, setOpen] = useState(false);
  const resource = useResource(`${base}/forms/${id}`, chatFormSchema);
  const reload = resource.reload;
  const previousRevision = useRef(revision);
  useEffect(() => {
    if (previousRevision.current !== revision) {
      previousRevision.current = revision;
      reload();
    }
  }, [reload, revision]);
  // A failed reload leaves the last good copy on screen, with any open dialog
  // and its draft. Only lost access removes them.
  const [good, setGood] = useState<ChatForm | null>(null);
  if (resource.data && resource.data !== good) setGood(resource.data);
  const lost = denied(resource.error);
  if (lost && (good || open)) {
    setGood(null);
    setOpen(false);
  }
  const row = lost ? null : (resource.data ?? good);
  return (
    <div className="chat-form-card">
      {row ? (
        <>
          <div>
            <strong className="chat-form-card-title">
              {row.purpose !== "information" && (
                <Icon name="lock-simple" size="sm" />
              )}
              {row.title}
            </strong>
            <span className="form-state">{stateWording(row, viewer, t)}</span>
          </div>
          <p>{audienceWording(row, viewer, t).card}</p>
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            onClick={() => {
              setOpen(true);
            }}
          >
            {row.can_respond
              ? t("support:copy.completeForm", {
                  defaultValue: "Complete form",
                })
              : t("support:copy.viewForm", { defaultValue: "View form" })}
          </button>
          {open && (
            <FormDialog
              title={row.title}
              suspended={suspended}
              close={() => {
                setOpen(false);
              }}
            >
              <FormContent
                base={base}
                row={row}
                viewer={viewer}
                changed={() => {
                  reload();
                  changed();
                }}
              />
            </FormDialog>
          )}
        </>
      ) : (
        <>
          <span>
            {resource.error
              ? denied(resource.error)
                ? t("support:copy.thisFormIsNotAvailableToYourAccount", {
                    defaultValue: "This form is not available to your account.",
                  })
                : t("support:copy.unableToLoadThisFormPleaseRetry", {
                    defaultValue: "We couldn’t load this form. Try again.",
                  })
              : t("support:copy.loadingForm", {
                  defaultValue: "Loading form…",
                })}
          </span>
          {!!resource.error && (
            <button className="chat-text-button" onClick={reload}>
              {t("card.checkAccessAgain", {
                defaultValue: "Check access again",
              })}
            </button>
          )}
        </>
      )}
    </div>
  );
}
function FormContent({
  base,
  row,
  viewer,
  changed,
}: {
  base: string;
  row: ChatForm;
  viewer: ChatViewer;
  changed: () => void;
}) {
  const { t, locale } = useI18n("support");
  const timeZone = useTimeZone();
  const path = `${base}/forms/${row.id}`;
  const [answers, setAnswers] = useState<Record<string, string>>({}),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [confirmCancel, setConfirmCancel] = useState(false);
  const key = useRef(crypto.randomUUID()),
    lock = useRef(false),
    form = useRef<HTMLFormElement>(null);
  // Without a path nothing is revealed, so a form that steps aside covers its
  // protected answers at once and also drops an answer still on its way.
  const shown = useContext(DialogOpen);
  const reveal = useProtectedReveal(
    shown === false
      ? ""
      : path +
          "/reveal?revision=" +
          String(row.version) +
          "&state=" +
          row.state,
    30000,
  );
  const {
    result: resultRef,
    problem: problemRef,
    trigger: triggerRef,
    hideExplicitly,
  } = useProtectedRevealFocus(
    Boolean(reveal.value),
    reveal.busy,
    reveal.error,
    path,
  );
  // Covering a revealed answer removes what had the focus. Its button takes it
  // before the window closes, so the window returns there (#970).
  useLayoutEffect(() => {
    if (shown === false && document.activeElement === document.body)
      triggerRef.current?.querySelector("button")?.focus();
  }, [shown, triggerRef]);
  let secure: Record<string, string> = {};
  if (reveal.value && row.can_reveal && row.state === "answered") {
    try {
      secure = secureAnswersSchema.parse(JSON.parse(reveal.value));
    } catch {
      secure = {};
    }
  }
  const [unknown, setUnknown] = useState(false),
    [notice, setNotice] = useState("");
  const submitted = useRef<{
    version: number;
    request_key: string;
    answers: Record<string, string>;
  } | null>(null);
  const outcome = useRef<HTMLParagraphElement>(null);
  useFormGuard(Object.values(answers).some(Boolean), busy, unknown);
  useEffect(() => {
    if (notice && !busy) outcome.current?.focus();
  }, [notice, busy]);
  const [localIssues, setLocalIssues] = useState<FieldIssue[]>([]);
  const issues = error instanceof APIError ? error.issues : localIssues;
  const focusPending = useRef(false);
  useEffect(() => {
    if (busy || !issues.length || !focusPending.current) return;
    const first = issues
      .map((issue) =>
        form.current?.querySelector<HTMLElement>(
          `[name="${CSS.escape(issue.path)}"]`,
        ),
      )
      .find(Boolean);
    if (first) {
      focusPending.current = false;
      focusValidationTarget(first);
    }
  }, [busy, issues]);
  const cancelAction = useRef(false),
    cancelHeading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (confirmCancel) cancelHeading.current?.focus();
  }, [confirmCancel]);
  async function submit(cancel = false) {
    if (lock.current) return;
    if (!cancel) {
      const invalid = answerIssues(row.fields, answers);
      setLocalIssues(invalid);
      if (invalid.length) {
        focusPending.current = true;
        return;
      }
    }
    cancelAction.current = cancel;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      if (!cancel)
        submitted.current ??= {
          version: row.version,
          request_key: key.current,
          answers,
        };
      await post(
        path + (cancel ? "/cancel" : "/reply"),
        cancel ? { version: row.version } : submitted.current,
        chatFormSchema,
      );
      setAnswers({});
      setUnknown(false);
      setNotice(
        cancel
          ? t("support:copy.formCancelledProtectedAnswersHaveBeenRemoved", {
              defaultValue:
                "Form cancelled. Protected answers have been removed.",
            })
          : t("support:copy.responseSentContinueTheConversationBelow", {
              defaultValue: "Response sent. Continue the conversation below.",
            }),
      );
      reveal.hide();
      changed();
    } catch (cause) {
      focusPending.current =
        cause instanceof APIError && cause.issues.length > 0;
      setError(cause);
      const ambiguous = uncertain(cause);
      setUnknown(ambiguous);
      if (!ambiguous) submitted.current = null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <p className="form-audience">
        {t("support:card.whoCanSee", {
          defaultValue: "Who can see this: {{audience}}.",
          audience: audienceWording(row, viewer, t).dialog,
        })}
      </p>
      <p ref={outcome} tabIndex={-1} role="status">
        {notice || `${stateWording(row, viewer, t)}.`}
      </p>
      {unknown && (
        <p role="alert">
          {t("support:card.uncertain", {
            defaultValue:
              "We couldn’t confirm this was sent. Retry to check without sending it twice.",
          })}
          <button
            type="button"
            className="chat-text-button"
            disabled={busy}
            onClick={() => void submit(cancelAction.current)}
          >
            {t("card.retrySameAction", { defaultValue: "Retry same action" })}
          </button>
        </p>
      )}
      {row.description && <p>{row.description}</p>}
      <p className="quiet">
        {row.can_respond
          ? t("support:card.answerByTime", {
              defaultValue: "Answer by {{time}}.",
              time: shortDate(row.expires_at, locale, timeZone),
            })
          : t("support:card.availableUntilTime", {
              defaultValue: "Available until {{time}}.",
              time: shortDate(row.expires_at, locale, timeZone),
            })}
      </p>
      <ErrorNotice error={error} />
      {row.can_respond ? (
        <form
          ref={form}
          noValidate
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <fieldset>
            <legend className="sr-only">
              {t("card.yourResponse", { defaultValue: "Your response" })}
            </legend>
            <fieldset className="busy-fields" disabled={busy}>
              {row.fields.map((field) => (
                <AnswerInput
                  key={field.key}
                  field={field}
                  disabled={unknown}
                  value={answers[field.key] ?? ""}
                  error={
                    issues.find((i) => i.path === `answers.${field.key}`)
                      ?.message
                  }
                  change={(value) => {
                    setAnswers({ ...answers, [field.key]: value });
                    setLocalIssues(
                      issues.filter(
                        (issue) => issue.path !== `answers.${field.key}`,
                      ),
                    );
                    if (error instanceof APIError && error.issues.length)
                      setError(null);
                  }}
                />
              ))}
            </fieldset>
            <Button
              className="button"
              type="submit"
              busy={busy}
              busyLabel={t("support:copy.sending", {
                defaultValue: "Sending…",
              })}
            >
              {unknown
                ? t("support:copy.retrySameResponse", {
                    defaultValue: "Retry same response",
                  })
                : t("support:copy.sendResponse", {
                    defaultValue: "Send response",
                  })}
            </Button>
          </fieldset>
        </form>
      ) : (
        <>
          {reveal.value && row.can_reveal && (
            <h3 ref={resultRef} tabIndex={-1}>
              {t("card.protectedDetailsHideAfterUse", {
                defaultValue: "Protected details · hide after use",
              })}
            </h3>
          )}
          <dl className="chat-form-answers">
            {row.fields.map((field) => (
              <div key={field.key}>
                <dt>
                  {field.label}
                  {field.secure && (
                    <span className="form-secure-badge">
                      {t("card.protected", { defaultValue: "Protected" })}
                    </span>
                  )}
                </dt>
                <dd>
                  {field.secure
                    ? (secure[field.key] ??
                      t("support:copy.hidden", { defaultValue: "Hidden" }))
                    : (row.answers[field.key] ??
                      t("support:copy.notProvided", {
                        defaultValue: "Not provided",
                      }))}
                </dd>
              </div>
            ))}
          </dl>
          {row.has_secure && row.state === "answered" && (
            <>
              <div ref={problemRef} tabIndex={-1}>
                <ErrorNotice error={reveal.error} />
              </div>
              {row.can_reveal ? (
                <>
                  {reveal.value ? (
                    <>
                      <button
                        className="chat-text-button"
                        onClick={() => {
                          hideExplicitly(reveal.hide);
                        }}
                      >
                        {t("card.hideDetailsNow", {
                          defaultValue: "Hide details now",
                        })}
                      </button>
                    </>
                  ) : (
                    <div ref={triggerRef}>
                      <Action
                        onClick={() => void reveal.reveal()}
                        busy={reveal.busy}
                        busyLabel={t("support:copy.verifying", {
                          defaultValue: "Verifying…",
                        })}
                      >
                        {t("support:copy.revealProtectedDetails", {
                          defaultValue: "Reveal protected details",
                        })}
                      </Action>
                    </div>
                  )}
                  <p className="quiet">
                    {t("card.detailsHideAfter30SecondsOrWhen", {
                      defaultValue:
                        "Details hide after 30 seconds or when you leave this window.",
                    })}
                  </p>
                </>
              ) : (
                <p>
                  {row.purpose === "buyer_access"
                    ? t(
                        "support:copy.accountAccessIsUnavailableWhilePaymentDeliveryOrCaseChecksAreUnresolved",
                        {
                          defaultValue:
                            "Account access is unavailable while payment, delivery or case checks are unresolved.",
                        },
                      )
                    : t(
                        "support:copy.protectedDetailsAreUnavailableUntilDeliveryAndAccessRequirementsAreMet",
                        {
                          defaultValue:
                            "Protected details are unavailable until delivery and access requirements are met.",
                        },
                      )}{" "}
                  {t("support:card.askSupport", {
                    defaultValue: "Ask support in this conversation.",
                  })}
                </p>
              )}
            </>
          )}
        </>
      )}
      {row.can_cancel && !unknown && (
        <div className="form-cancel">
          {confirmCancel ? (
            <>
              <p ref={cancelHeading} tabIndex={-1}>
                {t("card.cancelThisFormAndRemoveItsProtected", {
                  defaultValue:
                    "Cancel this form and remove its protected answers?",
                })}
              </p>
              <div className="form-actions">
                <Action disabled={busy} onClick={() => void submit(true)}>
                  {t("card.cancelForm", { defaultValue: "Cancel form" })}
                </Action>
                <button
                  className="chat-text-button"
                  onClick={() => {
                    setConfirmCancel(false);
                  }}
                >
                  {t("card.keepForm", { defaultValue: "Keep form" })}
                </button>
              </div>
            </>
          ) : (
            <button
              className="chat-text-button"
              onClick={() => {
                setConfirmCancel(true);
              }}
            >
              {t("card.cancelThisForm", { defaultValue: "Cancel this form" })}
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function recipientLabel(
  value: string,
  t: Translator,
  article = false,
): string {
  switch (value.toLowerCase()) {
    case "customer":
      return article
        ? t("support:recipient.customerArticle", {
            defaultValue: "the customer",
          })
        : t("support:recipient.customer", { defaultValue: "Customer" });
    case "seller":
      return article
        ? t("support:recipient.sellerArticle", { defaultValue: "the seller" })
        : t("support:recipient.seller", { defaultValue: "Seller" });
    case "booster":
      return article
        ? t("support:recipient.boosterArticle", { defaultValue: "the booster" })
        : t("support:recipient.booster", { defaultValue: "Booster" });
    case "assigned booster":
      return article
        ? t("support:recipient.assignedboosterArticle", {
            defaultValue: "the assigned booster",
          })
        : t("support:recipient.assignedbooster", {
            defaultValue: "Assigned booster",
          });
    default:
      return value;
  }
}
