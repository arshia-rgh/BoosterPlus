import { useEffect, useId, useRef, useState } from "react";
import {
  PageActions,
  Pill,
  StaffEmpty,
  StaffPager,
  ViewTabs,
} from "../admin/staff-page";
import { Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { localizedText } from "../i18n/message";
import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useParams, useSearchParams } from "../portal-router";
import { denied } from "../support/chat-state";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { boundedTextIssue } from "../ui/editor-validation";
import { PhoneEditNote } from "../ui/editor-lock";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import type { ListTone } from "../ui/list-rows";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { GameTag } from "../ui/primitives/surfaces";
import { RecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import { useRecoverFocus } from "../ui/recover-focus";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import {
  actionLabel,
  actorRole,
  historySchema,
  listingSchema,
  reviewSchema,
  stateLabel,
  type Review,
} from "./model";
import {
  Answers,
  ReviewTabs,
  RevisionText,
  SectionPanel,
  isolated,
  useReviewList,
  useSection,
} from "./parts";
import "./admin.css";

function reviewTone(state: Review["review"]["state"]): ListTone {
  // Staff wording (LISTS232): pending feedback is PLAYORA's move.
  if (state === "pending") return "action";
  if (state === "published") return "done";
  if (state === "rejected") return "problem";
  return "closed";
}
const views = [
  ["pending", "Pending moderation"],
  ["published", "Published"],
  ["hidden", "Hidden"],
  ["rejected", "Rejected"],
  ["withdrawn", "Withdrawn"],
  ["", "All reviews"],
] as const;
// Column widths (%) from the AdmReviews board, 1280 and up.
const widths = [22, 10, 17, 14, 10, 10, 17];
const base = "/admin/reviews";

function Loading({ children }: { children: string }) {
  return (
    <p className="staff-panel-line" role="status">
      {children}
    </p>
  );
}

/**
 * Review moderation queue (canvas board AdmReviews, card #572). Moderation
 * itself stays on the record, behind its policy check and verification.
 */
export function AdminReviewList() {
  const { t, formatNumber, formatDate } = useI18n("reviews");
  const [params] = useSearchParams();
  // No `state` means the pending queue; `state=` (empty) means every review.
  const state = params.get("state") ?? "pending",
    after = params.get("after") ?? "";
  const resource = useResource(
    `${base}?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
    listingSchema,
  );
  useRefreshOnReturn(resource.reload);
  const rows = resource.data?.items;
  const heads = [
    t("pages.review", { defaultValue: "Review" }),
    t("pages.rating", { defaultValue: "Rating" }),
    t("pages.status", { defaultValue: "Status" }),
    t("pages.order", { defaultValue: "Order" }),
    t("pages.revision", { defaultValue: "Revision" }),
    t("pages.updated", { defaultValue: "Updated" }),
  ];
  const link = { reviewSearch: params.toString() };
  const name = (row: Review["review"]) =>
    t("pages.reviewName", {
      defaultValue: "review of {{game}}, {{rating}} of 5",
      game: row.game,
      rating: formatNumber(row.rating),
    });
  return (
    <div className="staff-page">
      <section
        className="ui-card review-queue"
        aria-labelledby="review-moderation-title"
      >
        <div className="staff-card-title">
          <h2 id="review-moderation-title" className="staff-h3">
            {t("pages.reviewModerationQueue", {
              defaultValue: "Review moderation queue",
            })}
          </h2>
          <p className="staff-small staff-muted">
            {t("pages.moderateDocumentedContentPolicyViolationsALowRating", {
              defaultValue:
                "Moderate documented content-policy violations. A low rating alone is not a reason to hide feedback.",
            })}
          </p>
        </div>
        <ViewTabs
          label={t("pages.reviewStatusViews", {
            defaultValue: "Review status views",
          })}
          items={views.map(([view, label]) => ({
            to:
              view === "pending"
                ? base
                : `${base}?${new URLSearchParams({ state: view }).toString()}`,
            label: t(`views.${view || "all"}`, { defaultValue: label }),
            current: view === state,
          }))}
        />
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("pages.couldNotLoadTheReviews", {
              defaultValue: "We couldn’t load the reviews.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !rows ? (
          <Loading>
            {t("pages.loadingReviews", { defaultValue: "Loading reviews…" })}
          </Loading>
        ) : rows.length ? (
          <div className="staff-table-wrap">
            <table className="staff-t">
              <caption>
                {t("pages.reviews", { defaultValue: "Reviews" })}
              </caption>
              <thead>
                <tr>
                  {heads.map((head, index) => (
                    <th key={head} scope="col" data-w={widths.at(index)}>
                      {head}
                    </th>
                  ))}
                  <th scope="col" data-end data-w={widths.at(-1)}>
                    <span className="ui-visually-hidden">
                      {t("ui:dataTable.actions", { defaultValue: "Actions" })}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td data-label={heads[0]}>
                      <Link to={`${base}/${row.id}`} state={link}>
                        {t("pages.reviewRating", {
                          defaultValue: "{{game}} · {{rating}}/5",
                          game: row.game,
                          rating: formatNumber(row.rating),
                        })}
                      </Link>
                    </td>
                    <td data-label={heads[1]} className="staff-num">
                      {t("pages.ratingOfFive", {
                        defaultValue: "{{rating}} of 5",
                        rating: formatNumber(row.rating),
                      })}
                    </td>
                    <td data-label={heads[2]}>
                      <Pill tone={reviewTone(row.state)}>
                        {stateLabel(row.state, t)}
                      </Pill>
                    </td>
                    <td data-label={heads[3]}>
                      <Link to={`/admin/orders/${row.order_id}`}>
                        <span className="staff-mono">
                          {row.order_id.slice(0, 8)}
                        </span>
                      </Link>
                    </td>
                    <td data-label={heads[4]} className="staff-num">
                      {formatNumber(row.version)}
                    </td>
                    <td data-label={heads[5]}>
                      <time
                        className="staff-small staff-subtle"
                        dateTime={row.updated_at}
                      >
                        {formatDate(row.updated_at)}
                      </time>
                    </td>
                    <td data-label="" data-end>
                      <div className="staff-row-buttons">
                        <Link
                          className="btn"
                          data-variant="secondary"
                          data-size="sm"
                          to={`${base}/${row.id}`}
                          state={link}
                          aria-label={t("pages.moderateNamed", {
                            defaultValue: "Moderate {{review}}",
                            review: name(row),
                          })}
                        >
                          <span className="staff-btn-text">
                            {t("pages.moderateReview", {
                              defaultValue: "Moderate review",
                            })}
                          </span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <StaffEmpty
            icon="star"
            title={
              after
                ? t("pages.noMoreReviews", { defaultValue: "No more reviews" })
                : state === "pending"
                  ? t("pages.nothingWaitingForModeration", {
                      defaultValue: "Nothing waiting for moderation",
                    })
                  : t("pages.noReviewsInThisView", {
                      defaultValue: "No reviews in this view",
                    })
            }
          >
            {after
              ? t("pages.thisPageIsPastTheLastReviewIn", {
                  defaultValue:
                    "This page is past the last review in this view.",
                })
              : t("pages.reviewsFromCompletedPaidPurchasesAppearHere", {
                  defaultValue:
                    "Reviews from completed paid purchases appear here.",
                })}
          </StaffEmpty>
        )}
        {rows && (
          <StaffPager
            label={t("pages.reviewPages", { defaultValue: "Review pages" })}
            count={rows.length}
            next={resource.data?.next ?? ""}
            nextLabel={t("pages.moreReviews", { defaultValue: "More reviews" })}
          />
        )}
      </section>
    </div>
  );
}

function History({ id }: { id: string }) {
  const { t, formatNumber } = useI18n("reviews");
  const [after, setAfter] = useState(0);
  const resource = useResource(
    `/admin/reviews/${encodeURIComponent(id)}/history?after=${String(after)}`,
    historySchema,
  );
  const rows = resource.data?.revisions;
  return (
    <>
      <h2 className="staff-label">
        {t("pages.reviewRevisionHistory", {
          defaultValue: "Review revision history",
        })}
      </h2>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotLoadThisReview", {
            defaultValue: "We couldn’t load this review.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : !rows ? (
        <Loading>
          {t("pages.loadingHistory", { defaultValue: "Loading history…" })}
        </Loading>
      ) : (
        <ol className="review-history">
          {rows.map((row) => (
            <li key={row.version} className="ui-panel">
              <div className="review-history-line">
                <span>
                  {t("pages.historyRating", {
                    defaultValue: "{{action}} · {{rating}}/5 · ",
                    action: actionLabel(row.action, t),
                    rating: formatNumber(row.rating),
                  })}
                  <LocalTime value={row.created_at} />
                </span>
                <span className="staff-small staff-subtle">
                  {t("pages.historyActor", {
                    defaultValue: "{{state}} · {{role}}",
                    state: stateLabel(row.state, t),
                    role: actorRole(row.actor_role, t),
                  })}
                </span>
              </div>
              <RevisionText row={row} />
            </li>
          ))}
        </ol>
      )}
      {(after > 0 || rows?.length === 50) && (
        <div className="review-actions">
          {after > 0 && (
            <Button
              variant="secondary"
              data-size="sm"
              onClick={() => {
                setAfter(0);
              }}
            >
              {t("pages.firstRevisions", { defaultValue: "First revisions" })}
            </Button>
          )}
          {rows?.length === 50 && (
            <Button
              variant="secondary"
              data-size="sm"
              onClick={() => {
                setAfter(rows.at(-1)?.version ?? 0);
              }}
            >
              {t("pages.laterRevisions", { defaultValue: "Later revisions" })}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

type Decision = "publish" | "hide" | "reject" | "respond";

function Moderation({
  value,
  stale,
  result,
  saved,
}: {
  value: Review;
  /** A newer revision is loaded; the page's notice says what to do. */
  stale: boolean;
  /** The decision that produced this revision, when staff made it here. */
  result: Decision | null;
  saved: (value: Review, action: Decision) => void;
}) {
  const { t } = useI18n("reviews");
  const rejectId = useId();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState(""),
    [reason, setReason] = useState(""),
    [response, setResponse] = useState(value.response),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState<Decision | null>(null),
    [error, setError] = useState<unknown>(null),
    state = value.review.state;
  useRecordDraft(
    !!note || !!reason || checked || response !== value.response,
    !!busy,
  );
  const named =
    error instanceof APIError &&
    error.issues.length > 0 &&
    error.issues.every((issue) =>
      ["reason_code", "note", "policy_checked", "response"].includes(
        issue.path,
      ),
    );
  const done = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // The pressed button left with the old revision, and focus with it.
    if (result && document.activeElement === document.body)
      done.current?.focus();
  }, [result]);
  // The fields each decision needs; a failure names them on the form.
  function check(action: Decision) {
    const removes = action === "hide" || action === "reject";
    rejectInvalidFields(
      [
        ...(removes && !reason
          ? [
              {
                path: "reason_code",
                message: localizedText(
                  "reviews:pages.chooseTheDocumentedContentPolicyViolation",
                  {
                    defaultValue:
                      "Choose the documented content-policy violation.",
                  },
                ),
              },
            ]
          : []),
        ...(action === "respond"
          ? []
          : note.trim()
            ? boundedTextIssue("note", note, 1, 2000, t, true)
            : [
                {
                  path: "note",
                  message: localizedText("reviews:pages.explainYourDecision", {
                    defaultValue: "Explain your decision.",
                  }),
                },
              ]),
        ...(checked
          ? []
          : [
              {
                path: "policy_checked",
                message: localizedText("reviews:form.tickThisBoxToContinue", {
                  defaultValue: "Tick this box to continue.",
                }),
              },
            ]),
        ...(action === "respond"
          ? boundedTextIssue("response", response, 1, 2000, t, true)
          : []),
      ],
      t,
    );
  }
  async function change(action: Decision) {
    setError(null);
    try {
      check(action);
    } catch (cause) {
      setError(cause);
      return;
    }
    setBusy(action);
    try {
      saved(
        await post(
          `/admin/reviews/${value.review.id}/${action}`,
          {
            version: value.review.version,
            policy_checked: checked,
            reason_code: reason,
            note,
            response,
          },
          reviewSchema,
        ),
        action,
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(null);
    }
  }
  const button = (action: Decision) => ({
    busy: busy === action,
    busyLabel: t("pages.saving", { defaultValue: "Saving…" }),
    disabled: !!busy && busy !== action,
    onClick: () => {
      void change(action);
    },
  });
  const outcome = (
    <p
      ref={done}
      tabIndex={-1}
      role="status"
      className="review-outcome"
      data-empty={!result || undefined}
    >
      {result && (
        <>
          <Icon name="check" size="sm" />
          {actionLabel(result, t)}
        </>
      )}
    </p>
  );
  if (state === "withdrawn")
    return (
      <Note tone="info">
        {t("pages.theCustomerWithdrewThisReviewStaffCannot", {
          defaultValue:
            "The customer withdrew this review. Staff cannot republish it.",
        })}
      </Note>
    );
  return (
    <ActionFields error={error} busy={!!busy}>
      {/* R-088 (round 10, H1): moderation is not offered on a phone. */}
      <PhoneEditNote />
      <section
        className="review-decision"
        data-edit-entry
        aria-labelledby={`${rejectId}-decision`}
      >
        <h2 id={`${rejectId}-decision`} className="staff-label">
          {t("pages.publicationDecision", {
            defaultValue: "Publication decision",
          })}
        </h2>
        {/* A field names its own error; the notice is for the rest, until
            the refresh it may ask for has been done. */}
        <ErrorNotice error={named || stale ? null : error} />
        {/* The pressed button sits outside, so it keeps focus while busy. */}
        <fieldset className="review-fields" disabled={!!busy}>
          {/* A rejected review can only be published, which names none. */}
          {state !== "rejected" && (
            <Select
              name="reason_code"
              label={t("pages.contentPolicyViolation", {
                defaultValue: "Content-policy violation",
              })}
              value={reason}
              change={setReason}
              options={[
                [
                  "",
                  t("pages.chooseADocumentedViolation", {
                    defaultValue: "Choose a documented violation",
                  }),
                ],
                ...violations.map((code): [string, string] => [
                  code,
                  violationLabel(code, t),
                ]),
              ]}
            />
          )}
          <Text
            name="note"
            label={t("pages.internalModerationExplanation", {
              defaultValue: "Internal moderation explanation",
            })}
            multiline
            dir={note ? "auto" : undefined}
            value={note}
            change={setNote}
            help={t("pages.thisStaysPrivateToAdministratorsAndMust", {
              defaultValue:
                "This stays private to administrators and must explain the content-policy decision.",
            })}
          />
          <Check
            name="policy_checked"
            label={t("pages.iCheckedThisContentAgainstItsAccepted", {
              defaultValue:
                "I checked this content against its accepted publication policy",
            })}
            value={checked}
            change={setChecked}
          />
        </fieldset>
        {/* The server allows Hide only on a published review, and Publish
            only on one that is not. */}
        <div className="review-actions">
          {state === "published" ? (
            <Button variant="secondary" {...button("hide")}>
              {t("pages.hideCustomerReview", {
                defaultValue: "Hide customer review",
              })}
            </Button>
          ) : (
            <Button {...button("publish")}>
              {t("pages.publishCustomerReview", {
                defaultValue: "Publish customer review",
              })}
            </Button>
          )}
          {(state === "pending" || state === "hidden") && (
            // Y6: destructive, and it asks first (L8, S3).
            <Button
              variant="destructive"
              {...button("reject")}
              aria-haspopup="dialog"
              onClick={() => {
                // Missing fields are named before the confirm opens.
                setError(null);
                try {
                  check("reject");
                  setRejecting(true);
                } catch (cause) {
                  setError(cause);
                }
              }}
            >
              {t("pages.rejectCustomerReview", {
                defaultValue: "Reject customer review",
              })}
            </Button>
          )}
        </div>
        {result !== "respond" && outcome}
        {rejecting && (
          <Dialog
            role="alertdialog"
            className="staff-dialog"
            size="md"
            title={t("pages.rejectThisReview", {
              defaultValue: "Reject this review?",
            })}
            closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
            initialFocus="heading"
            returnFocus
            onCancel={() => {
              setRejecting(false);
            }}
          >
            <p className="staff-muted">
              {t("pages.itWonTBePublished", {
                defaultValue: "It won’t be published.",
              })}
            </p>
            <div className="staff-dialog-foot">
              <button
                type="button"
                className="btn"
                data-variant="quiet"
                onClick={() => {
                  setRejecting(false);
                }}
              >
                {t("pages.keepReviewing", { defaultValue: "Keep reviewing" })}
              </button>
              <Button
                variant="destructive"
                onClick={() => {
                  // The dialog closes first, so a verification prompt never
                  // stacks on it; the page's own button shows the work.
                  setRejecting(false);
                  void change("reject");
                }}
              >
                {t("pages.rejectCustomerReview", {
                  defaultValue: "Reject customer review",
                })}
              </Button>
            </div>
          </Dialog>
        )}
        {state === "published" && (
          <>
            <hr />
            <fieldset className="review-fields" disabled={!!busy}>
              <Text
                name="response"
                label={t("pages.publicPLAYORAResponse", {
                  defaultValue: "Public PLAYORA response",
                })}
                multiline
                dir={response ? "auto" : undefined}
                value={response}
                change={setResponse}
              />
            </fieldset>
            <div className="review-actions">
              <Button variant="secondary" {...button("respond")}>
                {t("pages.publishStaffResponse", {
                  defaultValue: "Publish staff response",
                })}
              </Button>
            </div>
            {result === "respond" && outcome}
          </>
        )}
      </section>
    </ActionFields>
  );
}

const violations = ["privacy", "spam", "abuse", "off_topic"] as const;

function violationLabel(code: (typeof violations)[number], t: Translator) {
  switch (code) {
    case "privacy":
      return t("pages.personalDataOrCredentials", {
        defaultValue: "Personal data or credentials",
      });
    case "spam":
      return t("pages.spam", { defaultValue: "Spam" });
    case "abuse":
      return t("pages.abusiveContent", { defaultValue: "Abusive content" });
    case "off_topic":
      return t("pages.unrelatedContent", {
        defaultValue: "Unrelated content",
      });
  }
}

function ReviewSummary({ value }: { value: Review }) {
  const { t, formatNumber } = useI18n("reviews");
  const { review } = value;
  const decided = ["published", "hidden", "rejected"].includes(review.state);
  const violation = violations.find((code) => code === value.reason_code);
  return (
    <div className="ui-panel review-panel">
      <p className="review-panel-head">
        <GameTag game={review.slug}>{review.game}</GameTag>
        <span className="staff-num">
          {t("pages.ratingOfFive", {
            defaultValue: "{{rating}} of 5",
            rating: formatNumber(review.rating),
          })}
        </span>
        <Pill tone={reviewTone(review.state)}>
          {stateLabel(review.state, t)}
        </Pill>
      </p>
      <p className="preserve-lines" dir="auto">
        {value.body}
      </p>
      <Answers value={value} />
      <p className="staff-small staff-subtle">
        {value.customer_name && (
          <>
            <bdi>{value.customer_name}</bdi>
            {" · "}
          </>
        )}
        {t("pages.revisionNumber", {
          defaultValue: "Revision {{number}}",
          number: formatNumber(review.version),
        })}
        {" · "}
        <LocalTime value={review.updated_at} />
        {" · "}
        <Link
          className="ui-link"
          to={`/admin/orders/${review.order_id}?section=fulfillment`}
        >
          {t("pages.openOrder", { defaultValue: "Open order" })}
        </Link>
      </p>
      {/* Publishing brings this back with the review; a published review shows
          it in its own field below. */}
      {value.response && review.state !== "published" && (
        <dl className="review-answers">
          <div>
            <dt>
              {review.state === "withdrawn"
                ? t("pages.pLAYORAResponse", {
                    defaultValue: "PLAYORA response",
                  })
                : t("pages.responsePublicAgain", {
                    defaultValue:
                      "PLAYORA response, public again if you publish",
                  })}
            </dt>
            <dd className="preserve-lines" dir="auto">
              {value.response}
            </dd>
          </div>
        </dl>
      )}
      {decided && (
        <div className="review-last-decision">
          <p>
            {t("pages.lastDecision", {
              defaultValue: "Last decision: {{reason}}",
              reason: [
                stateLabel(review.state, t),
                violation && violationLabel(violation, t),
              ]
                .filter(Boolean)
                .join(" · "),
            })}
            {" · "}
            <LocalTime value={value.published_at ?? review.updated_at} />
          </p>
          {value.internal_reason && (
            <p className="staff-muted preserve-lines" dir="auto">
              {t("pages.internalNote", {
                defaultValue: "Internal note: {{note}}",
                note: isolated(value.internal_reason),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewWorkspace({ id }: { id: string }) {
  const { t } = useI18n("reviews");
  const resource = useResource(
    `/admin/reviews/${encodeURIComponent(id)}`,
    reviewSchema,
  );
  const [value, setValue] = useState<Review | null>(null);
  const [result, setResult] = useState<{
    version: number;
    action: Decision;
  } | null>(null);
  if (denied(resource.error) && value) setValue(null);
  else if (!value && resource.data) setValue(resource.data);
  const newest = resource.data?.review.version ?? 0;
  const stale = !!value && newest > value.review.version;
  const section = useSection();
  const back = useReviewList(base);
  const card = useRef<HTMLElement>(null);
  useRecoverFocus(!!resource.error, () =>
    resource.error ? null : card.current,
  );
  const policy = (
    <>
      <h2 className="staff-label">
        {t("pages.acceptedReviewPublicationPolicy", {
          defaultValue: "Accepted review publication policy",
        })}
      </h2>
      <p className="ui-panel staff-small preserve-lines" dir="auto">
        <OwnedTerm value={value?.policy.policy.content ?? ""} accepted />
      </p>
    </>
  );
  return (
    <div
      className="staff-page"
      data-review-pending={!value || !!resource.error || undefined}
    >
      <PageActions>
        <Link className="btn review-back" data-variant="quiet" to={back}>
          <Icon name="arrow-left" size="sm" directional />
          {t("pages.backToReviewList", { defaultValue: "Back to review list" })}
        </Link>
        {value && !resource.error && (
          <Button
            variant="secondary"
            busy={resource.loading}
            busyLabel={t("pages.refreshingReview", {
              defaultValue: "Refreshing review…",
            })}
            onClick={resource.reload}
          >
            <Icon name="refresh" size="sm" />
            {t("pages.refreshReview", { defaultValue: "Refresh review" })}
          </Button>
        )}
      </PageActions>
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotLoadThisReview", {
            defaultValue: "We couldn’t load this review.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      )}
      {!value && !resource.error && (
        <Loading>
          {t("pages.loadingReview", { defaultValue: "Loading review…" })}
        </Loading>
      )}
      {stale && !resource.error && (
        <Note
          tone="warning"
          urgent
          action={
            <Button
              variant="secondary"
              data-size="sm"
              className="review-load"
              onClick={() => {
                if (!resource.data) return;
                setValue(resource.data);
                // The notice goes away together with the pressed button.
                card.current?.focus();
              }}
            >
              {t("pages.discardModerationDraftAndLoadCurrentReview", {
                defaultValue:
                  "Discard moderation draft and load current review",
              })}
            </Button>
          }
        >
          {t("pages.thisReviewHasANewerRevisionYour", {
            defaultValue:
              "This review has a newer revision. Your unsaved moderation text is preserved. Loading the current review discards those changes.",
          })}
        </Note>
      )}
      {value && (
        // A failed read hides the record but keeps what staff typed.
        <section
          ref={card}
          tabIndex={-1}
          className="ui-card review-record"
          hidden={!!resource.error}
          aria-label={t("pages.reviewDocumentTitle", {
            defaultValue: "Review {{reference}}",
            reference: id.slice(0, 8),
          })}
        >
          <ReviewTabs
            overview={t("pages.overviewModeration", {
              defaultValue: "Overview & moderation",
            })}
          />
          <SectionPanel>
            <div className="review-overview" hidden={section !== "overview"}>
              <ReviewSummary value={value} />
              <p className="staff-small staff-muted">
                {t("pages.aLowRatingAloneIsNotA", {
                  defaultValue:
                    "A low rating alone is not a content-policy violation. Customer text and ratings cannot be rewritten here.",
                })}
              </p>
              <fieldset className="review-lock" disabled={stale}>
                <Moderation
                  key={value.review.version}
                  value={value}
                  stale={stale}
                  result={
                    result?.version === value.review.version
                      ? result.action
                      : null
                  }
                  saved={(next, action) => {
                    setValue(next);
                    setResult({ version: next.review.version, action });
                    resource.reload();
                  }}
                />
              </fieldset>
            </div>
            {section === "policy" && policy}
            {section === "history" && (
              <History key={value.review.version} id={id} />
            )}
          </SectionPanel>
        </section>
      )}
    </div>
  );
}

/** One review and its moderation (canvas board AdmReview, card #572). */
export function AdminReviewRecord() {
  const { t } = useI18n("reviews");
  const { id = "" } = useParams();
  return (
    <RecordDraftBoundary
      description={t("pages.reviewSectionsKeepYourModerationExplanationAnd", {
        defaultValue:
          "Review sections keep your moderation explanation and response. Leaving discards unsaved changes.",
      })}
    >
      <ReviewWorkspace key={id} id={id} />
    </RecordDraftBoundary>
  );
}
