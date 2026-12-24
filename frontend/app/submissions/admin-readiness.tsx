import { Note } from "../ui/note";
import type { Ref } from "react";
import { errorMessage } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { Link, useLocation, type Location } from "../portal-router";
import type { FieldIssue } from "../ui/form-validation";
import { Icon } from "../ui/icon";
import { Loading } from "../ui/loading";
import { Button } from "../ui/primitives";
import { publicationBlocker, type ReadinessResource } from "./selling-progress";
import "./admin-readiness.css";

const listingItems = [
  "listing_details",
  "listing_price",
  "listing_images",
  "listing_terms",
];

/** The checklist line a draft's field belongs to, as the server groups them. */
function itemFor(path: string) {
  const field = path.replace(/^product\./, "").split(".")[0] ?? "";
  if (["commission", "currency", "amount_minor"].includes(field))
    return "listing_price";
  if (
    [
      "media_ids",
      "cover_media_id",
      "thumbnail_id",
      "picture_ids",
      "video_id",
    ].includes(field)
  )
    return "listing_images";
  if (
    [
      "sale_terms",
      "transfer_requirements",
      "dispute_terms",
      "acknowledgement_terms",
      "dispute_hours",
      "delivery_min_hours",
      "delivery_max_hours",
    ].includes(field)
  )
    return "listing_terms";
  return "listing_details";
}

/** What stops this listing from being published, in the checklist's order. */
export function publicationTodo({
  blockers,
  issues,
  dirty,
  preview,
}: {
  /** The server's answer about the saved draft. */
  blockers: readonly string[];
  /** The editor's own check of what is on screen. */
  issues: readonly FieldIssue[];
  dirty: boolean;
  preview: boolean;
}): string[] {
  const open = new Set([
    ...blockers.filter((code) => code !== "publication" && code !== "listing"),
    ...issues.map((issue) => itemFor(issue.path)),
  ]);
  return [
    ...listingItems.filter((code) => open.has(code)),
    ...[...open].filter((code) => !listingItems.includes(code)),
    ...(dirty ? ["save"] : []),
    ...(preview && !dirty ? [] : ["preview"]),
  ];
}

/** "Before publishing" (card #571; canvas AdmAccount, picture 571-5). */
export function ListingReadiness({
  resource,
  submissionID,
  todo,
  asked,
  showPreview,
  panel,
}: {
  resource: ReadinessResource;
  submissionID: string;
  todo: readonly string[];
  /** Publishing was pressed while items were still open. */
  asked: boolean;
  showPreview: () => void;
  panel?: Ref<HTMLElement> | undefined;
}) {
  const { t, locale } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  if (resource.error)
    return (
      <Note
        tone="danger"
        title={t("sellingProgress.publicationStatusUnavailable", {
          defaultValue: "Publication status unavailable",
        })}
        action={
          <Button
            variant="secondary"
            data-size="sm"
            busy={resource.loading}
            onClick={resource.reload}
          >
            {t("sellingProgress.retryPublicationStatus", {
              defaultValue: "Retry publication status",
            })}
          </Button>
        }
      >
        {errorMessage(resource.error, t, locale)}
      </Note>
    );
  if (!resource.data)
    return (
      <Loading
        compact
        label={t("sellingProgress.checkingPublicationRequirements", {
          defaultValue: "Checking publication requirements",
        })}
      />
    );
  const { payout_state, listing_id } = resource.data;
  const label = (code: string) =>
    code === "save"
      ? t("sellingProgress.saveYourListingChanges", {
          defaultValue: "Save your listing changes",
        })
      : code === "preview"
        ? t("sellingProgress.previewTheSavedListing", {
            defaultValue: "Preview the saved listing",
          })
        : publicationBlocker(code, true, payout_state, t).label;
  const item = (code: string) => {
    if (!todo.includes(code) || code === "save") return label(code);
    if (code === "preview")
      return (
        <button type="button" className="staff-link" onClick={showPreview}>
          {label(code)}
        </button>
      );
    const { section } = publicationBlocker(code, true, payout_state, t);
    const listing = listingItems.includes(code);
    return (
      <Link
        className="staff-link"
        state={
          listing
            ? location.state
            : {
                ...(typeof location.state === "object" &&
                location.state !== null
                  ? location.state
                  : {}),
                inventoryID: listing_id,
                inventorySection: "publication",
              }
        }
        preventScrollReset
        to={
          listing
            ? `?section=${section}`
            : code === "game_unavailable"
              ? "/admin/catalog"
              : `/admin/submissions/${submissionID}?section=${section}`
        }
      >
        {label(code)}
      </Link>
    );
  };
  const shown = [
    ...listingItems,
    ...todo.filter(
      (code) => !listingItems.includes(code) && code !== "preview",
    ),
    "preview",
  ];
  return (
    <section
      ref={panel}
      tabIndex={-1}
      className="listing-checklist"
      aria-labelledby="before-publishing"
    >
      <h3 id="before-publishing" className="staff-h4">
        {t("sellingProgress.beforePublishing", {
          defaultValue: "Before publishing",
        })}
      </h3>
      <ul>
        {shown.map((code) => {
          const open = todo.includes(code);
          return (
            <li key={code} data-open={open || undefined}>
              {open ? (
                <span className="listing-checklist-ring" aria-hidden="true" />
              ) : (
                <Icon name="check" size="sm" />
              )}
              <span className="listing-checklist-text">{item(code)}</span>
              <span className="staff-small staff-subtle">
                {open
                  ? t("sellingProgress.toDo", { defaultValue: "To do" })
                  : t("sellingProgress.done", { defaultValue: "Done" })}
              </span>
            </li>
          );
        })}
      </ul>
      {asked && todo.length > 0 && (
        <p role="alert" className="field-error">
          {t("sellingProgress.finishTheItems", {
            defaultValue: "Finish the items marked To do.",
          })}
        </p>
      )}
    </section>
  );
}
