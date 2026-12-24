import { OwnedTerm } from "../i18n/owned-term";
import { Trans } from "react-i18next";
import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import {
  FieldValidation,
  fieldError,
  issueField,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ErrorNotice, Issues, Text } from "../catalog/controls";
import { Input } from "../catalog/dynamic-form";
import {
  emptyConfiguration,
  matches,
  reviewService,
  visibleAnswers,
  type Answers as AnswerValues,
} from "../catalog/model";
import { APIError, post } from "../identity/api";
import type { ReviewDraft } from "./draft";
import { reviewSchema, type OrderReview, type Review } from "./model";
import { Answers } from "./parts";
import { ReviewStars } from "./stars";
import { ConnectionStatus } from "../ui/connection-notice";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { Icon } from "../ui/icon";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { Disclosure } from "../ui/primitives/disclosure";
import { useRecordDraft } from "../ui/record-drafts";
import { useRecoverFocus } from "../ui/recover-focus";
import { reviewChangedEvent } from "./use-reviewed";
import "./form.css";
function ratingWord(rating: number, t: Translator, number: string) {
  switch (rating) {
    case 1:
      return t("form.ratedVeryPoor", {
        defaultValue: "{{rating}} · Very poor",
        rating: number,
      });
    case 2:
      return t("form.ratedPoor", {
        defaultValue: "{{rating}} · Poor",
        rating: number,
      });
    case 3:
      return t("form.ratedAverage", {
        defaultValue: "{{rating}} · Average",
        rating: number,
      });
    case 4:
      return t("form.ratedGood", {
        defaultValue: "{{rating}} · Good",
        rating: number,
      });
    case 5:
      return t("form.ratedExcellent", {
        defaultValue: "{{rating}} · Excellent",
        rating: number,
      });
    default:
      return t("form.chooseYourRating", {
        defaultValue: "Choose your rating",
      });
  }
}

/** Five champagne stars as one radio group (canvas board ReviewDetail). */
function RatingField({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const { t, locale, formatNumber } = useI18n("reviews");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const label = t("form.purchaseRating", { defaultValue: "Purchase rating" });
  const group = useCallback(
    (element: HTMLDivElement | null) => {
      if (element && register) return register({ name: "rating", id, label });
    },
    [id, label, register],
  );
  const error = fieldError(validation, "rating", t, locale);
  return (
    <div className="review-rating-field">
      <span id={`${id}-label`} className="review-rating-label">
        {label}
      </span>
      <div className="review-rating-row">
        <div
          ref={group}
          id={id}
          role="radiogroup"
          aria-labelledby={`${id}-label`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="review-rating"
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} data-on={star <= Number(value) || undefined}>
              <input
                type="radio"
                name={id}
                value={star}
                checked={value === String(star)}
                aria-label={t("public.stars", {
                  count: star,
                  defaultValue_one: "{{count, number}} star",
                  defaultValue_other: "{{count, number}} stars",
                })}
                onChange={() => {
                  change(String(star));
                  validation?.correct("rating");
                }}
              />
              <Icon name="star-fill" size="sm" />
            </label>
          ))}
        </div>
        <span role="status" className="review-rating-word">
          {ratingWord(Number(value), t, formatNumber(Number(value)))}
        </span>
      </div>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

const isConflict = (cause: unknown) =>
  cause instanceof APIError && cause.code === "review_conflict";

function ChangedNotice({
  refresh,
  refreshing,
  failed = false,
  typing = false,
}: {
  refresh: () => void;
  refreshing: boolean;
  /** The last refresh failed, and nothing else in this window says so. */
  failed?: boolean;
  /** Stands above the form, whose text stays. */
  typing?: boolean;
}) {
  const { t } = useI18n("reviews");
  const [again, setAgain] = useState(0);
  const failure = t("form.thisReviewChangedNotRefreshed", {
    defaultValue:
      "This review changed, and we couldn’t refresh it. Refresh it before you continue.",
  });
  return (
    <div className="review-changed">
      <Note
        tone={failed ? "danger" : "warning"}
        urgent
        action={
          <Button
            variant="secondary"
            data-size="sm"
            busy={refreshing}
            busyLabel={t("pages.refreshingReview", {
              defaultValue: "Refreshing review…",
            })}
            onClick={() => {
              if (failed) setAgain(again + 1);
              refresh();
            }}
          >
            {failed
              ? t("ui:feedback.tryAgain", { defaultValue: "Try again" })
              : t("pages.refreshReview", { defaultValue: "Refresh review" })}
          </Button>
        }
      >
        {failed
          ? failure
          : typing
            ? t("form.thisReviewChanged", {
                defaultValue:
                  "This review changed. Refresh it before you continue. What you typed stays here.",
              })
            : t("form.thisReviewChangedShort", {
                defaultValue:
                  "This review changed. Refresh it before you continue.",
              })}
      </Note>
      {/* The notice says the first failure; the same words again need this. */}
      <ConnectionStatus
        words={failed && again && !refreshing ? failure : null}
        tries={again}
      />
    </div>
  );
}

/** The review as it is saved now, above the text its buyer kept typing. */
function SavedNotice({ review }: { review: Review }) {
  const { t, i18n } = useI18n("reviews");
  return (
    <div className="review-changed">
      <Note
        tone="warning"
        title={t("form.yourSavedReviewIsDifferent", {
          defaultValue: "Your saved review is different",
        })}
        action={
          <div className="ui-panel review-saved">
            <p className="review-saved-date">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="form.savedOn"
                defaults="Saved <time/>"
                components={{
                  time: <LocalTime value={review.review.updated_at} />,
                }}
              />
            </p>
            <ReviewStars rating={review.review.rating} all />
            <p className="preserve-lines" dir="auto">
              {review.body}
            </p>
            <Answers value={review} />
          </div>
        }
      >
        {t("form.sendingReplacesIt", {
          defaultValue: "Sending replaces it with what you typed below.",
        })}
      </Note>
    </div>
  );
}

const sameAnswers = (one: AnswerValues, other: AnswerValues) =>
  Object.keys({ ...one, ...other }).every(
    (name) =>
      JSON.stringify(new Map(Object.entries(one)).get(name)) ===
      JSON.stringify(new Map(Object.entries(other)).get(name)),
  );

/** The buyer's own words: rating, text, the game's questions and the policy. */
export function ReviewEditor({
  value,
  saved,
  draft: {
    kept,
    conflict,
    refused,
    typed,
    refresh,
    sending: busy,
    setSending: setBusy,
  },
  refreshing,
  sent,
  children,
}: {
  value: OrderReview;
  saved: (review: Review) => void;
  draft: ReviewDraft;
  refreshing: boolean;
  /** Says that this review was just sent. */
  sent?: ReactNode;
  /** Sits beside the send button (Withdraw). */
  children?: ReactNode;
}) {
  const { t, formatNumber } = useI18n("reviews");
  const [body, setBody] = useState(value.review?.body ?? ""),
    [rating, setRating] = useState(String(value.review?.review.rating ?? "")),
    [answers, setAnswers] = useState<AnswerValues>(value.review?.answers ?? {}),
    [agreed, setAgreed] = useState(""),
    fields = useRef<HTMLFieldSetElement>(null),
    [error, setError] = useState<unknown>(null),
    [key] = useState(() => crypto.randomUUID()),
    policy = value.policy;
  // The tick holds only for the policy and the review it was given for.
  const terms = `${policy?.release_id ?? ""}-${String(value.review?.review.version ?? 0)}`,
    accepted = agreed === terms;
  if (conflict && accepted) setAgreed("");
  const returning = useRef(false);
  useEffect(() => {
    // The refresh button leaves with its notice, and focus with it.
    if (!returning.current || conflict) return;
    returning.current = false;
    if (document.activeElement === document.body) fields.current?.focus();
  }, [conflict]);
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
      if (error instanceof APIError && error.issues.length) setError(null);
    },
    undefined,
    !busy,
  );
  const dirty =
    body !== (value.review?.body ?? "") ||
    rating !== String(value.review?.review.rating ?? "") ||
    !sameAnswers(answers, value.review?.answers ?? {});
  useRecordDraft(dirty, busy);
  useEffect(() => {
    typed(dirty);
    return () => {
      typed(false);
    };
  }, [typed, dirty]);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      !busy &&
      error &&
      (conflict || !isConflict(error)) &&
      !issues.length &&
      !(error instanceof APIError && error.issues.length) &&
      !document.hidden &&
      document.hasFocus()
    )
      errorRef.current?.focus();
  }, [busy, error, conflict, issues.length]);
  const typedUnder = policy ?? value.review?.policy;
  if (!value.eligible)
    // The purchase stopped qualifying under a typed review: it stays readable.
    return (
      <div className="review-editor">
        <fieldset ref={fields} tabIndex={-1} className="review-editor-fields">
          <legend className="ui-visually-hidden">
            {t("form.yourReview", { defaultValue: "Your review" })}
          </legend>
          <Note tone="info">
            {t("form.youCanNoLongerSendThis", {
              defaultValue:
                "You can’t send a review for this purchase right now. Copy your text if you want to keep it.",
            })}
          </Note>
          {rating && <ReviewStars rating={Number(rating)} all />}
          <p className="preserve-lines" dir="auto">
            {body}
          </p>
          {typedUnder && <Answers value={{ answers, policy: typedUnder }} />}
        </fieldset>
        {children && <div className="review-editor-actions">{children}</div>}
      </div>
    );
  if (!policy) return null;
  const service = reviewService(policy.policy, t),
    visible = visibleAnswers(service, answers, "order"),
    questions = service.fields.filter((field) =>
      matches(field.visible_when, visible, service.fields),
    ),
    config = {
      ...emptyConfiguration(
        t("form.purchaseFeedback", { defaultValue: "Purchase feedback" }),
      ),
      references: policy.references,
      review_policy: policy.policy,
    };
  async function save() {
    if (!policy) return;
    const invalid: FieldIssue[] = [];
    if (!/^[1-5]$/.test(rating))
      invalid.push({
        path: "rating",
        message: localizedText("reviews:form.chooseARatingFrom1To5", {
          defaultValue: "Choose a rating from 1 to 5.",
        }),
      });
    if (!body.trim())
      invalid.push({
        path: "body",
        message: localizedText("reviews:form.writeYourFeedback", {
          defaultValue: "Write your feedback.",
        }),
      });
    else if (Array.from(body).length > 4000 || body.includes("\0"))
      invalid.push({
        path: "body",
        message: localizedText(
          "reviews:form.writeYourFeedbackUsing14000Characters",
          { defaultValue: "Write your feedback (up to 4,000 characters)." },
        ),
      });
    if (!accepted)
      invalid.push({
        path: "accept_policy",
        message: localizedText("reviews:form.tickThisBoxToContinue", {
          defaultValue: "Tick this box to continue.",
        }),
      });
    setIssues(invalid);
    if (invalid.length) return;
    setBusy(true);
    setError(null);
    try {
      const review = await post(
        `/orders/${value.order_id}/review`,
        {
          request_key: key,
          version: value.review?.review.version ?? 0,
          policy_release_id: policy.release_id,
          rating: Number(rating),
          body,
          answers: visible,
          accept_policy: accepted,
        },
        reviewSchema,
      );
      saved(review);
      window.dispatchEvent(new Event(reviewChangedEvent));
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
      if (isConflict(cause)) refused();
    } finally {
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <div className="review-editor">
        <div
          ref={errorRef}
          tabIndex={-1}
          role="group"
          aria-label={t("form.reviewCouldNotBeSubmitted", {
            defaultValue: "Review could not be submitted",
          })}
        >
          {conflict ? (
            <ChangedNotice
              typing
              refresh={() => {
                returning.current = true;
                refresh();
              }}
              refreshing={refreshing}
            />
          ) : (
            <ErrorNotice error={isConflict(error) ? null : error} hideIssues />
          )}
        </div>
        {kept && dirty && !conflict && value.review && (
          <SavedNotice review={value.review} />
        )}
        {/* A field names its own error; only one without a field is listed. */}
        <Issues
          issues={issues.filter(
            (issue) => !issueField(issue.path, validation.fields),
          )}
        />
        <fieldset
          ref={fields}
          tabIndex={-1}
          className="review-editor-fields"
          disabled={busy || refreshing}
        >
          <legend className="ui-visually-hidden">
            {t("form.yourReview", { defaultValue: "Your review" })}
          </legend>
          <RatingField value={rating} change={setRating} />
          <Text
            name="body"
            label={t("form.yourReview", { defaultValue: "Your review" })}
            multiline
            dir={body ? "auto" : undefined}
            value={body}
            change={setBody}
            placeholder={t("form.whatWentWell", {
              defaultValue: "What went well, what didn’t",
            })}
            help={t("form.upTo4000Characters", {
              defaultValue:
                "Up to {{limit}} characters. No logins, contact details or private chats.",
              limit: formatNumber(4000),
            })}
          />
          {questions.length > 0 && (
            <div className="review-questions">
              {questions.map((field) => (
                <Input
                  key={field.key}
                  config={config}
                  field={field}
                  value={visible[field.key]}
                  required={
                    field.required ||
                    (!!field.required_when &&
                      matches(field.required_when, visible, service.fields))
                  }
                  error={undefined}
                  change={(next) => {
                    validation.correct(field.key);
                    setAnswers((current) => {
                      const answered = Object.fromEntries(
                        Object.entries(current).filter(
                          ([name]) => name !== field.key,
                        ),
                      );
                      if (next !== undefined) answered[field.key] = next;
                      return answered;
                    });
                  }}
                />
              ))}
            </div>
          )}
          {/* DESIGN §15.3: consent terms never start in a closed disclosure. */}
          <Disclosure
            // A newer policy is never accepted unseen.
            key={policy.release_id}
            defaultOpen
            className="review-editor-policy"
            summary={t("form.reviewPublicationPolicy", {
              defaultValue: "Review publication policy",
            })}
          >
            <p className="preserve-lines" dir="auto">
              <OwnedTerm value={policy.policy.content} />
            </p>
          </Disclosure>
          <ConsentCheckbox
            name="accept_policy"
            label={t("form.myReviewFollowsTheReviewPolicy", {
              defaultValue: "My review follows the review policy.",
            })}
            checked={accepted}
            onChange={(tick) => {
              setAgreed(tick ? terms : "");
            }}
          />
        </fieldset>
        {sent}
        {value.review?.review.state === "published" && (
          <p className="review-editor-published">
            {t("form.ifYouEditThisReview", {
              defaultValue:
                "If you edit this review, it leaves the public page until we check it again, and our response is removed.",
            })}
          </p>
        )}
        {/* Outside the fieldset, so the pressed button keeps focus. */}
        <div className="review-editor-actions">
          <Button
            busy={busy}
            disabled={conflict || refreshing}
            busyLabel={t("form.sending", { defaultValue: "Sending…" })}
            onClick={() => {
              void save();
            }}
          >
            {value.review
              ? t("form.editAndResubmitMyReview", {
                  defaultValue: "Edit and resubmit my review",
                })
              : t("form.submitReviewForModeration", {
                  defaultValue: "Submit review",
                })}
          </Button>
          {children}
        </div>
      </div>
    </FieldValidation>
  );
}

/** Asks before the review leaves the public page. */
export function WithdrawReview({
  value,
  saved,
  draft: { conflict, refused, refresh },
  refreshing,
  failed,
  close,
}: {
  value: OrderReview;
  saved: (review: Review) => void;
  draft: ReviewDraft;
  refreshing: boolean;
  /** The last refresh of the review failed. */
  failed: boolean;
  close: () => void;
}) {
  const { t } = useI18n("reviews");
  const notice = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  // The notice turns the pressed button off; refreshing removes its own.
  useRecoverFocus(conflict, () =>
    conflict
      ? notice.current?.querySelector("button")
      : foot.current?.closest("dialog")?.querySelector("h2"),
  );
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      const review = await post(
        `/orders/${value.order_id}/review/withdraw`,
        { version: value.review?.review.version },
        reviewSchema,
      );
      close();
      saved(review);
      window.dispatchEvent(new Event(reviewChangedEvent));
    } catch (cause) {
      setError(cause);
      if (isConflict(cause)) refused();
    } finally {
      setBusy(false);
    }
  }
  if (!value.review || value.review.review.state === "withdrawn") return null;
  return (
    <Dialog
      role="alertdialog"
      className="review-dialog"
      size="md"
      title={t("form.withdrawYourReview", {
        defaultValue: "Withdraw your review?",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <p>
        {value.review.review.state === "published"
          ? value.eligible
            ? t("form.removedFromThePublicPage", {
                defaultValue:
                  "It is removed from the public page. You can edit it and send it again later.",
              })
            : t("form.removedButClosed", {
                defaultValue:
                  "It is removed from the public page. You can’t send a review for this purchase right now.",
              })
          : value.eligible
            ? t("form.staysOffForNow", {
                defaultValue:
                  "It stays off the public page. You can edit it and send it again later.",
              })
            : t("form.itStaysOffThePublicPage", {
                defaultValue:
                  "It stays off the public page. You can’t send a review for this purchase right now.",
              })}
      </p>
      {conflict ? (
        <div ref={notice}>
          <ChangedNotice
            refresh={refresh}
            refreshing={refreshing}
            failed={failed}
          />
        </div>
      ) : (
        <ErrorNotice error={isConflict(error) ? null : error} />
      )}
      <div ref={foot} className="review-dialog-foot">
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {t("form.keepReview", { defaultValue: "Keep review" })}
        </button>
        <Button
          variant="destructive"
          disabled={conflict}
          busy={busy}
          busyLabel={t("form.withdrawing", {
            defaultValue: "Withdrawing…",
          })}
          onClick={() => {
            void withdraw();
          }}
        >
          {t("form.withdrawMyReview", {
            defaultValue: "Withdraw my review",
          })}
        </Button>
      </div>
    </Dialog>
  );
}
