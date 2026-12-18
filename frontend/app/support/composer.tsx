import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { useI18n } from "../i18n/provider";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { useRecordDraft } from "../ui/record-drafts";
import { post, APIError } from "../identity/api";
import { ErrorNotice, Select, Issues } from "../catalog/controls";
import { Icon } from "../ui/icon";
import { UploadImage } from "../media/attachment";
import { messageSchema } from "./model";
import { denied, uncertain, type Message } from "./chat-state";
import {
  FieldValidation,
  useFormValidation,
  fieldError,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";

export default function Composer({
  base,
  admin,
  audience: audienceProp,
  proofAllowed,
  proofVisibility = "public",
  unavailable,
  done,
  fail,
  tools,
  showAudience = false,
}: {
  base: string;
  admin: boolean;
  audience?: string;
  proofAllowed: boolean;
  proofVisibility?: "public" | "internal";
  unavailable: boolean;
  done: (message: Message) => void;
  fail: (error: unknown) => void;
  /** Staff: beside the audience control (board AdmConversation: "Send a form"). */
  tools?: ReactNode;
  /** Order chats keep the "To:" line: there a booster may read along. */
  showAudience?: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("support");
  const audience =
    audienceProp ??
    t("support:copy.customerAndPLAYORASupport", {
      defaultValue: "Customer and PLAYORA support",
    });
  const [visibility, setVisibility] = useState("public");
  const [drafts, setDrafts] = useState({ public: "", internal: "" });
  const [purpose, setPurpose] = useState("message");
  const [attachment, setAttachment] = useState("");
  const [uploadPending, setUploadPending] = useState(false);
  const [uploadVersion, setUploadVersion] = useState(0);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false);
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    !busy,
  );
  const [error, setError] = useState<unknown>(null),
    [notice, setNotice] = useState<LocalizedText>("");
  const [desktop, setDesktop] = useState(false);
  const [enterToSend, setEnterToSend] = useState(false);
  const key = useRef(crypto.randomUUID()),
    lock = useRef(false),
    composing = useRef(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(
      "(min-width: 851px) and (hover: hover) and (pointer: fine)",
    );
    const update = () => {
      setDesktop(query.matches);
    };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
    };
  }, []);
  const input = useRef<HTMLTextAreaElement>(null);
  const attachButton = useRef<HTMLButtonElement>(null);
  const attachmentID = useId();
  const attachmentPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        event.target instanceof Node &&
        attachmentPanel.current?.contains(event.target)
      ) {
        event.preventDefault();
        setAttachmentsOpen(false);
        attachButton.current?.focus();
      }
    };
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("keydown", close);
    };
  }, []);
  const refocus = useRef(false);
  const focusFailure = useRef(false);
  const sendButton = useRef<HTMLButtonElement>(null);
  const failureID = useId();
  const labelID = useId(),
    helpID = useId();
  const register = validation.register;
  useEffect(() => {
    const message = register({
      name: "body",
      id: labelID,
      label:
        visibility === "internal"
          ? t("support:copy.internalNote", { defaultValue: "Internal note" })
          : t("support:copy.message", { defaultValue: "Message" }),
    });
    const image = register({
      name: "attachments",
      id: attachmentID + "-trigger",
      label: t("support:copy.attachedProofImage", {
        defaultValue: "Attached proof image",
      }),
    });
    return () => {
      message();
      image();
    };
  }, [register, labelID, attachmentID, visibility, t]);
  const bodyError = fieldError(validation, "body", t, locale),
    attachmentError = fieldError(validation, "attachments", t, locale);
  const body = visibility === "internal" ? drafts.internal : drafts.public;
  useRecordDraft(
    !!drafts.public || !!drafts.internal || !!attachment || unknown,
    busy || uploadPending,
  );
  const valid =
    body.trim().length > 0 &&
    body.length <= 4000 &&
    !uploadPending &&
    (purpose !== "proof" ||
      (proofAllowed && visibility === proofVisibility && !!attachment));
  function shortcut(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      !desktop ||
      !enterToSend ||
      composing.current ||
      event.nativeEvent.isComposing ||
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- Retain legacy IME-confirm detection alongside isComposing.
      event.keyCode === 229
    )
      return;
    event.preventDefault();
    if (valid && editable) event.currentTarget.form?.requestSubmit();
  }
  useEffect(() => {
    if (!input.current) return;
    input.current.style.height = "auto";
    input.current.style.height =
      String(Math.min(160, input.current.scrollHeight)) + "px";
  }, [body]);
  useEffect(() => {
    if (busy) return;
    // Only the user's completed send sets these flags; polling never moves focus.
    if (focusFailure.current) {
      focusFailure.current = false;
      focusValidationTarget(sendButton.current);
    } else if (refocus.current) {
      refocus.current = false;
      input.current?.focus();
    }
  });
  const changeAttachment = useCallback((id: string, pending: boolean) => {
    setAttachment(id);
    if (id)
      setIssues((old) => old.filter((issue) => issue.path !== "attachments"));
    setUploadPending(pending);
    key.current = crypto.randomUUID();
  }, []);
  const editable = !busy && !unknown && !unavailable;
  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || unavailable || uploadPending) return;
    const invalid: FieldIssue[] = [];
    if (!body.trim() || body.length > 4000 || body.includes("\0"))
      invalid.push({
        path: "body",
        message: localizedText("support:copy.writeAMessageOf14000Characters", {
          defaultValue: "Write a message of up to {{limit}} characters.",
          limit: 4000,
        }),
      });
    if (
      purpose === "proof" &&
      (!proofAllowed ||
        visibility !== proofVisibility ||
        (proofVisibility === "internal" && !admin))
    ) {
      invalid.push({
        path: "body",
        message: localizedText(
          "support:copy.chooseThePermittedAudienceBeforeSavingProof",
          {
            defaultValue: "Choose the permitted audience before saving proof.",
          },
        ),
      });
    }
    if (purpose === "proof" && !attachment) {
      invalid.push({
        path: "attachments",
        message:
          proofVisibility === "internal"
            ? localizedText(
                "support:copy.attachAnApprovedImageBeforeSavingStaffProof",
                {
                  defaultValue:
                    "Attach an approved image before saving staff proof.",
                },
              )
            : localizedText(
                "support:copy.attachAnApprovedImageBeforePublishingProof",
                {
                  defaultValue:
                    "Attach an approved image before publishing proof.",
                },
              ),
      });
      setAttachmentsOpen(true);
    }
    setIssues(invalid);
    if (invalid.length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      // A retry uses the same immutable payload/key; the server returns an existing send.
      const sent = await post(
        base + "/messages",
        {
          request_key: key.current,
          purpose,
          body,
          visibility,
          attachments: attachment ? [attachment] : [],
        },
        messageSchema,
      );
      setDrafts((current) => ({ ...current, [visibility]: "" }));
      setUnknown(false);
      setAttachment("");
      setUploadPending(false);
      setUploadVersion((current) => current + 1);
      setAttachmentsOpen(false);
      key.current = crypto.randomUUID();
      setNotice(
        visibility === "internal"
          ? purpose === "proof"
            ? localizedText("support:copy.staffProofSavedInternally", {
                defaultValue: "Staff proof saved internally.",
              })
            : localizedText("support:copy.internalNoteSaved", {
                defaultValue: "Internal note saved.",
              })
          : localizedText("support:copy.messageSent", {
              defaultValue: "Message sent.",
            }),
      );
      done(sent);
      refocus.current = true;
    } catch (cause) {
      if (denied(cause)) {
        fail(cause);
        return;
      }
      setError(cause);
      if (cause instanceof APIError) {
        setIssues(cause.issues);
        if (cause.issues.some((issue) => issue.path.startsWith("attachments")))
          setAttachmentsOpen(true);
      }
      setUnknown(uncertain(cause));
      focusFailure.current = !(
        cause instanceof APIError && cause.issues.length
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <form
        aria-label={
          visibility === "internal"
            ? t("support:copy.composeInternalNote", {
                defaultValue: "Compose internal note",
              })
            : t("support:copy.composeReply", { defaultValue: "Compose reply" })
        }
        className={
          "chat-composer" + (visibility === "internal" ? " note-composer" : "")
        }
        onSubmit={(event) => {
          void send(event);
        }}
      >
        {admin && (
          <div className="composer-tools">
            <div
              className="composer-seg"
              role="group"
              aria-label={t("composer.messageAudience", {
                defaultValue: "Message audience",
              })}
            >
              {(
                [
                  [
                    "public",
                    t("support:copy.reply", { defaultValue: "Reply" }),
                  ],
                  [
                    "internal",
                    t("support:copy.internalNote", {
                      defaultValue: "Internal note",
                    }),
                  ],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={visibility === value}
                  disabled={!editable}
                  onClick={() => {
                    if (visibility === value) return;
                    setVisibility(value);
                    setIssues([]);
                    setPurpose("message");
                    setAttachment("");
                    setUploadPending(false);
                    setUploadVersion((current) => current + 1);
                    setAttachmentsOpen(false);
                    setError(null);
                    setNotice(
                      localizedText(
                        "support:copy.separateDraftsAttachmentsResetWhenSwitchingAudience",
                        {
                          defaultValue:
                            "Separate drafts. Attachments reset when switching audience.",
                        },
                      ),
                    );
                    key.current = crypto.randomUUID();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {proofAllowed && visibility === proofVisibility && (
              <div className="composer-type">
                <Select
                  name="purpose"
                  label={t("composer.messageType", {
                    defaultValue: "Message type",
                  })}
                  value={purpose}
                  disabled={!editable}
                  options={[
                    [
                      "message",
                      t("support:copy.message", { defaultValue: "Message" }),
                    ],
                    [
                      "proof",
                      proofVisibility === "internal"
                        ? t("support:copy.internalProof", {
                            defaultValue: "Internal proof",
                          })
                        : t("support:copy.publishedProof", {
                            defaultValue: "Published proof",
                          }),
                    ],
                  ]}
                  change={(next) => {
                    setPurpose(next);
                    setIssues([]);
                    key.current = crypto.randomUUID();
                    if (next === "proof") setAttachmentsOpen(true);
                  }}
                />
              </div>
            )}
            {tools}
          </div>
        )}
        {!admin &&
          proofAllowed &&
          visibility === proofVisibility &&
          proofVisibility !== "internal" && (
            <div className="composer-type">
              <Select
                name="purpose"
                label={t("composer.messageType", {
                  defaultValue: "Message type",
                })}
                value={purpose}
                disabled={!editable}
                options={[
                  [
                    "message",
                    t("support:copy.message", { defaultValue: "Message" }),
                  ],
                  [
                    "proof",
                    t("support:copy.publishedProof", {
                      defaultValue: "Published proof",
                    }),
                  ],
                ]}
                change={(next) => {
                  setPurpose(next);
                  setIssues([]);
                  key.current = crypto.randomUUID();
                  if (next === "proof") setAttachmentsOpen(true);
                }}
              />
            </div>
          )}
        {showAudience && visibility === "public" && (
          <p className="composer-recipients">
            {t("support:composer.to", {
              defaultValue: "To: {{audience}}",
              audience: audience,
            })}
          </p>
        )}
        {visibility === "internal" && (
          <p className="audience-warning">
            {t("composer.privateNoteVisibleToAdministratorsOnly", {
              defaultValue: "Private note · visible to administrators only.",
            })}
          </p>
        )}
        <div className="composer-box">
          <label htmlFor={labelID} className="sr-only">
            {visibility === "internal"
              ? t("support:copy.internalNote", {
                  defaultValue: "Internal note",
                })
              : t("support:copy.message", { defaultValue: "Message" })}
          </label>
          <textarea
            id={labelID}
            ref={input}
            dir="auto"
            rows={1}
            maxLength={4000}
            disabled={!editable}
            value={body}
            aria-invalid={bodyError ? true : undefined}
            aria-describedby={[helpID, bodyError ? labelID + "-error" : ""]
              .filter(Boolean)
              .join(" ")}
            placeholder={
              visibility === "internal"
                ? t("support:copy.writeAPrivateStaffNote", {
                    defaultValue: "Write a private staff note…",
                  })
                : t("support:copy.writeYourMessage", {
                    defaultValue: "Write your message…",
                  })
            }
            onChange={(event) => {
              const text = event.target.value;
              setDrafts((current) => ({ ...current, [visibility]: text }));
              validation.correct("body");
              key.current = crypto.randomUUID();
              setError(null);
              setNotice("");
            }}
            onKeyDown={shortcut}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
          />
          <button
            type="button"
            className="btn composer-attach"
            data-variant="quiet"
            disabled={!editable}
            ref={attachButton}
            id={attachmentID + "-trigger"}
            aria-label={t("composer.attachImage", {
              defaultValue: "Attach image",
            })}
            aria-describedby={
              attachmentError ? attachmentID + "-error" : undefined
            }
            aria-controls={attachmentID}
            aria-expanded={attachmentsOpen}
            onClick={() => {
              setAttachmentsOpen((current) => !current);
            }}
          >
            <Icon name="paperclip" />
          </button>
          <button
            className="btn"
            data-variant={visibility === "internal" ? "secondary" : "primary"}
            type="submit"
            ref={sendButton}
            aria-describedby={error ? failureID : undefined}
            disabled={busy || unavailable || uploadPending}
          >
            {visibility === "public" &&
              !busy &&
              !unknown &&
              purpose !== "proof" && (
                <Icon name="paper-plane-tilt" size="sm" directional />
              )}
            {busy
              ? t("support:copy.sending", { defaultValue: "Sending…" })
              : unknown
                ? t("support:copy.retrySameMessage", {
                    defaultValue: "Retry same message",
                  })
                : visibility === "internal"
                  ? purpose === "proof"
                    ? t("support:copy.saveStaffProofInternal", {
                        defaultValue: "Save staff proof (internal)",
                      })
                    : t("support:copy.saveInternalNote", {
                        defaultValue: "Save internal note",
                      })
                  : purpose === "proof"
                    ? t("support:copy.publishProof", {
                        defaultValue: "Publish proof",
                      })
                    : admin
                      ? t("support:copy.sendMessage", {
                          defaultValue: "Send message",
                        })
                      : t("support:composer.send", { defaultValue: "Send" })}
          </button>
        </div>
        {bodyError && (
          <p className="field-error" id={labelID + "-error"}>
            {bodyError}
          </p>
        )}
        {attachmentError && (
          <p id={attachmentID + "-error"} className="field-error">
            {attachmentError}
          </p>
        )}
        <div
          id={attachmentID}
          ref={attachmentPanel}
          className="composer-attachment-panel"
          hidden={!attachmentsOpen}
        >
          <fieldset disabled={!editable} className="composer-attachment">
            <button
              type="button"
              className="chat-text-button"
              onClick={() => {
                setAttachmentsOpen(false);
                attachButton.current?.focus();
              }}
            >
              {t("composer.closeAttachments", {
                defaultValue: "Close attachments",
              })}
            </button>
            <UploadImage
              key={visibility + String(uploadVersion)}
              conversation={base.split("/").at(-1) ?? ""}
              admin={admin}
              visibility={visibility}
              change={changeAttachment}
              compact
            />
          </fieldset>
        </div>
        <div className="composer-foot">
          <p id={helpID} className="composer-help">
            {!admin && <Icon name="lock-simple" size="sm" />}
            <span>
              {desktop && enterToSend
                ? t("support:copy.enterToSendShiftEnterForANewLine", {
                    defaultValue:
                      "Enter to send · Shift+Enter for a new line. ",
                  })
                : t("support:copy.useTheSendButtonWhenReady", {
                    defaultValue: "Use the send button when ready. ",
                  })}
              {!admin &&
                t("support:composer.noPasswords", {
                  defaultValue: "Never send passwords in messages.",
                })}
            </span>
          </p>
          {desktop && (
            <label className="composer-enter-preference">
              <input
                type="checkbox"
                checked={enterToSend}
                onChange={(event) => {
                  setEnterToSend(event.target.checked);
                }}
              />
              {t("support:composer.pressEnter", {
                defaultValue: "Press Enter to send",
              })}
            </label>
          )}
          <small className="composer-count">
            {formatNumber(body.length)} / {formatNumber(4000)}
          </small>
        </div>
        <div id={failureID}>
          {unknown && (
            <p role="status">
              {t("composer.sendNotConfirmedYourMessageIsKept", {
                defaultValue:
                  "We couldn’t confirm your message was sent. It’s still here. Retry to check; it won’t be sent twice.",
              })}
            </p>
          )}
          <ErrorNotice error={error} hideIssues />
        </div>
        <Issues issues={issues} />
        {!!notice && (
          <p role="status" className="composer-notice">
            {resolveLocalizedText(notice, t, locale)}
          </p>
        )}
      </form>
    </FieldValidation>
  );
}
