import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { Trans } from "react-i18next";
import {
  productStateLabel,
  productActionLabel,
  productActionVerb,
} from "./labels";
import { useI18n } from "../i18n/provider";
import { joinSeparators, separator } from "../ui/separators";
import { useEditorLock } from "../ui/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { Loading } from "../ui/loading";
import { DiscountRow } from "../discounts/discount-row";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useParams,
  type Location,
} from "../portal-router";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Text,
} from "../catalog/controls";
import { APIError, get, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import { OwnedHeaderNote, OwnedPageTitle } from "../ui/page-header";
import { RegionError } from "../ui/feedback";
import { FieldValidation } from "../ui/form-validation";
import { ShopIssues, fieldIssues, registerField } from "./validation";
import { ProductFields } from "./fields";
import { ProductPreview } from "./preview";
import { ProductNotices } from "./product-notices";
import {
  draftSchema,
  historySchema,
  previewSchema,
  type Definition,
  type Draft,
  type Preview,
  type Stock,
} from "./model";
import "../orders/admin-workspace.css";
import { EditorPriceNotice } from "./price-alerts";
import { RoutingWorkspace } from "../suppliers/routing-workspace";
import { Dialog } from "../ui/primitives/dialog";
import { GameTag } from "../ui/primitives/surfaces";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import "../ui/note.css";
import "./shop.css";
import "../admin/staff-page.css";
import "../admin/shop-pages.css";

const sectionDefaults = [
  { id: "basics", label: "Details" },
  { id: "variants", label: "Variants" },
  { id: "recipient", label: "Delivery information" },
  { id: "terms", label: "Terms" },
  { id: "stock", label: "Stock" },
  { id: "routing", label: "Supplier offers" },
  { id: "promotion", label: "Featured offers" },
  { id: "publication", label: "Publication" },
  { id: "history", label: "History" },
];
const endpoint = (id: string) =>
  `/admin/shop/products/${encodeURIComponent(id)}`;
export function ShopProductEditor() {
  const { id = "" } = useParams();
  return <ProductSession key={id} id={id} />;
}
function ProductSession({ id }: { id: string }) {
  const { t } = useI18n("shop");
  const resource = useResource(endpoint(id), draftSchema),
    identity = useContext(AuthorizedIdentity);
  const [saved, setSaved] = useState<Draft | null>(null),
    [interrupted, setInterrupted] = useState(false),
    [checking, setChecking] = useState(false);
  const wrong =
    !!identity &&
    (identity.session.portal !== "admin" ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes("admin"));
  const lost = wrong || interrupted || denied(resource.error);
  if (lost && saved) setSaved(null);
  else if (!lost && !checking && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const refresh = resource.reload;
  const reload = useCallback(() => {
    if (lost) setChecking(true);
    setInterrupted(false);
    refresh();
  }, [lost, refresh]);
  useEffect(() => {
    const change = (event: Event) => {
      if (sessionEventMatches(event, "admin")) setInterrupted(true);
    };
    window.addEventListener("boosterplus:session-changed", change);
    return () => {
      window.removeEventListener("boosterplus:session-changed", change);
    };
  }, []);
  if (checking && resource.loading)
    return (
      <Loading
        compact
        label={t("editor.checkingProductAccess", {
          defaultValue: "Checking product access…",
        })}
      />
    );
  if (checking && !resource.loading) setChecking(false);
  if (lost)
    return (
      <div className="staff-page">
        <Note
          tone="danger"
          action={
            <span className="staff-row-buttons">
              <Link className="btn" data-variant="text" to="/admin/login">
                {t("editor.adminSignIn", { defaultValue: "Admin sign-in" })}
              </Link>
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={resource.loading}
                onClick={reload}
              >
                {t("editor.checkProductAccess", {
                  defaultValue: "Check product access",
                })}
              </button>
            </span>
          }
        >
          {t("editor.productAccessChangedPrivateDetailsAndUnsaved", {
            defaultValue:
              "Product access changed. Private details and unsaved drafts have been cleared.",
          })}
        </Note>
      </div>
    );
  const row = resource.data ?? saved;
  return (
    <>
      {/* While a failed load retries, the disabled Try again says so: a line
          above the title would move the page twice per retry (#654). */}
      {resource.loading && !resource.error && (
        <p role="status">
          {t("editor.checkingCurrentProduct", {
            defaultValue: "Checking current product…",
          })}
        </p>
      )}
      {!!resource.error && (
        // DESIGN §8.5: the page keeps its title; a danger note with Try again.
        <div className="admin-order-workspace shop-editor staff-page shop-product-editor">
          <section className="record-shell">
            <header className="record-heading">
              <OwnedPageTitle>
                {t("editor.shopProductEditor", {
                  defaultValue: "Shop product editor",
                })}
              </OwnedPageTitle>
            </header>
            <OwnedHeaderNote />
            <RegionError
              error={resource.error}
              message={
                <OwnConnectionNotice>
                  {t("editor.productDetailsAreHiddenWhileTheConnection", {
                    defaultValue:
                      "Product details are hidden while the connection is unavailable. Your ordinary draft stays in this tab.",
                  })}
                </OwnConnectionNotice>
              }
              retry={() => {
                retryConnection();
                reload();
              }}
              busy={resource.loading}
            />
          </section>
        </div>
      )}
      {row && (
        <Editor
          row={row}
          changed={reload}
          loading={resource.loading}
          suspended={!!resource.error}
          accessLost={() => {
            setInterrupted(true);
          }}
        />
      )}
    </>
  );
}
function Editor({
  row,
  changed,
  loading,
  suspended,
  accessLost,
}: {
  row: Draft;
  changed: () => void;
  loading: boolean;
  suspended: boolean;
  accessLost: () => void;
}) {
  const { t, formatNumber } = useI18n("shop");
  const [value, setValue] = useState(row.draft),
    [revision, setRevision] = useState(row.version),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [preview, setPreview] = useState<Preview | null>(null),
    [validationAttempt, setValidationAttempt] = useState(0),
    [confirmation, setConfirmation] = useState("");
  const [stockEdits, setStockEdits] = useState(
    new Map<string, { dirty: boolean; busy: boolean }>(),
  );
  const stockChange = useCallback(
    (key: string, dirty: boolean, busy: boolean) => {
      setStockEdits((current) => new Map(current).set(key, { dirty, busy }));
    },
    [],
  );
  const stockDirty = [...stockEdits.values()].some((item) => item.dirty);
  const stockBusy = [...stockEdits.values()].some((item) => item.busy);
  const routingDirty = stockEdits.get("routing")?.dirty ?? false;
  const otherStockDirty = [...stockEdits.entries()].some(
    ([key, item]) => key !== "routing" && item.dirty,
  );
  const lock = useRef(false),
    alive = useRef(true),
    leave = useRef<HTMLElement>(null);
  const location: Location<unknown> = useLocation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy || stockDirty || stockBusy) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty && !busy && !stockDirty && !stockBusy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy, stockDirty, stockBusy]);
  useEffect(() => {
    if (blocker.state === "blocked") leave.current?.focus();
  }, [blocker.state]);
  // Below 768 the product is for reading (DESIGN §7.4).
  const readOnly = useEditorLock();
  const notice =
    error instanceof APIError && error.issues.length ? null : error;
  const stale = row.version > revision,
    locked = readOnly || loading || suspended || busy || stockBusy || stale;
  function reset(next: Draft) {
    setValue(next.draft);
    setRevision(next.version);
    setDirty(false);
    setPreview(null);
    setConfirmation("");
    setError(null);
  }
  if (stale && !dirty && !busy) reset(row);
  // The confirmation lives in Publication: leaving that section drops it, so
  // a page error shows and the dialog does not reopen on return.
  const openSection =
    new URLSearchParams(location.search).get("section") ?? "basics";
  if (confirmation && !busy && openSection !== "publication")
    setConfirmation("");
  const change = (next: Definition) => {
    setValue(next);
    setError(null);
    setDirty(true);
    setPreview(null);
    setConfirmation("");
  };
  async function act(action: string) {
    if (lock.current || locked || routingDirty || (action !== "draft" && dirty))
      return;
    setValidationAttempt((current) => current + 1);
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        endpoint(row.id) + "/" + action,
        action === "draft"
          ? { version: revision, definition: value }
          : { version: revision },
        draftSchema,
      );
      if (alive.current) {
        reset(result);
        changed();
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        // Field issues show in the summary on the page, which the modal
        // would cover: close it so the summary and its field links work.
        if (cause instanceof APIError && cause.issues.length)
          setConfirmation("");
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function inspect() {
    if (locked || dirty || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await get(endpoint(row.id) + "/preview", previewSchema);
      if (alive.current) {
        if (result.draft.version !== revision) {
          changed();
          setError(new Error("Revision changed"));
        } else setPreview(result);
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const state = location.state;
  const back =
    typeof state === "object" &&
    state !== null &&
    "shopSearch" in state &&
    typeof state.shopSearch === "string" &&
    state.shopSearch.length < 2048
      ? "/admin/shop?" + new URLSearchParams(state.shopSearch).toString()
      : "/admin/shop";
  const sections = sectionDefaults.map((item) => ({
    ...item,
    label: t(`editor.section.${item.id}`, { defaultValue: item.label }),
  }));
  const actions =
    row.state === "archived"
      ? ["restore"]
      : row.state === "published"
        ? ["pause", "archive"]
        : row.state === "paused"
          ? ["resume", "archive"]
          : ["archive"];
  return (
    <div className="admin-order-workspace shop-editor staff-page shop-product-editor">
      {blocker.state === "blocked" && (
        <section
          role="alert"
          ref={leave}
          tabIndex={-1}
          className="ui-note"
          data-tone="warning"
        >
          <Icon name="warning" className="ui-note-icon" />
          <div className="ui-note-body">
            <h2 className="staff-h4">
              {t("editor.keepYourProductDraft", {
                defaultValue: "Keep your product draft?",
              })}
            </h2>
            <span>
              {t("editor.leavingDiscardsUnsavedEditsProductSectionsKeep", {
                defaultValue:
                  "Leaving discards unsaved edits. Product sections keep your draft.",
              })}
            </span>
            <span className="staff-row-buttons shop-note-actions">
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={() => {
                  blocker.reset();
                }}
              >
                {t("editor.stayWithThisDraft", {
                  defaultValue: "Stay with this draft",
                })}
              </button>
              <button
                type="button"
                className="btn"
                data-variant="danger"
                data-size="sm"
                disabled={busy || stockBusy}
                onClick={() => {
                  blocker.proceed();
                }}
              >
                {t("editor.discardEditsAndLeave", {
                  defaultValue: "Discard edits and leave",
                })}
              </button>
            </span>
          </div>
        </section>
      )}
      <div hidden={suspended}>
        <ShopIssues
          issues={error instanceof APIError ? error.issues : []}
          attempt={validationAttempt}
        />
        <RecordShell
          id={row.id}
          title={t("editor.product", { defaultValue: "Product" })}
          heading={t("editor.shopProductEditor", {
            defaultValue: "Shop product editor",
          })}
          kicker={false}
          workspace="Admin workspace"
          compactReference
          pending={suspended}
          status={
            <>
              <p className="staff-muted">
                {/* AB1: a state in plain words, never a raw key. */}
                <span>
                  {joinSeparators(
                    t("editor.stateRevision", {
                      defaultValue: "{{state}} · Revision {{revision}}",
                      state: productStateLabel(row.state, t),
                      revision: formatNumber(revision),
                    }),
                  )}
                </span>
                <span role="status">
                  {dirty ? (
                    <>
                      {separator}
                      {t("editor.unsavedChanges", {
                        defaultValue: "Unsaved changes",
                      })}
                    </>
                  ) : (
                    <span className="sr-only">
                      {t("editor.savedRevision", {
                        defaultValue: "Saved revision {{revision}}",
                        revision: formatNumber(revision),
                      })}
                    </span>
                  )}
                </span>
              </p>
              <span className="staff-row-buttons shop-editor-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  disabled={busy || loading}
                  onClick={changed}
                >
                  <Icon name="arrow-u-up-left" />
                  {t("editor.refreshProduct", {
                    defaultValue: "Refresh product",
                  })}
                </button>
                <span data-edit-entry>
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    disabled={
                      locked ||
                      routingDirty ||
                      !dirty ||
                      row.state === "archived"
                    }
                    onClick={() => void act("draft")}
                  >
                    {t("editor.saveProductDraft", {
                      defaultValue: "Save product draft",
                    })}
                  </button>
                </span>
              </span>
            </>
          }
          banner={
            <div className="shop-editor-card-head">
              <h2 className="staff-h3">
                {value.title ||
                  t("editor.untitledProduct", {
                    defaultValue: "Untitled product",
                  })}
              </h2>
              <GameTag game="">{row.game}</GameTag>
            </div>
          }
          back={{
            to: back,
            label: t("editor.shopProducts", { defaultValue: "Shop products" }),
          }}
          sections={
            value.supplier
              ? // The board names this tab Variants for supplier products too.
                sections.filter((section) => section.id !== "stock")
              : sections
          }
          keepMounted={[
            "basics",
            "variants",
            "recipient",
            "terms",
            "promotion",
            "stock",
            "history",
            "routing",
          ]}
        >
          {(section, visible) => (
            <>
              {visible && (
                <>
                  {/* A stepped-aside confirmation cannot show its error: show it here. */}
                  {(!confirmation ||
                    readOnly ||
                    blocker.state === "blocked") && (
                    <ErrorNotice error={notice} />
                  )}
                  {stale && (
                    <>
                      {/* Assertive, as main's alert section was; Note alone is a polite status. */}
                      <div role="alert">
                        <Note
                          tone="warning"
                          title={t("editor.aNewerRevisionIsAvailable", {
                            defaultValue: "A newer revision is available",
                          })}
                          action={
                            <button
                              type="button"
                              className="btn"
                              data-variant="secondary"
                              data-size="sm"
                              onClick={() => {
                                reset(row);
                              }}
                            >
                              {t("editor.discardUseRevision", {
                                defaultValue:
                                  "Discard my edits and use revision {{revision}}",
                                revision: formatNumber(row.version),
                              })}
                            </button>
                          }
                        >
                          {t("editor.yourDraftHasNotBeenOverwrittenReview", {
                            defaultValue:
                              "Your draft has not been overwritten. Review the current saved product before replacing your edits.",
                          })}
                        </Note>
                      </div>
                      <ProductPreview value={row.draft} notices={row.notices} />
                    </>
                  )}
                  <EditorPriceNotice
                    review={row.price_review}
                    onChanged={changed}
                  />
                </>
              )}
              <fieldset
                data-editor-region
                className="admin-record-content"
                disabled={
                  locked ||
                  row.state === "archived" ||
                  (section !== "routing" && routingDirty)
                }
              >
                <FieldValidation.Provider
                  value={{
                    issues: fieldIssues(
                      error instanceof APIError
                        ? error.issues
                        : (preview?.issues ?? []),
                    ),
                    register: registerField,
                    correct: () => {},
                  }}
                >
                  {section === "terms" && (
                    <ProductNotices notices={row.notices} />
                  )}
                  <ProductFields
                    section={section}
                    value={value}
                    change={change}
                  />
                </FieldValidation.Provider>
                {section === "routing" && (
                  <RoutingWorkspace
                    id={row.id}
                    game={row.game}
                    version={revision}
                    visible={visible}
                    disabled={
                      loading ||
                      suspended ||
                      dirty ||
                      otherStockDirty ||
                      stale ||
                      row.state === "archived"
                    }
                    changed={changed}
                    accessLost={accessLost}
                    draftChange={stockChange}
                  />
                )}
                {section === "variants" && (
                  <DiscountRow
                    kind="shop_product"
                    itemRef={row.id}
                    label={t("editor.theProduct", {
                      defaultValue: "the product",
                    })}
                  />
                )}
                {section === "publication" && (
                  <>
                    <h2 className="section-heading">
                      {t("editor.reviewAndPublish", {
                        defaultValue: "Review and publish",
                      })}
                    </h2>
                    <p>
                      {t("editor.saveYourReviewThenPreviewThatSaved", {
                        defaultValue:
                          "Save your review, then preview that saved revision. Publishing creates a separate immutable version. Later draft edits do not change it.",
                      })}
                    </p>
                    <Check
                      label={t(
                        "editor.iReviewedArtworkRightsPublicDetailsCompatibility",
                        {
                          defaultValue:
                            "I reviewed artwork rights, public details, compatibility, prices and terms",
                        },
                      )}
                      value={value.reviewed}
                      change={(reviewed) => {
                        change({ ...value, reviewed });
                      }}
                    />
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                      disabled={dirty}
                      onClick={() => void inspect()}
                    >
                      {t("editor.previewSavedRevision", {
                        defaultValue: "Preview saved revision",
                      })}
                    </button>
                    {preview && (
                      <>
                        <ShopIssues issues={preview.issues} />
                        <ProductPreview
                          value={preview.draft.draft}
                          notices={preview.draft.notices}
                        />
                        <Action
                          variant="primary"
                          disabled={
                            dirty ||
                            preview.issues.length > 0 ||
                            preview.draft.version !== revision
                          }
                          onClick={() => {
                            setConfirmation("publish");
                            setError(null);
                          }}
                        >
                          {t("editor.publishReviewedRevision", {
                            defaultValue: "Publish reviewed revision",
                          })}
                        </Action>
                      </>
                    )}
                  </>
                )}
              </fieldset>
              {section === "publication" && (
                <>
                  <h2 className="section-heading">
                    {t("editor.availability", { defaultValue: "Availability" })}
                  </h2>
                  <p>
                    {t("editor.pausingBlocksNewPurchasesArchivingHidesThe", {
                      defaultValue:
                        "Pausing blocks new purchases. Archiving hides the product. Existing orders keep their agreed terms. Restoring a previously published product leaves it paused.",
                    })}
                  </p>
                  <div className="staff-row-buttons">
                    {actions.map((action) => (
                      <Action
                        key={action}
                        {...(action === "archive"
                          ? { variant: "destructive" as const }
                          : action === "pause"
                            ? { variant: "secondary" as const }
                            : {})}
                        disabled={
                          locked ||
                          dirty ||
                          (action === "resume" && !row.current_release)
                        }
                        onClick={() => {
                          setConfirmation(action);
                          setError(null);
                        }}
                      >
                        {productActionLabel(action, t)}
                      </Action>
                    ))}
                  </div>
                  {confirmation && (
                    <Dialog
                      size="md"
                      className="staff-dialog"
                      title={t("editor.confirmAction", {
                        defaultValue: "Confirm {{action}}",
                        action: productActionVerb(confirmation, t),
                      })}
                      closeLabel={t("ui:detailDialog.close", {
                        defaultValue: "Close",
                      })}
                      closeDisabled={busy}
                      initialFocus="heading"
                      returnFocus
                      // R-088: below 768 the record content is hidden; leave the top layer so the page is not inert.
                      // A blocked leave shows its prompt on the page: step aside for it.
                      suspended={readOnly || blocker.state === "blocked"}
                      onCancel={() => {
                        if (!busy) setConfirmation("");
                      }}
                    >
                      <ErrorNotice error={notice} />
                      <p className="staff-muted">
                        {t("editor.applyAction", {
                          defaultValue:
                            "Apply {{action}} to {{title}}, revision {{revision}}?",
                          action: productActionVerb(confirmation, t),
                          title:
                            value.title ||
                            t("editor.thisProduct", {
                              defaultValue: "this product",
                            }),
                          revision: formatNumber(revision),
                        })}
                      </p>
                      <div className="staff-dialog-foot">
                        <button
                          type="button"
                          className="btn"
                          data-variant="quiet"
                          disabled={busy}
                          onClick={() => {
                            setConfirmation("");
                          }}
                        >
                          {t("editor.keepCurrentState", {
                            defaultValue: "Keep current state",
                          })}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          data-variant={
                            confirmation === "archive" ? "danger" : "primary"
                          }
                          disabled={locked || dirty}
                          onClick={() => void act(confirmation)}
                        >
                          {t("editor.confirmAction", {
                            defaultValue: "Confirm {{action}}",
                            action: productActionVerb(confirmation, t),
                          })}
                        </button>
                      </div>
                    </Dialog>
                  )}
                </>
              )}
              {section === "promotion" && (
                <section className="catalog-section">
                  <h2 className="section-heading">
                    {t("editor.featureThisProductInItsGame", {
                      defaultValue: "Feature this product in its game",
                    })}
                  </h2>
                  <p>
                    {t("editor.chooseAPublishedProductRevisionAndVariant", {
                      defaultValue:
                        "Choose a published product revision and variant. Set a start time and either an end time, a purchase limit, or both. The offer uses the product’s price. You can also show its remaining stock.",
                    })}
                  </p>
                  <p>
                    {t("editor.publishThisProductAndEnableTheGameS", {
                      defaultValue:
                        "Publish this product and enable the game’s Shop service first. Save or discard any product edits before moving to the game catalog. Publish the reviewed game catalog separately to activate its offers.",
                    })}
                  </p>
                  <Link
                    className="btn"
                    data-variant="secondary"
                    state={
                      state &&
                      typeof state === "object" &&
                      "shopSearch" in state &&
                      typeof state.shopSearch === "string" &&
                      state.shopSearch.length <= 2048
                        ? { shopSearch: state.shopSearch }
                        : null
                    }
                    to={`/admin/catalog?${new URLSearchParams({ game: row.game_id, section: "catalog-offers", returnProduct: row.id }).toString()}`}
                  >
                    {t("editor.manageFeaturedGame", {
                      defaultValue: "Manage featured offers for {{game}}",
                      game: row.game,
                    })}
                  </Link>
                </section>
              )}
              {section === "stock" && !value.supplier && (
                <>
                  <h2 className="section-heading">
                    {t("editor.stockCapacity", {
                      defaultValue: "Stock capacity",
                    })}
                  </h2>
                  <p>
                    {t(
                      "editor.capacityIncludesReservedAndCommittedUnitsPublication",
                      {
                        defaultValue:
                          "Capacity includes reserved and committed units. Publication starts new variants at zero. Refunds never add stock automatically.",
                      },
                    )}
                  </p>
                  {!row.stocks.length && (
                    <p>
                      {t("editor.publishAReviewedVariantBeforeSettingIts", {
                        defaultValue:
                          "Publish a reviewed variant before setting its capacity.",
                      })}
                    </p>
                  )}
                  {row.stocks.map((stock) => (
                    <StockEditor
                      key={stock.variant_key}
                      row={row}
                      stock={stock}
                      disabled={
                        locked || dirty || row.state === "archived" || !visible
                      }
                      changed={changed}
                      accessLost={accessLost}
                      draftChanged={stockChange}
                    />
                  ))}
                </>
              )}
              {section === "history" && (
                <History
                  id={row.id}
                  revision={row.version}
                  active={visible && !suspended}
                  accessLost={accessLost}
                />
              )}
            </>
          )}
        </RecordShell>
      </div>
    </div>
  );
}
function StockEditor({
  row,
  stock,
  disabled,
  changed,
  accessLost,
  draftChanged,
}: {
  row: Draft;
  draftChanged: (key: string, dirty: boolean, busy: boolean) => void;
  stock: Stock;
  disabled: boolean;
  changed: () => void;
  accessLost: () => void;
}) {
  const { t } = useI18n("shop");
  const [total, setTotal] = useState(stock.total),
    [reason, setReason] = useState(""),
    [base, setBase] = useState(stock.version),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [confirmed, setConfirmed] = useState(false);
  const lock = useRef(false);
  const stale = stock.version > base;
  const dirty = total !== stock.total || reason !== "";
  useEffect(() => {
    draftChanged(stock.variant_key, dirty, busy);
  }, [draftChanged, stock.variant_key, dirty, busy]);
  async function save() {
    if (lock.current || disabled || stale || !confirmed) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        endpoint(row.id) + "/stock",
        {
          version: row.version,
          stock_version: base,
          variant_key: stock.variant_key,
          total,
          reason,
        },
        draftSchema,
      );
      const current = result.stocks.find(
        (item) => item.variant_key === stock.variant_key,
      );
      if (current) {
        setBase(current.version);
        setTotal(current.total);
      }
      setReason("");
      setConfirmed(false);
      changed();
    } catch (cause) {
      setError(cause);
      if (denied(cause)) accessLost();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <fieldset className="catalog-item" disabled={disabled || busy}>
      <legend>{stock.variant_key}</legend>
      <dl className="shop-stock-summary">
        <div>
          <dt>{t("editor.total", { defaultValue: "Total" })}</dt>
          <dd>{stock.total}</dd>
        </div>
        <div>
          <dt>{t("editor.reserved", { defaultValue: "Reserved" })}</dt>
          <dd>{stock.reserved}</dd>
        </div>
        <div>
          <dt>{t("editor.committed", { defaultValue: "Committed" })}</dt>
          <dd>{stock.committed}</dd>
        </div>
        <div>
          <dt>{t("editor.available", { defaultValue: "Available" })}</dt>
          <dd>{stock.available}</dd>
        </div>
      </dl>
      <ErrorNotice error={error} />
      {stale && (
        <>
          <p role="alert">
            {t("editor.stockChangedReviewTheCurrentCountsBefore", {
              defaultValue:
                "Stock changed. Review the current counts before editing again.",
            })}
          </p>
          <Action
            onClick={() => {
              setBase(stock.version);
              setTotal(stock.total);
              setReason("");
              setConfirmed(false);
            }}
          >
            {t("editor.useCurrentStockCounts", {
              defaultValue: "Use current stock counts",
            })}
          </Action>
        </>
      )}
      <NumberInput
        label={t("editor.totalCapacityFor", {
          defaultValue: "Total capacity for {{variant}}",
          variant: stock.variant_key,
        })}
        value={total}
        change={(next) => {
          setTotal(next);
          setConfirmed(false);
        }}
      />
      <Text
        label={t("editor.capacityChangeReasonFor", {
          defaultValue: "Capacity change reason for {{variant}}",
          variant: stock.variant_key,
        })}
        value={reason}
        change={(next) => {
          setReason(next);
          setConfirmed(false);
        }}
      />
      <Check
        label={t("editor.reviewedCommitmentsFor", {
          defaultValue: "I reviewed the stock commitments for {{variant}}",
          variant: stock.variant_key,
        })}
        value={confirmed}
        change={setConfirmed}
      />
      <Action
        variant="primary"
        disabled={
          stale ||
          !confirmed ||
          reason.trim().length < 10 ||
          total < stock.reserved + stock.committed ||
          total > 1000000000
        }
        onClick={() => void save()}
      >
        {t("editor.updateCapacity", {
          defaultValue: "Update {{variant}} capacity",
          variant: stock.variant_key,
        })}
      </Action>
    </fieldset>
  );
}
function History({
  id,
  revision,
  active,
  accessLost,
}: {
  id: string;
  revision: number;
  active: boolean;
  accessLost: () => void;
}) {
  return active ? (
    <HistoryPage key={String(revision)} id={id} accessLost={accessLost} />
  ) : null;
}
function HistoryPage({
  id,
  accessLost,
}: {
  id: string;
  accessLost: () => void;
}) {
  const { t, i18n, formatNumber } = useI18n("shop");
  const [after, setAfter] = useState(0);
  const resource = useResource(
    endpoint(id) + `/releases?after=${String(after)}`,
    historySchema,
  );
  useEffect(() => {
    if (denied(resource.error)) accessLost();
  }, [resource.error, accessLost]);
  return (
    <>
      <h2 className="section-heading">
        {t("editor.publishedRevisions", {
          defaultValue: "Published revisions",
        })}
      </h2>
      <p>
        {t("editor.theseSnapshotsPreserveTheDetailsAgreedAt", {
          defaultValue:
            "These snapshots preserve the details agreed at publication.",
        })}
      </p>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>
          {t("editor.retryPublicationHistory", {
            defaultValue: "Retry publication history",
          })}
        </Action>
      )}
      {resource.loading && (
        <p role="status">
          {t("editor.loadingPublications", {
            defaultValue: "Loading publications…",
          })}
        </p>
      )}
      {resource.data?.items.length === 0 && (
        <p>
          {t("editor.noPublishedRevisionsYet", {
            defaultValue: "No published revisions yet.",
          })}
        </p>
      )}
      {resource.data?.items.map((release) => (
        <Disclosure
          key={release.id}
          summary={
            <>
              <Trans
                i18n={i18n}
                ns="shop"
                i18nKey="editor.revisionAt"
                defaults="Revision {{revision}} · <time/>"
                values={{ revision: formatNumber(release.version) }}
                components={{ time: <LocalTime value={release.created_at} /> }}
              />
            </>
          }
        >
          <ProductPreview value={release.definition} />
        </Disclosure>
      ))}
      {!!resource.data?.next && (
        <Action
          onClick={() => {
            setAfter(resource.data?.next ?? 0);
          }}
        >
          {t("editor.olderPublications", {
            defaultValue: "Older publications",
          })}
        </Action>
      )}
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          {t("editor.latestPublications", {
            defaultValue: "Latest publications",
          })}
        </Action>
      )}
    </>
  );
}
