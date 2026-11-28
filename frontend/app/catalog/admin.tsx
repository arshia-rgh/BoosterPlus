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
import ConfigurationImport from "./configuration-import";
import { useEffect, useRef, useState } from "react";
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
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEditorLock } from "../admin/editor-lock";
import { ListFilters } from "../ui/list-filters";

function Preview({ draft, issues }: { draft: Draft; issues: Issue[] }) {
  const [serviceKey, setServiceKey] = useState(
      draft.configuration.services[0]?.key ?? "",
    ),
    [stage, setStage] = useState("estimate");
  const service = draft.configuration.services.find(
    (s) => s.key === serviceKey,
  );
  return (
    <section className="catalog-preview">
      <h2>Saved draft preview</h2>
      <p>
        This preview is private. Publication checks use this saved revision.
      </p>
      {issues.length === 0 && <p role="status">Publication checks passed.</p>}
      <h3>{draft.configuration.name}</h3>
      <p>{draft.configuration.description}</p>
      <Select
        label="Preview service"
        value={serviceKey}
        change={setServiceKey}
        options={draft.configuration.services.map((s) => [s.key, s.name])}
      />
      <Select
        label="Preview collection stage"
        value={stage}
        change={setStage}
        options={[
          ["estimate", "Estimate"],
          ["order", "Order submission"],
          ["fulfillment", "After payment"],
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
      <h3>Package preview</h3>
      {draft.configuration.packages.map((pack) => (
        <article key={pack.key}>
          <h4>{pack.name}</h4>
          <p>{pack.description}</p>
          <ul>
            {pack.variants.map((variant) => (
              <li key={variant.key}>
                {variant.name} · {price(variant)} · {variant.delivery_min_hours}
                –{variant.delivery_max_hours} hours
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
function History({ entries, more }: { entries: Release[]; more: () => void }) {
  return (
    <section>
      <h2>Published history</h2>
      <p>
        These snapshots remain available after edits or archiving. They cannot
        be overwritten.
      </p>
      {entries.length === 0 && <p>No published versions.</p>}
      {entries.map((release) => (
        <Disclosure
          key={release.id}
          className="catalog-section"
          summary={
            <>
              Release {release.version} · {release.created_at}
            </>
          }
        >
          <p>
            {release.configuration.name} ·{" "}
            {release.configuration.services.length} services ·{" "}
            {release.configuration.packages.length} packages
          </p>
          <pre className="catalog-json">
            {JSON.stringify(release.configuration, null, 2)}
          </pre>
        </Disclosure>
      ))}
      {entries.length > 0 && entries.length % 20 === 0 && (
        <Action onClick={more}>Earlier releases</Action>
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
  const [draft, setDraft] = useState<Draft | null>(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [status, setStatus] = useState(""),
    [preview, setPreview] = useState<{ draft: Draft; issues: Issue[] } | null>(
      null,
    ),
    [history, setHistory] = useState<Release[] | null>(null),
    [deleteConfirmed, setDeleteConfirmed] = useState(false),
    [reload, setReload] = useState(0),
    [faqSession, setFaqSession] = useState(0);
  // Below 768 the editor is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const [params, setParams] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const tabs = [
    ["catalog-basics", "Game & ranks"],
    ["catalog-offers", "Featured offers"],
    ["catalog-intake", "Seller intake"],
    ["catalog-services", "Boosting forms"],
    ["catalog-pricing", "Price estimation"],
    ["catalog-packages", "Packages"],
    ["catalog-faq", "FAQ"],
    ["catalog-publish", "Review & publish"],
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
  const [fieldIssues, setFieldIssues] = useState<Issue[]>([]);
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
      (dirty || busy) &&
      (nextLocation.pathname !== currentLocation.pathname ||
        new URLSearchParams(nextLocation.search).get("game") !== id),
  );
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);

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
          { revision: draft.revision, configuration: draft.configuration },
          draftSchema,
        );
        if (requestGeneration === generation.current) {
          setDraft(result);
          setFaqSession((version) => version + 1);
          setDirty(false);
          setPreview(null);
          setHistory(null);
          setStatus(
            action === "publish" ? "Catalog published." : "Changes saved.",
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
                ? "Wait for the current action to finish before leaving."
                : "You have unsaved catalog edits."}
            </p>
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              Stay in editor
            </Action>
            <Action
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              Discard edits and leave
            </Action>
          </div>
        )}

        <Action onClick={onBack} disabled={busy || dirty}>
          ← All catalog drafts
        </Action>
        <div
          ref={actionFeedback}
          tabIndex={-1}
          role="group"
          aria-label="Catalog action result"
        >
          <ErrorNotice error={error} hideIssues />
          <Issues issues={fieldIssues} />
        </div>
        {!draft ? (
          <>
            {!error && <p role="status">Loading draft…</p>}
            <Action
              onClick={() => {
                setReload((v) => v + 1);
              }}
            >
              Retry draft
            </Action>
          </>
        ) : (
          <>
            <header className="catalog-heading catalog-record-heading">
              <div>
                <p className="eyebrow">Catalog editor · private draft</p>
                <h1>{draft.configuration.name}</h1>
                <p className="quiet">
                  /{draft.slug} · Draft revision {draft.revision} ·{" "}
                  {draft.archived
                    ? "Archived"
                    : draft.published
                      ? "Published"
                      : "Unpublished"}
                  {draft.paused ? " · Ordering paused" : ""}
                </p>
              </div>
            </header>
            <div className="catalog-save-bar">
              <div>
                <span role="status">
                  {dirty ? "Unsaved draft changes" : "Draft saved"}
                </span>
                <p className="quiet">
                  {dirty
                    ? "Save or discard edits before leaving."
                    : "Editing does not change published offerings."}
                </p>
              </div>
              <div className="catalog-actions" data-editor-region>
                <Action
                  disabled={busy || locked}
                  onClick={() => {
                    void run("save");
                  }}
                >
                  Save changes
                </Action>
                <Action
                  disabled={busy || dirty}
                  onClick={() => {
                    void run("preview");
                  }}
                >
                  Preview saved draft
                </Action>
              </div>
            </div>
            <nav
              data-editor-region
              className="admin-view-nav catalog-section-nav"
              aria-label="Catalog sections"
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
                label="Catalog section"
                value={section}
                options={[...tabs]}
                change={choose}
              />
            </div>
            {status && <p role="status">{status}</p>}
            <fieldset
              data-editor-region
              disabled={busy || locked}
              className="catalog-editor-fields"
            >
              <legend className="sr-only">Catalog configuration</legend>
              <section
                id="catalog-basics"
                hidden={section !== "catalog-basics"}
                tabIndex={-1}
                className="catalog-edit-section"
                aria-label="Game and rank references"
              >
                <h2 className="catalog-section-title">
                  Game and rank references
                </h2>
                <Text
                  name="name"
                  label="Game name"
                  value={draft.configuration.name}
                  change={(name) => {
                    update({ name });
                  }}
                />
                <Text
                  name="description"
                  label="Game description"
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
                      <strong>Game artwork and framing</strong>
                      <span className="quiet">
                        {draft.configuration.hero_layout
                          ? "Custom desktop and phone framing"
                          : "Default artwork framing"}
                      </span>
                    </>
                  }
                >
                  <div className="catalog-disclosure-body">
                    <div className="catalog-grid">
                      <ArtworkUpload
                        purpose="game"
                        pathLabel="Public asset path"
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
                        label="Image alternative text"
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
                aria-label="Featured offers editor"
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
                aria-label="Seller intake and review policy"
              >
                <h2 className="catalog-section-title">
                  Seller intake and review policy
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
                aria-label="Boosting form editor"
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
                aria-label="Price estimation rules"
              >
                <h2>Price estimation rules</h2>
                <p>
                  Estimates are provisional. Customers accept a staff quote for
                  custom services; package prices use their own configured
                  variants.
                </p>
                {draft.configuration.services.length === 0 && (
                  <p>
                    Add a service in Boosting forms before configuring its
                    estimate.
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
                aria-label="Fixed packages editor"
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
                <h2>Review and publication</h2>
                <p>
                  <strong>Saved revision {draft.revision}</strong> · Review the
                  saved draft and its publication checks before publishing.
                </p>
                <Check
                  name="reviewed"
                  label="I verified the actual rank/option data, availability, prices and customer promises, including any win-rate terms."
                  value={draft.configuration.reviewed}
                  change={(reviewed) => {
                    update({ reviewed });
                  }}
                />
                <p>
                  If publishing needs confirmation, a dialog opens here. Use an
                  authenticator or email code to continue without leaving this
                  review.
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
                    Publish catalog
                  </Action>
                  <Action disabled={dirty} onClick={() => void run("history")}>
                    View release history
                  </Action>
                </div>
                <Disclosure
                  className="catalog-disclosure catalog-maintenance"
                  summary={
                    <>
                      <strong>Maintenance</strong>
                      <span className="quiet">
                        {draft.archived
                          ? "Archived game"
                          : draft.paused
                            ? "Ordering paused"
                            : "Ordering, archive and unpublished-draft controls"}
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
                        {draft.paused ? "Resume ordering" : "Pause ordering"}
                      </Action>
                      <Action
                        disabled={dirty}
                        onClick={() =>
                          void run(draft.archived ? "restore" : "archive")
                        }
                      >
                        {draft.archived ? "Restore as paused" : "Archive game"}
                      </Action>
                    </div>
                    {!draft.current_release && (
                      <>
                        <Check
                          label="Delete this unpublished draft permanently"
                          value={deleteConfirmed}
                          change={setDeleteConfirmed}
                        />
                        <Action
                          disabled={!deleteConfirmed || dirty}
                          onClick={() => void run("delete")}
                        >
                          Delete unpublished draft
                        </Action>
                      </>
                    )}
                    <div className="catalog-actions">
                      <Action
                        disabled={!dirty}
                        onClick={() => {
                          setReload((v) => v + 1);
                          setPreview(null);
                          setStatus("");
                        }}
                      >
                        Discard unsaved edits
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
export default function CatalogAdmin() {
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
        { slug, configuration: emptyConfiguration(name) },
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
            ← Back to shop product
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
        title="Filter catalogs"
        values={Object.fromEntries(
          (["search", "state"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{ key: "search", label: "Search catalog name or slug" }}
        fields={[
          {
            key: "state",
            label: "Catalog state",
            options: [
              ["", "All states"],
              ["draft", "Draft"],
              ["published", "Published"],
              ["paused", "Paused"],
              ["archived", "Archived"],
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
          Reload catalogs
        </Action>
      </div>
      {!listing ? (
        <p role="status">
          {resource.error
            ? "Catalog unavailable. Retry loading drafts."
            : "Loading catalog drafts…"}
        </p>
      ) : (
        // R-087: the games are one table, with no primary per game. The
        // name is the row's one action (the whole row is its target);
        // below 768 it reads "View", as editing is read-only there (R-088).
        <>
          {!listing.games.length && (
            <p>No catalog drafts match these filters.</p>
          )}
          {listing.games.length > 0 && (
            <table className="catalog-games">
              <caption className="sr-only">Game catalogs</caption>
              <thead>
                <tr>
                  <th scope="col">Game</th>
                  <th scope="col">Slug</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="catalog-games-number">
                    Revision
                  </th>
                </tr>
              </thead>
              <tbody>
                {listing.games.map((game) => (
                  <tr key={game.id}>
                    <th scope="row">
                      <button
                        type="button"
                        className="catalog-games-open"
                        aria-label={`${locked ? "View" : "Edit"} ${game.name}`}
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
                        ? "Archived"
                        : game.paused
                          ? "Paused"
                          : game.published
                            ? "Published"
                            : "Draft"}
                    </td>
                    <td className="catalog-games-number">{game.revision}</td>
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
          First catalog page
        </Link>
      )}
      {listing?.next && (
        <Link
          to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: listing.next }).toString()}`}
        >
          More drafts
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
            <legend>Create a game draft</legend>
            <div className="catalog-grid">
              <Text label="New game name" value={name} change={setName} />
              <Text
                label="New game slug"
                value={slug}
                change={setSlug}
                help="Permanent lowercase URL slug; letters, numbers and hyphens."
              />
            </div>
            {/* The page has no header action, so creating a draft is its one
              primary (§6.1, §13.3). */}
            <button className="btn" data-variant="primary" type="submit">
              Create draft
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
