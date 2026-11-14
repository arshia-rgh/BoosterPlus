import { focusValidationTarget } from "../../ui/form-validation";
import { useEffect, useRef, useState } from "react";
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

/** The API says who may see a form only through `audience`. */
const boosterSees = (row: ChatForm) => /booster/i.test(row.audience);
const addressedToBooster = (row: ChatForm) => /booster/i.test(row.recipient);
function addressedToViewer(row: ChatForm, viewer: ChatViewer) {
  return viewer === "booster"
    ? addressedToBooster(row)
    : viewer === "customer" && !addressedToBooster(row);
}
/** Who it is for and who sees it, in the words of whoever is reading. */
function audienceWording(row: ChatForm, viewer: ChatViewer) {
  const mine = addressedToViewer(row, viewer);
  const recipient = `the ${row.recipient.replace(/^Assigned /, "assigned ").toLowerCase()}`;
  if (viewer === "customer") {
    if (!mine)
      return {
        card: "For your booster.",
        dialog: "your booster and PLAYORA support",
      };
    const also = boosterSees(row)
      ? "Your booster and PLAYORA support"
      : "PLAYORA support";
    return {
      card:
        row.mode === "share"
          ? "For you."
          : `For you. ${also} can see your answers.`,
      dialog: boosterSees(row)
        ? "you, your booster and PLAYORA support"
        : "you and PLAYORA support",
    };
  }
  if (viewer === "booster") {
    if (mine)
      return {
        card:
          row.mode === "share"
            ? "For you."
            : "For you. PLAYORA support can see your answers.",
        dialog: "you and PLAYORA support",
      };
    return boosterSees(row)
      ? {
          card: `For ${recipient}. You and PLAYORA support can see the answers.`,
          dialog: `${recipient}, you and PLAYORA support`,
        }
      : {
          card: `For ${recipient}.`,
          dialog: `${recipient} and PLAYORA support`,
        };
  }
  return boosterSees(row)
    ? {
        card: `For ${recipient}. The assigned booster and PLAYORA support can see the answers.`,
        dialog: `${recipient}, the assigned booster and PLAYORA support`,
      }
    : {
        card: `For ${recipient}. PLAYORA support can see the answers.`,
        dialog: `${recipient} and PLAYORA support`,
      };
}
function stateWording(row: ChatForm, viewer: ChatViewer) {
  const mine = addressedToViewer(row, viewer);
  if (row.state === "open")
    return row.mode === "share"
      ? "Details sent"
      : mine
        ? "Waiting for your answer"
        : `Waiting for the ${row.recipient.replace(/^Assigned /, "").toLowerCase()}`;
  if (row.state === "answered")
    return mine ? "Answer sent" : "Response received";
  return row.state === "cancelled" ? "Form cancelled" : "Form expired";
}
const shortDate = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function ChatFormCard({
  base,
  id,
  revision,
  changed,
  viewer = "customer",
}: {
  base: string;
  id: string;
  revision: number;
  changed: () => void;
  viewer?: ChatViewer;
}) {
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
            <strong>{row.title}</strong>
            <span className="form-state">{stateWording(row, viewer)}</span>
          </div>
          <p>{audienceWording(row, viewer).card}</p>
          <button
            className="button compact secondary"
            onClick={() => {
              setOpen(true);
            }}
          >
            {row.can_respond ? "Complete form" : "View form"}
          </button>
          {open && (
            <FormDialog
              title={row.title}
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
                ? "This form is not available to your account."
                : "We couldn’t load this form. Try again."
              : "Loading form…"}
          </span>
          {!!resource.error && (
            <button className="chat-text-button" onClick={reload}>
              Check access again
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
  const path = `${base}/forms/${row.id}`;
  const [answers, setAnswers] = useState<Record<string, string>>({}),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [confirmCancel, setConfirmCancel] = useState(false);
  const key = useRef(crypto.randomUUID()),
    lock = useRef(false),
    form = useRef<HTMLFormElement>(null);
  const reveal = useProtectedReveal(
    path + "/reveal?revision=" + String(row.version) + "&state=" + row.state,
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
  const [localIssues, setLocalIssues] = useState<
    { path: string; message: string }[]
  >([]);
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
          ? "Form cancelled. Protected answers have been removed."
          : "Response sent. Continue the conversation below.",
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
        Who can see this: {audienceWording(row, viewer).dialog}.
      </p>
      <p ref={outcome} tabIndex={-1} role="status">
        {notice || `${stateWording(row, viewer)}.`}
      </p>
      {unknown && (
        <p role="alert">
          We couldn’t confirm this was sent. Retry to check without sending it
          twice.
          <button
            type="button"
            className="chat-text-button"
            disabled={busy}
            onClick={() => void submit(cancelAction.current)}
          >
            Retry same action
          </button>
        </p>
      )}
      {row.description && <p>{row.description}</p>}
      <p className="quiet">
        {row.can_respond ? "Answer by" : "Available until"}{" "}
        {shortDate(row.expires_at)}.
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
          <fieldset disabled={busy}>
            <legend className="sr-only">Your response</legend>
            {row.fields.map((field) => (
              <AnswerInput
                key={field.key}
                field={field}
                disabled={unknown}
                value={answers[field.key] ?? ""}
                error={
                  issues.find((i) => i.path === `answers.${field.key}`)?.message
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
            <button className="button" type="submit">
              {busy
                ? "Sending…"
                : unknown
                  ? "Retry same response"
                  : "Send response"}
            </button>
          </fieldset>
        </form>
      ) : (
        <>
          {reveal.value && row.can_reveal && (
            <h3 ref={resultRef} tabIndex={-1}>
              Protected details · hide after use
            </h3>
          )}
          <dl className="chat-form-answers">
            {row.fields.map((field) => (
              <div key={field.key}>
                <dt>
                  {field.label}
                  {field.secure && (
                    <span className="form-secure-badge">Protected</span>
                  )}
                </dt>
                <dd>
                  {field.secure
                    ? (secure[field.key] ?? "Hidden")
                    : (row.answers[field.key] ?? "Not provided")}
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
                        Hide details now
                      </button>
                    </>
                  ) : (
                    <div ref={triggerRef}>
                      <Action
                        disabled={reveal.busy}
                        onClick={() => void reveal.reveal()}
                      >
                        {reveal.busy
                          ? "Verifying…"
                          : "Reveal protected details"}
                      </Action>
                    </div>
                  )}
                  <p className="quiet">
                    Details hide after 30 seconds or when you leave this window.
                  </p>
                </>
              ) : (
                <p>
                  {row.purpose === "buyer_access"
                    ? "Account access is unavailable while payment, delivery or case checks are unresolved."
                    : "Protected details are unavailable until delivery and access requirements are met."}{" "}
                  Ask support in this conversation.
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
                Cancel this form and remove its protected answers?
              </p>
              <div className="form-actions">
                <Action disabled={busy} onClick={() => void submit(true)}>
                  Cancel form
                </Action>
                <button
                  className="chat-text-button"
                  onClick={() => {
                    setConfirmCancel(false);
                  }}
                >
                  Keep form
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
              Cancel this form
            </button>
          )}
        </div>
      )}
    </>
  );
}
