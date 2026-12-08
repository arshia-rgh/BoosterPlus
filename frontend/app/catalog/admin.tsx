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
import { useEffect, useId, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useSearchParams,
} from "../portal-router";
import { z } from "../validation";
import { APIError, get, post } from "../identity/api";
import { Action, Check, ErrorNotice, Issues, Select, Text } from "./controls";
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
import { ListFilters } from "../ui/list-filters";

function Preview({ draft, issues }: { draft: Draft; issues: Issue[] }) {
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
      {issues.length === 0 && (
        <p role="status">
          {t("admin.publicationChecksPassed", {
            defaultValue: "Publication checks passed.",
          })}
        </p>
      )}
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
function History({ entries, more }: { entries: Release[]; more: () => void }) {
  const { t, formatDate, formatNumber } = useI18n("catalogAdmin");
  return (
    <section>
      <h2>
        {t("admin.publishedHistory", { defaultValue: "Published history" })}
      </h2>
      <p>
        {t("admin.theseSnapshotsRemainAvailableAfterEditsOr", {
          defaultValue:
            "These snapshots remain available after edits or archiving. They cannot be overwritten.",
        })}
      </p>
      {entries.length === 0 && (
        <p>
          {t("admin.noPublishedVersions", {
            defaultValue: "No published versions.",
          })}
        </p>
      )}
      {entries.map((release) => (
        <Disclosure
          key={release.id}
          className="catalog-section"
          summary={
            <>
              {t("admin.releaseSummary", {
                defaultValue: "Release {{version}} · {{date}}",
                version: formatNumber(release.version),
                date:
                  formatDate(release.created_at, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  }) + " UTC",
              })}
            </>
          }
        >
          <p>
            {t("admin.releaseContents", {
              defaultValue:
                "{{name}} · Services: {{services}} · Packages: {{packages}}",
              name: release.configuration.name,
              services: formatNumber(release.configuration.services.length),
              packages: formatNumber(release.configuration.packages.length),
            })}
          </p>
          <pre className="catalog-json">
            {JSON.stringify(release.configuration, null, 2)}
          </pre>
        </Disclosure>
      ))}
      {entries.length > 0 && entries.length % 20 === 0 && (
        <Action onClick={more}>
          {t("admin.earlierReleases", { defaultValue: "Earlier releases" })}
        </Action>
      )}
    </section>
  );
}
function Editor({
  id,
  onBack,
  onSaved,
}: {
  id: string;
  onBack: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n("catalogAdmin");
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
    const next = new URLSearchParams(params);
    next.set("section", section);
    setParams(next, { preventScrollReset: true, state: location.state });
  };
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
    if (target && !target.contains(document.activeElement))
      target.focus({ preventScroll: true });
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
  useEffect(() => {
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
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy || positionChanged) &&
      (nextLocation.pathname !== currentLocation.pathname ||
        new URLSearchParams(nextLocation.search).get("game") !== id),
  );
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
        setHistory((current) =>
          action === "more-history"
            ? [...(current ?? []), ...result.releases]
            : result.releases,
        );
      } else if (action === "delete") {
        await post(
          path + "/delete",
          { revision: draft.revision, configuration: draft.configuration },
          z.null(),
        );
        onSaved();
        onBack();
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
      setError(cause);
      if (cause instanceof APIError) setFieldIssues(cause.issues);
    } finally {
      if (requestGeneration === generation.current) setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      <section className="catalog-editor">
        {blocker.state === "blocked" && (
          <div className="catalog-issues" role="alert">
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
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("admin.stayInEditor", { defaultValue: "Stay in editor" })}
            </Action>
            <Action
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("admin.discardEditsAndLeave", {
                defaultValue: "Discard edits and leave",
              })}
            </Action>
          </div>
        )}

        <Action onClick={onBack} disabled={busy || dirty}>
          <Icon name="arrow-left" directional />{" "}
          {t("admin.allCatalogDrafts", { defaultValue: "All catalog drafts" })}
        </Action>
        <div
          ref={actionFeedback}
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
              <p role="status">
                {t("admin.loadingDraft", { defaultValue: "Loading draft…" })}
              </p>
            )}
            <Action
              onClick={() => {
                setReload((v) => v + 1);
              }}
            >
              {t("admin.retryDraft", { defaultValue: "Retry draft" })}
            </Action>
          </>
        ) : (
          <>
            <header className="catalog-heading catalog-record-heading">
              <div>
                <p className="eyebrow">
                  {t("admin.catalogEditorPrivateDraft", {
                    defaultValue: "Catalog editor · private draft",
                  })}
                </p>
                <h1>{draft.configuration.name}</h1>
                <p className="quiet">
                  {t("admin.draftRevision", {
                    defaultValue: "/{{slug}} · Draft revision {{revision}}",
                    slug: draft.slug,
                    revision: draft.revision,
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
                </p>
              </div>
            </header>
            <div className="catalog-save-bar">
              <div>
                <span role="status">
                  {dirty
                    ? t("admin.unsavedDraftChanges", {
                        defaultValue: "Unsaved draft changes",
                      })
                    : t("admin.draftSaved", { defaultValue: "Draft saved" })}
                </span>
                <p className="quiet">
                  {dirty
                    ? t("admin.saveOrDiscardEditsBeforeLeaving", {
                        defaultValue: "Save or discard edits before leaving.",
                      })
                    : t("admin.editingDoesNotChangePublishedOfferings", {
                        defaultValue:
                          "Editing does not change published offerings.",
                      })}
                </p>
              </div>
              <div className="catalog-actions" data-editor-region>
                <Action
                  disabled={busy || locked}
                  onClick={() => {
                    void run("save");
                  }}
                >
                  {t("admin.saveChanges", { defaultValue: "Save changes" })}
                </Action>
                <Action
                  disabled={busy || dirty}
                  onClick={() => {
                    void run("preview");
                  }}
                >
                  {t("admin.previewSavedDraft", {
                    defaultValue: "Preview saved draft",
                  })}
                </Action>
              </div>
            </div>
            <nav
              data-editor-region
              className="admin-view-nav catalog-section-nav"
              aria-label={t("admin.catalogSections", {
                defaultValue: "Catalog sections",
              })}
            >
              {tabs.map(([target, label]) => (
                <Link
                  key={target}
                  state={location.state}
                  to={`?${new URLSearchParams({ ...Object.fromEntries(params), section: target }).toString()}`}
                  preventScrollReset
                  aria-current={section === target ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="catalog-section-select" data-editor-region>
              <Select
                label={t("admin.catalogSection", {
                  defaultValue: "Catalog section",
                })}
                value={section}
                options={[...tabs]}
                change={choose}
              />
            </div>
            {status && status !== "position" && status !== "art" && (
              <p role="status">
                {status === "published"
                  ? t("admin.catalogPublished", {
                      defaultValue: "Catalog published.",
                    })
                  : t("admin.changesSaved", { defaultValue: "Changes saved." })}
              </p>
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
                <h2 className="catalog-section-title">
                  {t("admin.gameAndRankReferences", {
                    defaultValue: "Game and rank references",
                  })}
                </h2>
                <Text
                  name="name"
                  label={t("admin.gameName", { defaultValue: "Game name" })}
                  value={draft.configuration.name}
                  change={(name) => {
                    update({ name });
                  }}
                />
                <Text
                  name="description"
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
                              defaultValue: "Custom desktop and phone framing",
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
                                  draft.configuration.hero_layout?.copy_side ??
                                  "left",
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
                <h2 className="catalog-section-title">
                  {t("admin.sellerIntakeAndReviewPolicy", {
                    defaultValue: "Seller intake and review policy",
                  })}
                </h2>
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
                <h2>
                  {t("admin.priceEstimationRules", {
                    defaultValue: "Price estimation rules",
                  })}
                </h2>
                <p>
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
                    className="catalog-section"
                    summary={
                      <>
                        {service.name} · {service.key}
                      </>
                    }
                  >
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
                              i === index ? { ...current, ...patch } : current,
                          ),
                        });
                      }}
                    />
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
                className="catalog-publication catalog-edit-section"
              >
                <h2>
                  {t("admin.reviewAndPublication", {
                    defaultValue: "Review and publication",
                  })}
                </h2>
                <p>
                  <strong>
                    {t("admin.savedRevisionNumber", {
                      defaultValue: "Saved revision {{revision}}",
                      revision: draft.revision,
                    })}
                  </strong>
                  {" · "}
                  {t("admin.reviewSavedDraft", {
                    defaultValue:
                      "Review the saved draft and its publication checks before publishing.",
                  })}
                </p>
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
                <p>
                  {t("admin.ifPublishingNeedsConfirmationADialogOpens", {
                    defaultValue:
                      "If publishing needs confirmation, a dialog opens here. Use an authenticator or email code to continue without leaving this review.",
                  })}
                </p>
                <div className="catalog-actions">
                  <Action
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
                  </Action>
                  <Action disabled={dirty} onClick={() => void run("history")}>
                    {t("admin.viewReleaseHistory", {
                      defaultValue: "View release history",
                    })}
                  </Action>
                </div>
                <form
                  ref={positionBlock}
                  className="catalog-position"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!dirty && positionChanged) savePosition();
                  }}
                >
                  <h3>
                    {t("admin.homepagePosition", {
                      defaultValue: "Homepage position",
                    })}
                  </h3>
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
                  <div>
                    <Action
                      variant="secondary"
                      describedBy={dirty ? positionNote : undefined}
                      disabled={dirty || !positionChanged}
                      onClick={savePosition}
                    >
                      {t("admin.savePosition", {
                        defaultValue: "Save position",
                      })}
                    </Action>
                    <p role="status">
                      {status === "position" &&
                        t("admin.positionSaved", {
                          defaultValue:
                            "Position saved. The homepage uses it now.",
                        })}
                    </p>
                  </div>
                </form>
                <ArtApproval
                  draft={draft}
                  dirty={dirty}
                  busy={busy}
                  saved={status === "art"}
                  toggle={() => void run("art")}
                />
                <Disclosure
                  className="catalog-disclosure catalog-maintenance"
                  summary={
                    <>
                      <strong>
                        {t("admin.maintenance", {
                          defaultValue: "Maintenance",
                        })}
                      </strong>
                      <span className="quiet">
                        {draft.archived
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
                              )}
                      </span>
                    </>
                  }
                >
                  <div className="catalog-disclosure-body">
                    <div className="catalog-actions">
                      <Action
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
                      </Action>
                      <Action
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
                      </Action>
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
                        <Action
                          disabled={!deleteConfirmed || dirty}
                          onClick={() => void run("delete")}
                        >
                          {t("admin.deleteUnpublishedDraft", {
                            defaultValue: "Delete unpublished draft",
                          })}
                        </Action>
                      </>
                    )}
                    <div className="catalog-actions">
                      <Action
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
                      </Action>
                    </div>
                  </div>
                </Disclosure>
              </section>
            </fieldset>
            {section === "catalog-publish" && preview && (
              <Preview
                key={preview.draft.revision}
                draft={preview.draft}
                issues={preview.issues}
              />
            )}{" "}
            {section === "catalog-publish" && history && (
              <History
                entries={history}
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
    block = useRef<HTMLDivElement>(null),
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
    art?.portal && t("admin.artPortal", { defaultValue: "homepage picture" }),
  ].filter((file): file is string => Boolean(file));
  const approved = draft.art_approved === true;
  // Approving a game with no files would show them, unseen, the moment a
  // release adds them; withdrawing is always possible.
  const blocked = dirty || (!approved && files.length === 0);
  return (
    <div className="catalog-position catalog-art" aria-busy={busy} ref={block}>
      <h3>{t("admin.gameArt", { defaultValue: "Game art" })}</h3>
      <p>
        {approved
          ? t("admin.artApproved", {
              defaultValue:
                "Approved: while the game is live, visitors see its art wherever it has a file.",
            })
          : t("admin.artNotApproved", {
              defaultValue: "Not approved: visitors see no art for this game.",
            })}
      </p>
      <p className="quiet" id={filesNote}>
        {files.length
          ? t("admin.artFiles", {
              defaultValue: "Art files in this build: {{files}}.",
              files: new Intl.ListFormat(locale).format(files),
            })
          : t("admin.artNoFiles", {
              defaultValue:
                "This build has no art files for this game. Approval opens once they ship.",
            })}{" "}
        {t("admin.artKitOnly", {
          defaultValue:
            "The artwork under {{section}} is separate: it is never shown as game art.",
          section: t("admin.gameRanks", { defaultValue: "Game & ranks" }),
        })}
      </p>
      {dirty && (
        <p className="quiet" id={dirtyNote}>
          {t("admin.artNeedsSavedDraft", {
            defaultValue:
              "Save or discard your draft changes first to change the art approval.",
          })}
        </p>
      )}
      <div>
        <Action
          variant="secondary"
          describedBy={dirty ? dirtyNote : blocked ? filesNote : undefined}
          disabled={blocked}
          onClick={() => {
            pending.current = true;
            toggle();
          }}
        >
          {approved
            ? t("admin.withdrawArt", { defaultValue: "Withdraw art approval" })
            : t("admin.approveArt", { defaultValue: "Approve art" })}
        </Action>
        <p role="status">
          {saved &&
            (approved
              ? t("admin.artApprovedSaved", { defaultValue: "Art approved." })
              : t("admin.artWithdrawnSaved", {
                  defaultValue: "Art approval withdrawn.",
                }))}
        </p>
      </div>
    </div>
  );
}

/** Read-only: what visitors see now, and after a publish when the draft
 * differs (#371). The labels match the storefront's game states. */
function HomepageCell({ game }: { game: Listing["games"][number] }) {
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
    <td
      className="catalog-games-home"
      data-label={t("admin.gamesColumnHomepage", { defaultValue: "Homepage" })}
    >
      {label(live)}
      {next !== live && (
        <span className="catalog-games-next">
          {t("admin.homeAfterPublish", {
            defaultValue: "After publish: {{state}}",
            state: label(next),
          })}
        </span>
      )}
    </td>
  );
}

export default function CatalogAdmin() {
  const { t } = useI18n("catalogAdmin");
  const locked = useEditorLock();
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const selected = params.get("game") ?? "";
  const setSelected = (game: string) => {
    const next = new URLSearchParams(params);
    if (game) next.set("game", game);
    else next.delete("game");
    next.delete("section");
    setParams(next, { state: location.state });
  };
  const [name, setName] = useState(""),
    [slug, setSlug] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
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
      setName("");
      setSlug("");
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (selected)
    return (
      <>
        {z.uuid().safeParse(params.get("returnProduct")).success && (
          <Link
            className="context-back"
            state={
              z
                .object({ shopSearch: z.string().max(2048) })
                .safeParse(location.state).data ?? null
            }
            to={`/admin/shop/${encodeURIComponent(params.get("returnProduct") ?? "")}?section=promotion`}
          >
            <Icon name="arrow-left" directional />{" "}
            {t("admin.backToShopProduct", {
              defaultValue: "Back to shop product",
            })}
          </Link>
        )}
        <Editor
          key={selected}
          id={selected}
          onBack={() => {
            setSelected("");
          }}
          onSaved={() => {
            resource.reload();
          }}
        />
      </>
    );
  return (
    <section className="catalog-admin">
      <ErrorNotice error={error ?? resource.error} />
      {/* ListFilters (§6.9): name/slug search and the state filter; Reload
          is one secondary action. */}
      <ListFilters
        title={t("admin.filterCatalogs", { defaultValue: "Filter catalogs" })}
        values={Object.fromEntries(
          (["search", "state"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{
          key: "search",
          label: t("admin.searchCatalogNameOrSlug", {
            defaultValue: "Search catalog name or slug",
          }),
        }}
        fields={[
          {
            key: "state",
            label: t("admin.catalogState", { defaultValue: "Catalog state" }),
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
        apply={(next) => {
          setParams(next);
        }}
      />
      <div className="admin-list-actions">
        <Action
          variant="secondary"
          onClick={() => {
            resource.reload();
          }}
          disabled={busy}
        >
          {t("admin.reloadCatalogs", { defaultValue: "Reload catalogs" })}
        </Action>
      </div>
      {!listing ? (
        <p role="status">
          {resource.error
            ? t("admin.catalogUnavailableRetryLoadingDrafts", {
                defaultValue: "Catalog unavailable. Retry loading drafts.",
              })
            : t("admin.loadingCatalogDrafts", {
                defaultValue: "Loading catalog drafts…",
              })}
        </p>
      ) : (
        // R-087: the games are one table, with no primary per game. The
        // name is the row's one action (the whole row is its target);
        // below 768 it reads "View", as editing is read-only there (R-088).
        <>
          {!listing.games.length && (
            <p>
              {t("admin.noCatalogDraftsMatchTheseFilters", {
                defaultValue: "No catalog drafts match these filters.",
              })}
            </p>
          )}
          {listing.games.length > 0 && (
            <table className="catalog-games">
              <caption className="sr-only">
                {t("admin.gameCatalogs", { defaultValue: "Game catalogs" })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">
                    {t("admin.gamesColumnGame", { defaultValue: "Game" })}
                  </th>
                  <th scope="col">
                    {t("admin.gamesColumnSlug", { defaultValue: "Slug" })}
                  </th>
                  <th scope="col">
                    {t("admin.gamesColumnStatus", { defaultValue: "Status" })}
                  </th>
                  <th scope="col" className="catalog-games-number">
                    {t("admin.gamesColumnRevision", {
                      defaultValue: "Revision",
                    })}
                  </th>
                  <th scope="col" className="catalog-games-number">
                    {t("admin.gamesColumnPosition", {
                      defaultValue: "Position",
                    })}
                  </th>
                  <th scope="col">
                    {t("admin.gamesColumnHomepage", {
                      defaultValue: "Homepage",
                    })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* The homepage order: position, then slug (#371). shortcut: sorts
                    one 50-game slug page; past 50 games the top row may not be the lead.
                    Sort on the server or read every page once the catalog passes 50 games. */}
                {listing.games.toSorted(byDisplayOrder).map((game) => (
                  <tr key={game.id}>
                    <th scope="row">
                      <button
                        type="button"
                        className="catalog-games-open"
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
                          setSelected(game.id);
                        }}
                      >
                        {game.name}
                      </button>
                    </th>
                    <td className="catalog-games-slug">{game.slug}</td>
                    <td>
                      {game.archived
                        ? t("admin.archived", { defaultValue: "Archived" })
                        : game.paused
                          ? t("admin.paused", { defaultValue: "Paused" })
                          : game.published
                            ? t("admin.published", {
                                defaultValue: "Published",
                              })
                            : t("admin.draft", { defaultValue: "Draft" })}
                    </td>
                    <td
                      className="catalog-games-number"
                      data-label={t("admin.gamesColumnRevision", {
                        defaultValue: "Revision",
                      })}
                    >
                      {game.revision}
                    </td>
                    <td
                      className="catalog-games-number"
                      data-label={t("admin.gamesColumnPosition", {
                        defaultValue: "Position",
                      })}
                    >
                      {game.display_order ?? 100}
                    </td>
                    <HomepageCell game={game} />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {params.get("after") && (
        <Link
          to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
        >
          {t("admin.firstCatalogPage", { defaultValue: "First catalog page" })}
        </Link>
      )}
      {listing?.next && (
        <Link
          to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: listing.next }).toString()}`}
        >
          {t("admin.moreDrafts", { defaultValue: "More drafts" })}
        </Link>
      )}
      {/* K4 (round 11): the create form waits for the list, so the list's
          arrival never pushes it down. */}
      {listing && (
        <form
          className="catalog-create"
          data-edit-entry
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <fieldset disabled={busy || locked}>
            <legend>
              {t("admin.createAGameDraft", {
                defaultValue: "Create a game draft",
              })}
            </legend>
            <div className="catalog-grid">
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
            </div>
            {/* The page has no header action, so creating a draft is its one
              primary (§6.1, §13.3). */}
            <button className="btn" data-variant="primary" type="submit">
              {t("admin.createDraft", { defaultValue: "Create draft" })}
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
