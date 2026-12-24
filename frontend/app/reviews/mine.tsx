import { type ReactNode, useEffect, useRef, useState } from "react";
import { Trans } from "react-i18next";
import { z } from "zod";
import { Select } from "../catalog/controls";
import { OwnedTerm } from "../i18n/owned-term";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "../portal-router";
import { denied } from "../support/chat-state";
import { PanelState, RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { ListPager, ListPill, ListSkeleton } from "../ui/list-rows";
import { useListRetry } from "../ui/list-retry";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { useDocumentTitle } from "../ui/page-header";
import { useRecoverFocus } from "../ui/recover-focus";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { LedgerTable, WalletHead } from "../wallet/ledger";
import { useReviewDraft } from "./draft";
import {
  historySchema,
  listingSchema,
  orderReviewSchema,
  reviewSchema,
  type OrderReview,
  type Review,
} from "./model";
import {
  Answers,
  ReviewTabs,
  RevisionText,
  SectionPanel,
  changesRequested,
  customerState,
  useReviewList,
  useSection,
} from "./parts";
import { ReviewStars } from "./stars";
import "./mine.css";

// The form brings the game's questions; the list and the history do without.
type Form = typeof import("./form");
let loadedForm: Form | undefined;
const loadForm = async () => (loadedForm = await import("./form"));
/** Loads beside the page or its answers, not after them. */
const loadFormAhead = () => {
  loadForm().catch(() => undefined);
};

/** Not `lazy`: React keeps a Suspense fallback up for 300 ms, even when the
    code is already here. */
function WithForm({
  fallback = <Loading />,
  children,
}: {
  fallback?: ReactNode;
  children: (form: Form) => ReactNode;
}) {
  const [form, setForm] = useState(loadedForm);
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  useEffect(() => {
    if (!form)
      loadForm().then(setForm, (error: unknown) => {
        setFailed({ error });
      });
  }, [form]);
  // The page's error boundary takes it, as it does for a lazy component.
  if (failed) throw failed.error;
  return form ? children(form) : fallback;
}

function Loading() {
  const { t } = useI18n("reviews");
  return (
    <ListSkeleton
      label={t("pages.loadingReview", { defaultValue: "Loading review…" })}
      variant="rows"
    />
  );
}

/** The last good read stays while another runs, so nothing typed is lost. The
    buyer's own save stands until a read has caught up with it. */
function useLatest<T>(
  { data, error }: { data: T | null; error: unknown },
  version: (value: T) => number,
) {
  const [value, setValue] = useState<T | null>(null);
  if (denied(error) && value) setValue(null);
  else if (
    data &&
    data !== value &&
    (!value || version(data) >= version(value))
  )
    setValue(data);
  return [value, setValue] as const;
}
const recordVersion = (value: Review) => value.review.version;
const orderVersion = (value: OrderReview) => value.review?.review.version ?? 0;

/** The customer's own reviews (canvas board MyReviews, card #572). */
export function MyReviews() {
  const { t, formatNumber } = useI18n("reviews");
  const [params, setParams] = useSearchParams();
  const asked = params.get("state") ?? "",
    after = params.get("after") ?? "";
  // Links from before the two shared one filter.
  const state = ["hidden", "rejected"].includes(asked)
    ? changesRequested
    : asked;
  const resource = useResource(
    `/reviews?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
    listingSchema,
  );
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const { region, retry } = useListRetry<HTMLDivElement>(
    params.toString(),
    resource,
  );
  const rows = resource.data?.items;
  const apply = (next: Record<string, string>) => {
    setParams((previous) => {
      const query = new URLSearchParams(previous);
      query.delete("after");
      for (const [key, value] of Object.entries(next))
        if (value) query.set(key, value);
        else query.delete(key);
      return query;
    });
  };
  const heads = {
    review: t("pages.review", { defaultValue: "Review" }),
    rating: t("pages.rating", { defaultValue: "Rating" }),
    status: t("pages.status", { defaultValue: "Status" }),
    order: t("pages.order", { defaultValue: "Order" }),
    revision: t("pages.revision", { defaultValue: "Revision" }),
  };
  return (
    <div className="wl-page review-list-page" ref={region}>
      <WalletHead
        title={t("mine.yourPurchaseReviews", {
          defaultValue: "Your purchase reviews",
        })}
        lead={t("mine.reviewsFromCompletedPaidPurchases", {
          defaultValue: "Reviews from completed paid purchases.",
        })}
      />
      <div className="review-filter">
        <Select
          label={t("pages.reviewStatus", { defaultValue: "Review status" })}
          value={state}
          change={(value) => {
            apply({ state: value });
          }}
          options={[
            ["", t("views.all", { defaultValue: "All reviews" })],
            ["published", customerState("published", t)[0]],
            ["pending", customerState("pending", t)[0]],
            [changesRequested, customerState("hidden", t)[0]],
            ["withdrawn", customerState("withdrawn", t)[0]],
          ]}
        />
      </div>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("mine.weCouldnTLoadYourReviews", {
            defaultValue: "We couldn’t load your reviews.",
          })}
          retry={retry}
          busy={resource.loading}
        />
      ) : !rows ? (
        <ListSkeleton
          label={t("pages.loadingReviews", {
            defaultValue: "Loading reviews…",
          })}
          variant="rows"
        />
      ) : rows.length ? (
        <section className="ui-card review-table-card">
          <LedgerTable
            label={t("pages.purchaseReviews", {
              defaultValue: "Purchase reviews",
            })}
          >
            <thead>
              <tr>
                <th scope="col" data-w="27">
                  {heads.review}
                </th>
                <th scope="col" data-w="13">
                  {heads.rating}
                </th>
                <th scope="col" data-w="24">
                  {heads.status}
                </th>
                <th scope="col" data-w="12">
                  {heads.order}
                </th>
                <th scope="col" data-w="9">
                  {heads.revision}
                </th>
                <th scope="col" data-w="15">
                  <span className="ui-visually-hidden">
                    {t("ui:dataTable.actions", { defaultValue: "Actions" })}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const [label, tone] = customerState(row.state, t, row.closed);
                const product = row.title ?? row.game;
                return (
                  <tr key={row.id}>
                    <td data-primary data-label={heads.review}>
                      <bdi>{product}</bdi>
                      {row.title && row.title !== row.game && (
                        <>
                          {" · "}
                          <bdi>{row.game}</bdi>
                        </>
                      )}
                    </td>
                    <td data-label={heads.rating}>
                      <ReviewStars rating={row.rating} />
                    </td>
                    <td data-label={heads.status}>
                      <ListPill tone={tone}>{label}</ListPill>
                    </td>
                    <td data-label={heads.order}>
                      <Link className="wl-ref" to={`/orders/${row.order_id}`}>
                        <bdi>{row.order_id.slice(0, 8)}</bdi>
                      </Link>
                    </td>
                    <td data-label={heads.revision}>
                      {formatNumber(row.version)}
                    </td>
                    <td className="wl-action-cell">
                      <Link
                        data-list-result
                        className="wl-link"
                        to={`/reviews/${row.id}`}
                        state={{
                          reviewSearch: params.toString(),
                          reviewOrder: row.order_id,
                        }}
                        onClick={() => {
                          // A task later: the page's own file goes first.
                          setTimeout(loadFormAhead);
                        }}
                        aria-label={t("mine.openReviewOf", {
                          defaultValue: "Open review of {{product}}",
                          product,
                        })}
                      >
                        {t("pages.openReview", {
                          defaultValue: "Open review",
                        })}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </LedgerTable>
        </section>
      ) : state || after ? (
        <PanelState
          kind="empty"
          icon="star"
          title={
            after
              ? t("pages.noMoreReviews", { defaultValue: "No more reviews" })
              : t("mine.noReviewsWithThisStatus", {
                  defaultValue: "No reviews with this status",
                })
          }
          description={
            after
              ? t("pages.thisPageIsPastTheLastReviewIn", {
                  defaultValue:
                    "This page is past the last review in this view.",
                })
              : t("mine.chooseAnotherStatus", {
                  defaultValue: "Choose another status or show all reviews.",
                })
          }
        >
          {!after && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              onClick={() => {
                // This button leaves with the empty panel.
                region.current?.querySelector("select")?.focus();
                apply({ state: "" });
              }}
            >
              {t("mine.clearFilters", { defaultValue: "Clear filters" })}
            </button>
          )}
        </PanelState>
      ) : (
        <PanelState
          kind="empty"
          icon="star"
          title={t("public.noReviewsYet", { defaultValue: "No reviews yet" })}
          description={t("mine.youCanReviewAPurchase", {
            defaultValue:
              "You can review a purchase once it is paid and complete.",
          })}
        >
          <Link className="btn" data-variant="secondary" to="/orders">
            {t("mine.viewYourOrders", { defaultValue: "View your orders" })}
          </Link>
        </PanelState>
      )}
      {(after || resource.data?.next) && !resource.error && (
        <ListPager>
          {after ? (
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              onClick={() => {
                apply({});
              }}
            >
              <Icon name="arrow-left" size="sm" directional />
              {t("pages.newestReviews", { defaultValue: "Newest reviews" })}
            </button>
          ) : (
            <span />
          )}
          {resource.data?.next && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              onClick={() => {
                apply({ after: resource.data?.next ?? "" });
              }}
            >
              {t("public.olderReviews", { defaultValue: "Older reviews" })}
              <Icon name="arrow-right" size="sm" directional />
            </button>
          )}
        </ListPager>
      )}
    </div>
  );
}

function History({ id, closed }: { id: string; closed: boolean }) {
  const { t, formatNumber } = useI18n("reviews");
  const [after, setAfter] = useState(0);
  const resource = useResource(
    `/reviews/${encodeURIComponent(id)}/history?after=${String(after)}`,
    historySchema,
  );
  const rows = resource.data?.revisions;
  const heads = {
    revision: t("pages.revision", { defaultValue: "Revision" }),
    rating: t("pages.rating", { defaultValue: "Rating" }),
    status: t("pages.status", { defaultValue: "Status" }),
    date: t("mine.date", { defaultValue: "Date" }),
  };
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={t("pages.couldNotLoadThisReview", {
          defaultValue: "We couldn’t load this review.",
        })}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (!rows)
    return (
      <ListSkeleton
        label={t("pages.loadingHistory", { defaultValue: "Loading history…" })}
        variant="rows"
      />
    );
  return (
    <section className="ui-card review-response-card">
      <h2>{t("pages.history", { defaultValue: "History" })}</h2>
      <LedgerTable
        label={t("pages.reviewRevisionHistory", {
          defaultValue: "Review revision history",
        })}
      >
        <thead>
          <tr>
            <th scope="col" data-w="20">
              {heads.revision}
            </th>
            <th scope="col" data-w="20">
              {heads.rating}
            </th>
            <th scope="col" data-w="30">
              {heads.status}
            </th>
            <th scope="col" data-w="30">
              {heads.date}
            </th>
          </tr>
        </thead>
        {rows.map((row) => {
          const [label, tone] = customerState(row.state, t, closed);
          return (
            <tbody key={row.version} className="review-history-row">
              <tr>
                <td data-primary data-label={heads.revision}>
                  {formatNumber(row.version)}
                </td>
                <td data-label={heads.rating}>{formatNumber(row.rating)}</td>
                <td data-label={heads.status}>
                  <ListPill tone={tone}>{label}</ListPill>
                </td>
                <td data-label={heads.date}>
                  <LocalTime value={row.created_at} />
                </td>
              </tr>
              <tr>
                <td data-primary colSpan={4}>
                  <RevisionText row={row} />
                </td>
              </tr>
            </tbody>
          );
        })}
      </LedgerTable>
      {(after > 0 || rows.length === 50) && (
        <div className="wl-pager">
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
          {rows.length === 50 && (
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
    </section>
  );
}

/** The review's text, its state, and what its buyer may still do with it. */
function Feedback({
  value,
  sent,
  saved,
  reload,
  refreshing,
  failed,
}: {
  value: OrderReview;
  /** The buyer just sent or withdrew this review here. */
  sent: boolean;
  saved: (review: Review) => void;
  reload: () => void;
  refreshing: boolean;
  /** The last read of it failed. */
  failed: boolean;
}) {
  const { t, i18n } = useI18n("reviews");
  const draft = useReviewDraft(value, reload);
  const version = value.review?.review.version;
  const heading = useRef<HTMLHeadingElement>(null);
  const withdrawn = useRef<HTMLDivElement>(null);
  // The pressed button leaves with the old revision, and focus with it.
  useRecoverFocus(version, () => withdrawn.current ?? heading.current);
  // The confirm outlives the refresh that opens a fresh form under it.
  const [confirming, setConfirming] = useState(false);
  useRecoverFocus(confirming, () => (confirming ? null : heading.current));
  const review = value.review;
  if (confirming && review?.review.state === "withdrawn") setConfirming(false);
  if (!review) return null;
  const { state, rating } = review.review;
  const unpublished = state === "hidden" || state === "rejected";
  const [label, tone] = customerState(state, t, !value.eligible);
  const actions = { saved, draft, refreshing };
  const withdraw = state !== "withdrawn" && (
    <Button
      variant="destructive"
      disabled={draft.sending}
      aria-haspopup="dialog"
      onClick={() => {
        setConfirming(true);
      }}
    >
      {t("form.withdrawMyReview", { defaultValue: "Withdraw my review" })}
    </Button>
  );
  const withdrawnOn = state === "withdrawn" && (
    <div ref={withdrawn} tabIndex={-1} className="review-withdrawn">
      <Note tone="info">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey={value.eligible ? "mine.withdrewCanEdit" : "mine.withdrew"}
          defaults={
            value.eligible
              ? "You withdrew this review on <time/>. It isn’t public. You can edit it and send it again."
              : "You withdrew this review on <time/>. It isn’t public."
          }
          components={{
            time: <LocalTime value={review.review.updated_at} style="date" />,
          }}
        />
      </Note>
    </div>
  );
  return (
    <section className="ui-card review-feedback-card">
      <div className="wl-card-head">
        <h2 ref={heading} tabIndex={-1}>
          {value.eligible
            ? t("form.editPurchaseFeedback", {
                defaultValue: "Edit purchase feedback",
              })
            : t("form.yourPurchaseReview", {
                defaultValue: "Your purchase review",
              })}
        </h2>
        <ListPill tone={tone}>{label}</ListPill>
      </div>
      {unpublished && value.eligible && (
        <Note tone="warning">
          {t("mine.thisReviewIsnTPublic", {
            defaultValue:
              "This review isn’t public. Edit it to follow the review policy, then send it again.",
          })}
        </Note>
      )}
      {(value.eligible || draft.dirty) && withdrawnOn}
      {value.eligible || draft.dirty ? (
        <WithForm>
          {({ ReviewEditor }) => (
            <ReviewEditor
              key={draft.key}
              value={value}
              {...actions}
              saved={(next) => {
                draft.release();
                saved(next);
              }}
              sent={
                sent &&
                state === "pending" && (
                  <Note icon="check">
                    {t("mine.sentFirst", {
                      defaultValue: "Sent. We check it before it is published.",
                    })}
                  </Note>
                )
              }
            >
              {withdraw}
            </ReviewEditor>
          )}
        </WithForm>
      ) : (
        <>
          <ReviewStars rating={rating} all />
          <p className="preserve-lines" dir="auto">
            {review.body}
          </p>
          <Answers value={review} />
          {withdrawnOn || (
            <>
              <Note tone="info">
                {t("mine.thisPurchaseCanTBeReviewedNow", {
                  defaultValue:
                    "This purchase can’t be reviewed right now. You can still withdraw your review.",
                })}
              </Note>
              <div className="review-editor-actions">{withdraw}</div>
            </>
          )}
        </>
      )}
      {confirming && (
        <WithForm fallback={null}>
          {({ WithdrawReview }) => (
            <WithdrawReview
              value={value}
              {...actions}
              failed={failed}
              close={() => {
                setConfirming(false);
              }}
            />
          )}
        </WithForm>
      )}
    </section>
  );
}

/** The order a link to a review names, so both are read at once (card #941).
    Only a head start: the review itself says which order it belongs to. */
const linkedOrder = (state: unknown) =>
  z.object({ reviewOrder: z.uuid() }).safeParse(state).data?.reviewOrder;

function Workspace({ id }: { id: string }) {
  const { t } = useI18n("reviews");
  const record = useResource(
    `/reviews/${encodeURIComponent(id)}`,
    reviewSchema,
  );
  // A failed re-read hides nothing the buyer typed; lost access does.
  const [seen, setSeen] = useLatest(record, recordVersion);
  const arrived: unknown = useLocation().state;
  // Sent from the first-review form, which then opens this page.
  const [sent, setSent] = useState(
    typeof arrived === "object" && !!arrived && "reviewSent" in arrived,
  );
  const orderID =
    seen?.review.order_id ?? (record.error ? undefined : linkedOrder(arrived));
  const section = useSection();
  const back = useReviewList("/reviews");
  const page = useRef<HTMLDivElement>(null);
  useRecoverFocus(!!record.error, () =>
    record.error ? null : page.current?.querySelector("h1"),
  );
  return (
    <div ref={page} className="wl-page">
      <Link className="wl-link" to={back}>
        <Icon name="arrow-left" size="sm" directional />
        {t("pages.backToReviewList", { defaultValue: "Back to review list" })}
      </Link>
      <WalletHead
        title={t("mine.purchaseReviewHistory", {
          defaultValue: "Purchase review history",
        })}
        lead={
          seen ? (
            <>
              <OwnedTerm value={seen.review.game} />
              {" · "}
              {t("pages.reviewDocumentTitle", {
                defaultValue: "Review {{reference}}",
                reference: id.slice(0, 8),
              })}
              {" · "}
              <Link className="wl-ref" to={`/orders/${seen.review.order_id}`}>
                <bdi>{seen.review.order_id.slice(0, 8)}</bdi>
              </Link>
            </>
          ) : (
            t("pages.reviewDocumentTitle", {
              defaultValue: "Review {{reference}}",
              reference: id.slice(0, 8),
            })
          )
        }
      />
      {!!record.error && (
        <RegionError
          error={record.error}
          message={t("pages.couldNotLoadThisReview", {
            defaultValue: "We couldn’t load this review.",
          })}
          retry={record.reload}
          busy={record.loading}
        />
      )}
      {!seen && !record.error && <Loading />}
      {seen && (
        <ReviewTabs
          overview={t("pages.overview", { defaultValue: "Overview" })}
        />
      )}
      {orderID && (
        <SectionPanel>
          <div className="review-overview" hidden={section !== "overview"}>
            <Editable
              key={orderID}
              orderID={orderID}
              shown={!!seen}
              sent={sent}
              reload={record.reload}
              saved={(review) => {
                setSeen(review);
                setSent(true);
                record.reload();
              }}
            />
            {seen?.review.state === "published" && seen.response && (
              <section className="ui-card review-response-card">
                <h2>
                  {t("pages.pLAYORAResponse", {
                    defaultValue: "PLAYORA response",
                  })}
                </h2>
                <p className="wl-muted preserve-lines" dir="auto">
                  {seen.response}
                </p>
              </section>
            )}
            {seen?.review.state === "published" && (
              <Link
                className="wl-link"
                to={`/games/${seen.review.slug}/reviews`}
              >
                {t("pages.publishedGameReviews", {
                  defaultValue: "Published game reviews",
                })}
              </Link>
            )}
          </div>
          {seen && section === "policy" && (
            <section className="ui-card review-response-card">
              <h2>
                {t("pages.acceptedPolicy", {
                  defaultValue: "Accepted policy",
                })}
              </h2>
              <p className="wl-muted preserve-lines" dir="auto">
                <OwnedTerm value={seen.policy.policy.content} accepted />
              </p>
            </section>
          )}
          {seen && section === "history" && (
            <History
              key={seen.review.version}
              id={id}
              closed={!!seen.review.closed}
            />
          )}
        </SectionPanel>
      )}
    </div>
  );
}

/** The live purchase: whether it may still be edited, and under which policy. */
function Editable({
  orderID,
  shown,
  sent,
  saved,
  reload,
}: {
  orderID: string;
  /** Read ahead of the review; nothing shows until that has arrived. */
  shown: boolean;
  sent: boolean;
  saved: (review: Review) => void;
  /** Reads the rest of the record again: response, policy, history. */
  reload: () => void;
}) {
  const { t } = useI18n("reviews");
  const resource = useResource(
    `/orders/${encodeURIComponent(orderID)}/review`,
    orderReviewSchema,
  );
  const [value, setValue] = useLatest(resource, orderVersion);
  useRecoverFocus(!!resource.error, () =>
    resource.error
      ? null
      : document.querySelector<HTMLElement>(".review-feedback-card h2"),
  );
  if (!shown) return null;
  return (
    <>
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
      {!value && !resource.error && <Loading />}
      {value?.review && (
        <Feedback
          value={value}
          sent={sent}
          reload={() => {
            reload();
            resource.reload();
          }}
          refreshing={resource.loading}
          failed={!!resource.error}
          saved={(review) => {
            setValue({ ...value, review });
            saved(review);
            resource.reload();
          }}
        />
      )}
    </>
  );
}

/** A purchase's first review: the same form on its own page. Once a review
    exists the address is that review's. */
export function FirstReview({ orderID }: { orderID: string }) {
  const { t } = useI18n("reviews");
  const navigate = useNavigate();
  const title = t("mine.reviewThisPurchase", {
    defaultValue: "Review this purchase",
  });
  useDocumentTitle(title);
  const resource = useResource(
    `/orders/${encodeURIComponent(orderID)}/review`,
    orderReviewSchema,
  );
  const [value] = useLatest(resource, orderVersion);
  const draft = useReviewDraft(value, resource.reload);
  const [sent, setSent] = useState("");
  const page = useRef<HTMLDivElement>(null);
  useRecoverFocus(!!resource.error, () =>
    resource.error ? null : page.current?.querySelector("h1"),
  );
  const status =
    value?.review &&
    customerState(value.review.review.state, t, !value.eligible);
  // A review sent from another tab waits while this one's text is kept.
  const written = sent || (!draft.kept && value?.review?.review.id) || "";
  useEffect(() => {
    if (written)
      void navigate(`/reviews/${written}`, {
        replace: true,
        state: { reviewOrder: orderID, ...(sent && { reviewSent: true }) },
      });
  }, [written, sent, orderID, navigate]);
  return (
    <div ref={page} className="wl-page">
      <Link className="wl-link" to={`/orders/${encodeURIComponent(orderID)}`}>
        <Icon name="arrow-left" size="sm" directional />
        {t("mine.backToOrder", { defaultValue: "Back to order" })}
      </Link>
      <WalletHead
        title={title}
        lead={
          <>
            {value && (
              <>
                <OwnedTerm value={value.game} />
                {" · "}
                <bdi>{value.title}</bdi>
                {" · "}
              </>
            )}
            <bdi>{orderID.slice(0, 8)}</bdi>
          </>
        }
      />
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
      {(value ? !!written : !resource.error) && <Loading />}
      {value && !written && (
        <section className="ui-card review-feedback-card">
          <div className="wl-card-head">
            <h2>
              {value.review
                ? t("form.editPurchaseFeedback", {
                    defaultValue: "Edit purchase feedback",
                  })
                : t("form.writePurchaseFeedback", {
                    defaultValue: "Write purchase feedback",
                  })}
            </h2>
            {status && <ListPill tone={status[1]}>{status[0]}</ListPill>}
          </div>
          {value.eligible || draft.dirty ? (
            <WithForm>
              {({ ReviewEditor }) => (
                <ReviewEditor
                  key={draft.key}
                  value={value}
                  draft={draft}
                  refreshing={resource.loading}
                  saved={(review) => {
                    setSent(review.review.id);
                  }}
                />
              )}
            </WithForm>
          ) : (
            <p className="wl-muted">
              {t("mine.youCanTSendAReview", {
                defaultValue:
                  "You can’t send a review for this purchase right now.",
              })}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

/** The first-review address without its order. */
function NoOrder() {
  const { t } = useI18n("reviews");
  return (
    <div className="wl-page">
      <WalletHead
        title={t("mine.reviewThisPurchase", {
          defaultValue: "Review this purchase",
        })}
        lead={t("mine.youCanReviewAPurchase", {
          defaultValue:
            "You can review a purchase once it is paid and complete.",
        })}
      />
      <Link className="wl-link" to="/orders">
        {t("mine.viewYourOrders", { defaultValue: "View your orders" })}
      </Link>
    </div>
  );
}

/** One review: edit, withdraw, its policy and history (board ReviewDetail). */
export function MyReview() {
  const { t } = useI18n("reviews");
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const order = z.uuid().safeParse(params.get("order"));
  useEffect(loadFormAhead, []);
  return (
    <RecordDraftBoundary
      description={t("mine.leavingDiscardsYourEdit", {
        defaultValue: "Leaving discards the changes to your review.",
      })}
    >
      {id === "new" ? (
        order.success ? (
          <FirstReview key={order.data} orderID={order.data} />
        ) : (
          <NoOrder />
        )
      ) : (
        <Workspace key={id} id={id} />
      )}
    </RecordDraftBoundary>
  );
}
