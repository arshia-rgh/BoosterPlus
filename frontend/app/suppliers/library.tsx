import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import {
  connectionLabel,
  deliveryMethodLabel,
  connectionOptions,
} from "./model";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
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
  connectionsSchema,
  importSchema,
  librarySchema,
  markupBPS,
  type Connection,
  type Import,
  type Offer,
  type Product,
} from "./model";
import "./suppliers.css";

export function SupplierLibrary() {
  const { t } = useI18n("suppliers");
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
        <h2>
          {t("library.adminAccessChanged", {
            defaultValue: "Admin access changed",
          })}
        </h2>
        <p>
          {t("library.privateSupplierDetailsAndDraftsHaveBeen", {
            defaultValue:
              "Private supplier details and drafts have been cleared. Sign in again to continue.",
          })}
        </p>
        <Link className="button" to="/admin/login">
          {t("library.adminSignIn", { defaultValue: "Admin sign-in" })}
        </Link>
      </section>
    );
  return (
    <RecordDraftBoundary
      record="supplier catalog"
      description={t("library.saveYourPrivatePricingChangesOrDiscard", {
        defaultValue:
          "Save your private pricing changes or discard them before leaving this catalog.",
      })}
    >
      <LibrarySession accessLost={accessLost} />
    </RecordDraftBoundary>
  );
}
function LibrarySession({ accessLost }: { accessLost: () => void }) {
  const { t } = useI18n("suppliers");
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
          {t("library.shopProducts", { defaultValue: "Shop products" })}
        </Link>
        <Link className="button secondary" to="/admin/shop/orders">
          {t("library.deliveryQueue", { defaultValue: "Delivery queue" })}
        </Link>
      </div>
      <p className="supplier-intro">
        {t("library.browseSupplierOffersAndManageIndividualExceptions", {
          defaultValue:
            "Browse supplier offers and manage individual exceptions below.",
        })}
      </p>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action disabled={resource.loading} onClick={resource.reload}>
          {t("library.retrySupplierConnections", {
            defaultValue: "Retry supplier connections",
          })}
        </Action>
      )}
      {resource.loading && !resource.data && (
        <Loading
          compact
          label={t("library.loadingSupplierConnections", {
            defaultValue: "Loading supplier connections…",
          })}
        />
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
  const { t, i18n, formatDecimal, locale } = useI18n("suppliers");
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
    [notice, setNotice] = useState<LocalizedText>("");
  const [previousConnection, setPreviousConnection] = useState(id);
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
          setNotice(
            localizedText(
              "suppliers:library.privateOfferSavedNothingWasPublished",
              {
                defaultValue: "Private offer saved. Nothing was published.",
              },
            ),
          );
        }
        latestSaved();
      }}
    />
  ) : null;
  return (
    <>
      <fieldset className="supplier-source" disabled={ruleOpen || !!edit}>
        <Select
          label={t("library.supplierEnvironment", {
            defaultValue: "Supplier environment",
          })}
          value={id}
          change={select}
          options={connectionOptions(t)}
        />
      </fieldset>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action disabled={resource.loading} onClick={refresh}>
          {t("library.retrySupplierLibrary", {
            defaultValue: "Retry supplier library",
          })}
        </Action>
      )}
      {resource.loading && !data && (
        <Loading
          compact
          label={t("library.loadingPrivateSupplierCatalog", {
            defaultValue: "Loading private supplier catalog…",
          })}
        />
      )}
      {data && (
        <section
          className="supplier-summary"
          aria-label={t("library.catalogStatus", {
            defaultValue: "Catalog status",
          })}
        >
          <div>
            <span className="supplier-badge">
              {t("library.private", {
                defaultValue: "{{value}} · Private",
                value: data.connection.testing
                  ? t("library.testEnvironment", {
                      defaultValue: "Test environment",
                    })
                  : t("library.productionCatalog", {
                      defaultValue: "Production catalog",
                    }),
              })}
            </span>
            <h2>{connectionLabel(id, t)}</h2>
            <p>
              {data.import
                ? t("library.importedProductsOffers", {
                    defaultValue:
                      "{{value}} imported products · {{value1}} offers",
                    value: String(data.import.product_count),
                    value1: String(data.import.offer_count),
                  })
                : t("library.noCatalogImportedYet", {
                    defaultValue: "No catalog imported yet",
                  })}
            </p>
            {data.import && (
              <p className="quiet">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="library.catalogRead"
                  defaults="Catalog read <content/>"
                  values={{}}
                  components={{
                    content: (
                      <time dateTime={data.import.updated_at}>
                        <LocalTime value={data.import.updated_at} />
                      </time>
                    ),
                  }}
                />
              </p>
            )}
          </div>
          <div>
            <strong>
              {data.connection.id === "fazercards-production" &&
              !data.connection.purchase_allowed &&
              !data.connection.purchases_enabled
                ? t("library.livePurchasingDisabled", {
                    defaultValue: "Live purchasing disabled",
                  })
                : data.connection.purchases_enabled
                  ? data.connection.testing
                    ? t("library.sandboxPurchasingEnabled", {
                        defaultValue: "Sandbox purchasing enabled",
                      })
                    : t("library.livePurchasingEnabled", {
                        defaultValue: "Live purchasing enabled",
                      })
                  : data.connection.testing
                    ? t("library.newSandboxPurchasesPaused", {
                        defaultValue: "New Sandbox purchases paused",
                      })
                    : t("library.newLivePurchasesPaused", {
                        defaultValue: "New live purchases paused",
                      })}
            </strong>
            <p className="quiet">
              {t("library.existingDeliveriesContinueWhilePaused", {
                defaultValue:
                  "{{value}} Existing deliveries continue while paused.",
                value: data.connection.testing
                  ? t("library.testFundsOnly", {
                      defaultValue: "Test funds only.",
                    })
                  : t("library.livePurchasesUseYourSupplierBalance", {
                      defaultValue: "Live purchases use your supplier balance.",
                    }),
              })}
            </p>
          </div>
        </section>
      )}
      <ShopAutomation accessLost={accessLost} compact />
      {edit
        ? offerEditor
        : data && (
            <div key={id}>
              <div className="supplier-management">
                <Disclosure
                  className="supplier-disclosure"
                  open={settingsOpen}
                  onToggle={setSettingsOpen}
                  summary={
                    <>
                      {t("library.connectionSettings", {
                        defaultValue: "Connection settings",
                      })}{" "}
                      <span>
                        {t("library.defaultMarkup3", {
                          defaultValue: "{{value}}% default markup",
                          value: centsText(String(data.connection.markup_bps)),
                        })}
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
                    <Action
                      disabled={resource.loading}
                      onClick={() => {
                        setRuleOpen(true);
                      }}
                    >
                      {t("library.defaultMarkup4", {
                        defaultValue: "Default markup: {{value}}%",
                        value: centsText(String(data.connection.markup_bps)),
                      })}
                    </Action>
                    <Action disabled={resource.loading} onClick={latestSaved}>
                      {t("library.reloadSavedSettings", {
                        defaultValue: "Reload saved settings",
                      })}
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
                  title={t("library.defaultMarkup", {
                    defaultValue: "Default markup",
                  })}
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
                          localizedText(
                            "suppliers:library.defaultMarkupSavedFixedPricesAndIndividual",
                            {
                              defaultValue:
                                "Default markup saved. Fixed prices and individual overrides were preserved.",
                            },
                          ),
                        );
                      latestSaved();
                    }}
                  />
                </FormDialog>
              )}
              {notice && (
                <Feedback>{resolveLocalizedText(notice, t, locale)}</Feedback>
              )}
              <fieldset
                disabled={ruleOpen || resource.loading}
                className="supplier-filter-fields"
              >
                <legend>
                  {t("library.findImportedProducts", {
                    defaultValue: "Find imported products",
                  })}
                </legend>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    update("q", search.trim());
                  }}
                >
                  <Text
                    label={t("library.searchSupplierProducts", {
                      defaultValue: "Search supplier products",
                    })}
                    value={search}
                    change={setSearch}
                    maxLength={120}
                  />
                  <button type="submit" className="button secondary">
                    {t("library.search", { defaultValue: "Search" })}
                  </button>
                </form>
                <Disclosure
                  className="supplier-disclosure supplier-advanced-filters"
                  open={filtersOpen}
                  onToggle={setFiltersOpen}
                  summary={
                    <>
                      {t("library.moreFilters", {
                        defaultValue: "More filters",
                      })}{" "}
                      <span>
                        {[
                          new URLSearchParams(query).get("listing") === "added"
                            ? t("library.alreadyAdded", {
                                defaultValue: "Already added",
                              })
                            : new URLSearchParams(query).get("listing") ===
                                "not_added"
                              ? t("library.notAddedToDrafts", {
                                  defaultValue: "Not added to drafts",
                                })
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
                              )?.name ??
                              new URLSearchParams(query).get("category"))
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ") ||
                          t("library.allOffersAllGamesAll", {
                            defaultValue:
                              "All offers · All games · All categories",
                          })}
                      </span>
                    </>
                  }
                >
                  <div className="supplier-filter-grid">
                    <Select
                      label={t("library.pLAYORADrafts", {
                        defaultValue: "PLAYORA drafts",
                      })}
                      value={new URLSearchParams(query).get("listing") ?? ""}
                      change={(value) => {
                        update("listing", value);
                      }}
                      options={[
                        [
                          "",
                          t("library.allOffers", {
                            defaultValue: "All offers",
                          }),
                        ],
                        [
                          "not_added",
                          t("library.notAddedToDrafts", {
                            defaultValue: "Not added to drafts",
                          }),
                        ],
                        [
                          "added",
                          t("library.alreadyAdded", {
                            defaultValue: "Already added",
                          }),
                        ],
                      ]}
                    />
                    <Select
                      label={t("library.supplierGame", {
                        defaultValue: "Supplier game",
                      })}
                      value={new URLSearchParams(query).get("game") ?? ""}
                      change={(value) => {
                        update("game", value);
                      }}
                      options={[
                        [
                          "",
                          t("library.allSupplierGames", {
                            defaultValue: "All supplier games",
                          }),
                        ],
                        ...data.games.map((game): [string, string] => [
                          game.id,
                          `${game.name}${game.closed ? " · unavailable" : ""}`,
                        ]),
                      ]}
                    />
                    <Select
                      label={t("library.supplierCategory", {
                        defaultValue: "Supplier category",
                      })}
                      value={new URLSearchParams(query).get("category") ?? ""}
                      change={(value) => {
                        update("category", value);
                      }}
                      options={[
                        [
                          "",
                          t("library.allCategories", {
                            defaultValue: "All categories",
                          }),
                        ],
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
                    {t(
                      "library.alreadyAddedIncludesPrivateAndPublishedListings",
                      {
                        defaultValue:
                          "“Already added” includes private and published listings. Only matching offers appear when a draft filter is selected.",
                      },
                    )}
                  </p>
                </Disclosure>
              </fieldset>
              {data.items.length === 0 && (
                <div className="supplier-empty">
                  <h3>
                    {data.import
                      ? t("library.noMatchingProducts", {
                          defaultValue: "No matching products",
                        })
                      : t("library.startWithAPrivateImport", {
                          defaultValue: "Start with a private import",
                        })}
                  </h3>
                  <p>
                    {data.import
                      ? t("library.tryAnotherDraftStatusGameCategoryOr", {
                          defaultValue:
                            "Try another draft status, game, category or search.",
                        })
                      : t(
                          "library.theCatalogWillIncludeUnavailableProductsAnd",
                          {
                            defaultValue:
                              "The catalog will include unavailable products and items that need review. Your own manual products stay unchanged.",
                          },
                        )}
                  </p>
                  {query && (
                    <Action
                      onClick={() => {
                        setQuery("");
                      }}
                    >
                      {t("library.clearFilters", {
                        defaultValue: "Clear filters",
                      })}
                    </Action>
                  )}
                </div>
              )}
              <ul
                className="supplier-products"
                aria-label={t("library.importedProducts", {
                  defaultValue: "Imported products",
                })}
              >
                {data.items.map((product) => (
                  <li key={product.id}>
                    <div className="supplier-product-heading">
                      <h3>{product.name}</h3>
                      <p>
                        {data.games.find((game) => game.id === product.game_id)
                          ?.name ??
                          t("library.gameNeedsReview", {
                            defaultValue: "Game needs review",
                          })}{" "}
                        ·{" "}
                        {data.categories.find(
                          (category) => category.id === product.category_id,
                        )?.name ??
                          t("library.categoryNeedsReview", {
                            defaultValue: "Category needs review",
                          })}
                      </p>
                    </div>
                    <SupplierStatus product={product} />
                    <ProductNotices notices={product.notices} />
                    {!product.offers.length && (
                      <p>
                        {t(
                          "library.noAvailablePricingMethodsThisProductStays",
                          {
                            defaultValue:
                              "No available pricing methods. This product stays private.",
                          },
                        )}
                      </p>
                    )}
                    <ul className="supplier-offers">
                      {product.offers.map((offer) => (
                        <li key={offer.id}>
                          <div>
                            <strong>{offer.name}</strong>
                            <span>
                              {deliveryMethodLabel(
                                offer.pricing.delivery_method ||
                                  offer.suggested_delivery,
                                t,
                              )}
                            </span>
                            <span className="quiet">
                              {offer.available
                                ? t("library.supplierPriceAvailable", {
                                    defaultValue: "Supplier price available",
                                  })
                                : t("library.supplierUnavailable", {
                                    defaultValue: "Supplier unavailable",
                                  })}{" "}
                              ·{" "}
                              {offer.pricing.issues.length
                                ? t("library.needsReview", {
                                    defaultValue: "Needs review",
                                  })
                                : t("library.mappingSaved", {
                                    defaultValue: "Mapping saved",
                                  })}
                            </span>
                            <span>
                              {offer.pricing.shop_product_id
                                ? t("library.addedToPLAYORA", {
                                    defaultValue: "Added to PLAYORA",
                                  })
                                : t("library.notAddedToDrafts", {
                                    defaultValue: "Not added to drafts",
                                  })}
                            </span>
                          </div>
                          <dl>
                            <div>
                              <dt>
                                {t("library.supplierUnitCost", {
                                  defaultValue: "Supplier unit cost",
                                })}
                              </dt>
                              <dd>
                                {offer.pricing.cost_usd
                                  ? t("library.uSD", {
                                      defaultValue: "USD {{costUsd}}",
                                      costUsd: formatDecimal(
                                        offer.pricing.cost_usd,
                                      ),
                                    })
                                  : t("library.unavailable", {
                                      defaultValue: "Unavailable",
                                    })}
                              </dd>
                            </div>
                            <div>
                              <dt>
                                {t("library.customerPreview", {
                                  defaultValue:
                                    "Customer preview · × {{value}}",
                                  value:
                                    formatDecimal(
                                      offer.pricing.preview_quantity,
                                    ) || "?",
                                })}
                              </dt>
                              <dd>
                                {offer.pricing.preview_amount_minor
                                  ? t("library.uSD2", {
                                      defaultValue: "USD {{value}}",
                                      value: centsText(
                                        offer.pricing.preview_amount_minor,
                                      ),
                                    })
                                  : t("library.needsReview", {
                                      defaultValue: "Needs review",
                                    })}
                              </dd>
                            </div>
                          </dl>
                          <div>
                            <span className="supplier-price-rule">
                              {offer.pricing.override_minor
                                ? t("library.fixedPrice", {
                                    defaultValue: "Fixed price",
                                  })
                                : t("library.markup", {
                                    defaultValue:
                                      "{{value}}% {{value1}} markup",
                                    value: centsText(
                                      String(
                                        offer.pricing.effective_markup_bps,
                                      ),
                                    ),
                                    value1:
                                      offer.pricing.markup_bps === null
                                        ? "default"
                                        : "offer",
                                  })}
                            </span>
                            <Action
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
                              {t("library.review", {
                                defaultValue: "Review {{name}}",
                                name: offer.name,
                              })}
                            </Action>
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
                    {t("library.nextProducts", {
                      defaultValue: "Next products",
                    })}
                  </Action>
                )}
                {new URLSearchParams(query).has("after") && (
                  <Action
                    disabled={ruleOpen || resource.loading}
                    onClick={() => {
                      update("after", "");
                    }}
                  >
                    {t("library.firstProducts", {
                      defaultValue: "First products",
                    })}
                  </Action>
                )}
                <span className="quiet">
                  {t("library.productsOnThisPage", {
                    defaultValue: "{{value}} products on this page",
                    value: String(data.items.length),
                  })}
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
  const { t } = useI18n("suppliers");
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
                message: localizedText(
                  "suppliers:library.enter01000WithAtMostTwoDecimal",
                  {
                    defaultValue:
                      "Enter 0–1,000%, with at most two decimal places.",
                  },
                ),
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
        {t("library.appliesToPrivateOffersUsingTheDefault", {
          defaultValue:
            "Applies to private offers using the default rule. Fixed prices, offer-specific markup and accepted orders stay unchanged.",
        })}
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
              label={t("library.defaultMarkup2", {
                defaultValue: "Default markup (%)",
              })}
              inputMode="decimal"
              value={value}
              change={setValue}
            />
            <div className="supplier-actions">
              <button type="submit" className="button">
                {busy
                  ? t("library.saving", { defaultValue: "Saving…" })
                  : t("library.saveDefaultMarkup", {
                      defaultValue: "Save default markup",
                    })}
              </button>
              <Action
                onClick={() => {
                  close(false);
                }}
              >
                {dirty
                  ? t("library.discardMarkupChange", {
                      defaultValue: "Discard markup change",
                    })
                  : t("library.closeMarkupSettings", {
                      defaultValue: "Close markup settings",
                    })}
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
  const { t } = useI18n("suppliers");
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
          {t("library.refreshSupplierCatalog", {
            defaultValue: "Refresh supplier catalog",
          })}{" "}
          <span>
            {pending
              ? t("library.importInProgress", {
                  defaultValue: "Import in progress",
                })
              : error || run?.state === "failed"
                ? t("library.needsAttention", {
                    defaultValue: "Needs attention",
                  })
                : run?.state === "complete"
                  ? t("library.importComplete", {
                      defaultValue: "Import complete",
                    })
                  : !connection.configured
                    ? t("library.notConfigured", {
                        defaultValue: "Not configured",
                      })
                    : t("library.privateImport", {
                        defaultValue: "Private import",
                      })}
          </span>
        </>
      }
    >
      <section
        className="supplier-import"
        aria-label={t("library.importSupplierCatalog", {
          defaultValue: "Import supplier catalog",
        })}
      >
        <div>
          <h3>
            {pending
              ? t("library.importInProgress", {
                  defaultValue: "Import in progress",
                })
              : t("library.refreshSupplierCatalog", {
                  defaultValue: "Refresh supplier catalog",
                })}
          </h3>
          <p>
            {t("library.importsTheFullCatalogPrivatelySavedPrice", {
              defaultValue:
                "Imports the full catalog privately. Saved price overrides and manual products are preserved.",
            })}
          </p>
          {!connection.configured && (
            <p>
              {t("library.connectionIsNotConfiguredInThisEnvironment", {
                defaultValue:
                  "Connection is not configured in this environment. No credentials are entered in this screen.",
              })}
            </p>
          )}
          {run && (
            <Feedback>
              {run.state === "complete"
                ? t("library.importCompleteProductsAndOffersNothingWas", {
                    defaultValue:
                      "Import complete: {{value}} products and {{value1}} offers. Nothing was published.",
                    value: String(run.product_count),
                    value1: String(run.offer_count),
                  })
                : run.state === "failed"
                  ? t("library.importFailedThePreviousCompleteCatalogIs", {
                      defaultValue:
                        "Import failed. The previous complete catalog is still available. Retry when the supplier connection is restored.",
                    })
                  : run.state === "cancelled"
                    ? t("library.importCancelledThePreviousCompleteCatalogIs", {
                        defaultValue:
                          "Import cancelled. The previous complete catalog is unchanged.",
                      })
                    : t("library.productsProcessed", {
                        defaultValue:
                          "{{value}} · {{value1}} products processed",
                        value:
                          run.state === "queued"
                            ? t("library.queued", { defaultValue: "Queued" })
                            : t("library.importing", {
                                defaultValue: "Importing",
                              }),
                        value1: String(run.product_count),
                      })}
            </Feedback>
          )}
          <ErrorNotice error={error} />
        </div>
        <div className="supplier-actions">
          <Action
            disabled={busy || pending || !connection.configured}
            onClick={() => {
              void act();
            }}
          >
            {busy
              ? t("library.updating", { defaultValue: "Updating…" })
              : retrying
                ? t("library.retrySameImportRequest", {
                    defaultValue: "Retry same import request",
                  })
                : t("library.importPrivateCatalog", {
                    defaultValue: "Import private catalog",
                  })}
          </Action>
          {pending && (
            <Action
              disabled={busy}
              onClick={() => {
                void act(true);
              }}
            >
              {t("library.cancelImport", { defaultValue: "Cancel import" })}
            </Action>
          )}
        </div>
      </section>
    </Disclosure>
  );
}
