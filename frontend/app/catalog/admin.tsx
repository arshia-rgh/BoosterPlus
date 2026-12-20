import type { FieldIssue } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { Icon } from "../ui/icon";
import {
  FieldValidation,
  focusValidationTarget,
  useFormValidation,
} from "../ui/form-validation";
import ArtworkUpload from "../artwork/upload";
import {
  defaultGameArtwork,
  defaultGameLayout,
  rendition,
  uploadedArtwork,
} from "../artwork/model";
import type { Location } from "../portal-router";
import FAQEditor from "./faq-editor";
import { PricingEditor } from "./pricing-editor";
import "./admin-workspace.css";
import { useResource } from "../orders/resource";
import DiscoveryEditor from "./discovery-editor";
import HeroLayoutEditor from "./hero-layout-editor";
import { gameArtKit } from "./game-art";
import ConfigurationImport from "./configuration-import";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { revealInRow } from "../ui/primitives/tabs";
import {
  Link,
  useBlocker,
  useLocation,
  useSearchParams,
} from "../portal-router";
import { z } from "../validation";
import { APIError, errorMessage, get, post } from "../identity/api";
import { Check, ErrorNotice, Issues, Select, Text } from "./controls";
import {
  PackagesEditor,
  ReferencesEditor,
  ServicesEditor,
} from "./editor-parts";
import DynamicForm from "./dynamic-form";
import IntakeEditor from "./intake-editor";
import ReviewPolicyEditor from "./review-policy-editor";
import {
  draftSchema,
  emptyConfiguration,
  historySchema,
  listingSchema,
  previewSchema,
  price,
  type Configuration,
  type Draft,
  type Release,
  type Issue,
  type Listing,
} from "./model";
import { byDisplayOrder, staffHomeStates, type HomeState } from "./game-state";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEditorLock } from "../ui/editor-lock";
import { CardHead, Pill, StaffFilters } from "../admin/staff-page";
import { Note } from "../ui/note";
import { Dialog } from "../ui/primitives/dialog";
import "../admin/catalog-pages.css";

function Preview({ draft }: { draft: Draft }) {
  const { t, locale, formatNumber } = useI18n("catalogAdmin");
  const [serviceKey, setServiceKey] = useState(
      draft.configuration.services[0]?.key ?? "",
    ),
    [stage, setStage] = useState("estimate");
  const service = draft.configuration.services.find(
    (s) => s.key === serviceKey,
  );
  return (
    <section className="catalog-preview">
      <h2>
        {t("admin.savedDraftPreview", { defaultValue: "Saved draft preview" })}
      </h2>
      <p>
        {t("admin.thisPreviewIsPrivatePublicationChecksUse", {
          defaultValue:
            "This preview is private. Publication checks use this saved revision.",
        })}
      </p>
      <h3>{draft.configuration.name}</h3>
      <p>{draft.configuration.description}</p>
      <Select
        label={t("admin.previewService", { defaultValue: "Preview service" })}
        value={serviceKey}
        change={setServiceKey}
        options={draft.configuration.services.map((s) => [s.key, s.name])}
      />
      <Select
        label={t("admin.previewCollectionStage", {
          defaultValue: "Preview collection stage",
        })}
        value={stage}
        change={setStage}
        options={[
          ["estimate", t("admin.estimate", { defaultValue: "Estimate" })],
          [
            "order",
            t("admin.orderSubmission", { defaultValue: "Order submission" }),
          ],
          [
            "fulfillment",
            t("admin.afterPayment", { defaultValue: "After payment" }),
          ],
        ]}
      />
      {service && (
        <DynamicForm
          key={String(draft.revision) + service.key + stage}
          config={draft.configuration}
          service={service}
          releaseID={String(draft.revision)}
          slug={draft.slug}
          stage={stage}
          previewPath={`/admin/catalog/games/${draft.id}/validate-preview`}
        />
      )}
      <h3>{t("admin.packagePreview", { defaultValue: "Package preview" })}</h3>
      {draft.configuration.packages.map((pack) => (
        <article key={pack.key}>
          <h4>{pack.name}</h4>
          <p>{pack.description}</p>
          <ul>
            {pack.variants.map((variant) => (
              <li key={variant.key}>
                {t("admin.variantSummary", {
                  defaultValue:
                    "{{name}} · {{price}} · {{minimum}}–{{maximum}} hours",
                  name: variant.name,
                  price: price(variant, t, locale),
                  minimum: formatNumber(variant.delivery_min_hours),
                  maximum: formatNumber(variant.delivery_max_hours),
                })}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
export function History({
  entries,
  more,
  busy,
  hasMore,
}: {
  entries: Release[];
  more: () => void;
  busy: boolean;
  hasMore: boolean;
}) {
  const { t, formatDate, formatNumber } = useI18n("catalogAdmin");
  // The last page removes the pressed button: keep focus in the list.
  const list = useRef<HTMLUListElement>(null);
  const pressed = useRef(false);
  // Cleared once the request ends, so a failed one cannot move focus later.
  // A layout effect: a passive one could still be pending from the render
  // that showed the button when it is pressed, then run with that render's
  // `busy` (false) and clear the press before the request ends (#653).
  useLayoutEffect(() => {
    if (busy || !pressed.current) return;
    pressed.current = false;
    // Only when focus went with the removed button: staff who moved on while
    // the page loaded keep their place (#682).
    const focus = document.activeElement;
    const lost = !focus || focus === document.body;
    if (!hasMore && lost) list.current?.focus();
  }, [busy, hasMore, entries.length]);
  return (
    <section className="catalog-history" aria-labelledby="catalog-history">
      <h3 id="catalog-history" className="catalog-lbl">
        {t("admin.publishedHistory", { defaultValue: "Published history" })}
      </h3>
      <p className="staff-small staff-subtle">
        {t("admin.theseSnapshotsRemainAvailableAfterEditsOr", {
          defaultValue:
            "These snapshots remain available after edits or archiving. They cannot be overwritten.",
        })}
      </p>
      {entries.length === 0 && (
        <p className="staff-panel-line">
          {t("admin.noPublishedVersions", {
            defaultValue: "No published versions.",
          })}
        </p>
      )}
      {entries.length > 0 && (
        <ul className="coupon-history-list" ref={list} tabIndex={-1}>
          {entries.map((release) => (
            <li key={release.id}>
              <Disclosure
                summary={
                  <span className="coupon-history-head">
                    <span>
                      {t("admin.releaseSummary", {
                        defaultValue: "Release {{version}} · {{date}}",
                        version: formatNumber(release.version),
                        // The formatter names the zone in the locale's words.
                        date: formatDate(release.created_at, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                          timeZoneName: "short",
                        }),
                      })}
                    </span>
                    <span className="staff-small staff-subtle">
                      {t("admin.releaseContents", {
                        defaultValue:
                          "{{name}} · Services: {{services}} · Packages: {{packages}}",
                        name: `\u2068${release.configuration.name}\u2069`,
                        services: formatNumber(
                          release.configuration.services.length,
                        ),
                        packages: formatNumber(
                          release.configuration.packages.length,
                        ),
                      })}
                    </span>
                  </span>
                }
              >
                <pre className="catalog-json">
                  {JSON.stringify(release.configuration, null, 2)}
                </pre>
              </Disclosure>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <div>
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            // Busy stays focusable (#637); the click is ignored meanwhile.
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
            onClick={() => {
              if (busy) return;
              pressed.current = true;
              more();
            }}
          >
            {t("admin.earlierReleases", { defaultValue: "Earlier releases" })}
          </button>
        </div>
      )}
    </section>
  );
}
function Editor({
  id,
  onSaved,
  onClose,
}: {
  id: string;
  onSaved: () => void;
  /** Back to the plain list (also after a delete); the leave guard still asks first. */
  onClose: () => void;
}) {
  const { t, formatNumber } = useI18n("catalogAdmin");
  const [draft, setDraft] = useState<Draft | null>(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [status, setStatus] = useState<
      "" | "published" | "saved" | "position" | "art"
    >(""),
    [preview, setPreview] = useState<{ draft: Draft; issues: Issue[] } | null>(
      null,
    ),
    [history, setHistory] = useState<Release[] | null>(null),
    // Size of the last releases page: a full page means earlier ones exist.
    [historyPage, setHistoryPage] = useState(0),
    [deleteConfirmed, setDeleteConfirmed] = useState(false),
    [position, setPosition] = useState<string | null>(null),
    [positionError, setPositionError] = useState(""),
    [reload, setReload] = useState(0),
    [faqSession, setFaqSession] = useState(0);
  // Below 768 the editor is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const tabs = [
    ["catalog-basics", t("admin.gameRanks", { defaultValue: "Game & ranks" })],
    [
      "catalog-offers",
      t("admin.featuredOffers", { defaultValue: "Featured offers" }),
    ],
    [
      "catalog-intake",
      t("admin.sellerIntake", { defaultValue: "Seller intake" }),
    ],
    [
      "catalog-services",
      t("admin.boostingForms", { defaultValue: "Boosting forms" }),
    ],
    [
      "catalog-pricing",
      t("admin.priceEstimation", { defaultValue: "Price estimation" }),
    ],
    ["catalog-packages", t("admin.packages", { defaultValue: "Packages" })],
    ["catalog-faq", t("admin.fAQ", { defaultValue: "FAQ" })],
    [
      "catalog-publish",
      t("admin.reviewPublish", { defaultValue: "Review & publish" }),
    ],
  ] as const;
  const section =
    tabs.find(([key]) => key === params.get("section"))?.[0] ??
    "catalog-basics";
  const choose = (section: string) => {
    setParams(
      (next) => {
        next.set("section", section);
        return next;
      },
      { preventScrollReset: true, state: location.state },
    );
  };
  const shownDraft = useRef("");
  // The row never wraps: bring the current section's tab into view (DESIGN
  // §6 Tabs), as ViewTabs does.
  const sectionRow = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = sectionRow.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) revealInRow(row, tab);
  }, [section, draft?.id]);
  const validationDestination = useRef<{
    field: string;
    section: string;
  } | null>(null);
  useEffect(() => {
    const target = document.getElementById(section);
    const destination = validationDestination.current;
    validationDestination.current = null;
    const invalid =
      destination?.section === section
        ? document.getElementById(destination.field)
        : null;
    // A large catalog can finish its section transition after the shared
    // validation focus retries. Complete that handoff when the section commits.
    if (
      invalid &&
      target?.contains(invalid) &&
      invalid.getAttribute("aria-invalid") === "true" &&
      !invalid.closest("[hidden]") &&
      !invalid.matches(":disabled")
    ) {
      focusValidationTarget(invalid);
      return;
    }
    // Validation may focus a revealed field before this section effect runs.
    // Preserve that more specific destination while normal navigation focuses
    // the section when the previous focus remains outside it.
    // The first focus of a newly opened draft scrolls it into view (it opens
    // under the list); later section changes keep the scroll.
    const openID = draft?.id ?? "";
    const opening = !!openID && shownDraft.current !== openID;
    if (openID) shownDraft.current = openID;
    if (target && !target.contains(document.activeElement))
      target.focus({ preventScroll: !opening });
    if (
      section === "catalog-offers" &&
      target &&
      typeof target.scrollIntoView === "function"
    )
      target.scrollIntoView({ block: "nearest" });
  }, [section, draft?.id]);
  const [fieldIssues, setFieldIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    fieldIssues,
    (name) => {
      setFieldIssues((old) =>
        old.filter(
          (issue) => issue.path !== name && !name.startsWith(issue.path + "."),
        ),
      );
    },
    (target) => {
      const panel = target.closest<HTMLElement>(".catalog-edit-section");
      if (panel && panel.id !== section) {
        validationDestination.current = {
          field: target.id,
          section: panel.id,
        };
        choose(panel.id);
      }
    },
    !busy,
  );
  const generation = useRef(0);
  const actionFeedback = useRef<HTMLDivElement>(null),
    focusActionError = useRef(false),
    actionOrigin = useRef<Element | null>(null),
    actionSection = useRef(section);
  const positionBlock = useRef<HTMLFormElement>(null),
    focusPosition = useRef(false),
    positionNote = useId();
  // A typed position that differs from the saved one (#371).
  const typedPosition = position?.trim() ?? null,
    positionChanged =
      typedPosition !== null &&
      (!/^\d{1,3}$/.test(typedPosition) ||
        Number(typedPosition) !== (draft?.display_order ?? 100));
  // The saved position disables its button, so keep focus on the field (#371).
  // One shot: a later visit to the section keeps its normal focus.
  useEffect(() => {
    if (busy || !focusPosition.current) return;
    focusPosition.current = false;
    if (section === actionSection.current)
      positionBlock.current?.querySelector("input")?.focus();
  }, [busy, section]);
  function savePosition() {
    if (!/^\d{1,3}$/.test(typedPosition ?? "") || Number(typedPosition) < 1) {
      setPositionError(
        t("admin.positionInvalid", {
          defaultValue: "Enter a whole number from 1 to 999.",
        }),
      );
      positionBlock.current?.querySelector("input")?.focus();
      return;
    }
    void run("position");
  }
  // A layout effect, as in History (#653): a passive one could still be
  // pending from the render that showed an earlier failure when the next
  // action is pressed, then clear that press's flag with stale values (#682).
  useLayoutEffect(() => {
    if (busy || !focusActionError.current || !error) return;
    focusActionError.current = false;
    // Field validation owns its more specific destination. Generic failures
    // return to a visible result without stealing a later section navigation.
    if (
      fieldIssues.length === 0 &&
      section === actionSection.current &&
      (document.activeElement === document.body ||
        document.activeElement === actionOrigin.current)
    )
      focusValidationTarget(actionFeedback.current);
  }, [busy, error, fieldIssues.length, section]);
  // The prompt opens in the editor card, maybe below the list: bring it to focus.
  const leavePrompt = useRef<HTMLDivElement>(null);
  // Set once the draft is deleted: nothing is left to guard on the way out.
  const deleted = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !deleted.current &&
      (dirty || busy || positionChanged) &&
      (nextLocation.pathname !== currentLocation.pathname ||
        new URLSearchParams(nextLocation.search).get("game") !== id),
  );
  useEffect(() => {
    if (blocker.state === "blocked") leavePrompt.current?.focus();
  }, [blocker.state]);
  useEffect(() => {
    if (!dirty && !busy && !positionChanged) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy, positionChanged]);

  useEffect(() => {
    let active = true;
    void get(`/admin/catalog/games/${encodeURIComponent(id)}`, draftSchema)
      .then((value) => {
        if (active) {
          setDraft(value);
          setFaqSession((version) => version + 1);
          setError(null);
          setDirty(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
      });
    return () => {
      active = false;
    };
  }, [id, reload]);
  const update = (patch: Partial<Configuration>) => {
    setDraft((value) =>
      value
        ? {
            ...value,
            configuration: {
              ...value.configuration,
              ...patch,
              reviewed: patch.reviewed ?? false,
            },
          }
        : value,
    );
    setDirty(true);
    setPreview(null);
    setStatus("");
  };
  async function run(action: string) {
    if (!draft) return;
    const requestGeneration = ++generation.current;
    focusActionError.current = true;
    actionOrigin.current = document.activeElement;
    actionSection.current = section;
    setBusy(true);
    setFieldIssues([]);
    setError(null);
    setStatus("");
    try {
      const path = `/admin/catalog/games/${encodeURIComponent(id)}`;
      if (action === "preview") {
        const result = await get(path + "/preview", previewSchema);
        setPreview(result);
        setFieldIssues(result.issues);
        if (result.issues.length === 0) choose("catalog-publish");
      } else if (action === "history" || action === "more-history") {
        const before =
          action === "more-history" ? history?.at(-1)?.version : undefined;
        const result = await get(
          path + "/history" + (before ? `?before=${String(before)}` : ""),
          historySchema,
        );
        // A newer action (a publish, say) owns the history now.
        if (requestGeneration !== generation.current) return;
        setHistory((current) =>
          action === "more-history"
            ? [...(current ?? []), ...result.releases]
            : result.releases,
        );
        setHistoryPage(result.releases.length);
      } else if (action === "delete") {
        await post(
          path + "/delete",
          { revision: draft.revision, configuration: draft.configuration },
          z.null(),
        );
        deleted.current = true;
        onSaved();
        onClose();
      } else {
        const result = await post(
          path + "/" + action,
          {
            revision: draft.revision,
            configuration: draft.configuration,
            ...(action === "position"
              ? { display_order: Number(typedPosition) }
              : {}),
            ...(action === "art" ? { art_approved: !draft.art_approved } : {}),
          },
          draftSchema,
        );
        if (requestGeneration === generation.current) {
          setDraft(result);
          setFaqSession((version) => version + 1);
          setDirty(false);
          setPreview(null);
          setHistory(null);
          if (action === "position") {
            setPosition(null);
            focusPosition.current = true;
          }
          setStatus(
            action === "publish"
              ? "published"
              : action === "position" || action === "art"
                ? action
                : "saved",
          );
          onSaved();
        }
      }
    } catch (cause) {
      // A newer action owns the result area: a replaced request stays quiet.
      if (requestGeneration !== generation.current) return;
      setError(cause);
      if (cause instanceof APIError) setFieldIssues(cause.issues);
    } finally {
      if (requestGeneration === generation.current) setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <section
        className="ui-card catalog-editor"
        aria-labelledby="catalog-editor-title"
      >
        {blocker.state === "blocked" && (
          <div
            ref={leavePrompt}
            tabIndex={-1}
            className="ui-note catalog-leave"
            data-tone="warning"
            role="alert"
          >
            <p>
              {busy
                ? t("admin.waitForTheCurrentActionToFinish", {
                    defaultValue:
                      "Wait for the current action to finish before leaving.",
                  })
                : t("admin.youHaveUnsavedCatalogEdits", {
                    defaultValue: "You have unsaved catalog edits.",
                  })}
            </p>
            <div className="staff-row-buttons">
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={() => {
                  blocker.reset();
                }}
              >
                {t("admin.stayInEditor", { defaultValue: "Stay in editor" })}
              </button>
              <button
                type="button"
                className="btn"
                data-variant="danger"
                data-size="sm"
                disabled={busy}
                onClick={() => {
                  blocker.proceed();
                }}
              >
                {t("admin.discardEditsAndLeave", {
                  defaultValue: "Discard edits and leave",
                })}
              </button>
            </div>
          </div>
        )}
        <CardHead
          id="catalog-editor-title"
          title={t("admin.catalogEditorPrivateDraft", {
            defaultValue: "Catalog editor · private draft",
          })}
          note={
            draft ? (
              <span>
                {`\u2068${draft.configuration.name}\u2069`} ·{" "}
                {t("admin.draftRevision", {
                  defaultValue: "/{{slug}} · Draft revision {{revision}}",
                  slug: draft.slug,
                  revision: formatNumber(draft.revision),
                })}{" "}
                ·{" "}
                {draft.archived
                  ? t("admin.archived", { defaultValue: "Archived" })
                  : draft.published
                    ? t("admin.published", { defaultValue: "Published" })
                    : t("admin.unpublished", { defaultValue: "Unpublished" })}
                {draft.paused
                  ? t("admin.orderingPausedSuffix", {
                      defaultValue: " · Ordering paused",
                    })
                  : ""}
              </span>
            ) : undefined
          }
        >
          {draft && (
            <span className="staff-row-buttons catalog-editor-tools">
              <span role="status" className="catalog-save-state">
                {dirty ? (
                  <Pill tone="action">
                    {t("admin.unsavedDraftChanges", {
                      defaultValue: "Unsaved draft changes",
                    })}
                  </Pill>
                ) : (
                  <span className="staff-small staff-subtle">
                    {t("admin.draftSaved", { defaultValue: "Draft saved" })}
                  </span>
                )}
              </span>
              <span className="staff-row-buttons" data-editor-region>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  disabled={busy || dirty}
                  onClick={() => {
                    void run("preview");
                  }}
                >
                  {t("admin.previewSavedDraft", {
                    defaultValue: "Preview saved draft",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  // A clean draft's next step is Publish catalog (#636).
                  data-variant={
                    section === "catalog-publish" && !dirty
                      ? "secondary"
                      : "primary"
                  }
                  disabled={busy || locked}
                  onClick={() => {
                    void run("save");
                  }}
                >
                  {t("admin.saveChanges", { defaultValue: "Save changes" })}
                </button>
              </span>
            </span>
          )}
          <button
            type="button"
            className="btn"
            data-variant="quiet"
            data-size="sm"
            disabled={busy}
            onClick={onClose}
          >
            <Icon name="x" size="sm" />
            {t("admin.closeEditor", { defaultValue: "Close editor" })}
          </button>
        </CardHead>
        <div
          ref={actionFeedback}
          className="catalog-action-result"
          tabIndex={-1}
          role="group"
          aria-label={t("admin.catalogActionResult", {
            defaultValue: "Catalog action result",
          })}
        >
          <ErrorNotice error={error} hideIssues />
          <Issues issues={fieldIssues} />
        </div>
        {!draft ? (
          <>
            {!error && (
              <p role="status" className="staff-panel-line">
                {t("admin.loadingDraft", { defaultValue: "Loading draft…" })}
              </p>
            )}
            <div>
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={() => {
                  setReload((v) => v + 1);
                }}
              >
                {t("admin.retryDraft", { defaultValue: "Retry draft" })}
              </button>
            </div>
          </>
        ) : (
          <>
            <nav
              ref={sectionRow}
              data-editor-region
              className="staff-tabs catalog-section-nav"
              aria-label={t("admin.catalogSections", {
                defaultValue: "Catalog sections",
              })}
            >
              {tabs.map(([target, label]) => (
                <Link
                  key={target}
                  className="staff-tab"
                  state={location.state}
                  to={`?${new URLSearchParams({ ...Object.fromEntries(params), section: target }).toString()}`}
                  preventScrollReset
                  aria-current={section === target ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <p className="staff-small staff-subtle" data-editor-region>
              {dirty
                ? t("admin.saveOrDiscardEditsBeforeLeaving", {
                    defaultValue: "Save or discard edits before leaving.",
                  })
                : t("admin.editingDoesNotChangePublishedOfferings", {
                    defaultValue:
                      "Editing does not change published offerings.",
                  })}
            </p>
            {status && status !== "position" && status !== "art" && (
              <Note>
                {status === "published"
                  ? t("admin.catalogPublished", {
                      defaultValue: "Catalog published.",
                    })
                  : t("admin.changesSaved", { defaultValue: "Changes saved." })}
              </Note>
            )}
            <fieldset
              data-editor-region
              disabled={busy || locked}
              className="catalog-editor-fields"
            >
              <legend className="sr-only">
                {t("admin.catalogConfiguration", {
                  defaultValue: "Catalog configuration",
                })}
              </legend>
              <section
                id="catalog-basics"
                hidden={section !== "catalog-basics"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.gameAndRankReferences", {
                  defaultValue: "Game and rank references",
                })}
              >
                <div className="catalog-basics">
                  <div className="catalog-basics-main">
                    <h3 className="catalog-lbl catalog-section-title">
                      {t("admin.gameAndRankReferences", {
                        defaultValue: "Game and rank references",
                      })}
                    </h3>
                    <Text
                      name="name"
                      dir="auto"
                      label={t("admin.gameName", { defaultValue: "Game name" })}
                      value={draft.configuration.name}
                      change={(name) => {
                        update({ name });
                      }}
                    />
                    <Text
                      name="description"
                      dir="auto"
                      label={t("admin.gameDescription", {
                        defaultValue: "Game description",
                      })}
                      multiline
                      value={draft.configuration.description}
                      change={(description) => {
                        update({ description });
                      }}
                    />
                    <Disclosure
                      className="catalog-disclosure catalog-artwork-group"
                      summary={
                        <>
                          <strong>
                            {t("admin.gameArtworkAndFraming", {
                              defaultValue: "Game artwork and framing",
                            })}
                          </strong>
                          <span className="quiet">
                            {draft.configuration.hero_layout
                              ? t("admin.customDesktopAndPhoneFraming", {
                                  defaultValue:
                                    "Custom desktop and phone framing",
                                })
                              : t("admin.defaultArtworkFraming", {
                                  defaultValue: "Default artwork framing",
                                })}
                          </span>
                        </>
                      }
                    >
                      <div className="catalog-disclosure-body">
                        <div className="catalog-grid">
                          <ArtworkUpload
                            purpose="game"
                            pathLabel={t("admin.publicAssetPath", {
                              defaultValue: "Public asset path",
                            })}
                            value={draft.configuration.asset}
                            defaultAsset={defaultGameArtwork(draft.slug)}
                            change={(asset) => {
                              if (asset === defaultGameArtwork(draft.slug)) {
                                const layout = defaultGameLayout(draft.slug);
                                update({
                                  asset,
                                  ...(layout ? { hero_layout: layout } : {}),
                                });
                              } else if (uploadedArtwork(asset)) {
                                update({
                                  asset,
                                  hero_layout: {
                                    desktop_x: 50,
                                    desktop_y: 50,
                                    mobile_x: 50,
                                    mobile_y: 50,
                                    copy_side:
                                      draft.configuration.hero_layout
                                        ?.copy_side ?? "left",
                                  },
                                });
                              } else update({ asset });
                            }}
                          />
                          <Text
                            name="asset_alt"
                            label={t("admin.imageAlternativeText", {
                              defaultValue: "Image alternative text",
                            })}
                            value={draft.configuration.asset_alt}
                            change={(asset_alt) => {
                              update({ asset_alt });
                            }}
                          />
                        </div>
                        <HeroLayoutEditor
                          config={draft.configuration}
                          change={(hero_layout) => {
                            update({ hero_layout });
                          }}
                        />
                      </div>
                    </Disclosure>
                    <DiscoveryEditor
                      grouped
                      hideOffers
                      config={draft.configuration}
                      slug={draft.slug}
                      change={(discovery) => {
                        update({ discovery });
                      }}
                    />
                    <ReferencesEditor
                      value={draft.configuration.references}
                      change={(references) => {
                        update({ references });
                      }}
                    />
                    <ConfigurationImport
                      slug={draft.slug}
                      revision={draft.revision}
                      current={draft.configuration}
                      dirty={dirty}
                      change={update}
                    />
                  </div>
                  <div className="staff-section">
                    <ArtApproval
                      draft={draft}
                      dirty={dirty}
                      busy={busy}
                      saved={status === "art"}
                      toggle={() => void run("art")}
                    />
                    <section
                      className="ui-card"
                      aria-labelledby="catalog-position"
                    >
                      <form
                        ref={positionBlock}
                        className="catalog-position"
                        noValidate
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (!dirty && positionChanged) savePosition();
                        }}
                      >
                        <CardHead
                          level={4}
                          id="catalog-position"
                          title={t("admin.homepagePosition", {
                            defaultValue: "Homepage position",
                          })}
                        />
                        <Text
                          name="display_order"
                          label={t("admin.positionNumber", {
                            defaultValue: "Position (1–999)",
                          })}
                          inputMode="numeric"
                          value={position ?? String(draft.display_order ?? 100)}
                          change={(value) => {
                            setPosition(value);
                            setPositionError("");
                            if (status === "position") setStatus("");
                          }}
                          error={positionError || undefined}
                          help={t("admin.positionHelp", {
                            defaultValue:
                              "Lower numbers come first on the homepage. The first open game leads it. A new position applies at once, without publishing, and starts a new draft revision.",
                          })}
                        />
                        {dirty && (
                          <p className="quiet" id={positionNote}>
                            {t("admin.positionNeedsSavedDraft", {
                              defaultValue:
                                "Save or discard your draft changes first to change the position.",
                            })}
                          </p>
                        )}
                        <div className="catalog-position-save">
                          <button
                            type="submit"
                            className="btn"
                            data-variant="secondary"
                            aria-describedby={dirty ? positionNote : undefined}
                            disabled={dirty || !positionChanged}
                          >
                            {t("admin.savePosition", {
                              defaultValue: "Save position",
                            })}
                          </button>
                          <p role="status" className="staff-small">
                            {status === "position" &&
                              t("admin.positionSaved", {
                                defaultValue:
                                  "Position saved. The homepage uses it now.",
                              })}
                          </p>
                        </div>
                      </form>
                    </section>
                    <section
                      className="ui-card catalog-maintenance"
                      aria-labelledby="catalog-maintenance"
                    >
                      <CardHead
                        level={4}
                        id="catalog-maintenance"
                        title={t("admin.maintenance", {
                          defaultValue: "Maintenance",
                        })}
                        note={
                          draft.archived
                            ? t("admin.archivedGame", {
                                defaultValue: "Archived game",
                              })
                            : draft.paused
                              ? t("admin.orderingPaused", {
                                  defaultValue: "Ordering paused",
                                })
                              : t(
                                  "admin.orderingArchiveAndUnpublishedDraftControls",
                                  {
                                    defaultValue:
                                      "Customer ordering, archive and unpublished-draft controls",
                                  },
                                )
                        }
                      />
                      <div className="staff-row-buttons">
                        <button
                          type="button"
                          className="btn"
                          data-variant="secondary"
                          disabled={dirty || draft.archived}
                          onClick={() =>
                            void run(draft.paused ? "resume" : "pause")
                          }
                        >
                          {draft.paused
                            ? t("admin.resumeOrdering", {
                                defaultValue: "Resume ordering",
                              })
                            : t("admin.pauseOrdering", {
                                defaultValue: "Pause ordering",
                              })}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          data-variant={draft.archived ? "secondary" : "danger"}
                          disabled={dirty}
                          onClick={() =>
                            void run(draft.archived ? "restore" : "archive")
                          }
                        >
                          {draft.archived
                            ? t("admin.restoreAsPaused", {
                                defaultValue: "Restore as paused",
                              })
                            : t("admin.archiveGame", {
                                defaultValue: "Archive game",
                              })}
                        </button>
                      </div>
                      {!draft.current_release && (
                        <>
                          <Check
                            label={t(
                              "admin.deleteThisUnpublishedDraftPermanently",
                              {
                                defaultValue:
                                  "Delete this unpublished draft permanently",
                              },
                            )}
                            value={deleteConfirmed}
                            change={setDeleteConfirmed}
                          />
                          <button
                            type="button"
                            className="btn"
                            data-variant="danger"
                            disabled={!deleteConfirmed || dirty}
                            onClick={() => void run("delete")}
                          >
                            {t("admin.deleteUnpublishedDraft", {
                              defaultValue: "Delete unpublished draft",
                            })}
                          </button>
                        </>
                      )}
                      <div className="staff-row-buttons">
                        <button
                          type="button"
                          className="btn"
                          data-variant="quiet"
                          disabled={!dirty && !positionChanged}
                          onClick={() => {
                            setReload((v) => v + 1);
                            setPosition(null);
                            setPositionError("");
                            setPreview(null);
                            setStatus("");
                          }}
                        >
                          {t("admin.discardUnsavedEdits", {
                            defaultValue: "Discard unsaved edits",
                          })}
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </section>
              <section
                id="catalog-offers"
                hidden={section !== "catalog-offers"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.featuredOffersEditor", {
                  defaultValue: "Featured offers editor",
                })}
              >
                <DiscoveryEditor
                  offersOnly
                  config={draft.configuration}
                  slug={draft.slug}
                  change={(discovery) => {
                    update({ discovery });
                  }}
                />
              </section>
              <section
                id="catalog-intake"
                hidden={section !== "catalog-intake"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.sellerIntakeAndReviewPolicy", {
                  defaultValue: "Seller intake and review policy",
                })}
              >
                <h3 className="catalog-lbl catalog-section-title">
                  {t("admin.sellerIntakeAndReviewPolicy", {
                    defaultValue: "Seller intake and review policy",
                  })}
                </h3>
                <IntakeEditor
                  config={draft.configuration}
                  change={(intake) => {
                    update({ intake });
                  }}
                />
                <ReviewPolicyEditor
                  config={draft.configuration}
                  change={(review_policy) => {
                    update({ review_policy });
                  }}
                />
              </section>
              <section
                id="catalog-services"
                hidden={section !== "catalog-services"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.boostingFormEditor", {
                  defaultValue: "Boosting form editor",
                })}
              >
                <ServicesEditor
                  showPricing={false}
                  config={draft.configuration}
                  change={(services) => {
                    update({ services });
                  }}
                />
              </section>
              <section
                id="catalog-pricing"
                hidden={section !== "catalog-pricing"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.priceEstimationRules", {
                  defaultValue: "Price estimation rules",
                })}
              >
                <h3 className="catalog-lbl">
                  {t("admin.priceEstimationRules", {
                    defaultValue: "Price estimation rules",
                  })}
                </h3>
                <p className="staff-small staff-muted">
                  {t("admin.estimatesAreProvisionalCustomersAcceptAStaff", {
                    defaultValue:
                      "Estimates are provisional. Customers accept a staff quote for custom services; package prices use their own configured variants.",
                  })}
                </p>
                {draft.configuration.services.length === 0 && (
                  <p>
                    {t("admin.addAServiceInBoostingFormsBefore", {
                      defaultValue:
                        "Add a service in Boosting forms before configuring its estimate.",
                    })}
                  </p>
                )}
                {draft.configuration.services.map((service, index) => (
                  <Disclosure
                    key={service.key}
                    className="catalog-disclosure"
                    summary={
                      <>
                        {service.name} · {service.key}
                      </>
                    }
                  >
                    <div className="catalog-disclosure-body">
                      <PricingEditor
                        onIssues={setFieldIssues}
                        preview={{ gameID: draft.id, revision: draft.revision }}
                        path={`services.${String(index)}`}
                        service={service}
                        config={draft.configuration}
                        change={(patch) => {
                          update({
                            services: draft.configuration.services.map(
                              (current, i) =>
                                i === index
                                  ? { ...current, ...patch }
                                  : current,
                            ),
                          });
                        }}
                      />
                    </div>
                  </Disclosure>
                ))}
              </section>
              <section
                id="catalog-packages"
                hidden={section !== "catalog-packages"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label={t("admin.fixedPackagesEditor", {
                  defaultValue: "Fixed packages editor",
                })}
              >
                <PackagesEditor
                  gameID={draft.id}
                  config={draft.configuration}
                  change={(packages) => {
                    update({ packages });
                  }}
                />
              </section>
              <section
                id="catalog-faq"
                hidden={section !== "catalog-faq"}
                tabIndex={-1}
                className="catalog-edit-section"
              >
                <FAQEditor
                  key={faqSession}
                  value={draft.configuration.faqs}
                  change={(faqs) => {
                    update({ faqs });
                  }}
                />
              </section>
              <section
                id="catalog-publish"
                hidden={section !== "catalog-publish"}
                tabIndex={-1}
                className="catalog-edit-section"
              >
                <h3 className="catalog-lbl">
                  {t("admin.reviewAndPublication", {
                    defaultValue: "Review and publication",
                  })}
                </h3>
                <p className="staff-small staff-muted">
                  <strong>
                    {t("admin.savedRevisionNumber", {
                      defaultValue: "Saved revision {{revision}}",
                      revision: formatNumber(draft.revision),
                    })}
                  </strong>
                  {" · "}
                  {t("admin.reviewSavedDraft", {
                    defaultValue:
                      "Review the saved draft and its publication checks before publishing.",
                  })}
                </p>
                {preview &&
                  preview.draft.revision === draft.revision &&
                  preview.issues.length === 0 && (
                    <Note>
                      {t("admin.publicationChecksPassed", {
                        defaultValue: "Publication checks passed.",
                      })}
                    </Note>
                  )}
                <Check
                  name="reviewed"
                  label={t(
                    "admin.iVerifiedTheActualRankOptionDataAvailability",
                    {
                      defaultValue:
                        "I verified the actual rank/option data, availability, prices and customer promises, including any win-rate terms.",
                    },
                  )}
                  value={draft.configuration.reviewed}
                  change={(reviewed) => {
                    update({ reviewed });
                  }}
                />
                <p className="staff-small staff-subtle">
                  {t("admin.ifPublishingNeedsConfirmationADialogOpens", {
                    defaultValue:
                      "If publishing needs confirmation, a dialog opens here. Use an authenticator or email code to continue without leaving this review.",
                  })}
                </p>
                <div className="staff-row-buttons catalog-publish-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant={dirty ? "secondary" : "primary"}
                    disabled={
                      dirty ||
                      draft.archived ||
                      !draft.configuration.reviewed ||
                      !preview ||
                      preview.draft.revision !== draft.revision ||
                      preview.issues.length > 0
                    }
                    onClick={() => void run("publish")}
                  >
                    {t("admin.publishCatalog", {
                      defaultValue: "Publish catalog",
                    })}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    disabled={dirty}
                    onClick={() => void run("history")}
                  >
                    {t("admin.viewReleaseHistory", {
                      defaultValue: "View release history",
                    })}
                  </button>
                </div>
              </section>
            </fieldset>
            {section === "catalog-publish" && preview && (
              <Preview key={preview.draft.revision} draft={preview.draft} />
            )}{" "}
            {section === "catalog-publish" && history && (
              <History
                entries={history}
                busy={busy}
                hasMore={historyPage === 20}
                more={() => void run("more-history")}
              />
            )}
          </>
        )}
      </section>
    </FieldValidation>
  );
}
/** Card #374: the staff-set art approval. It applies at once, like the
 * position, and shows which kit files this build has for the game. */
function ArtApproval({
  draft,
  dirty,
  busy,
  saved,
  toggle,
}: {
  draft: Draft;
  dirty: boolean;
  busy: boolean;
  saved: boolean;
  toggle: () => void;
}) {
  const { t, locale } = useI18n("catalogAdmin");
  const dirtyNote = useId(),
    filesNote = useId(),
    block = useRef<HTMLElement>(null),
    pending = useRef(false);
  // The editor's fieldset disables this button while the request runs, which
  // drops focus to the page: put it back when the request ends (WCAG 2.4.3).
  // A failure moves on to its message from the editor's own effect.
  useEffect(() => {
    if (busy || !pending.current) return;
    pending.current = false;
    if (document.activeElement === document.body)
      block.current?.querySelector("button")?.focus();
  }, [busy]);
  const art = gameArtKit.get(draft.slug);
  const files = [
    art?.thumbnail && t("admin.artThumbnail", { defaultValue: "thumbnail" }),
    art?.banner && t("admin.artBanner", { defaultValue: "hub banner" }),
  ].filter((file): file is string => Boolean(file));
  const approved = draft.art_approved === true;
  // Approving a game with no files would show them, unseen, the moment a
  // release adds them; withdrawing is always possible.
  const blocked = dirty || (!approved && files.length === 0);
  return (
    <section
      className="ui-card catalog-art"
      aria-labelledby="catalog-art"
      aria-busy={busy}
      ref={block}
    >
      <CardHead
        level={4}
        id="catalog-art"
        title={t("admin.gameArt", { defaultValue: "Game art" })}
      />
      <p className="catalog-art-state">
        <Pill tone={approved ? "done" : "closed"}>
          {approved
            ? t("admin.artApprovedPill", { defaultValue: "Art approved" })
            : t("admin.artNotApprovedPill", { defaultValue: "Not approved" })}
        </Pill>
        <span className="staff-small">
          {approved
            ? t("admin.artApproved", {
                defaultValue:
                  "Approved: while the game is live, visitors see its art wherever it has a file.",
              })
            : t("admin.artNotApproved", {
                defaultValue:
                  "Not approved: visitors see no art for this game.",
              })}
        </span>
      </p>
      {files.length ? (
        <p className="staff-small staff-subtle" id={filesNote}>
          {t("admin.artFiles", {
            defaultValue: "Art files in this build: {{files}}.",
            files: new Intl.ListFormat(locale).format(files),
          })}{" "}
          {t("admin.artKitOnly", {
            defaultValue:
              "The artwork under {{section}} is separate: it is never shown as game art.",
            section: t("admin.gameRanks", { defaultValue: "Game & ranks" }),
          })}
        </p>
      ) : (
        <Note tone="info">
          <span id={filesNote}>
            {t("admin.artNoFiles", {
              defaultValue:
                "This build has no art files for this game. Approval opens once they ship.",
            })}{" "}
            {t("admin.artKitOnly", {
              defaultValue:
                "The artwork under {{section}} is separate: it is never shown as game art.",
              section: t("admin.gameRanks", { defaultValue: "Game & ranks" }),
            })}
          </span>
        </Note>
      )}
      {dirty && (
        <Note tone="warning">
          <span id={dirtyNote}>
            {t("admin.artNeedsSavedDraft", {
              defaultValue:
                "Save or discard your draft changes first to change the art approval.",
            })}
          </span>
        </Note>
      )}
      <div>
        <button
          type="button"
          className="btn"
          data-variant={approved ? "secondary" : "primary"}
          aria-describedby={dirty ? dirtyNote : blocked ? filesNote : undefined}
          disabled={blocked}
          onClick={() => {
            pending.current = true;
            toggle();
          }}
        >
          {approved
            ? t("admin.withdrawArt", { defaultValue: "Withdraw art approval" })
            : t("admin.approveArt", { defaultValue: "Approve art" })}
        </button>
      </div>
      {/* Always mounted, so screen readers announce the result. */}
      <div role="status">
        {saved && (
          <Note>
            {approved
              ? t("admin.artApprovedSaved", { defaultValue: "Art approved." })
              : t("admin.artWithdrawnSaved", {
                  defaultValue: "Art approval withdrawn.",
                })}
          </Note>
        )}
      </div>
      <p className="staff-small staff-subtle">
        {t("admin.artAppliesAtOnce", {
          defaultValue:
            "Applies at once, without publishing. Needs a recent verification and is recorded in the audit log.",
        })}
      </p>
    </section>
  );
}

/** Read-only: what visitors see now, and after a publish when the draft
 * differs (#371). The labels match the storefront's game states. */
function HomepageCell({
  game,
  label: column,
}: {
  game: Listing["games"][number];
  label: string;
}) {
  const { t } = useI18n("catalogAdmin");
  const label = (state: HomeState) => {
    switch (state) {
      case "open":
        return t("admin.homeOpen", { defaultValue: "Open" });
      case "notOpen":
        return t("admin.homeNotOpen", { defaultValue: "Not open yet" });
      case "paused":
        return t("admin.homePaused", { defaultValue: "Paused" });
      case "notListed":
        return t("admin.homeNotListed", { defaultValue: "Not listed" });
    }
  };
  const { live, next } = staffHomeStates(game);
  return (
    <td data-label={column}>
      <span className="staff-cell">
        <Pill tone={live === "open" ? "done" : "closed"}>{label(live)}</Pill>
        {next !== live && (
          <span className="staff-small staff-subtle">
            {t("admin.homeAfterPublish", {
              defaultValue: "After publish: {{state}}",
              state: label(next),
            })}
          </span>
        )}
      </span>
    </td>
  );
}

export default function CatalogAdmin() {
  const { t, locale, formatNumber } = useI18n("catalogAdmin");
  const locked = useEditorLock();
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const selected = params.get("game") ?? "";
  const setSelected = (game: string) => {
    // The editor opens under the list: keep the scroll and let the editor
    // bring itself into view (Editor's first section focus).
    setParams(
      (next) => {
        if (game) next.set("game", game);
        else next.delete("game");
        next.delete("section");
        return next;
      },
      { preventScrollReset: true, state: location.state },
    );
  };
  const [name, setName] = useState(""),
    [slug, setSlug] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const query = new URLSearchParams({
    search: params.get("search") ?? "",
    state: params.get("state") ?? "",
    after: params.get("after") ?? "",
  });
  const resource = useResource(
    `/admin/catalog/games?${query.toString()}`,
    listingSchema,
  );
  const listing = resource.data;
  // The editor waits for the first list, then stays mounted: a filter or
  // page change resets the list but must not drop unsaved edits.
  const [listSettled, setListSettled] = useState(false);
  if (!listSettled && (listing !== null || resource.error !== null))
    setListSettled(true);
  async function create() {
    setBusy(true);
    setError(null);
    try {
      const draft = await post(
        "/admin/catalog/games",
        { slug, configuration: emptyConfiguration(name, t) },
        draftSchema,
      );
      setSelected(draft.id);
      setCreating(false);
      setName("");
      setSlug("");
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  // Paging keeps the open editor (game, section) like a filter change does.
  const pageLink = (after: string) => {
    const next = new URLSearchParams(params);
    if (after) next.set("after", after);
    else next.delete("after");
    return { search: `?${next.toString()}` };
  };
  const filter = (key: string, value: string) => {
    setParams(
      (next) => {
        if (value) next.set(key, value);
        else next.delete(key);
        next.delete("after");
        return next;
      },
      { state: location.state },
    );
  };
  const stateLabel = (game: Listing["games"][number]) =>
    game.archived
      ? t("admin.archived", { defaultValue: "Archived" })
      : game.paused
        ? t("admin.paused", { defaultValue: "Paused" })
        : game.published
          ? t("admin.published", { defaultValue: "Published" })
          : t("admin.draft", { defaultValue: "Draft" });
  const heads = {
    game: t("admin.gamesColumnGame", { defaultValue: "Game" }),
    slug: t("admin.gamesColumnSlug", { defaultValue: "Slug" }),
    status: t("admin.gamesColumnStatus", { defaultValue: "Status" }),
    revision: t("admin.gamesColumnRevision", { defaultValue: "Revision" }),
    position: t("admin.gamesColumnPosition", { defaultValue: "Position" }),
    homepage: t("admin.gamesColumnHomepage", { defaultValue: "Homepage" }),
  };
  return (
    <div className="staff-page catalog-page">
      <section className="ui-card" aria-labelledby="catalog-games">
        <CardHead
          id="catalog-games"
          title={t("admin.gameCatalogs", { defaultValue: "Game catalogs" })}
        >
          <span data-edit-entry>
            <button
              ref={createButton}
              type="button"
              className="btn"
              // An open editor's Save is the view's one primary (#636).
              data-variant={selected && listSettled ? "secondary" : "primary"}
              disabled={locked}
              onClick={() => {
                setError(null);
                setCreating(true);
              }}
            >
              <Icon name="plus" size="sm" />
              {t("admin.createAGameDraft", {
                defaultValue: "Create a game draft",
              })}
            </button>
          </span>
        </CardHead>
        <StaffFilters
          label={t("admin.filterCatalogs", { defaultValue: "Filter catalogs" })}
          search={{
            key: "search",
            label: t("admin.searchCatalogNameOrSlug", {
              defaultValue: "Search catalog name or slug",
            }),
            value: params.get("search") ?? "",
          }}
          selects={[
            {
              key: "state",
              label: t("admin.catalogState", { defaultValue: "Catalog state" }),
              value: params.get("state") ?? "",
              options: [
                ["", t("admin.allStates", { defaultValue: "All states" })],
                ["draft", t("admin.draft", { defaultValue: "Draft" })],
                [
                  "published",
                  t("admin.published", { defaultValue: "Published" }),
                ],
                ["paused", t("admin.paused", { defaultValue: "Paused" })],
                ["archived", t("admin.archived", { defaultValue: "Archived" })],
              ],
            },
          ]}
          apply={filter}
        />
        {resource.error ? (
          <Note
            tone="danger"
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={() => {
                  resource.reload();
                }}
              >
                {t("admin.reloadCatalogs", { defaultValue: "Reload catalogs" })}
              </button>
            }
          >
            {t("admin.catalogUnavailableRetryLoadingDrafts", {
              defaultValue: "Catalog unavailable. Retry loading drafts.",
            })}{" "}
            {errorMessage(resource.error, t, locale)}
          </Note>
        ) : !listing ? (
          <p role="status" className="staff-panel-line">
            {t("admin.loadingCatalogDrafts", {
              defaultValue: "Loading catalog drafts…",
            })}
          </p>
        ) : !listing.games.length ? (
          <p className="staff-panel-line">
            {t("admin.noCatalogDraftsMatchTheseFilters", {
              defaultValue: "No catalog drafts match these filters.",
            })}
          </p>
        ) : (
          <div className="staff-table-wrap">
            <table className="staff-t">
              <caption>
                {t("admin.gameCatalogs", { defaultValue: "Game catalogs" })}
              </caption>
              <thead>
                <tr>
                  <th scope="col" data-w="24">
                    {heads.game}
                  </th>
                  <th scope="col" data-w="18">
                    {heads.slug}
                  </th>
                  <th scope="col" data-w="12">
                    {heads.status}
                  </th>
                  <th scope="col" data-w="9" data-end="">
                    {heads.revision}
                  </th>
                  <th scope="col" data-w="9" data-end="">
                    {heads.position}
                  </th>
                  <th scope="col" data-w="16">
                    {heads.homepage}
                  </th>
                  <th scope="col" data-w="12">
                    <span className="ui-visually-hidden">
                      {t("admin.gamesColumnActions", {
                        defaultValue: "Actions",
                      })}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* The homepage order: position, then slug (#371). shortcut: sorts
                    one 50-game slug page; past 50 games the top row may not be the lead.
                    Sort on the server or read every page once the catalog passes 50 games. */}
                {listing.games.toSorted(byDisplayOrder).map((game) => (
                  <tr
                    key={game.id}
                    aria-current={selected === game.id ? "true" : undefined}
                  >
                    <td>
                      <span className="catalog-game-cell">
                        <span
                          className="catalog-thumb"
                          data-closed={
                            staffHomeStates(game).live !== "open" || undefined
                          }
                        >
                          {game.asset && (
                            <img
                              src={rendition(game.asset, "thumb", true)}
                              alt=""
                              loading="lazy"
                              onError={(event) => {
                                // No broken-image icon: the empty frame stays.
                                event.currentTarget.hidden = true;
                              }}
                            />
                          )}
                        </span>
                        <span className="staff-name">{game.name}</span>
                      </span>
                    </td>
                    <td data-label={heads.slug}>
                      <span className="staff-mono">/{game.slug}</span>
                    </td>
                    <td data-label={heads.status}>
                      <Pill
                        tone={
                          game.archived
                            ? "closed"
                            : game.paused
                              ? "action"
                              : game.published
                                ? "done"
                                : "closed"
                        }
                      >
                        {stateLabel(game)}
                      </Pill>
                    </td>
                    <td data-label={heads.revision} data-end="">
                      <span className="staff-num">
                        {formatNumber(game.revision)}
                      </span>
                    </td>
                    <td data-label={heads.position} data-end="">
                      <span className="staff-num">
                        {formatNumber(game.display_order ?? 100)}
                      </span>
                    </td>
                    <HomepageCell game={game} label={heads.homepage} />
                    <td data-label="" data-end="">
                      {/* R-088: editing is read-only below 768 ("View"). */}
                      <button
                        type="button"
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        aria-label={
                          locked
                            ? t("admin.viewGame", {
                                defaultValue: "View {{game}}",
                                game: game.name,
                              })
                            : t("admin.editGame", {
                                defaultValue: "Edit {{game}}",
                                game: game.name,
                              })
                        }
                        onClick={() => {
                          // Already open: bring the editor into view and keep
                          // its section, instead of a no-op navigation; focus
                          // follows, onto the current section's tab.
                          if (game.id === selected) {
                            document
                              .getElementById("catalog-editor-title")
                              ?.scrollIntoView({ block: "start" });
                            document
                              .querySelector<HTMLElement>(
                                '.catalog-section-nav [aria-current="page"]',
                              )
                              ?.focus({ preventScroll: true });
                          } else setSelected(game.id);
                        }}
                      >
                        {locked
                          ? t("admin.view", { defaultValue: "View" })
                          : t("admin.edit", { defaultValue: "Edit" })}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(params.get("after") || listing?.next) && (
          <div className="staff-row-buttons catalog-pages">
            {params.get("after") && (
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to={pageLink("")}
                state={location.state}
              >
                {t("admin.firstCatalogPage", {
                  defaultValue: "First catalog page",
                })}
              </Link>
            )}
            {listing?.next && (
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to={pageLink(listing.next)}
                state={location.state}
              >
                {t("admin.moreDrafts", { defaultValue: "More drafts" })}
              </Link>
            )}
          </div>
        )}
      </section>
      {/* The editor waits for the list above it, so the list never pushes it down (CLS). */}
      {selected && listSettled && (
        <>
          {z.uuid().safeParse(params.get("returnProduct")).success && (
            <Link
              className="staff-card-link catalog-return"
              state={
                z
                  .object({ shopSearch: z.string().max(2048) })
                  .safeParse(location.state).data ?? null
              }
              to={`/admin/shop/${encodeURIComponent(params.get("returnProduct") ?? "")}?section=promotion`}
            >
              <Icon name="arrow-left" size="sm" directional />
              {t("admin.backToShopProduct", {
                defaultValue: "Back to shop product",
              })}
            </Link>
          )}
          <Editor
            key={selected}
            id={selected}
            onSaved={() => {
              resource.reload();
            }}
            onClose={() => {
              setSelected("");
            }}
          />
        </>
      )}
      {creating && (
        <Dialog
          size="md"
          className="staff-dialog"
          title={t("admin.createAGameDraft", {
            defaultValue: "Create a game draft",
          })}
          closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
          closeDisabled={busy}
          initialFocus="first-field"
          returnFocus
          fallbackFocus={createButton}
          onCancel={() => {
            if (busy) return;
            setCreating(false);
            setError(null);
          }}
        >
          <form
            className="catalog-create"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <fieldset disabled={busy || locked}>
              <Text
                label={t("admin.newGameName", {
                  defaultValue: "New game name",
                })}
                value={name}
                change={setName}
              />
              <Text
                label={t("admin.newGameSlug", {
                  defaultValue: "New game slug",
                })}
                value={slug}
                change={setSlug}
                help={t("admin.permanentLowercaseURLSlugLettersNumbersAnd", {
                  defaultValue:
                    "Permanent lowercase URL slug; letters, numbers and hyphens.",
                })}
              />
              <ErrorNotice error={error} />
              <div className="staff-dialog-foot">
                <button
                  type="button"
                  className="btn"
                  data-variant="quiet"
                  onClick={() => {
                    setCreating(false);
                    setError(null);
                  }}
                >
                  {t("admin.cancel", { defaultValue: "Cancel" })}
                </button>
                <button className="btn" data-variant="primary" type="submit">
                  {t("admin.createDraft", { defaultValue: "Create draft" })}
                </button>
              </div>
            </fieldset>
          </form>
        </Dialog>
      )}
    </div>
  );
}
