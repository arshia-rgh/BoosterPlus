import { localizedText } from "../../i18n/message";
import { type Translator } from "../../i18n/runtime";
import { useI18n } from "../../i18n/provider";
import { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  ErrorNotice,
  Select,
  Text,
  nextKey,
} from "../../catalog/controls";
import { APIError, post } from "../../identity/api";
import { useResource } from "../../orders/resource";
import { useLocation, useNavigate } from "../../portal-router";
import {
  FieldValidation,
  focusValidationTarget,
  type FieldIssue,
} from "../../ui/form-validation";
import { useEditorValidation } from "../../ui/editor-validation";
import { uncertain } from "../chat-state";
import { FormDialog, useFormGuard } from "./dialog";
import { AnswerInput } from "./answers";
import {
  answerIssues,
  chatFormSchema,
  formOptionsSchema,
  type FormField,
  type FormOptions,
} from "./model";
import "./forms.css";
import { Icon } from "../../ui/icon";
import { Disclosure } from "../../ui/primitives/disclosure";
const blank = (key: string): FormField => ({
  key,
  label: "",
  kind: "text",
  secure: false,
  required: true,
});
const gameAccess = "game_access";
type Choice = {
  key: string;
  purpose: string;
  mode: string;
  label: string;
  hint: string;
  blocked: boolean;
};
function formWording(
  t: Translator,
): Record<string, { label: string; hint: string }> {
  return {
    game_access: {
      label: t("support:copy.gameSignInPrivate", {
        defaultValue: "Game sign-in (private)",
      }),
      hint: t(
        "support:copy.theCustomerSharesTheirSignInInAProtectedFormTheAssignedBoosterSeesIt",
        {
          defaultValue:
            "The customer shares their sign-in in a protected form. The assigned booster sees it.",
        },
      ),
    },
    "information:request": {
      label: t("support:copy.askAQuestion", { defaultValue: "Ask a question" }),
      hint: t("support:copy.theyAnswerHereInTheChat", {
        defaultValue: "They answer here in the chat.",
      }),
    },
    "information:share": {
      label: t("support:copy.sendDetails", { defaultValue: "Send details" }),
      hint: t("support:copy.youFillItInAndTheyReadItHere", {
        defaultValue: "You fill it in and they read it here.",
      }),
    },
    seller_access: {
      label: t("support:copy.sellerAccountAccess", {
        defaultValue: "Seller account access",
      }),
      hint: t("support:copy.theSellerSharesAccountAccessInAProtectedForm", {
        defaultValue: "The seller shares account access in a protected form.",
      }),
    },
    buyer_access: {
      label: t("support:copy.buyerAccountDelivery", {
        defaultValue: "Buyer account delivery",
      }),
      hint: t("support:copy.youSendTheBuyerTheirAccountAccess", {
        defaultValue: "You send the buyer their account access.",
      }),
    },
  };
}
/** Everything a staff member might expect, including what this chat can't offer and why. */
function choicesFor(options: FormOptions, t: Translator): Choice[] {
  const wording = formWording(t);
  const offered = options.purposes.flatMap((purpose) =>
    purpose.modes.map((mode): Choice => {
      const text = wording[`${purpose.key}:${mode}`] ?? wording[purpose.key];
      return {
        key: `${purpose.key}:${mode}`,
        purpose: purpose.key,
        mode,
        label: text?.label ?? purpose.label,
        hint: text?.hint ?? "",
        blocked: false,
      };
    }),
  );
  const missing = options.unavailable.map((item): Choice => ({
    key: `${item.key}:unavailable`,
    purpose: item.key,
    mode: "",
    label:
      wording[item.key]?.label ??
      t("support:copy.thisForm", { defaultValue: "This form" }),
    hint: unavailableMessage(item.message, t),
    blocked: true,
  }));
  return [...offered, ...missing].sort(
    (a, b) =>
      Number(b.purpose === gameAccess) - Number(a.purpose === gameAccess),
  );
}
export function CreateChatForm({
  base,
  changed,
  suspended = false,
  customer = "customer",
}: {
  base: string;
  changed: () => void;
  suspended?: boolean;
  customer?: string;
}) {
  const { t } = useI18n("support");
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false),
    [preset, setPreset] = useState(""),
    [handled, setHandled] = useState(""),
    [sent, setSent] = useState("");
  // "Request account access" links here. Each visit to the link opens it once.
  const requested =
    new URLSearchParams(location.search).get("form") === gameAccess;
  if (requested && !suspended && !open && handled !== location.key) {
    setHandled(location.key);
    setPreset(gameAccess);
    setSent("");
    setOpen(true);
  }
  const { pathname, search, key } = location;
  const state: unknown = location.state;
  // Runs after the dialog's draft guard has gone, so leaving is never blocked.
  useEffect(() => {
    if (!requested || open || handled !== key) return;
    const next = new URLSearchParams(search);
    next.delete("form");
    const rest = next.toString();
    void navigate(
      { pathname, search: rest ? "?" + rest : "" },
      { replace: true, preventScrollReset: true, state },
    );
  }, [requested, open, handled, key, pathname, search, state, navigate]);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => {
      setSent("");
    }, 8000);
    return () => {
      clearTimeout(timer);
    };
  }, [sent]);
  return (
    <>
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        onClick={() => {
          setPreset("");
          setSent("");
          setOpen(true);
        }}
      >
        <Icon name="plus" size="sm" />
        {t("create.sendAForm", { defaultValue: "Send a form" })}
      </button>
      <span role="status" className="form-sent">
        {sent}
      </span>
      {open && (
        <FormEditor
          base={base}
          preset={preset}
          suspended={suspended}
          customer={customer}
          close={() => {
            setOpen(false);
          }}
          done={(recipient) => {
            setOpen(false);
            setSent(
              t("support:create.sentTo", {
                defaultValue: "Form sent to {{recipient}}",
                recipient:
                  recipient === "booster"
                    ? t("support:create.boosterLower", {
                        defaultValue: "booster",
                      })
                    : recipient === "customer"
                      ? t("support:create.customerFallback", {
                          defaultValue: "customer",
                        })
                      : recipient,
              }),
            );
            changed();
          }}
        />
      )}
    </>
  );
}
/** The guard reads the dialog's context, so it has to render inside the dialog. */
function DraftGuard({
  dirty,
  busy,
  unknown,
}: {
  dirty: boolean;
  busy: boolean;
  unknown: boolean;
}) {
  useFormGuard(dirty, busy, unknown);
  return null;
}
function FormEditor({
  base,
  preset,
  suspended,
  customer,
  close,
  done,
}: {
  base: string;
  preset: string;
  suspended: boolean;
  customer: string;
  close: () => void;
  done: (recipient: string) => void;
}) {
  const { t, formatNumber } = useI18n("support");
  const options = useResource(`${base}/forms/options`, formOptionsSchema);
  // Reloads and failed reloads keep these choices, so the form never leaves the screen.
  const [good, setGood] = useState<FormOptions | null>(null);
  if (options.data && options.data !== good) setGood(options.data);
  const [purpose, setPurpose] = useState("information"),
    [mode, setMode] = useState("request"),
    [recipient, setRecipient] = useState("customer"),
    [share, setShare] = useState(false),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [hours, setHours] = useState("72"),
    [fields, setFields] = useState<FormField[]>([blank("field_1")]),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [preview, setPreview] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [touched, setTouched] = useState(false),
    [presetPending, setPresetPending] = useState(!!preset);
  const key = useRef(crypto.randomUUID()),
    lock = useRef(false),
    expires = useRef("");
  const validation = useEditorValidation();
  const editorForm = useRef<HTMLFormElement>(null);
  const formID = useId();
  const [unknown, setUnknown] = useState(false);
  const submitted = useRef<unknown>(null);
  const selected = good?.purposes.find((p) => p.key === purpose);
  const bound = !!selected?.booster_bound;
  const max = selected?.max_hours ?? 720;
  const min = purpose === "buyer_access" ? 25 : 1;
  const previewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (preview) previewHeading.current?.focus();
  }, [preview]);
  function choosePurpose(p: string) {
    const next = good?.purposes.find((v) => v.key === p);
    setPurpose(p);
    setMode(next?.modes[0] ?? "request");
    setRecipient("customer");
    setShare(false);
    setHours(
      String(next?.default_hours ?? Math.min(72, next?.max_hours ?? 720)),
    );
    setTitle(
      p === "information"
        ? ""
        : p === "buyer_access"
          ? t("support:copy.yourAccountAccess", {
              defaultValue: "Your account access",
            })
          : p === "seller_access"
            ? t("support:copy.accountAccessRequest", {
                defaultValue: "Account access request",
              })
            : t("support:copy.shareYourGameSignIn", {
                defaultValue: "Share your game sign-in",
              }),
    );
    setDescription(
      p === gameAccess
        ? t(
            "support:copy.yourAssignedBoosterWillSeeYourAnswersAndUsesThemOnlyToWorkOnYourOrderNeverSendTheseDetailsAsANormalM",
            {
              defaultValue:
                "Your assigned booster will see your answers and uses them only to work on your order. Never send these details as a normal message.",
            },
          )
        : "",
    );
    setFields(
      p === "information"
        ? [blank("field_1")]
        : [
            {
              ...blank("field_1"),
              label: t("support:copy.loginAccountID", {
                defaultValue: "Login / account ID",
              }),
              secure: true,
            },
            {
              ...blank("field_2"),
              label: t("support:copy.passwordAccessDetails", {
                defaultValue: "Password / access details",
              }),
              secure: true,
            },
          ],
    );
    setAnswers({});
    setTouched(false);
  }
  function choose(choice: Choice) {
    // Asking and telling share one draft; other purposes start their own form.
    if (choice.purpose === purpose) setMode(choice.mode);
    else {
      choosePurpose(choice.purpose);
      setMode(choice.mode);
    }
  }
  if (presetPending && good) {
    setPresetPending(false);
    if (good.purposes.some((p) => p.key === preset)) choosePurpose(preset);
  }
  function update(i: number, patch: Partial<FormField>) {
    setTouched(true);
    setFields(fields.map((f, j) => (i === j ? { ...f, ...patch } : f)));
  }
  function validate() {
    const issues: FieldIssue[] = [];
    if (!title.trim() || title.length > 120)
      issues.push({
        path: "title",
        message: localizedText("support:copy.enterATitleUpTo120Characters", {
          defaultValue: "Enter a title (up to 120 characters).",
        }),
      });
    if (description.length > 500)
      issues.push({
        path: "description",
        message: localizedText(
          "support:copy.keepTheIntroductionWithin500Characters",
          {
            defaultValue: "Keep the introduction within 500 characters.",
          },
        ),
      });
    if (
      !Number.isInteger(Number(hours)) ||
      Number(hours) < min ||
      Number(hours) > max
    )
      issues.push({
        path: "hours",
        message: localizedText("support:create.chooseHours", {
          defaultValue: "Choose {{min}}–{{max}} hours.",
          min,
          max,
        }),
      });
    fields.forEach((f, i) => {
      if (!f.label.trim())
        issues.push({
          path: `fields.${String(i)}.label`,
          message: localizedText("support:copy.nameThisField", {
            defaultValue: "Name this field.",
          }),
        });
      if (
        f.kind === "select" &&
        ((f.options?.filter(Boolean).length ?? 0) < 2 ||
          (f.options?.length ?? 0) > 20 ||
          new Set(f.options).size !== f.options?.length)
      )
        issues.push({
          path: `fields.${String(i)}.options`,
          message: localizedText(
            "support:copy.enter220DifferentChoicesOnePerLine",
            {
              defaultValue: "Enter 2–20 different choices, one per line.",
            },
          ),
        });
    });
    if (purpose !== "information" && !fields.some((f) => f.secure))
      issues.push({
        path: "fields.0.label",
        message: localizedText("support:copy.accessFormsNeedAProtectedField", {
          defaultValue: "Access forms need a protected field.",
        }),
      });
    if (mode === "share") issues.push(...answerIssues(fields, answers));
    const valid = validation.check(issues);
    // Opens "More options" first when the wrong field is inside it.
    if (!valid)
      requestAnimationFrame(() => {
        focusValidationTarget(
          editorForm.current?.querySelector<HTMLElement>(
            `[name="${CSS.escape(issues[0]?.path ?? "")}"]`,
          ) ?? null,
        );
      });
    return valid;
  }
  async function send() {
    if (lock.current || !validate()) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    expires.current ||= new Date(
      Date.now() + Number(hours) * 3600000,
    ).toISOString();
    try {
      submitted.current ??= {
        request_key: key.current,
        mode,
        purpose,
        recipient,
        share_with_booster: share,
        title,
        description,
        fields,
        answers: mode === "share" ? answers : undefined,
        expires_at: expires.current,
      };
      await post(`${base}/forms`, submitted.current, chatFormSchema);
      setAnswers({});
      done(recipient === "booster" ? "booster" : customer);
    } catch (cause) {
      setError(cause);
      const ambiguous = uncertain(cause);
      setUnknown(ambiguous);
      if (!ambiguous) {
        submitted.current = null;
        expires.current = "";
        key.current = crypto.randomUUID();
      }
      if (cause instanceof APIError && cause.issues.length && !ambiguous) {
        setPreview(false);
        validation.check(
          cause.issues.map((issue) => ({
            ...issue,
            path: issue.path === "expires_at" ? "hours" : issue.path,
          })),
        );
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const connectionLost =
    unknown && (!(error instanceof APIError) || !error.status);
  const ready = !!good?.open;
  return (
    <FormDialog
      title={t("create.sendAForm2", { defaultValue: "Send a form" })}
      close={close}
      suspended={suspended}
      focusTitle
      header={
        <ol
          className="form-steps"
          aria-label={t("create.steps", { defaultValue: "Steps" })}
        >
          <li aria-current={preview ? undefined : "step"}>
            {t("create.1Write", { defaultValue: "1. Write" })}
          </li>
          <li aria-current={preview ? "step" : undefined}>
            {t("create.2CheckAndSend", { defaultValue: "2. Check and send" })}
          </li>
        </ol>
      }
      // No footer until the form can be sent (loading, failed, closed).
      footer={
        ready
          ? (cancel: () => void) => (
              <FieldValidation value={validation.validation}>
                {connectionLost ? (
                  <p role="alert">
                    {t("create.connectionLostYourDraftIsSafeSend", {
                      defaultValue:
                        "Connection lost. Your draft is safe. Send it again to check; this won’t create a second copy.",
                    })}
                  </p>
                ) : (
                  <>
                    <ErrorNotice error={error} />
                    {unknown && (
                      <p>
                        {t("create.yourDraftIsSafeSendItAgain", {
                          defaultValue:
                            "Your draft is safe. Send it again to check; this won’t create a second copy.",
                        })}
                      </p>
                    )}
                  </>
                )}
                {!!options.error && (
                  <p className="form-quiet-retry">
                    {t("support:create.refreshFailed", {
                      defaultValue:
                        "Couldn’t refresh the form choices. Your draft is safe.",
                    })}{" "}
                    <button
                      type="button"
                      className="chat-text-button"
                      onClick={options.reload}
                    >
                      {t("create.tryAgain", { defaultValue: "Try again" })}
                    </button>
                  </p>
                )}
                <div className="form-actions form-actions-end">
                  {preview ? (
                    <>
                      <button
                        className="button"
                        type="submit"
                        form={formID}
                        disabled={busy}
                      >
                        {busy
                          ? t("support:copy.sending", {
                              defaultValue: "Sending…",
                            })
                          : unknown
                            ? t("support:copy.retrySameForm", {
                                defaultValue: "Retry same form",
                              })
                            : t("support:copy.sendForm", {
                                defaultValue: "Send form",
                              })}
                      </button>
                      <button
                        className="chat-text-button"
                        type="button"
                        disabled={unknown || busy}
                        onClick={() => {
                          setPreview(false);
                          requestAnimationFrame(() =>
                            editorForm.current
                              ?.querySelector<HTMLElement>('[name="title"]')
                              ?.focus(),
                          );
                          key.current = crypto.randomUUID();
                          expires.current = "";
                        }}
                      >
                        {t("create.editForm", { defaultValue: "Edit form" })}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn"
                        data-variant="secondary"
                        type="button"
                        onClick={cancel}
                      >
                        {t("inbox.cancel", { defaultValue: "Cancel" })}
                      </button>
                      <button className="button" type="submit" form={formID}>
                        {t("create.checkAndSend", {
                          defaultValue: "Check and send",
                        })}
                      </button>
                    </>
                  )}
                </div>
              </FieldValidation>
            )
          : undefined
      }
    >
      <DraftGuard
        dirty={touched || Object.keys(answers).length > 0}
        busy={busy}
        unknown={unknown}
      />
      <FieldValidation value={validation.validation}>
        {!good ? (
          options.error ? (
            <>
              <ErrorNotice error={options.error} />
              <button
                type="button"
                className="chat-text-button"
                onClick={options.reload}
              >
                {t("create.retryFormOptions", {
                  defaultValue: "Retry form options",
                })}
              </button>
            </>
          ) : (
            <p role="status">
              {t("create.checkingAvailableForms", {
                defaultValue: "Checking available forms…",
              })}
            </p>
          )
        ) : !good.open ? (
          <p>
            {t("create.reopenTheConversationBeforeSendingAForm", {
              defaultValue: "Reopen the conversation before sending a form.",
            })}
          </p>
        ) : (
          <form
            ref={editorForm}
            id={formID}
            noValidate
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              // The dialog is portalled, but React still bubbles its submit to
              // an enclosing composer form, which would send the draft.
              e.stopPropagation();
              if (!validate()) return;
              if (preview) void send();
              else setPreview(true);
            }}
          >
            <fieldset disabled={busy}>
              {preview ? (
                <>
                  <h3 ref={previewHeading} tabIndex={-1}>
                    {t("create.whatTheyLlSee", {
                      defaultValue: "What they’ll see",
                    })}
                  </h3>
                  <p>
                    <strong>{title}</strong>
                  </p>
                  {description && <p>{description}</p>}
                  <dl className="form-facts">
                    <div>
                      <dt>{t("create.goesTo", { defaultValue: "Goes to" })}</dt>
                      <dd>
                        {recipient === "booster"
                          ? t("support:copy.assignedBooster", {
                              defaultValue: "Assigned booster",
                            })
                          : customer === "seller"
                            ? t("support:copy.seller", {
                                defaultValue: "Seller",
                              })
                            : t("support:copy.customer", {
                                defaultValue: "Customer",
                              })}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("create.whoElseSeesIt", {
                          defaultValue: "Who else sees it",
                        })}
                      </dt>
                      <dd>
                        {bound || share
                          ? t("support:copy.assignedBoosterAndPLAYORAStaff", {
                              defaultValue:
                                "Assigned booster and PLAYORA staff",
                            })
                          : t("support:copy.pLAYORAStaff", {
                              defaultValue: "PLAYORA staff",
                            })}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("create.expiresAfter", {
                          defaultValue: "Expires after",
                        })}
                      </dt>
                      <dd>
                        {t("support:create.hours", {
                          defaultValue: "{{hours}} hours",
                          hours: formatNumber(Number(hours)),
                        })}
                      </dd>
                    </div>
                  </dl>
                  {fields.map((f) => (
                    <div className="form-preview-field" key={f.key}>
                      <strong>{f.label}</strong>
                      <span>
                        {mode === "share"
                          ? answers[f.key]
                            ? f.secure
                              ? t("support:copy.protectedValueEntered", {
                                  defaultValue: "Protected value entered",
                                })
                              : answers[f.key]
                            : t("support:copy.notProvided", {
                                defaultValue: "Not provided",
                              })
                          : f.required
                            ? t("support:create.requiredField", {
                                defaultValue: "{{field}}, required",
                                field: f.secure
                                  ? t("support:copy.protectedField", {
                                      defaultValue: "Protected field",
                                    })
                                  : f.kind === "select"
                                    ? t("support:copy.chooseAnOption", {
                                        defaultValue: "Choose an option",
                                      })
                                    : t("support:copy.ordinaryText", {
                                        defaultValue: "Ordinary text",
                                      }),
                              })
                            : t("support:create.optionalField", {
                                defaultValue: "{{field}}, optional",
                                field: f.secure
                                  ? t("support:copy.protectedField", {
                                      defaultValue: "Protected field",
                                    })
                                  : f.kind === "select"
                                    ? t("support:copy.chooseAnOption", {
                                        defaultValue: "Choose an option",
                                      })
                                    : t("support:copy.ordinaryText", {
                                        defaultValue: "Ordinary text",
                                      }),
                              })}
                      </span>
                    </div>
                  ))}
                  <p>
                    {mode === "request"
                      ? t(
                          "support:copy.theRecipientCompletesThisFormInTheConversation",
                          {
                            defaultValue:
                              "The recipient completes this form in the conversation.",
                          },
                        )
                      : purpose === "buyer_access"
                        ? t(
                            "support:copy.buyerAccessBecomesAvailableAfterDeliveryIsConfirmed",
                            {
                              defaultValue:
                                "Buyer access becomes available after delivery is confirmed.",
                            },
                          )
                        : t(
                            "support:copy.theRecipientCanViewTheseDetailsInThisConversation",
                            {
                              defaultValue:
                                "The recipient can view these details in this conversation.",
                            },
                          )}
                  </p>
                </>
              ) : (
                <>
                  <fieldset className="form-choices">
                    <legend>
                      {t("create.whatDoYouNeed", {
                        defaultValue: "What do you need?",
                      })}
                    </legend>
                    {choicesFor(good, t).map((choice) => (
                      <label
                        key={choice.key}
                        className={
                          "form-choice" + (choice.blocked ? " blocked" : "")
                        }
                      >
                        <input
                          type="radio"
                          name="form_choice"
                          disabled={choice.blocked}
                          checked={
                            !choice.blocked &&
                            choice.purpose === purpose &&
                            choice.mode === mode
                          }
                          onChange={() => {
                            choose(choice);
                          }}
                        />
                        <strong>{choice.label}</strong>
                        <small>{choice.hint}</small>
                      </label>
                    ))}
                  </fieldset>
                  {good.booster && purpose === "information" && (
                    <Select
                      name="recipient"
                      label={t("create.recipient", {
                        defaultValue: "Recipient",
                      })}
                      value={recipient}
                      options={[
                        [
                          "customer",
                          t("support:copy.customer", {
                            defaultValue: "Customer",
                          }),
                        ],
                        [
                          "booster",
                          t("support:copy.assignedBooster", {
                            defaultValue: "Assigned booster",
                          }),
                        ],
                      ]}
                      change={(value) => {
                        setTouched(true);
                        setRecipient(value);
                      }}
                    />
                  )}
                  {good.booster &&
                    !bound &&
                    recipient === "customer" &&
                    purpose !== "buyer_access" &&
                    purpose !== "seller_access" && (
                      <Check
                        label={t(
                          "create.alsoAllowTheCurrentlyAssignedBoosterTo",
                          {
                            defaultValue:
                              "Also allow the currently assigned booster to view answers",
                          },
                        )}
                        value={share}
                        change={(value) => {
                          setTouched(true);
                          setShare(value);
                        }}
                      />
                    )}
                  <Text
                    label={t("create.title", { defaultValue: "Title" })}
                    name="title"
                    value={title}
                    change={(value) => {
                      setTouched(true);
                      setTitle(value);
                    }}
                  />
                  <Text
                    label={t("create.shortIntroductionOptional", {
                      defaultValue: "Short introduction (optional)",
                    })}
                    name="description"
                    multiline
                    value={description}
                    change={(value) => {
                      setTouched(true);
                      setDescription(value);
                    }}
                  />
                  <h3>{t("create.fields", { defaultValue: "Fields" })}</h3>
                  <p className="quiet">
                    {t("create.markPasswordsAndOtherCredentialsAsProtected", {
                      defaultValue:
                        "Mark passwords and other credentials as protected. Never put credentials in labels or choices.",
                    })}
                  </p>
                  {fields.map((f, i) => (
                    <section className="form-field-editor" key={f.key}>
                      <div className="form-field-heading">
                        <strong>
                          {t("support:create.fieldNumber", {
                            defaultValue: "Field {{number}}",
                            number: formatNumber(i + 1),
                          })}
                        </strong>
                        {fields.length > 1 && (
                          <button
                            type="button"
                            className="chat-text-button"
                            onClick={() => {
                              setTouched(true);
                              setFields(fields.filter((_, j) => i !== j));
                              setAnswers((v) =>
                                Object.fromEntries(
                                  Object.entries(v).filter(
                                    ([name]) => name !== f.key,
                                  ),
                                ),
                              );
                            }}
                          >
                            {t("support:create.removeFieldNumber", {
                              defaultValue: "Remove field {{number}}",
                              number: formatNumber(i + 1),
                            })}
                          </button>
                        )}
                      </div>
                      <Text
                        label={t("create.fieldLabel", {
                          defaultValue: "Field label",
                        })}
                        name={`fields.${String(i)}.label`}
                        value={f.label}
                        change={(label) => {
                          update(i, { label });
                        }}
                      />
                      <Select
                        name={`fields.${String(i)}.kind`}
                        label={t("create.input", { defaultValue: "Input" })}
                        value={f.kind}
                        options={[
                          [
                            "text",
                            t("support:copy.shortText", {
                              defaultValue: "Short text",
                            }),
                          ],
                          [
                            "multiline",
                            t("support:copy.longText", {
                              defaultValue: "Long text",
                            }),
                          ],
                          [
                            "select",
                            t("support:copy.choice", {
                              defaultValue: "Choice",
                            }),
                          ],
                        ]}
                        change={(kind) => {
                          update(i, {
                            kind: kind as FormField["kind"],
                            options: kind === "select" ? ["", ""] : undefined,
                          });
                        }}
                      />
                      {f.kind === "select" && (
                        <Text
                          label={t("create.choicesOnePerLine", {
                            defaultValue: "Choices (one per line)",
                          })}
                          name={`fields.${String(i)}.options`}
                          multiline
                          value={f.options?.join("\n") ?? ""}
                          change={(value) => {
                            update(i, { options: value.split("\n") });
                          }}
                        />
                      )}
                      <div className="form-actions">
                        <Check
                          label={t("create.requiredLabel", {
                            defaultValue: "Required",
                          })}
                          value={f.required}
                          change={(required) => {
                            update(i, { required });
                          }}
                        />
                        <Check
                          label={t("create.protectedSensitive", {
                            defaultValue: "Protected / sensitive",
                          })}
                          value={f.secure}
                          change={(secure) => {
                            update(i, { secure });
                          }}
                        />
                      </div>
                      {mode === "share" && (
                        <AnswerInput
                          field={f}
                          error={
                            validation.issues.find(
                              (issue) => issue.path === `answers.${f.key}`,
                            )?.message
                          }
                          value={answers[f.key] ?? ""}
                          change={(value) => {
                            setAnswers({ ...answers, [f.key]: value });
                          }}
                        />
                      )}
                    </section>
                  ))}
                  <div className="form-add-field">
                    <button
                      type="button"
                      className="chat-text-button"
                      disabled={fields.length >= 12}
                      onClick={() => {
                        setTouched(true);
                        setFields([...fields, blank(nextKey("field", fields))]);
                      }}
                    >
                      <Icon name="plus" size="sm" />
                      {t("create.addField", { defaultValue: "Add field" })}
                    </button>
                  </div>
                  <Disclosure
                    className="form-more"
                    summary={t("support:copy.moreOptions", {
                      defaultValue: "More options",
                    })}
                  >
                    <Text
                      label={t("create.expiresAfterHours", {
                        defaultValue: "Expires after (hours)",
                      })}
                      name="hours"
                      type="number"
                      value={hours}
                      change={(value) => {
                        setTouched(true);
                        setHours(value);
                      }}
                      help={t("support:create.hoursHelp", {
                        defaultValue:
                          "{{min}}–{{max}} hours; protected answers expire with the form.",
                        min: formatNumber(min),
                        max: formatNumber(max),
                      })}
                    />
                  </Disclosure>
                </>
              )}
            </fieldset>
          </form>
        )}
      </FieldValidation>
    </FormDialog>
  );
}

function unavailableMessage(value: string, t: Translator): string {
  switch (value) {
    case "Paused by an open service case.":
      return t("support:unavailable.reason0", {
        defaultValue: "Paused by an open service case.",
      });
    case "This order isn't active, so it can't take a sign-in form.":
      return t("support:unavailable.reason1", {
        defaultValue:
          "This order isn't active, so it can't take a sign-in form.",
      });
    case "No booster is assigned yet.":
      return t("support:unavailable.reason2", {
        defaultValue: "No booster is assigned yet.",
      });
    case "This is a play-together order, so the booster doesn't need game sign-in.":
      return t("support:unavailable.reason3", {
        defaultValue:
          "This is a play-together order, so the booster doesn't need game sign-in.",
      });
    case "Send sign-in forms from this order's shared chat.":
      return t("support:unavailable.reason4", {
        defaultValue: "Send sign-in forms from this order's shared chat.",
      });
    case "The booster's access to this chat is paused.":
      return t("support:unavailable.reason5", {
        defaultValue: "The booster's access to this chat is paused.",
      });
    case "That booster is no longer eligible; choose another.":
      return t("support:unavailable.reason6", {
        defaultValue: "That booster is no longer eligible; choose another.",
      });
    case "This order's service doesn't allow game sign-in.":
      return t("support:unavailable.reason7", {
        defaultValue: "This order's service doesn't allow game sign-in.",
      });
    default:
      return value;
  }
}
