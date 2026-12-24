import { localizedText } from "../i18n/message";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { uncertain } from "./chat-state";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "../portal-router";
import { z } from "../validation";
import {
  notSentAsAnother,
  APIError,
  errorMessage,
  post,
} from "../identity/api";
import { Action, ErrorNotice, Issues, Text } from "../catalog/controls";
import {
  conversationSchema,
  messageSchema,
  orderConversationRequest,
} from "./model";
import { releaseSchema } from "../catalog/model";
import { useResource } from "../orders/resource";
import { Button } from "../ui/primitives";
import { Note } from "../ui/note";
type OrderSupportProps = { id: string; name: string; admin?: boolean };

export function OrderSupport(props: OrderSupportProps) {
  return (
    <OrderSupportButton
      key={`${props.admin ? "admin" : "customer"}:${props.id}`}
      {...props}
    />
  );
}

function OrderSupportButton({ id, name, admin = false }: OrderSupportProps) {
  const { t } = useI18n("support");
  const location = useLocation();
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const navigate = useNavigate(),
    request = useRef<ReturnType<typeof orderConversationRequest> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  useEffect(
    () => () => {
      request.current = null;
    },
    [],
  );
  async function open() {
    const body = (request.current ??= orderConversationRequest(id, name, t));
    setBusy(true);
    setError(null);
    try {
      const thread = await post(
        (admin ? "/admin" : "") + "/conversations",
        body,
        conversationSchema,
      );
      if (request.current !== body) return;
      await navigate((admin ? "/admin" : "") + "/support/" + thread.id, {
        state: source.success ? source.data : null,
      });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Action
        variant="primary"
        onClick={() => void open()}
        busy={busy}
        busyLabel={t("support:copy.opening", { defaultValue: "Opening…" })}
      >
        {t("support:copy.openOrderConversation", {
          defaultValue: "Open order conversation",
        })}
      </Action>
      <ErrorNotice error={error} />
    </div>
  );
}
export const accountRequestSlug = /^[a-z][a-z0-9-]{0,79}$/;
export function accountRequestSubject(
  game: string,
  t: Translator = createTranslator("en"),
) {
  return t("support:new.accountRequestSubject", {
    defaultValue: "Account request — {{game}}",
    game: game,
  });
}
export default function NewSupport({
  cancel,
  opened,
  pending,
}: {
  cancel?: () => void;
  /** Told once the conversation exists, so closing the dialog can open it. */
  opened?: (id: string) => void;
  /** Told while a start request is in flight, so the dialog stays open. */
  pending?: (busy: boolean) => void;
}) {
  const { t } = useI18n("support");
  const [params] = useSearchParams();
  const listing = params.get("listing") ?? "";
  const request = params.get("account_request") ?? "";
  if (accountRequestSlug.test(request))
    return (
      <AccountRequestStart
        key={request}
        slug={request}
        cancel={cancel}
        opened={opened}
        pending={pending}
      />
    );
  return (
    <StartConversation
      initial={
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
          listing,
        )
          ? t("support:new.listingQuestion", {
              defaultValue: "Question about account {{listing}}",
              listing: listing,
            })
          : ""
      }
      slug=""
      cancel={cancel}
      opened={opened}
      pending={pending}
    />
  );
}
// The subject names the published game from its public release, never raw URL text.
function AccountRequestStart({
  slug,
  cancel,
  opened,
  pending,
}: {
  slug: string;
  cancel?: (() => void) | undefined;
  opened?: ((id: string) => void) | undefined;
  pending?: ((busy: boolean) => void) | undefined;
}) {
  const { t } = useI18n("support");
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}`,
    releaseSchema,
  );
  if (resource.loading)
    return (
      <p role="status">{t("new.loading", { defaultValue: "Loading…" })}</p>
    );
  if (resource.error || !resource.data)
    return (
      <StartConversation
        initial=""
        slug=""
        cancel={cancel}
        opened={opened}
        pending={pending}
      />
    );
  return (
    <StartConversation
      initial={accountRequestSubject(resource.data.configuration.name, t)}
      slug={slug}
      request
      cancel={cancel}
      opened={opened}
      pending={pending}
    />
  );
}
/**
 * Card #568: subject and first message in one dialog. Both requests carry
 * their own idempotency key, so a retry after an unconfirmed result opens the
 * same conversation and sends the message once.
 */
export function StartConversation({
  initial,
  slug,
  request = false,
  question = false,
  cancel,
  opened,
  pending,
}: {
  initial: string;
  slug: string;
  request?: boolean;
  /** A question about one thing: its subject is given and a text is needed. */
  question?: boolean;
  cancel?: (() => void) | undefined;
  opened?: ((id: string) => void) | undefined;
  pending?: ((busy: boolean) => void) | undefined;
}) {
  const { t, locale } = useI18n("support");
  const navigate = useNavigate(),
    [subject, setSubject] = useState(initial),
    [message, setMessage] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [messageKey, setMessageKey] = useState(() => crypto.randomUUID()),
    // Set once the conversation exists: the subject can no longer change.
    [created, setCreated] = useState(""),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [error, setError] = useState<unknown>(null),
    lock = useRef(false),
    form = useRef<HTMLFormElement>(null);
  // A request link lands directly on its prefilled subject, ready to edit.
  useEffect(() => {
    if (!request) return;
    const input = form.current?.querySelector<HTMLInputElement>(
      "input[name=subject]",
    );
    if (!input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, [request]);
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    !busy,
  );
  const validSubject =
    subject.trim().length > 0 &&
    Array.from(subject).length <= 160 &&
    !subject.includes("\0");
  const validMessage =
    message.length <= 4000 &&
    !message.includes("\0") &&
    (!question || message.trim().length > 0);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const invalid: FieldIssue[] = [];
    if (!validSubject)
      invalid.push({
        path: "subject",
        message: localizedText(
          "support:copy.enterAConversationSubjectOf1160Characters",
          {
            defaultValue: "Enter a subject of up to {{limit}} characters.",
            limit: 160,
          },
        ),
      });
    if (!validMessage)
      invalid.push({
        path: "message",
        message:
          question && !message.trim()
            ? localizedText("support:new.writeYourQuestion", {
                defaultValue: "Write your question.",
              })
            : localizedText("support:copy.writeAMessageOf14000Characters", {
                defaultValue: "Write a message of up to {{limit}} characters.",
                limit: 4000,
              }),
      });
    setIssues(invalid);
    if (invalid.length) return;
    lock.current = true;
    setBusy(true);
    pending?.(true);
    setError(null);
    try {
      let id = created;
      if (!id) {
        id = (
          await post(
            "/conversations",
            { request_key: key, kind: "presales", order_id: "", subject, slug },
            conversationSchema,
          )
        ).id;
        setCreated(id);
        opened?.(id);
        setUnknown(false);
      }
      if (message.trim())
        await post(
          `/conversations/${encodeURIComponent(id)}/messages`,
          {
            request_key: messageKey,
            purpose: "message",
            body: message,
            visibility: "public",
            attachments: [],
          },
          messageSchema,
        );
      await navigate("/support/" + id);
    } catch (cause) {
      setError(cause);
      // The message endpoint names the text "body"; the field here is "message".
      if (cause instanceof APIError)
        setIssues(
          cause.issues.map((issue) =>
            issue.path === "body" ? { ...issue, path: "message" } : issue,
          ),
        );
      // Only an earlier try can still be unknown then.
      if (!notSentAsAnother(cause)) setUnknown(uncertain(cause));
    } finally {
      lock.current = false;
      setBusy(false);
      pending?.(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <form
        ref={form}
        className="chat-start"
        onSubmit={(event) => void submit(event)}
      >
        {!question && (
          <fieldset disabled={busy || unknown || !!created}>
            <legend className="sr-only">
              {request
                ? t("support:copy.requestAnAccount", {
                    defaultValue: "Request an account",
                  })
                : t("support:copy.startAConversation", {
                    defaultValue: "Start a conversation",
                  })}
            </legend>
            <Text
              name="subject"
              dir="auto"
              label={t("new.conversationSubject", {
                defaultValue: "Conversation subject",
              })}
              placeholder={t("support:new.subjectPlaceholder", {
                defaultValue: "What do you need help with?",
              })}
              value={subject}
              change={(value) => {
                setSubject(value);
                setKey(crypto.randomUUID());
                setError(null);
              }}
            />
          </fieldset>
        )}
        <fieldset disabled={busy || unknown}>
          <legend className="sr-only">
            {t("support:new.firstMessage", { defaultValue: "First message" })}
          </legend>
          <Text
            name="message"
            multiline
            dir="auto"
            maxLength={4000}
            label={
              question
                ? t("support:new.yourQuestion", {
                    defaultValue: "Your question",
                  })
                : t("support:new.message", { defaultValue: "Message" })
            }
            placeholder={
              question
                ? t("support:new.questionPlaceholder", {
                    defaultValue: "What would you like to know?",
                  })
                : t("support:new.messagePlaceholder", {
                    defaultValue: "Tell us more",
                  })
            }
            value={message}
            change={(value) => {
              setMessage(value);
              setMessageKey(crypto.randomUUID());
              setError(null);
            }}
          />
        </fieldset>
        <p className="chat-start-note">
          {t("support:composer.noPasswords", {
            defaultValue: "Never send passwords in messages.",
          })}
        </p>
        {question && (unknown || !!error) && (
          <Note tone="danger">
            {unknown
              ? t("support:new.questionNotConfirmed", {
                  defaultValue:
                    "We couldn’t confirm whether your question was sent. Check Messages before you send it again.",
                })
              : errorMessage(error, t, locale)}
          </Note>
        )}
        {unknown && !question && (
          <p role="status">
            {created
              ? t("support:new.messageNotConfirmed", {
                  defaultValue:
                    "Your conversation is open, but we couldn’t confirm your message was sent. Retry to check; it won’t be sent twice.",
                })
              : t("new.creationWasNotConfirmedKeepThisRequest", {
                  defaultValue:
                    "We couldn’t confirm the conversation was created. Retry without changing anything to open the same one.",
                })}
          </p>
        )}
        {!question && <ErrorNotice error={error} hideIssues />}
        <Issues issues={issues} />
        <div className="chat-start-actions">
          {(created || cancel) && (
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              onClick={
                created ? () => void navigate("/support/" + created) : cancel
              }
              disabled={busy}
            >
              {created
                ? t("support:new.openWithoutMessage", {
                    defaultValue: "Open conversation",
                  })
                : t("inbox.cancel", { defaultValue: "Cancel" })}
            </button>
          )}
          <Button
            className="btn"
            type="submit"
            busy={busy}
            busyLabel={
              question
                ? t("support:copy.sending", { defaultValue: "Sending…" })
                : t("support:copy.opening", { defaultValue: "Opening…" })
            }
          >
            {created
              ? t("support:new.retrySend", {
                  defaultValue: "Retry sending",
                })
              : unknown && !question
                ? t("support:copy.retrySameConversation", {
                    defaultValue: "Retry same conversation",
                  })
                : question
                  ? t("support:new.sendQuestion", {
                      defaultValue: "Send question",
                    })
                  : t("support:copy.startConversation", {
                      defaultValue: "Start conversation",
                    })}
          </Button>
        </div>
      </form>
    </FieldValidation>
  );
}
