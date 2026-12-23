import { ConnectionNotice } from "../ui/connection-notice";
import { OwnedTerm } from "../i18n/owned-term";
import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { ListFilters } from "../ui/list-filters";
import { StaffRefresh } from "../ui/list-rows";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { LocalTime } from "../ui/local-time";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { denied } from "../support/chat-state";
import { answerText } from "../catalog/model";
import { RecordShell } from "../ui/record-shell";
import { orderSectionPath } from "../orders/presentation";
import { Disclosure } from "../ui/primitives/disclosure";
import { RecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import "../ui/secondary.css";
import { useId, useRef, useState } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "../ui/leave-prompt.css";
import {
  Link,
  useParams,
  useSearchParams,
  useLocation,
  type Location,
} from "../portal-router";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { errorMessage, post } from "../identity/api";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { useResource } from "../orders/resource";
import { useDocumentTitle } from "../ui/page-header";
import {
  actionLabel,
  actorRole,
  historySchema,
  listingSchema,
  reviewSchema,
  stateLabel,
  stateSchema,
  type Review,
} from "./model";
export function ReviewList({ admin = false }: { admin?: boolean }) {
  return admin ? <AdminReviewList /> : <PurchaseReviewList />;
}

function reviewTone(state: Review["review"]["state"]): ListTone {
  // Staff wording (LISTS232): pending feedback is PLAYORA's move.
  if (state === "pending") return "action";
  if (state === "published") return "done";
  return "closed";
}
const reviewViews: { label: string; state: string }[] = [
  { label: "Pending moderation", state: "pending" },
  { label: "Published", state: "published" },
  { label: "Hidden", state: "hidden" },
  { label: "Rejected", state: "rejected" },
  { label: "Withdrawn", state: "withdrawn" },
  { label: "All reviews", state: "" },
];

/**
 * Review moderation queue (04 §14.1 A): status views, a DataTable whose rows
 * open the review record, and numbered pagination. Moderation itself stays
 * on the record, behind its policy check and verification.
 */
function AdminReviewList() {
  const { t, locale, formatNumber } = useI18n("reviews");
  const [params, setParams] = useSearchParams();
  // No `state` means the pending queue; `state=` (empty) means every review.
  const state = params.get("state") ?? "pending",
    after = params.get("after") ?? "",
    base = "/admin/reviews",
    resource = useResource(
      `${base}?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
      listingSchema,
    );
  type Row = Review["review"];
  const recordState = { reviewSearch: params.toString() };
  const columns: Column<Row>[] = [
    {
      key: "review",
      header: t("pages.review", { defaultValue: "Review" }),
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "rating",
      header: t("pages.rating", { defaultValue: "Rating" }),
      numeric: true,
      cell: (row) =>
        t("form.compactRating", {
          defaultValue: "{{rating}}/5",
          rating: formatNumber(row.rating),
        }),
      sortValue: (row) => row.rating,
    },
    {
      key: "status",
      header: t("pages.status", { defaultValue: "Status" }),
      cell: (row) => (
        <ListPill tone={reviewTone(row.state)}>
          {stateLabel(row.state, t)}
        </ListPill>
      ),
      sortValue: (row) => stateLabel(row.state, t),
    },
    {
      key: "order",
      header: t("pages.order", { defaultValue: "Order" }),
      cell: (row) => (
        <span className="data-table-mono">{row.order_id.slice(0, 8)}</span>
      ),
    },
    {
      key: "version",
      header: t("pages.revision", { defaultValue: "Revision" }),
      numeric: true,
      defaultHidden: true,
      cell: (row) => formatNumber(row.version),
    },
    {
      key: "updated",
      header: t("pages.updated", { defaultValue: "Updated" }),
      cell: (row) => (
        <time dateTime={row.updated_at}>
          {localDateTime(row.updated_at, locale)}
        </time>
      ),
      sortValue: (row) => row.updated_at,
    },
  ];
  return (
    <section
      className="review-moderation"
      aria-labelledby="review-moderation-title"
    >
      <h2 id="review-moderation-title">
        {t("pages.reviewModerationQueue", {
          defaultValue: "Review moderation queue",
        })}
      </h2>
      <p>
        {t("pages.moderateDocumentedContentPolicyViolationsALowRating", {
          defaultValue:
            "Moderate documented content-policy violations. A low rating alone is not a reason to hide feedback.",
        })}
      </p>
      {/* ListFilters (§6.9): every status, beside the saved views; pending
          is the default view. */}
      <ListFilters
        title={t("pages.filterReviews", { defaultValue: "Filter reviews" })}
        values={{ state }}
        defaults={{ state: "pending" }}
        fields={[
          {
            key: "state",
            label: t("pages.reviewStatus", { defaultValue: "Review status" }),
            options: [
              ["", t("pages.allStatuses", { defaultValue: "All statuses" })],
              ...stateSchema.options.map(
                (value) => [value, stateLabel(value, t)] as const,
              ),
            ],
          },
        ]}
        apply={(next) => {
          setParams((previous) => {
            const query = new URLSearchParams(previous);
            query.delete("after");
            if (next.state === "pending") query.delete("state");
            else query.set("state", next.state ?? "");
            return query;
          });
        }}
      />
      <DataTable<Row>
        id="admin-reviews"
        label={t("pages.reviews", { defaultValue: "Reviews" })}
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error, t, locale) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) =>
          t("pages.reviewName", {
            defaultValue: "review of {{game}}, {{rating}} of 5",
            game: row.game,
            rating: formatNumber(row.rating),
          })
        }
        rowLink={(row) => ({
          to: `${base}/${row.id}`,
          state: recordState,
          label: t("pages.reviewSummary", {
            defaultValue: "{{game}} · {{rating}}/5 · {{state}}",
            game: row.game,
            rating: formatNumber(row.rating),
            state: stateLabel(row.state, t),
          }),
        })}
        rowActions={(row) => [
          {
            label:
              row.state === "pending"
                ? t("pages.moderateReview", { defaultValue: "Moderate review" })
                : t("pages.openReview", { defaultValue: "Open review" }),
            to: `${base}/${row.id}`,
            state: recordState,
          },
          {
            label: t("pages.revisionHistory", {
              defaultValue: "Revision history",
            }),
            to: `${base}/${row.id}?section=history`,
            state: recordState,
          },
          {
            label: t("pages.openOrder", { defaultValue: "Open order" }),
            to: `/admin/orders/${row.order_id}`,
          },
        ]}
        toolbar={
          <>
            <SavedViews
              label={t("pages.reviewStatusViews", {
                defaultValue: "Review status views",
              })}
              views={reviewViews.map((view) => ({
                label: t(`views.${view.state || "all"}`, {
                  defaultValue: view.label,
                }),
                to:
                  view.state === "pending"
                    ? base
                    : `${base}?${new URLSearchParams({ state: view.state }).toString()}`,
                current: view.state === state,
              }))}
            />
            <StaffRefresh
              loading={resource.loading}
              requestedAt={resource.requestedAt}
              reload={resource.reload}
            />
          </>
        }
        empty={
          after
            ? {
                title: t("pages.noMoreReviews", {
                  defaultValue: "No more reviews",
                }),
                description: t("pages.thisPageIsPastTheLastReviewIn", {
                  defaultValue:
                    "This page is past the last review in this view.",
                }),
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams((previous) => {
                        const next = new URLSearchParams(previous);
                        next.delete("after");
                        return next;
                      });
                    }}
                  >
                    {t("pages.newestReviews", {
                      defaultValue: "Newest reviews",
                    })}
                  </button>
                ),
              }
            : {
                title:
                  state === "pending"
                    ? t("pages.nothingWaitingForModeration", {
                        defaultValue: "Nothing waiting for moderation",
                      })
                    : t("pages.noReviewsInThisView", {
                        defaultValue: "No reviews in this view",
                      }),
                description: t(
                  "pages.reviewsFromCompletedPaidPurchasesAppearHere",
                  {
                    defaultValue:
                      "Reviews from completed paid purchases appear here.",
                  },
                ),
              }
        }
      />
      {resource.data && resource.data.items.length > 0 && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["review", "reviews"]}
          label={t("pages.reviewPages", { defaultValue: "Review pages" })}
        />
      )}
    </section>
  );
}

/** The customer's own purchase reviews; its staff branch is unused. */
function PurchaseReviewList({ admin = false }: { admin?: boolean }) {
  const { t, formatNumber } = useI18n("reviews");
  const [params, setParams] = useSearchParams();
  const state = params.get("state") ?? (admin ? "pending" : ""),
    after = params.get("after") ?? "",
    setAfter = (v: string) => {
      setParams((q) => {
        if (v) q.set("after", v);
        else q.delete("after");
        return q;
      });
    },
    base = admin ? "/admin/reviews" : "/reviews",
    resource = useResource(
      `${base}?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
      listingSchema,
    );
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  return (
    <section
      aria-label={
        admin
          ? t("pages.reviewModerationQueue", {
              defaultValue: "Review moderation queue",
            })
          : t("pages.purchaseReviews", { defaultValue: "Purchase reviews" })
      }
    >
      {admin && (
        <h2>
          {t("pages.reviewModerationQueue", {
            defaultValue: "Review moderation queue",
          })}
        </h2>
      )}
      <p>
        {admin
          ? t("pages.moderateDocumentedContentPolicyViolationsALowRating", {
              defaultValue:
                "Moderate documented content-policy violations. A low rating alone is not a reason to hide feedback.",
            })
          : t("pages.reviewsBelongToCompletedPaidPurchasesYouCan", {
              defaultValue:
                "You can review a purchase once it is paid and complete. Edit or withdraw your feedback from that order.",
            })}
      </p>
      <Select
        label={t("pages.reviewStatus", { defaultValue: "Review status" })}
        value={state}
        change={(value) => {
          setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set("state", value);
            next.delete("after");
            return next;
          });
        }}
        options={[
          ["", t("pages.allStatuses", { defaultValue: "All statuses" })],
          ...stateSchema.options.map(
            (value) => [value, stateLabel(value, t)] as const,
          ),
        ]}
      />
      {admin && (
        <StaffRefresh
          loading={resource.loading}
          requestedAt={resource.requestedAt}
          reload={resource.reload}
        />
      )}
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("pages.loadingReviews", { defaultValue: "Loading reviews…" })}
        </p>
      )}
      {resource.data && (
        <>
          <ul className="secondary-list review-list">
            {resource.data.items.map((row) => (
              <li key={row.id}>
                <Link
                  to={`${base}/${row.id}`}
                  state={{ reviewSearch: params.toString() }}
                >
                  {t("pages.reviewSummary", {
                    defaultValue: "{{game}} · {{rating}}/5 · {{state}}",
                    game: row.game,
                    rating: formatNumber(row.rating),
                    state: stateLabel(row.state, t),
                  })}
                </Link>
                <time dateTime={row.updated_at}>
                  <LocalTime value={row.updated_at} />
                </time>
              </li>
            ))}
          </ul>
          {!resource.data.items.length && (
            <p>
              {t("pages.noReviewsInThisView", {
                defaultValue: "No reviews in this view",
              })}{" "}
              {!admin && (
                <Link to="/orders">
                  {t("pages.openAnEligibleCompletedOrderToLeave", {
                    defaultValue:
                      "Open an eligible completed order to leave feedback",
                  })}
                </Link>
              )}
            </p>
          )}
          {resource.data.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              {t("pages.moreReviews", { defaultValue: "More reviews" })}
            </Action>
          )}
        </>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("pages.newestReviews", { defaultValue: "Newest reviews" })}
        </Action>
      )}
    </section>
  );
}
function History({ id, admin }: { id: string; admin: boolean }) {
  const { t, formatNumber } = useI18n("reviews");
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/reviews/${encodeURIComponent(id)}/history?after=${String(after)}`,
      historySchema,
    );
  return (
    <section className="catalog-section">
      <h2 className="section-heading">
        {t("pages.reviewRevisionHistory", {
          defaultValue: "Review revision history",
        })}
      </h2>
      <ErrorNotice error={resource.error} />
      {resource.data && (
        <>
          <ol>
            {resource.data.revisions.map((row) => (
              <li key={row.version}>
                <Disclosure
                  summary={
                    <>
                      {t("pages.historyRating", {
                        defaultValue: "{{action}} · {{rating}}/5 · ",
                        action: actionLabel(row.action, t),
                        rating: formatNumber(row.rating),
                      })}
                      <LocalTime value={row.created_at} />
                    </>
                  }
                >
                  <p>
                    {t("pages.historyActor", {
                      defaultValue: "{{state}} · {{role}}",
                      state: stateLabel(row.state, t),
                      role: actorRole(row.actor_role, t),
                    })}
                  </p>
                  <p className="preserve-lines" dir="auto">
                    {row.body}
                  </p>
                  {row.response && (
                    <p className="preserve-lines" dir="auto">
                      {t("pages.response", {
                        defaultValue: "PLAYORA response: {{response}}",
                        response: row.response,
                      })}
                    </p>
                  )}
                  {admin && row.internal_reason && (
                    <p className="preserve-lines" dir="auto">
                      {t("pages.internalNote", {
                        defaultValue: "Internal moderation note: {{note}}",
                        note: row.internal_reason,
                      })}
                    </p>
                  )}
                  <p className="preserve-lines" dir="auto">
                    {t("pages.acceptedPublicationPolicy", {
                      defaultValue: "Accepted publication policy",
                    })}{" "}
                    <OwnedTerm value={row.policy.policy.content} accepted />
                  </p>
                </Disclosure>
              </li>
            ))}
          </ol>
          {resource.data.revisions.length === 50 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.revisions.at(-1)?.version ?? 0);
              }}
            >
              {t("pages.laterRevisions", { defaultValue: "Later revisions" })}
            </Action>
          )}
        </>
      )}
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          {t("pages.firstRevisions", { defaultValue: "First revisions" })}
        </Action>
      )}
    </section>
  );
}
function Moderation({
  value,
  reload,
  saved,
}: {
  value: Review;
  reload: () => void;
  saved: (value: Review) => void;
}) {
  const { t } = useI18n("reviews");
  const rejectId = useId();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState(""),
    [reason, setReason] = useState(""),
    [response, setResponse] = useState(value.response),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    state = value.review.state;
  useRecordDraft(
    !!note || !!reason || checked || response !== value.response,
    busy,
  );
  // The fields each decision needs; a failure names them on the form.
  function check(action: string) {
    if (action !== "respond") requireText("note", note, 1, 2000, t);
    if (action === "respond") requireText("response", response, 1, 2000, t);
    rejectInvalidFields(
      [
        ...(["publish", "respond"].includes(action) && !checked
          ? [
              {
                path: "policy_checked",
                message: localizedText(
                  "reviews:pages.reviewAndConfirmThePublicationPolicy",
                  {
                    defaultValue: "Review and confirm the publication policy.",
                  },
                ),
              },
            ]
          : []),
        ...(["hide", "reject"].includes(action) && !reason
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
      ],
      t,
    );
  }
  async function change(action: string) {
    setBusy(true);
    setError(null);
    try {
      check(action);
      const result = await post(
        `/admin/reviews/${value.review.id}/${action}`,
        {
          version: value.review.version,
          policy_checked: checked,
          reason_code: reason,
          note,
          response,
        },
        reviewSchema,
      );
      saved(result);
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (state === "withdrawn")
    return (
      <p>
        {t("pages.theCustomerWithdrewThisReviewStaffCannot", {
          defaultValue:
            "The customer withdrew this review. Staff cannot republish it.",
        })}
      </p>
    );
  return (
    <ActionFields error={error} busy={busy}>
      {/* R-088 (round 10, H1): moderation is not offered on a phone. */}
      <section className="catalog-section" data-edit-entry>
        <h2 className="section-heading">
          {t("pages.publicationDecision", {
            defaultValue: "Publication decision",
          })}
        </h2>
        <ErrorNotice error={error} />
        <fieldset disabled={busy}>
          <legend>
            {t("pages.moderationControls", {
              defaultValue: "Moderation controls",
            })}
          </legend>
          <Text
            name="note"
            label={t("pages.internalModerationExplanation", {
              defaultValue: "Internal moderation explanation",
            })}
            multiline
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
          {state !== "published" && (
            <Action
              variant="primary"
              disabled={busy}
              onClick={() => {
                void change("publish");
              }}
            >
              {t("pages.publishCustomerReview", {
                defaultValue: "Publish customer review",
              })}
            </Action>
          )}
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
              [
                "privacy",
                t("pages.personalDataOrCredentials", {
                  defaultValue: "Personal data or credentials",
                }),
              ],
              ["spam", t("pages.spam", { defaultValue: "Spam" })],
              [
                "abuse",
                t("pages.abusiveContent", { defaultValue: "Abusive content" }),
              ],
              [
                "off_topic",
                t("pages.unrelatedContent", {
                  defaultValue: "Unrelated content",
                }),
              ],
            ]}
          />
          {state === "published" ? (
            <Action
              disabled={busy}
              onClick={() => {
                void change("hide");
              }}
            >
              {t("pages.hideCustomerReview", {
                defaultValue: "Hide customer review",
              })}
            </Action>
          ) : (
            state !== "rejected" && (
              // Y6: destructive, so not a jade primary, and it asks first (L8, S3).
              <Action
                variant="destructive"
                disabled={busy}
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
              </Action>
            )
          )}
          <p>
            {t("pages.aLowRatingAloneIsNotA", {
              defaultValue:
                "A low rating alone is not a content-policy violation. Customer text and ratings cannot be rewritten here.",
            })}
          </p>
          {rejecting && (
            <Dialog
              role="alertdialog"
              className="leave-prompt"
              size="sm"
              aria-labelledby={`${rejectId}-title`}
              initialFocus="heading"
              returnFocus
              onCancel={() => {
                setRejecting(false);
              }}
            >
              <h2 id={`${rejectId}-title`} tabIndex={-1}>
                {t("pages.rejectThisReview", {
                  defaultValue: "Reject this review?",
                })}
              </h2>
              <ConnectionNotice />
              <p>
                {t("pages.itWonTBePublished", {
                  defaultValue: "It won’t be published.",
                })}
              </p>
              <div className="leave-prompt-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="primary"
                  onClick={() => {
                    setRejecting(false);
                  }}
                >
                  {t("pages.keepReviewing", { defaultValue: "Keep reviewing" })}
                </button>
                <button
                  type="button"
                  className="btn leave-prompt-leave"
                  data-variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setRejecting(false);
                    void change("reject");
                  }}
                >
                  {t("pages.rejectCustomerReview", {
                    defaultValue: "Reject customer review",
                  })}
                </button>
              </div>
            </Dialog>
          )}
          {state === "published" && (
            <>
              <Text
                name="response"
                label={t("pages.publicPLAYORAResponse", {
                  defaultValue: "Public PLAYORA response",
                })}
                multiline
                value={response}
                change={setResponse}
              />
              <Action
                variant="primary"
                disabled={busy}
                onClick={() => {
                  void change("respond");
                }}
              >
                {t("pages.publishStaffResponse", {
                  defaultValue: "Publish staff response",
                })}
              </Action>
            </>
          )}
        </fieldset>
      </section>
    </ActionFields>
  );
}
export function ReviewDetail({ admin = false }: { admin?: boolean }) {
  const { t } = useI18n("reviews");
  const { id = "" } = useParams();
  return (
    <RecordDraftBoundary
      record={t("pages.reviewNoun", { defaultValue: "review" })}
      description={t("pages.reviewSectionsKeepYourModerationExplanationAnd", {
        defaultValue:
          "Review sections keep your moderation explanation and response. Leaving discards unsaved changes.",
      })}
    >
      <ReviewWorkspace key={id} id={id} admin={admin} />
    </RecordDraftBoundary>
  );
}
function ReviewWorkspace({ id, admin }: { id: string; admin: boolean }) {
  const { t, locale, formatNumber } = useI18n("reviews");
  const resource = useResource(
    `${admin ? "/admin" : ""}/reviews/${encodeURIComponent(id)}`,
    reviewSchema,
  );
  const [saved, setSaved] = useState<Review | null>(null);
  const workspace = useRef<HTMLElement>(null);
  if (denied(resource.error) && saved) setSaved(null);
  else if (!saved && resource.data) setSaved(resource.data);
  // Round 13 (M3): the document title follows the h1.
  useDocumentTitle(
    t("pages.reviewDocumentTitle", {
      defaultValue: "Review {{reference}}",
      reference: id.slice(0, 8),
    }),
  );
  const value = saved,
    stale = !!(
      value &&
      resource.data &&
      value.review.version !== resource.data.review.version
    );
  const location: Location<unknown> = useLocation();
  const raw =
    location.state &&
    typeof location.state === "object" &&
    "reviewSearch" in location.state &&
    typeof location.state.reviewSearch === "string"
      ? location.state.reviewSearch
      : "";
  const input = new URLSearchParams(raw),
    query = new URLSearchParams();
  const status = input.get("state"),
    after = input.get("after");
  if (
    status !== null &&
    (status === "" || stateSchema.safeParse(status).success)
  )
    query.set("state", status);
  if (after && /^[a-zA-Z0-9_-]{1,180}$/.test(after)) query.set("after", after);
  const base = admin ? "/admin/reviews" : "/reviews";
  return (
    <section
      className="secondary-workspace"
      ref={workspace}
      data-review-pending={!value || !!resource.error || undefined}
    >
      {stale && !resource.error && (
        <section role="alert" className="catalog-section">
          <p>
            {t("pages.thisReviewHasANewerRevisionYour", {
              defaultValue:
                "This review has a newer revision. Your unsaved moderation text is preserved. Loading the current review discards those changes.",
            })}
          </p>
          <Action
            disabled={resource.loading}
            onClick={() => {
              if (resource.data) setSaved(resource.data);
            }}
          >
            {t("pages.discardModerationDraftAndLoadCurrentReview", {
              defaultValue: "Discard moderation draft and load current review",
            })}
          </Action>
        </section>
      )}
      {/* Round 13 (M3): the 8-character reference in the h1, as the other
              records; the full ID stays in the meta line. */}
      <RecordShell
        id={id}
        title={t("pages.review", { defaultValue: "Review" })}
        workspace={admin ? "Admin workspace" : "My account"}
        compactReference
        status={
          resource.error ? (
            <>
              <ErrorNotice error={resource.error} />
              <Action
                variant="secondary"
                disabled={resource.loading}
                onClick={() => {
                  workspace.current
                    ?.querySelector("h1")
                    ?.focus({ preventScroll: true });
                  resource.reload();
                }}
              >
                {resource.loading
                  ? t("pages.tryingAgain", { defaultValue: "Trying again…" })
                  : t("pages.tryAgain", { defaultValue: "Try again" })}
              </Action>
            </>
          ) : value ? (
            <>
              <p>
                {t("pages.reviewSummary", {
                  defaultValue: "{{game}} · {{rating}}/5 · {{state}}",
                  game: value.review.game,
                  rating: formatNumber(value.review.rating),
                  state: stateLabel(value.review.state, t),
                })}
                {" · "}
                <span className="mono">{id}</span>
              </p>
              {/* Round 14 (S4): Refresh is quiet, in the meta line, as on
                    the other records; it never heads the page. */}
              <button
                type="button"
                className="btn"
                data-variant="quiet"
                data-size="sm"
                disabled={resource.loading}
                onClick={resource.reload}
              >
                {resource.loading
                  ? t("pages.refreshingReview", {
                      defaultValue: "Refreshing review…",
                    })
                  : t("pages.refreshReview", {
                      defaultValue: "Refresh review",
                    })}
              </button>
            </>
          ) : (
            <span role="status">
              {t("pages.loadingReview", { defaultValue: "Loading review…" })}
            </span>
          )
        }
        // Round 14 (S4): one way back. On admin the breadcrumb (or its
        // "← Reviews" on a phone) leads back, as on the order record.
        back={
          admin
            ? undefined
            : {
                to: base + (query.size ? `?${query.toString()}` : ""),
                label: t("pages.backToReviewList", {
                  defaultValue: "Back to review list",
                }),
              }
        }
        sections={[
          {
            id: "overview",
            label: admin
              ? t("pages.overviewModeration", {
                  defaultValue: "Overview & moderation",
                })
              : t("pages.overview", { defaultValue: "Overview" }),
          },
          {
            id: "policy",
            label: t("pages.acceptedPolicy", {
              defaultValue: "Accepted policy",
            }),
          },
          {
            id: "history",
            label: t("pages.history", { defaultValue: "History" }),
          },
        ]}
        keepMounted={["overview"]}
      >
        {(section) =>
          value && (
            <fieldset
              hidden={!!resource.error}
              disabled={resource.loading || stale}
            >
              {section === "overview" && (
                <>
                  <legend>
                    {t("pages.purchaseReview", {
                      defaultValue: "Purchase review",
                    })}
                  </legend>
                  <p className="preserve-lines" dir="auto">
                    {value.body}
                  </p>
                  <dl>
                    {value.policy.policy.fields.map((field) => {
                      const answer = value.answers[field.key];
                      return answer === undefined ? null : (
                        <div key={field.key}>
                          <dt>{field.label}</dt>
                          <dd>{answerText(answer, t, locale)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  <Link
                    to={
                      // 03 §3.1: a customer's Progress is a path; the staff
                      // record keeps ?section= (round 37).
                      (admin
                        ? `/admin/orders/${value.review.order_id}?section=fulfillment`
                        : orderSectionPath(value.review.order_id, "progress")) +
                      "#purchase-review"
                    }
                  >
                    {admin
                      ? t("pages.reviewOriginalPurchase", {
                          defaultValue: "Review original purchase",
                        })
                      : t("pages.editOrWithdrawFromYourPurchase", {
                          defaultValue: "Edit or withdraw from your purchase",
                        })}
                  </Link>
                  <p>
                    <Link to={`/games/${value.review.slug}/reviews`}>
                      {t("pages.publishedGameReviews", {
                        defaultValue: "Published game reviews",
                      })}
                    </Link>
                  </p>
                  {value.response && (
                    <section
                      aria-label={t("pages.pLAYORAResponse", {
                        defaultValue: "PLAYORA response",
                      })}
                    >
                      <h2 className="section-heading">
                        {t("pages.pLAYORAResponse", {
                          defaultValue: "PLAYORA response",
                        })}
                      </h2>
                      <p className="preserve-lines" dir="auto">
                        {value.response}
                      </p>
                    </section>
                  )}
                  {admin && (
                    <>
                      {value.internal_reason && (
                        <p className="preserve-lines" dir="auto">
                          {t("pages.internalNote", {
                            defaultValue: "Internal moderation note: {{note}}",
                            note: value.internal_reason,
                          })}
                        </p>
                      )}
                      <Moderation
                        key={value.review.version}
                        value={value}
                        reload={resource.reload}
                        saved={setSaved}
                      />
                    </>
                  )}
                </>
              )}
              {section === "policy" && (
                <section
                  aria-label={t("pages.acceptedReviewPublicationPolicy", {
                    defaultValue: "Accepted review publication policy",
                  })}
                >
                  <h2 className="section-heading">
                    {t("pages.acceptedPublicationPolicy", {
                      defaultValue: "Accepted publication policy",
                    })}
                  </h2>
                  <p className="preserve-lines" dir="auto">
                    <OwnedTerm value={value.policy.policy.content} accepted />
                  </p>
                </section>
              )}
              {section === "history" && (
                <History key={value.review.version} id={id} admin={admin} />
              )}
            </fieldset>
          )
        }
      </RecordShell>
    </section>
  );
}
