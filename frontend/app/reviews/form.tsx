import { OwnedTerm } from "../i18n/owned-term";
import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { useEffect, useRef, useState } from "react";
import { Link } from "../portal-router";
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
          { defaultValue: "Write your feedback using 1–4,000 characters." },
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
                  defaultValue: "{{rating}} — Excellent",
                  rating: formatNumber(5),
                }),
              ],
              [
                "4",
                t("form.ratingGood", {
                  defaultValue: "{{rating}} — Good",
                  rating: formatNumber(4),
                }),
              ],
              [
                "3",
                t("form.ratingAverage", {
                  defaultValue: "{{rating}} — Average",
                  rating: formatNumber(3),
                }),
              ],
              [
                "2",
                t("form.ratingPoor", {
                  defaultValue: "{{rating}} — Poor",
                  rating: formatNumber(2),
                }),
              ],
              [
                "1",
                t("form.ratingVerypoor", {
                  defaultValue: "{{rating}} — Very poor",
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
                "Up to 4,000 characters. Staff may add a labeled reply.",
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
            disabled={busy}
            onClick={() => {
              void save();
            }}
          >
            {t("form.submitReviewForModeration", {
              defaultValue: "Submit review for moderation",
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
    [error, setError] = useState<unknown>(null);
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
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (!value.review || value.review.review.state === "withdrawn") return null;
  return (
    <>
      <Action
        disabled={busy}
        onClick={() => {
          void withdraw();
        }}
      >
        {t("form.withdrawMyReview", { defaultValue: "Withdraw my review" })}
      </Action>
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
  function changed() {
    awaitingResult.current = true;
    resource.reload();
  }
  if (value && (!completed || !value.eligible) && !value.review) return null;
  return (
    <section
      id="purchase-review"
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
                  <h3>
                    {t("form.pLAYORAResponse", {
                      defaultValue: "PLAYORA response",
                    })}
                  </h3>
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
              <Withdraw
                key={value.review.review.version}
                value={value}
                reload={changed}
              />
            </>
          )}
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
                  "New feedback is not currently available for this purchase. You can still view or withdraw your existing review.",
              })}
            </p>
          )}
        </fieldset>
      )}
    </section>
  );
}
