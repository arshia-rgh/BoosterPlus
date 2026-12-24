import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useEffect } from "react";
import { Link, useSearchParams } from "../portal-router";
import { OfferArt, useNavGames } from "../account/offer-art";
import { approvedArt } from "../catalog/game-art";
import { OrdersHead } from "../orders/orders-head";
import { useResource } from "../orders/resource";
import { PanelState, RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { ListPager, ListPill, ListSkeleton, ResultsBar } from "../ui/list-rows";
import { useListRetry } from "../ui/list-retry";
import { LocalTime } from "../ui/local-time";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { listingSchema, saleStatus, stageLabel, stages } from "./model";
import "./list.css";

/** The board's banner picture: Mobile Legends' own "sell" picture from Home. */
const banner = import.meta.glob<string>(
  "../catalog/pictures/mlbb-alucard-dark-armour-{960,1440}.{avif,webp}",
  { eager: true, query: "?url", import: "default" },
);
const bannerFile = (width: 960 | 1440, type: "avif" | "webp") =>
  banner[
    `../catalog/pictures/mlbb-alucard-dark-armour-${String(width)}.${type}`
  ] ?? "";
const bannerSet = (type: "avif" | "webp") =>
  `${bannerFile(960, type)} 960w, ${bannerFile(1440, type)} 1440w`;

function HowSellingWorks({ art }: { art: boolean | undefined }) {
  const { t, formatNumber } = useI18n("submissions");
  const sizes = "(min-width: 1024px) 960px, 100vw";
  return (
    <section className="selling-how" aria-labelledby="selling-how">
      {approvedArt("mobile-legends", art) && (
        <picture>
          <source type="image/avif" srcSet={bannerSet("avif")} sizes={sizes} />
          <img
            src={bannerFile(960, "webp")}
            srcSet={bannerSet("webp")}
            sizes={sizes}
            alt=""
            width={1920}
            height={1080}
            decoding="async"
            fetchPriority="high"
          />
        </picture>
      )}
      <div>
        <h2 id="selling-how">
          {t("pages.howSellingWorks", { defaultValue: "How selling works" })}
        </h2>
        <p>
          {t("pages.howSellingWorksText", {
            defaultValue:
              "Submit details and screenshots, get a proposal, accept it, and we sell it for you. You pay a {{commission}} seller commission only when it sells.",
            commission: formatNumber(0.1, { style: "percent" }),
          })}
        </p>
      </div>
    </section>
  );
}

// A filter change from an older page starts a new view; focus goes back to
// the filter that made it.
let refocus = false;

/** The seller's account sales (canvas board Selling, card #571). */
function SubmissionListView() {
  const { t, i18n } = useI18n("submissions");
  const [params, setParams] = useSearchParams();
  const after = params.get("after") ?? "";
  const asked = params.get("stage");
  const stage = stages.find((value) => value === asked) ?? "";
  const query = new URLSearchParams({ after, stage }).toString();
  const resource = useResource(`/submissions?${query}`, listingSchema);
  const games = useNavGames();
  useRefreshOnReturn(resource.reload);
  const { region, retry } = useListRetry<HTMLDivElement>(query, resource);
  const items = resource.data?.items;
  const setStage = (next: string) => {
    refocus = !!after;
    setParams(next ? { stage: next } : {});
  };
  useEffect(() => {
    if (refocus) document.getElementById("submission-stage")?.focus();
    refocus = false;
  }, []);
  const markResult = (heading: HTMLHeadingElement | null) => {
    heading?.setAttribute("data-list-result", "");
  };
  const pageLink = (cursor: string) => {
    const next = new URLSearchParams();
    if (stage) next.set("stage", stage);
    if (cursor) next.set("after", cursor);
    return `/sell${next.size ? `?${next.toString()}` : ""}`;
  };
  const sellLink = (
    <Link className="btn" data-variant="primary" to="/sell/new">
      <Icon name="plus" size="sm" />
      {t("pages.sellAnAccount", { defaultValue: "Sell an account" })}
    </Link>
  );
  // As on Orders: no filter over a list known to be empty.
  const none = !!items && !items.length && !stage && !after;
  return (
    <div className="op-page sale-page" ref={region}>
      <OrdersHead
        title={t("pages.selling", { defaultValue: "Selling" })}
        lead={t("pages.yourAccountSalesLead", {
          defaultValue: "Your account sales.",
        })}
        action={none ? undefined : sellLink}
      />
      <HowSellingWorks art={games.get("mobile-legends")?.art} />
      {!none && (
        <div className="ui-field selling-filter">
          <label htmlFor="submission-stage">
            {t("pages.submissionStatus", { defaultValue: "Submission status" })}
          </label>
          <select
            id="submission-stage"
            value={stage}
            onChange={(event) => {
              setStage(event.target.value);
            }}
          >
            <option value="">
              {t("pages.allSubmissions", { defaultValue: "All submissions" })}
            </option>
            {stages.map((value) => (
              <option key={value} value={value}>
                {stageLabel(value, t)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="ui-visually-hidden">
        <ResultsBar
          count={items ? items.length : null}
          singular="submission"
          plural="submissions"
          more={!!resource.data?.next}
        />
      </div>
      {!!resource.error && !!items && (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotRefreshSales", {
            defaultValue: "We couldn’t refresh your account sales.",
          })}
        />
      )}
      {!items ? (
        resource.loading ? (
          <ListSkeleton
            label={t("pages.loadingPrivateSubmissions", {
              defaultValue: "Loading your submissions…",
            })}
            variant="rows"
          />
        ) : (
          <RegionError
            error={resource.error}
            message={t("pages.couldNotLoadSales", {
              defaultValue: "We couldn't load your account sales.",
            })}
            retry={retry}
          />
        )
      ) : !items.length ? (
        <div className="op-empty">
          {none ? (
            <PanelState
              kind="empty"
              icon="tag"
              headingRef={markResult}
              title={t("pages.noAccountSalesYet", {
                defaultValue: "No account sales yet",
              })}
              description={t("pages.salesWillAppearHere", {
                defaultValue: "The accounts you submit will appear here.",
              })}
            >
              {sellLink}
            </PanelState>
          ) : (
            <PanelState
              kind="empty"
              icon="magnifying-glass"
              headingRef={markResult}
              title={t("pages.noSubmissionsWithStatus", {
                defaultValue: "No submissions with this status",
              })}
              description={t("pages.tryAnotherStatus", {
                defaultValue: "Try another status.",
              })}
            >
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                onClick={() => {
                  setStage("");
                  // The button leaves with the empty state; the filter stays.
                  document.getElementById("submission-stage")?.focus();
                }}
              >
                {t("pages.clearFilters", { defaultValue: "Clear filters" })}
              </button>
            </PanelState>
          )}
        </div>
      ) : (
        <ul className="ui-card op-rows selling-rows">
          {items.map((row) => {
            const status = saleStatus(row, t);
            return (
              <li key={row.id}>
                <Link
                  data-list-result
                  className="op-row"
                  to={`/sell/${row.id}?section=overview`}
                  state={{ submissionListSearch: params.toString() }}
                >
                  <span className="op-row-start">
                    <OfferArt
                      slug={row.slug}
                      approved={games.get(row.slug)?.art}
                      size="row"
                    />
                    <span className="op-row-text">
                      <strong>
                        <bdi>{row.title}</bdi>
                      </strong>
                      <small className="op-row-meta">
                        <span>
                          <bdi>{row.game}</bdi>
                        </span>{" "}
                        <span>
                          ·{" "}
                          <Trans
                            t={t}
                            i18n={i18n}
                            i18nKey="pages.updatedAt"
                            defaults="Updated <date/>"
                            components={{
                              date: (
                                <LocalTime
                                  value={row.updated_at}
                                  style="date"
                                />
                              ),
                            }}
                          />
                        </span>
                      </small>
                    </span>
                  </span>
                  <span className="op-row-end">
                    <ListPill tone={status.tone}>{status.label}</ListPill>
                    <Icon
                      name="arrow-right"
                      size="sm"
                      directional
                      className="selling-row-arrow"
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {items && (after || resource.data?.next) && (
        <ListPager>
          {after ? (
            <Link className="btn" data-variant="quiet" to={pageLink("")}>
              <Icon name="arrow-left" size="sm" directional />
              {t("pages.newestSubmissions", {
                defaultValue: "Newest submissions",
              })}
            </Link>
          ) : (
            <span />
          )}
          {resource.data?.next && (
            <Link
              className="btn"
              data-variant="secondary"
              to={pageLink(resource.data.next)}
            >
              {t("pages.olderSubmissions", {
                defaultValue: "Older submissions",
              })}
              <Icon name="arrow-right" size="sm" directional />
            </Link>
          )}
        </ListPager>
      )}
    </div>
  );
}

export default function SubmissionList() {
  const [params] = useSearchParams();
  // A new page starts fresh; a filter change keeps the view and its focus.
  return <SubmissionListView key={params.get("after") ?? ""} />;
}
