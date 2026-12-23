import { ConnectionNotice } from "../ui/connection-notice";
import { OwnedTerm } from "../i18n/owned-term";
import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "../portal-router";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  Select,
  Text,
} from "../catalog/controls";
import { Input } from "../catalog/dynamic-form";
import {
  emptyConfiguration,
  matches,
  reviewService,
  visibleAnswers,
  type Answers,
} from "../catalog/model";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  orderReviewSchema,
  reviewSchema,
  stateLabel,
  type OrderReview,
} from "./model";
import "./form.css";
import { Dialog } from "../ui/primitives/dialog";
import "../ui/leave-prompt.css";
import { reviewChangedEvent } from "./use-reviewed";
function Editor({ value, reload }: { value: OrderReview; reload: () => void }) {
  const { t, formatNumber } = useI18n("reviews");
  const [body, setBody] = useState(value.review?.body ?? ""),
    [rating, setRating] = useState(String(value.review?.review.rating ?? "")),
    [answers, setAnswers] = useState<Answers>(value.review?.answers ?? {}),
    [editing, setEditing] = useState(!value.review),
    [accepted, setAccepted] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [key] = useState(() => crypto.randomUUID()),
    policy = value.policy;
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
      setError((current: unknown) =>
        current instanceof APIError && current.issues.length ? null : current,
      );
    },
    undefined,
    !busy,
  );
  const errorRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLHeadingElement>(null);
  const openEditor = useRef(false);
  useEffect(() => {
    if (
      !busy &&
      error &&
      !issues.length &&
      !(error instanceof APIError && error.issues.length) &&
      !document.hidden &&
      document.hasFocus()
    )
      errorRef.current?.focus();
  }, [busy, error, issues.length]);
  useEffect(() => {
    if (editing && openEditor.current) {
      openEditor.current = false;
      editorRef.current?.focus();
    }
  }, [editing]);
  if (!policy) return null;
  const service = reviewService(policy.policy, t),
    visible = visibleAnswers(service, answers, "order"),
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
    if (!body.trim() || Array.from(body).length > 4000 || body.includes("\0"))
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
        message: localizedText(
          "reviews:form.acceptThePublicationPolicyBeforeSubmittingYourReview",
          {
            defaultValue:
              "Accept the publication policy before submitting your review.",
          },
        ),
      });
    setIssues(invalid);
    if (invalid.length) return;
    setBusy(true);
    setError(null);
    try {
      await post(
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
      reload();
      window.dispatchEvent(new Event(reviewChangedEvent));
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      setBusy(false);
    }
  }
  if (!editing)
    return (
      <Action
        onClick={() => {
          openEditor.current = true;
          setEditing(true);
        }}
      >
        {t("form.editAndResubmitMyReview", {
          defaultValue: "Edit and resubmit my review",
        })}
      </Action>
    );
  return (
    <FieldValidation value={validation}>
      <section className="purchase-review-editor">
        <h3 ref={editorRef} tabIndex={-1}>
          {value.review
            ? t("form.editPurchaseFeedback", {
                defaultValue: "Edit purchase feedback",
              })
            : t("form.writePurchaseFeedback", {
                defaultValue: "Write purchase feedback",
              })}
        </h3>
        <p>
          {t("form.shareYourExperienceNoLoginsContactDetails", {
            defaultValue:
              "Share your experience. No logins, contact details or private chats. Reviews are moderated before they appear.",
          })}
        </p>
        <div
          ref={errorRef}
          tabIndex={-1}
          role="group"
          aria-label={t("form.reviewCouldNotBeSubmitted", {
            defaultValue: "Review could not be submitted",
          })}
        >
          <ErrorNotice error={error} hideIssues />
        </div>
        <Issues issues={issues} />
        <fieldset className="purchase-review-fields" disabled={busy}>
          <legend className="ui-visually-hidden">
            {t("form.yourReview", { defaultValue: "Your review" })}
          </legend>
          <Select
            name="rating"
            label={t("form.purchaseRating", {
              defaultValue: "Purchase rating",
            })}
            value={rating}
            change={setRating}
            options={[
              [
                "",
                t("form.chooseYourRating", {
                  defaultValue: "Choose your rating",
                }),
              ],
              [
                "5",
                t("form.ratingExcellent", {
                  defaultValue: "{{rating}} · Excellent",
                  rating: formatNumber(5),
                }),
              ],
              [
                "4",
                t("form.ratingGood", {
                  defaultValue: "{{rating}} · Good",
                  rating: formatNumber(4),
                }),
              ],
              [
                "3",
                t("form.ratingAverage", {
                  defaultValue: "{{rating}} · Average",
                  rating: formatNumber(3),
                }),
              ],
              [
                "2",
                t("form.ratingPoor", {
                  defaultValue: "{{rating}} · Poor",
                  rating: formatNumber(2),
                }),
              ],
              [
                "1",
                t("form.ratingVerypoor", {
                  defaultValue: "{{rating}} · Very poor",
                  rating: formatNumber(1),
                }),
              ],
            ]}
          />
          <Text
            name="body"
            label={t("form.purchaseFeedback", {
              defaultValue: "Purchase feedback",
            })}
            multiline
            value={body}
            change={setBody}
            help={t("form.upTo4000CharactersStaffMayAdd", {
              defaultValue:
                "Up to 4,000 characters. PLAYORA may post a reply, marked as ours.",
            })}
          />
          {service.fields
            .filter((field) =>
              matches(field.visible_when, visible, service.fields),
            )
            .map((field) => (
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
                change={(value) => {
                  validation.correct(field.key);
                  setAnswers((current) => {
                    const next = Object.fromEntries(
                      Object.entries(current).filter(
                        ([key]) => key !== field.key,
                      ),
                    );
                    if (value !== undefined) next[field.key] = value;
                    return next;
                  });
                }}
              />
            ))}
          <section
            aria-label={t("form.reviewPublicationPolicy", {
              defaultValue: "Review publication policy",
            })}
          >
            <h4>
              {t("form.publicationPolicy", {
                defaultValue: "Publication policy",
              })}
            </h4>
            <p className="preserve-lines" dir="auto">
              <OwnedTerm value={policy.policy.content} />
            </p>
          </section>
          <Check
            name="accept_policy"
            label={t("form.iAcceptThisReviewPublicationPolicy", {
              defaultValue: "I accept this review publication policy",
            })}
            value={accepted}
            change={setAccepted}
          />
          <Action
            variant="primary"
            disabled={busy}
            onClick={() => {
              void save();
            }}
          >
            {t("form.submitReviewForModeration", {
              defaultValue: "Submit review",
            })}
          </Action>
        </fieldset>
      </section>
    </FieldValidation>
  );
}
function Withdraw({
  value,
  reload,
}: {
  value: OrderReview;
  reload: () => void;
}) {
  const { t } = useI18n("reviews");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [confirming, setConfirming] = useState(false);
  const confirmId = useId();
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!busy && error && !document.hidden && document.hasFocus())
      errorRef.current?.focus();
  }, [busy, error]);
  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      await post(
        `/orders/${value.order_id}/review/withdraw`,
        { version: value.review?.review.version },
        reviewSchema,
      );
      setConfirming(false);
      reload();
      window.dispatchEvent(new Event(reviewChangedEvent));
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (!value.review || value.review.review.state === "withdrawn") return null;
  // J7 (round 11): withdrawing is secondary with danger text, behind the
  // confirm dialog; "Edit and resubmit" stays the section's primary.
  return (
    <>
      <button
        type="button"
        className="btn review-withdraw"
        data-variant="secondary"
        disabled={busy}
        onClick={() => {
          setConfirming(true);
        }}
      >
        {t("form.withdrawMyReview", { defaultValue: "Withdraw my review" })}
      </button>
      {confirming && (
        <Dialog
          role="alertdialog"
          className="leave-prompt"
          size="sm"
          aria-labelledby={`${confirmId}-title`}
          initialFocus="heading"
          returnFocus
          onCancel={() => {
            setConfirming(false);
          }}
        >
          <h2 id={`${confirmId}-title`} tabIndex={-1}>
            {t("form.withdrawYourReview", {
              defaultValue: "Withdraw your review?",
            })}
          </h2>
          <ConnectionNotice />
          <p>
            {t("form.itWillNoLongerBeShown", {
              defaultValue: "It will no longer be shown.",
            })}
          </p>
          <div className="leave-prompt-actions">
            <button
              type="button"
              className="btn"
              data-variant="primary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              {t("form.keepMyReview", { defaultValue: "Keep my review" })}
            </button>
            <button
              type="button"
              className="btn leave-prompt-leave"
              data-variant="secondary"
              disabled={busy}
              onClick={() => {
                void withdraw();
              }}
            >
              {t("form.withdrawMyReview", {
                defaultValue: "Withdraw my review",
              })}
            </button>
          </div>
        </Dialog>
      )}
      <div
        ref={errorRef}
        tabIndex={-1}
        role="group"
        aria-label={t("form.reviewCouldNotBeWithdrawn", {
          defaultValue: "Review could not be withdrawn",
        })}
      >
        <ErrorNotice error={error} />
      </div>
    </>
  );
}
export default function PurchaseReview({
  orderID,
  completed,
}: {
  orderID: string;
  completed: boolean;
}) {
  const { t, formatNumber } = useI18n("reviews");
  const resource = useResource(
      `/orders/${encodeURIComponent(orderID)}/review`,
      orderReviewSchema,
    ),
    value = resource.data;
  const resultRef = useRef<HTMLHeadingElement>(null);
  const resourceErrorRef = useRef<HTMLDivElement>(null);
  const awaitingResult = useRef(false);
  const resultScope = useRef(orderID);
  useEffect(() => {
    if (resultScope.current !== orderID) {
      resultScope.current = orderID;
      awaitingResult.current = false;
      return;
    }
    if (!resource.loading && awaitingResult.current) {
      awaitingResult.current = false;
      if (!document.hidden && document.hasFocus()) {
        if (resource.error) resourceErrorRef.current?.focus();
        else resultRef.current?.focus();
      }
    }
  }, [resource.data, resource.error, resource.loading, orderID]);
  // Round 37: a link to #purchase-review (the review record's "Edit or
  // withdraw", an old bookmark) arrives before this panel loads, so the
  // browser's own fragment scroll found nothing; bring it into view once.
  const { hash } = useLocation();
  const panel = useRef<HTMLElement>(null);
  const shown = !!value;
  // Round 38: while a #purchase-review arrival is pending the panel has no
  // id, so neither the browser nor React Router's hash scroll jumps to it in
  // the frame the record is revealed (a layout shift); our scroll below
  // does, then the id returns.
  const [anchored, setAnchored] = useState(hash !== "#purchase-review");
  useEffect(() => {
    const target = panel.current;
    if (!shown || hash !== "#purchase-review" || !target) return;
    // The record can still be hidden behind its skeleton (R-007), so wait
    // until the panel has layout before scrolling to it.
    // Round 38: scroll two frames after the panel shows, so the record's
    // reveal is painted first (no layout shift, §11.3), then move focus to
    // the panel heading as focusPayment does for Payment.
    let frame = 0;
    const bring = () => {
      if (!target.getClientRects().length) return false;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (typeof target.scrollIntoView === "function")
            target.scrollIntoView({ block: "start" });
          resultRef.current?.focus({ preventScroll: true });
          setAnchored(true);
        });
      });
      return true;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
    };
    if (bring() || typeof ResizeObserver === "undefined") return stop;
    const observer = new ResizeObserver(() => {
      if (bring()) observer.disconnect();
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [shown, hash]);
  function changed() {
    awaitingResult.current = true;
    resource.reload();
  }
  if (value && (!completed || !value.eligible) && !value.review) return null;
  return (
    <section
      ref={panel}
      id={anchored ? "purchase-review" : undefined}
      className="catalog-section purchase-review-panel"
      aria-label={t("form.purchaseReview", { defaultValue: "Purchase review" })}
    >
      <h2 ref={resultRef} tabIndex={-1}>
        {t("form.yourPurchaseReview", { defaultValue: "Your purchase review" })}
      </h2>
      {!!resource.error && (
        <Action variant="secondary" onClick={resource.reload}>
          {t("form.refreshPurchaseReview", {
            defaultValue: "Refresh purchase review",
          })}
        </Action>
      )}
      <div
        ref={resourceErrorRef}
        tabIndex={-1}
        role="group"
        aria-label={t("form.reviewCouldNotBeRefreshed", {
          defaultValue: "Review could not be refreshed",
        })}
      >
        <ErrorNotice error={resource.error} />
      </div>
      {resource.loading && (
        <p role="status">
          {t("form.loadingReview", { defaultValue: "Loading review…" })}
        </p>
      )}
      {value && (
        <fieldset className="purchase-review-body" disabled={resource.loading}>
          <legend className="ui-visually-hidden">
            {t("form.verifiedBuyerFeedback", {
              defaultValue: "Verified-buyer feedback",
            })}
          </legend>
          {value.review && (
            <>
              <p>
                {stateLabel(value.review.review.state, t)} ·{" "}
                {t("form.compactRating", {
                  defaultValue: "{{rating}}/5",
                  rating: formatNumber(value.review.review.rating),
                })}
              </p>
              <p className="preserve-lines" dir="auto">
                {value.review.body}
              </p>
              {value.review.response && (
                <section
                  aria-label={t("form.pLAYORAResponse", {
                    defaultValue: "PLAYORA response",
                  })}
                >
                  <h2 className="section-heading">
                    {t("form.pLAYORAResponse", {
                      defaultValue: "PLAYORA response",
                    })}
                  </h2>
                  <p className="preserve-lines" dir="auto">
                    {value.review.response}
                  </p>
                </section>
              )}
              <Link to={`/reviews/${value.review.review.id}`}>
                {t("form.reviewRevisionHistory", {
                  defaultValue: "Review revision history",
                })}
              </Link>
              <p>
                <Link to={`/games/${value.review.review.slug}/reviews`}>
                  {t("form.publishedCustomerReviews", {
                    defaultValue: "Published customer reviews",
                  })}
                </Link>
              </p>
            </>
          )}
          {/* Round 12 (L10): the primary comes first. On phones "Edit and
              resubmit" sits above "Withdraw"; from 768 they sit side by
              side, primary first, as in the withdraw confirm ("Keep my
              review", then "Withdraw my review"). */}
          <div className="purchase-review-actions">
            {value.eligible ? (
              <Editor
                key={`${value.policy?.release_id ?? ""}-${String(value.review?.review.version ?? 0)}`}
                value={value}
                reload={changed}
              />
            ) : (
              <p>
                {t("form.newFeedbackIsNotCurrentlyAvailableFor", {
                  defaultValue:
                    "You can’t add new feedback for this purchase right now. You can still view or withdraw your review.",
                })}
              </p>
            )}
            {value.review && (
              <Withdraw
                key={value.review.review.version}
                value={value}
                reload={changed}
              />
            )}
          </div>
        </fieldset>
      )}
    </section>
  );
}
