import { isAmount } from "../ui/money";
import { joinSeparators, separator } from "../ui/separators";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEditorLock } from "../admin/editor-lock";
import { LocalTime } from "../ui/local-time";
import { ShopAutomation } from "./automation";
import { FormDialog, useFormGuard } from "../support/forms/dialog";
import "../support/forms/forms.css";
import { SupplierStatus } from "./status";
import { ProductNotices } from "../shop/product-notices";
import { PurchasingControl } from "./purchasing";
import { PrepareListing } from "./prepare";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { get, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { Feedback } from "../ui/feedback";
import { Loading } from "../ui/loading";
import { RecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import { OfferEditor } from "./editor";
import { SupplierErrorNotice } from "./feedback";
import {
  centsText,
  connectionSchema,
  connections,
  connectionsSchema,
  deliveryLabels,
  importSchema,
  librarySchema,
  markupBPS,
  type Connection,
  type Import,
  type Offer,
  type Product,
} from "./model";
import "./suppliers.css";

/**
 * AA1 (D1): a numeric USD amount takes the money style. Anything else the
 * supplier sends (such as "Ready") stays plain text, unchanged.
 */
function usdFigure(value: string) {
  return isAmount(value) ? (
    <span className="money">USD {value}</span>
  ) : (
    `USD ${value}`
  );
}
export function SupplierLibrary() {
  const identity = useContext(AuthorizedIdentity),
    [lost, setLost] = useState(false);
  const accessLost = useCallback(() => {
    setLost(true);
  }, []);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "admin")) setLost(true);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  const wrong =
    identity &&
    (identity.session.portal !== "admin" ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes("admin"));
  if (lost || wrong)
    return (
      <section role="alert">
        <h2>Admin access changed</h2>
        <p>
          Private supplier details and drafts have been cleared. Sign in again
          to continue.
        </p>
        <Link className="button" to="/admin/login">
          Admin sign-in
        </Link>
      </section>
    );
  return (
    <RecordDraftBoundary
      record="supplier catalog"
      description="Save your private pricing changes or discard them before leaving this catalog."
    >
      <LibrarySession accessLost={accessLost} />
    </RecordDraftBoundary>
  );
}
function LibrarySession({ accessLost }: { accessLost: () => void }) {
  const resource = useResource("/admin/shop/suppliers", connectionsSchema);
  const [knownConnections, setKnownConnections] = useState(resource.data);
  if (resource.data && resource.data !== knownConnections)
    setKnownConnections(resource.data);
  const availableConnections = resource.data ?? knownConnections;
  // Price alerts link here with the supplier product reference to review.
  const [params] = useSearchParams(),
    search = params.get("q")?.trim().slice(0, 240) ?? "",
    initialQuery = search ? new URLSearchParams({ q: search }).toString() : "";
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (denied(resource.error)) accessLost();
  }, [resource.error, accessLost]);
  const id =
    selected ??
    availableConnections?.items.find((item) => item.configured)?.id ??
    "nexus-sandbox";
  if (denied(resource.error)) return <ErrorNotice error={resource.error} />;
  return (
    <div className="supplier-library">
      <div className="supplier-actions">
        <Link className="button secondary" to="/admin/shop">
          Shop products
        </Link>
        <Link className="button secondary" to="/admin/shop/orders">
          Delivery queue
        </Link>
      </div>
      <p className="supplier-intro">
        Browse supplier offers and manage individual exceptions below.
      </p>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action disabled={resource.loading} onClick={resource.reload}>
          Retry supplier connections
        </Action>
      )}
      {resource.loading && !resource.data && (
        <Loading compact label="Loading supplier connections…" />
      )}
      {availableConnections && (
        <ConnectionLibrary
          id={id}
          initialQuery={initialQuery}
          select={setSelected}
          accessLost={accessLost}
        />
      )}
    </div>
  );
}
function ConnectionLibrary({
  id,
  initialQuery = "",
  select,
  accessLost,
}: {
  id: string;
  initialQuery?: string;
  select: (id: string) => void;
  accessLost: () => void;
}) {
  const [query, setQuery] = useState(initialQuery),
    [search, setSearch] = useState(
      new URLSearchParams(initialQuery).get("q") ?? "",
    ),
    [edit, setEdit] = useState<{
      product: Product;
      offer: Offer;
      connection: Connection;
      importID: string;
    } | null>(null),
    [ruleOpen, setRuleOpen] = useState(false),
    [filtersOpen, setFiltersOpen] = useState(false),
    [settingsOpen, setSettingsOpen] = useState(false),
    [notice, setNotice] = useState("");
  const [previousConnection, setPreviousConnection] = useState(id);
  const locked = useEditorLock();
  if (previousConnection !== id) {
    setPreviousConnection(id);
    setQuery(initialQuery);
    setSearch(new URLSearchParams(initialQuery).get("q") ?? "");
    setEdit(null);
    setRuleOpen(false);
    setFiltersOpen(false);
    setSettingsOpen(false);
    setNotice("");
  }
  const resource = useResource(
    `/admin/shop/suppliers/${id}/library?${query}`,
    librarySchema,
  );
  const data = resource.data;
  // Y2: the summary, automation panel and library appear together, once the
  // library and automation reads have both answered. Either arriving alone
  // moved the rest: the summary pushed automation down, and automation opens
  // itself when a rule needs attention. Automation stays mounted throughout,
  // so its read starts at once and an unsaved draft survives later reloads.
  const [automationSettled, setAutomationSettled] = useState(false);
  const settleAutomation = useCallback(() => {
    setAutomationSettled(true);
  }, []);
  const [ready, setReady] = useState(false);
  if (!ready && automationSettled && (data || resource.error)) setReady(true);
  useEffect(() => {
    if (denied(resource.error)) accessLost();
  }, [resource.error, accessLost]);
  const [lastQuery, setLastQuery] = useState(query);
  if (lastQuery !== query) {
    setLastQuery(query);
    setSearch(new URLSearchParams(query).get("q") ?? "");
  }
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    next.delete("after");
    next.delete("import");
    if (key === "game") next.delete("category");
    if (value) next.set(key, value);
    else next.delete(key);
    setQuery(next.toString());
  };
  const refresh = resource.reload;
  const latestSaved = () => {
    const next = new URLSearchParams(query);
    next.delete("after");
    next.delete("import");
    if (next.toString() !== query) setQuery(next.toString());
    else refresh();
  };
  const offerEditor = edit ? (
    <OfferEditor
      key={`${edit.product.id}:${edit.offer.id}`}
      connection={edit.connection}
      importID={edit.importID}
      product={edit.product}
      offer={edit.offer}
      accessLost={accessLost}
      close={(changed) => {
        setEdit(null);
        if (changed) {
          setNotice("Private offer saved. Nothing was published.");
        }
        latestSaved();
      }}
    />
  ) : null;
  return (
    <>
      <fieldset className="supplier-source" disabled={ruleOpen || !!edit}>
        <Select
          label="Supplier environment"
          value={id}
          change={select}
          options={connections}
        />
      </fieldset>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action disabled={resource.loading} onClick={refresh}>
          Retry supplier library
        </Action>
      )}
      {(!ready || resource.loading) && !data && !resource.error && (
        <Loading compact label="Loading private supplier catalog…" />
      )}
      {data && ready && (
        <section className="supplier-summary" aria-label="Catalog status">
          <div>
            <span className="supplier-badge">
              {data.connection.testing
                ? "Test environment"
                : "Production catalog"}{" "}
              · Private
            </span>
            <h2>{connections.find(([key]) => key === id)?.[1]}</h2>
            <p>
              {data.import
                ? `${String(data.import.product_count)} imported products · ${String(data.import.offer_count)} offers`
                : "No catalog imported yet"}
            </p>
            {data.import && (
              <p className="quiet">
                Catalog read{" "}
                <time dateTime={data.import.updated_at}>
                  <LocalTime value={data.import.updated_at} />
                </time>
              </p>
            )}
          </div>
          <div>
            <strong>
              {data.connection.id === "fazercards-production" &&
              !data.connection.purchase_allowed &&
              !data.connection.purchases_enabled
                ? "Live purchasing disabled"
                : data.connection.purchases_enabled
                  ? data.connection.testing
                    ? "Sandbox purchasing enabled"
                    : "Live purchasing enabled"
                  : data.connection.testing
                    ? "New Sandbox purchases paused"
                    : "New live purchases paused"}
            </strong>
            <p className="quiet">
              {data.connection.testing
                ? "Test funds only."
                : "Live purchases use your supplier balance."}{" "}
              Existing deliveries continue while paused.
            </p>
          </div>
        </section>
      )}
      <div hidden={!ready}>
        <ShopAutomation
          accessLost={accessLost}
          compact
          onSettled={settleAutomation}
        />
      </div>
      {edit && <div hidden={locked}>{offerEditor}</div>}
      {(!edit || locked) && data && ready && (
        <div key={id}>
          <div className="supplier-management">
            <Disclosure
              className="supplier-disclosure"
              open={settingsOpen}
              onToggle={setSettingsOpen}
              summary={
                <>
                  Connection settings{" "}
                  <span>
                    {centsText(String(data.connection.markup_bps))}% default
                    markup
                  </span>
                </>
              }
            >
              <PurchasingControl
                connection={data.connection}
                changed={latestSaved}
                hideStatus
              />
              <div className="supplier-actions">
                {!locked && (
                  <Action
                    disabled={resource.loading}
                    onClick={() => {
                      setRuleOpen(true);
                    }}
                  >
                    Default markup:{" "}
                    {centsText(String(data.connection.markup_bps))}%
                  </Action>
                )}
                <Action disabled={resource.loading} onClick={latestSaved}>
                  Reload saved settings
                </Action>
              </div>
            </Disclosure>
            <ImportControl
              connection={data.connection}
              accessLost={accessLost}
              changed={refresh}
            />
          </div>
          {ruleOpen && (
            <FormDialog
              title="Default markup"
              suspended={locked}
              header={<></>}
              close={() => {
                setRuleOpen(false);
                latestSaved();
              }}
            >
              <DefaultMarkup
                connection={data.connection}
                accessLost={accessLost}
                close={(changed) => {
                  setRuleOpen(false);
                  if (changed)
                    setNotice(
                      "Default markup saved. Fixed prices and individual overrides were preserved.",
                    );
                  latestSaved();
                }}
              />
            </FormDialog>
          )}
          {notice && <Feedback>{notice}</Feedback>}
          <fieldset
            disabled={ruleOpen || resource.loading}
            className="supplier-filter-fields"
          >
            <legend>Find imported products</legend>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                update("q", search.trim());
              }}
            >
              <Text
                label="Search supplier products"
                value={search}
                change={setSearch}
                maxLength={120}
              />
              <button type="submit" className="button secondary">
                Search
              </button>
            </form>
            <Disclosure
              className="supplier-disclosure supplier-advanced-filters"
              open={filtersOpen}
              onToggle={setFiltersOpen}
              summary={
                <>
                  More filters{" "}
                  <span>
                    {[
                      new URLSearchParams(query).get("listing") === "added"
                        ? "Already added"
                        : new URLSearchParams(query).get("listing") ===
                            "not_added"
                          ? "Not added to drafts"
                          : "",
                      new URLSearchParams(query).get("game")
                        ? (data.games.find(
                            (game) =>
                              game.id ===
                              new URLSearchParams(query).get("game"),
                          )?.name ?? new URLSearchParams(query).get("game"))
                        : "",
                      new URLSearchParams(query).get("category")
                        ? (data.categories.find(
                            (category) =>
                              category.id ===
                              new URLSearchParams(query).get("category"),
                          )?.name ?? new URLSearchParams(query).get("category"))
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") || "All offers · All games · All categories"}
                  </span>
                </>
              }
            >
              <div className="supplier-filter-grid">
                <Select
                  label="PLAYORA drafts"
                  value={new URLSearchParams(query).get("listing") ?? ""}
                  change={(value) => {
                    update("listing", value);
                  }}
                  options={[
                    ["", "All offers"],
                    ["not_added", "Not added to drafts"],
                    ["added", "Already added"],
                  ]}
                />
                <Select
                  label="Supplier game"
                  value={new URLSearchParams(query).get("game") ?? ""}
                  change={(value) => {
                    update("game", value);
                  }}
                  options={[
                    ["", "All supplier games"],
                    ...data.games.map((game): [string, string] => [
                      game.id,
                      `${game.name}${game.closed ? " · unavailable" : ""}`,
                    ]),
                  ]}
                />
                <Select
                  label="Supplier category"
                  value={new URLSearchParams(query).get("category") ?? ""}
                  change={(value) => {
                    update("category", value);
                  }}
                  options={[
                    ["", "All categories"],
                    ...data.categories
                      .filter(
                        (category) =>
                          !new URLSearchParams(query).get("game") ||
                          category.game_id ===
                            new URLSearchParams(query).get("game"),
                      )
                      .map((category): [string, string] => [
                        category.id,
                        category.name,
                      ]),
                  ]}
                />
              </div>
              <p className="quiet">
                “Already added” includes private and published listings. Only
                matching offers appear when a draft filter is selected.
              </p>
            </Disclosure>
          </fieldset>
          {data.items.length === 0 && (
            <div className="supplier-empty">
              <h3>
                {data.import
                  ? "No matching products"
                  : "Start with a private import"}
              </h3>
              <p>
                {data.import
                  ? "Try another draft status, game, category or search."
                  : "The catalog will include unavailable products and items that need review. Your own manual products stay unchanged."}
              </p>
              {query && (
                <Action
                  onClick={() => {
                    setQuery("");
                  }}
                >
                  Clear filters
                </Action>
              )}
            </div>
          )}
          <ul className="supplier-products" aria-label="Imported products">
            {data.items.map((product) => (
              <li key={product.id}>
                <div className="supplier-product-heading">
                  <h3>{product.name}</h3>
                  <p>
                    {data.games.find((game) => game.id === product.game_id)
                      ?.name ?? "Game needs review"}
                    {separator}
                    {joinSeparators(
                      data.categories.find(
                        (category) => category.id === product.category_id,
                      )?.name ?? "Category needs review",
                    )}
                  </p>
                </div>
                <SupplierStatus product={product} />
                <ProductNotices notices={product.notices} />
                {!product.offers.length && (
                  <p>
                    No available pricing methods. This product stays private.
                  </p>
                )}
                <ul className="supplier-offers">
                  {product.offers.map((offer) => (
                    <li key={offer.id}>
                      <div>
                        <strong>{offer.name}</strong>
                        <span>
                          {deliveryLabels.get(
                            offer.pricing.delivery_method ||
                              offer.suggested_delivery,
                          ) ?? "Needs method review"}
                        </span>
                        <span className="quiet">
                          {offer.available
                            ? "Supplier price available"
                            : "Supplier unavailable"}{" "}
                          ·{" "}
                          {offer.pricing.issues.length
                            ? "Needs review"
                            : "Mapping saved"}
                        </span>
                        <span>
                          {offer.pricing.shop_product_id
                            ? "Added to PLAYORA"
                            : "Not added to drafts"}
                        </span>
                      </div>
                      <dl>
                        <div>
                          <dt>Supplier unit cost</dt>
                          <dd>
                            {/* AA1 (D1): amounts take the money style; the fallbacks stay neutral. */}
                            {offer.pricing.cost_usd
                              ? usdFigure(offer.pricing.cost_usd)
                              : "Unavailable"}
                          </dd>
                        </div>
                        <div>
                          <dt>
                            Customer preview · ×
                            {offer.pricing.preview_quantity || "?"}
                          </dt>
                          <dd>
                            {offer.pricing.preview_amount_minor
                              ? usdFigure(
                                  centsText(offer.pricing.preview_amount_minor),
                                )
                              : "Needs review"}
                          </dd>
                        </div>
                      </dl>
                      <div>
                        <span className="supplier-price-rule">
                          {offer.pricing.override_minor
                            ? "Fixed price"
                            : `${centsText(String(offer.pricing.effective_markup_bps))}% ${offer.pricing.markup_bps === null ? "default" : "offer"} markup`}
                        </span>
                        {!locked && (
                          <Action
                            variant="secondary"
                            disabled={ruleOpen || resource.loading}
                            onClick={() => {
                              setNotice("");
                              setEdit({
                                product,
                                offer,
                                connection: data.connection,
                                importID: data.import?.id ?? "",
                              });
                            }}
                          >
                            Review {offer.name}
                          </Action>
                        )}
                        <PrepareListing
                          connection={data.connection}
                          importID={data.import?.id ?? ""}
                          product={product}
                          offer={offer}
                          disabled={ruleOpen || resource.loading}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="supplier-actions">
            {data.next && (
              <Action
                disabled={ruleOpen || resource.loading}
                onClick={() => {
                  const next = new URLSearchParams(query);
                  next.set("after", data.next);
                  next.set("import", data.import?.id ?? "");
                  setQuery(next.toString());
                }}
              >
                Next products
              </Action>
            )}
            {new URLSearchParams(query).has("after") && (
              <Action
                disabled={ruleOpen || resource.loading}
                onClick={() => {
                  update("after", "");
                }}
              >
                First products
              </Action>
            )}
            <span className="quiet">
              {String(data.items.length)} products on this page
            </span>
          </div>
        </div>
      )}
    </>
  );
}

function DefaultMarkup({
  connection: incomingConnection,
  accessLost,
  close,
}: {
  connection: Connection;
  accessLost: () => void;
  close: (changed: boolean) => void;
}) {
  const [connection] = useState(incomingConnection);
  const [value, setValue] = useState(centsText(String(connection.markup_bps))),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const dirty = value !== centsText(String(connection.markup_bps));
  useFormGuard(dirty, busy);
  const lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const bps = markupBPS(value);
      rejectInvalidFields(
        bps === null
          ? [
              {
                path: "markup",
                message: "Enter 0–1,000%, with at most two decimal places.",
              },
            ]
          : [],
      );
      await post(
        `/admin/shop/suppliers/${connection.id}/markup`,
        { version: connection.version, markup_bps: bps },
        connectionSchema,
      );
      if (alive.current) close(true);
    } catch (cause) {
      if (alive.current) {
        if (denied(cause)) accessLost();
        else setError(cause);
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section className="supplier-notice">
      <p>
        Applies to private offers using the default rule. Fixed prices,
        offer-specific markup and accepted orders stay unchanged.
      </p>
      <ActionFields error={error} busy={busy}>
        <SupplierErrorNotice error={error} />
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={busy}>
            <Text
              name="markup"
              label="Default markup (%)"
              inputMode="decimal"
              value={value}
              change={setValue}
            />
            <div className="supplier-actions">
              <button type="submit" className="button">
                {busy ? "Saving…" : "Save default markup"}
              </button>
              <Action
                onClick={() => {
                  close(false);
                }}
              >
                {dirty ? "Discard markup change" : "Close markup settings"}
              </Action>
            </div>
          </fieldset>
        </form>
      </ActionFields>
    </section>
  );
}

function ImportControl({
  connection,
  changed,
  accessLost,
}: {
  connection: Connection;
  changed: () => void;
  accessLost: () => void;
}) {
  const [run, setRun] = useState<Import | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [open, setOpen] = useState(false);
  const key = useRef<string | null>(null),
    lock = useRef(false),
    alive = useRef(true);
  const runID = connection.active_import || run?.id || "";
  const [retrying, setRetrying] = useState(false);
  const pending =
    !!connection.active_import ||
    (!!run && ["queued", "loading"].includes(run.state));
  useRecordDraft(false, busy);
  // Open the import disclosure whenever its activity changes to a state that
  // needs attention (adjusting state during render rather than in an effect).
  const [seen, setSeen] = useState<{
    pending: boolean;
    busy: boolean;
    error: unknown;
    state: string | undefined;
  }>({ pending: false, busy: false, error: null, state: undefined });
  if (
    seen.pending !== pending ||
    seen.busy !== busy ||
    seen.error !== error ||
    seen.state !== run?.state
  ) {
    setSeen({ pending, busy, error, state: run?.state });
    if (pending || busy || error || run?.state === "failed") setOpen(true);
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!runID || !pending) return;
    let active = true;
    let reading = false;
    const update = async () => {
      if (reading) return;
      reading = true;
      try {
        const next = await get(
          `/admin/shop/supplier-imports/${runID}`,
          importSchema,
        );
        if (!active) return;
        setRun(next);
        setError(null);
        if (!["queued", "loading"].includes(next.state)) changed();
      } catch (cause) {
        if (active) {
          if (denied(cause)) accessLost();
          else setError(cause);
        }
      } finally {
        reading = false;
      }
    };
    void update();
    const timer = window.setInterval(() => {
      if (!document.hidden) void update();
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [runID, pending, changed, accessLost]);
  async function act(cancel = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      key.current ??= crypto.randomUUID();
      setRetrying(true);
      const next = await post(
        cancel
          ? `/admin/shop/supplier-imports/${runID}/cancel`
          : `/admin/shop/suppliers/${connection.id}/imports`,
        cancel ? {} : { request_id: key.current },
        importSchema,
      );
      if (alive.current) {
        setRun(next);
        key.current = null;
        setRetrying(false);
        changed();
      }
    } catch (cause) {
      if (alive.current) {
        if (denied(cause)) accessLost();
        else setError(cause);
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <Disclosure
      className="supplier-disclosure supplier-import-disclosure"
      open={open}
      onToggle={setOpen}
      summary={
        <>
          Refresh supplier catalog{" "}
          <span>
            {pending
              ? "Import in progress"
              : error || run?.state === "failed"
                ? "Needs attention"
                : run?.state === "complete"
                  ? "Import complete"
                  : !connection.configured
                    ? "Not configured"
                    : "Private import"}
          </span>
        </>
      }
    >
      <section className="supplier-import" aria-label="Import supplier catalog">
        <div>
          <h3>{pending ? "Import in progress" : "Refresh supplier catalog"}</h3>
          <p>
            Imports the full catalog privately. Saved price overrides and manual
            products are preserved.
          </p>
          {!connection.configured && (
            <p>
              Connection is not configured in this environment. No credentials
              are entered in this screen.
            </p>
          )}
          {run && (
            <Feedback>
              {run.state === "complete"
                ? `Import complete: ${String(run.product_count)} products and ${String(run.offer_count)} offers. Nothing was published.`
                : run.state === "failed"
                  ? "Import failed. The previous complete catalog is still available. Retry when the supplier connection is restored."
                  : run.state === "cancelled"
                    ? "Import cancelled. The previous complete catalog is unchanged."
                    : `${run.state === "queued" ? "Queued" : "Importing"} · ${String(run.product_count)} products processed`}
            </Feedback>
          )}
          <ErrorNotice error={error} />
        </div>
        <div className="supplier-actions" data-edit-entry>
          <Action
            disabled={busy || pending || !connection.configured}
            onClick={() => {
              void act();
            }}
          >
            {busy
              ? "Updating…"
              : retrying
                ? "Retry same import request"
                : "Import private catalog"}
          </Action>
          {pending && (
            <Action
              disabled={busy}
              onClick={() => {
                void act(true);
              }}
            >
              Cancel import
            </Action>
          )}
        </div>
      </section>
    </Disclosure>
  );
}
