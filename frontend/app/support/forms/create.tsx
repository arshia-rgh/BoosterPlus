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
const wording: Record<string, { label: string; hint: string }> = {
  game_access: {
    label: "Game sign-in (private)",
    hint: "The customer shares their sign-in in a protected form. The assigned booster sees it.",
  },
  "information:request": {
    label: "Ask a question",
    hint: "They answer here in the chat.",
  },
  "information:share": {
    label: "Send details",
    hint: "You fill it in and they read it here.",
  },
  seller_access: {
    label: "Seller account access",
    hint: "The seller shares account access in a protected form.",
  },
  buyer_access: {
    label: "Buyer account delivery",
    hint: "You send the buyer their account access.",
  },
};
/** Everything a staff member might expect, including what this chat can't offer and why. */
function choicesFor(options: FormOptions): Choice[] {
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
    label: wording[item.key]?.label ?? "This form",
    hint: item.message,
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
        className="chat-text-button"
        onClick={() => {
          setPreset("");
          setSent("");
          setOpen(true);
        }}
      >
        ＋ Send a form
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
            setSent(`Form sent to ${recipient}`);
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
          ? "Your account access"
          : p === "seller_access"
            ? "Account access request"
            : "Share your game sign-in",
    );
    setDescription(
      p === gameAccess
        ? "Your assigned booster will see your answers and uses them only to work on your order. Never send these details as a normal message."
        : "",
    );
    setFields(
      p === "information"
        ? [blank("field_1")]
        : [
            { ...blank("field_1"), label: "Login / account ID", secure: true },
            {
              ...blank("field_2"),
              label: "Password / access details",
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
        message: "Enter a title (up to 120 characters).",
      });
    if (description.length > 500)
      issues.push({
        path: "description",
        message: "Keep the introduction within 500 characters.",
      });
    if (
      !Number.isInteger(Number(hours)) ||
      Number(hours) < min ||
      Number(hours) > max
    )
      issues.push({
        path: "hours",
        message: `Choose ${String(min)}–${String(max)} hours.`,
      });
    fields.forEach((f, i) => {
      if (!f.label.trim())
        issues.push({
          path: `fields.${String(i)}.label`,
          message: "Name this field.",
        });
      if (
        f.kind === "select" &&
        ((f.options?.filter(Boolean).length ?? 0) < 2 ||
          (f.options?.length ?? 0) > 20 ||
          new Set(f.options).size !== f.options?.length)
      )
        issues.push({
          path: `fields.${String(i)}.options`,
          message: "Enter 2–20 different choices, one per line.",
        });
    });
    if (purpose !== "information" && !fields.some((f) => f.secure))
      issues.push({
        path: "fields.0.label",
        message: "Access forms need a protected field.",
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
      title="Send a form"
      close={close}
      suspended={suspended}
      focusTitle
      header={
        <ol className="form-steps" aria-label="Steps">
          <li aria-current={preview ? undefined : "step"}>1. Write</li>
          <li aria-current={preview ? "step" : undefined}>2. Check and send</li>
        </ol>
      }
      footer={
        ready ? (
          <FieldValidation value={validation.validation}>
            {connectionLost ? (
              <p role="alert">
                Connection lost. Your draft is safe. Send it again to check;
                this won’t create a second copy.
              </p>
            ) : (
              <>
                <ErrorNotice error={error} />
                {unknown && (
                  <p>
                    Your draft is safe. Send it again to check; this won’t
                    create a second copy.
                  </p>
                )}
              </>
            )}
            {!!options.error && (
              <p className="form-quiet-retry">
                Couldn’t refresh the form choices. Your draft is safe.{" "}
                <button
                  type="button"
                  className="chat-text-button"
                  onClick={options.reload}
                >
                  Try again
                </button>
              </p>
            )}
            <div className="form-actions">
              {preview ? (
                <>
                  <button
                    className="button"
                    type="submit"
                    form={formID}
                    disabled={busy}
                  >
                    {busy
                      ? "Sending…"
                      : unknown
                        ? "Retry same form"
                        : "Send form"}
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
                    Edit form
                  </button>
                </>
              ) : (
                <button className="button" type="submit" form={formID}>
                  Check and send
                </button>
              )}
            </div>
          </FieldValidation>
        ) : undefined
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
                Retry form options
              </button>
            </>
          ) : (
            <p role="status">Checking available forms…</p>
          )
        ) : !good.open ? (
          <p>Reopen the conversation before sending a form.</p>
        ) : (
          <form
            ref={editorForm}
            id={formID}
            noValidate
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              if (!validate()) return;
              if (preview) void send();
              else setPreview(true);
            }}
          >
            <fieldset disabled={busy}>
              {preview ? (
                <>
                  <h3 ref={previewHeading} tabIndex={-1}>
                    What they’ll see
                  </h3>
                  <p>
                    <strong>{title}</strong>
                  </p>
                  {description && <p>{description}</p>}
                  <dl className="form-facts">
                    <div>
                      <dt>Goes to</dt>
                      <dd>
                        {recipient === "booster"
                          ? "Assigned booster"
                          : customer === "seller"
                            ? "Seller"
                            : "Customer"}
                      </dd>
                    </div>
                    <div>
                      <dt>Who else sees it</dt>
                      <dd>
                        {bound || share
                          ? "Assigned booster and PLAYORA staff"
                          : "PLAYORA staff"}
                      </dd>
                    </div>
                    <div>
                      <dt>Expires after</dt>
                      <dd>{hours} hours</dd>
                    </div>
                  </dl>
                  {fields.map((f) => (
                    <div className="form-preview-field" key={f.key}>
                      <strong>{f.label}</strong>
                      <span>
                        {mode === "share"
                          ? answers[f.key]
                            ? f.secure
                              ? "Protected value entered"
                              : answers[f.key]
                            : "Not provided"
                          : `${f.secure ? "Protected field" : f.kind === "select" ? "Choose an option" : "Ordinary text"}, ${f.required ? "required" : "optional"}`}
                      </span>
                    </div>
                  ))}
                  <p>
                    {mode === "request"
                      ? "The recipient completes this form in the conversation."
                      : purpose === "buyer_access"
                        ? "Buyer access becomes available after delivery is confirmed."
                        : "The recipient can view these details in this conversation."}
                  </p>
                </>
              ) : (
                <>
                  <fieldset className="form-choices">
                    <legend>What do you need?</legend>
                    {choicesFor(good).map((choice) => (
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
                      label="Recipient"
                      value={recipient}
                      options={[
                        ["customer", "Customer"],
                        ["booster", "Assigned booster"],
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
                        label="Also allow the currently assigned booster to view answers"
                        value={share}
                        change={(value) => {
                          setTouched(true);
                          setShare(value);
                        }}
                      />
                    )}
                  <Text
                    label="Title"
                    name="title"
                    value={title}
                    change={(value) => {
                      setTouched(true);
                      setTitle(value);
                    }}
                  />
                  <Text
                    label="Short introduction (optional)"
                    name="description"
                    multiline
                    value={description}
                    change={(value) => {
                      setTouched(true);
                      setDescription(value);
                    }}
                  />
                  <h3>Fields</h3>
                  <p className="quiet">
                    Mark passwords and other credentials as protected. Never put
                    credentials in labels or choices.
                  </p>
                  {fields.map((f, i) => (
                    <section className="form-field-editor" key={f.key}>
                      <div className="form-field-heading">
                        <strong>Field {i + 1}</strong>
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
                            Remove field {i + 1}
                          </button>
                        )}
                      </div>
                      <Text
                        label="Field label"
                        name={`fields.${String(i)}.label`}
                        value={f.label}
                        change={(label) => {
                          update(i, { label });
                        }}
                      />
                      <Select
                        name={`fields.${String(i)}.kind`}
                        label="Input"
                        value={f.kind}
                        options={[
                          ["text", "Short text"],
                          ["multiline", "Long text"],
                          ["select", "Choice"],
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
                          label="Choices (one per line)"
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
                          label="Required"
                          value={f.required}
                          change={(required) => {
                            update(i, { required });
                          }}
                        />
                        <Check
                          label="Protected / sensitive"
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
                      ＋ Add field
                    </button>
                  </div>
                  <Disclosure className="form-more" summary="More options">
                    <Text
                      label="Expires after (hours)"
                      name="hours"
                      type="number"
                      value={hours}
                      change={(value) => {
                        setTouched(true);
                        setHours(value);
                      }}
                      help={`${String(min)}–${String(max)} hours; protected answers expire with the form.`}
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
