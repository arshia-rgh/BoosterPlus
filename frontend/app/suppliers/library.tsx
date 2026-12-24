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
import { isAmount } from "../ui/money";
import { joinSeparators, separator } from "../ui/separators";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import "../ui/note.css";
import {
  CardHead,
  PageActions,
  StaffLead,
  Pill,
  StaffEmpty,
  StaffFilters,
} from "../admin/staff-page";
import { pillTone } from "../admin/badge-tone";
import "../admin/shop-pages.css";
import { useEditorLock } from "../ui/editor-lock";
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
import { Feedback, RegionError } from "../ui/feedback";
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
import { Button } from "../ui/primitives";

/**
 * AA1 (D1): a numeric USD amount takes the money style. Anything else the
 * supplier sends (such as "Ready") stays plain text, unchanged.
 */
const offerWidths = [24, 12, 16, 12, 14, 22];
function usdFigure(value: string, text: string) {
  return isAmount(value) ? <span className="money">{text}</span> : text;
}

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
      <section role="alert" className="ui-note" data-tone="danger">
        <Icon name="warning" className="ui-note-icon" />
        <div className="ui-note-body">
          <h2 className="staff-h4">
            {t("library.adminAccessChanged", {
              defaultValue: "Admin access changed",
            })}
          </h2>
          <span>
            {t("library.privateSupplierDetailsAndDraftsHaveBeen", {
              defaultValue:
                "Private supplier details and drafts have been cleared. Sign in again to continue.",
            })}
          </span>
          <span className="shop-note-actions">
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to="/admin/login"
            >
              {t("library.adminSignIn", { defaultValue: "Admin sign-in" })}
            </Link>
          </span>
        </div>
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
export function SuppliersLead() {
  const { t } = useI18n("suppliers");
  return (
    <StaffLead>
      {t("library.browseSupplierOffersAndManageIndividualExceptions", {
        defaultValue:
          "Browse supplier offers and manage individual exceptions below.",
      })}
    </StaffLead>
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
    <div className="supplier-library staff-page">
      <PageActions>
        <Link className="btn" data-variant="secondary" to="/admin/shop">
          {t("library.shopProducts", { defaultValue: "Shop products" })}
        </Link>
        <Link className="btn" data-variant="secondary" to="/admin/shop/orders">
          {t("library.deliveryQueue", { defaultValue: "Delivery queue" })}
        </Link>
      </PageActions>
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("library.supplierConnectionsUnavailable", {
            defaultValue: "Supplier connections could not be loaded.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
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
    [edit, setEdit] = useState<{
      product: Product;
      offer: Offer;
      connection: Connection;
      importID: string;
    } | null>(null),
    [ruleOpen, setRuleOpen] = useState(false),
    [notice, setNotice] = useState<LocalizedText>("");
  const [previousConnection, setPreviousConnection] = useState(id);
  const locked = useEditorLock();
  if (previousConnection !== id) {
    setPreviousConnection(id);
    setQuery(initialQuery);
    setEdit(null);
    setRuleOpen(false);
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
  const params = new URLSearchParams(query);
  const heads = [
    t("library.product", { defaultValue: "Product" }),
    t("library.supplierUnitCost", { defaultValue: "Supplier unit cost" }),
    t("library.customerPrice", { defaultValue: "Customer price" }),
    t("library.pricing", { defaultValue: "Pricing" }),
    t("library.status", { defaultValue: "Status" }),
    t("library.actions", { defaultValue: "Actions" }),
  ];
  // Builds on the latest query: a filter row may apply a typed search and a
  // select in one event (#640).
  const update = (key: string, value: string) => {
    setQuery((current) => {
      const next = new URLSearchParams(current);
      next.delete("after");
      next.delete("import");
      if (key === "game") next.delete("category");
      if (value) next.set(key, value);
      else next.delete(key);
      return next.toString();
    });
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
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("library.supplierLibraryUnavailable", {
            defaultValue: "The supplier library could not be loaded.",
          })}
          retry={refresh}
          busy={resource.loading}
        />
      )}
      {(!ready || resource.loading) && !data && !resource.error && (
        <Loading
          compact
          label={t("library.loadingPrivateSupplierCatalog", {
            defaultValue: "Loading private supplier catalog…",
          })}
        />
      )}
      {data && ready && (
        <section className="ui-card" aria-labelledby={`${id}-status`}>
          <CardHead
            id={`${id}-status`}
            title={t("library.catalogStatus", {
              defaultValue: "Catalog status",
            })}
          />
          <dl className="supplier-status-grid">
            <div>
              <dt>
                {t("library.supplierEnvironment", {
                  defaultValue: "Supplier environment",
                })}
              </dt>
              <dd>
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
                <span className="staff-small">{connectionLabel(id, t)}</span>
              </dd>
            </div>
            <div>
              <dt>{t("library.catalog", { defaultValue: "Catalog" })}</dt>
              <dd>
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
                {data.import && (
                  <span className="staff-small">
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
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{t("library.purchasing", { defaultValue: "Purchasing" })}</dt>
              <dd>
                <Pill
                  tone={
                    data.connection.purchases_enabled
                      ? "done"
                      : pillTone("warning")
                  }
                >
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
                </Pill>
              </dd>
            </div>
          </dl>
          <p className="staff-small staff-muted">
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
        <div key={id} className="staff-page">
          <div className="supplier-management">
            <section className="ui-card" aria-labelledby={`${id}-settings`}>
              <CardHead
                id={`${id}-settings`}
                title={t("library.connectionSettings", {
                  defaultValue: "Connection settings",
                })}
                note={t("library.defaultMarkup3", {
                  defaultValue: "{{value}}% default markup",
                  value: centsText(String(data.connection.markup_bps)),
                })}
              />
              <PurchasingControl
                connection={data.connection}
                changed={latestSaved}
                hideStatus
              />
              <div className="staff-row-buttons supplier-card-actions">
                {!locked && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    disabled={resource.loading}
                    onClick={() => {
                      setRuleOpen(true);
                    }}
                  >
                    {t("library.defaultMarkup4", {
                      defaultValue: "Default markup: {{value}}%",
                      value: centsText(String(data.connection.markup_bps)),
                    })}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  data-variant="quiet"
                  disabled={resource.loading}
                  onClick={latestSaved}
                >
                  {t("library.reloadSavedSettings", {
                    defaultValue: "Reload saved settings",
                  })}
                </button>
              </div>
              <p className="staff-small staff-muted">
                {t("library.markupScope", {
                  defaultValue:
                    "Applies to private offers using the default rule. Fixed prices, offer-specific markup and accepted orders stay unchanged.",
                })}
              </p>
            </section>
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
          <section className="ui-card" aria-labelledby={`${id}-find`}>
            <CardHead
              id={`${id}-find`}
              title={t("library.findImportedProducts", {
                defaultValue: "Find imported products",
              })}
            />
            <fieldset
              disabled={ruleOpen || resource.loading}
              className="supplier-filter-fields"
            >
              <StaffFilters
                label={t("library.findImportedProducts", {
                  defaultValue: "Find imported products",
                })}
                search={{
                  key: "q",
                  label: t("library.searchSupplierProducts", {
                    defaultValue: "Search supplier products",
                  }),
                  value: params.get("q") ?? "",
                  // The supplier search accepts at most 120 characters.
                  maxLength: 120,
                }}
                selects={[
                  {
                    key: "game",
                    label: t("library.supplierGame", {
                      defaultValue: "Supplier game",
                    }),
                    value: params.get("game") ?? "",
                    options: [
                      [
                        "",
                        t("library.allSupplierGames", {
                          defaultValue: "All supplier games",
                        }),
                      ],
                      ...data.games.map((game): [string, string] => [
                        game.id,
                        game.closed
                          ? t("library.gameUnavailable", {
                              defaultValue: "{{game}} · unavailable",
                              game: game.name,
                            })
                          : game.name,
                      ]),
                    ],
                  },
                  {
                    key: "category",
                    label: t("library.supplierCategory", {
                      defaultValue: "Supplier category",
                    }),
                    value: params.get("category") ?? "",
                    options: [
                      [
                        "",
                        t("library.allCategories", {
                          defaultValue: "All categories",
                        }),
                      ],
                      ...data.categories
                        .filter(
                          (category) =>
                            !params.get("game") ||
                            category.game_id === params.get("game"),
                        )
                        .map((category): [string, string] => [
                          category.id,
                          category.name,
                        ]),
                    ],
                  },
                ]}
                apply={(key, value) => {
                  // A pasted link can still carry more: keep the cap.
                  update(key, key === "q" ? value.slice(0, 120) : value);
                }}
              />
              <SegmentedControl
                label={t("library.pLAYORADrafts", {
                  defaultValue: "PLAYORA drafts",
                })}
                value={params.get("listing") ?? ""}
                onChange={(value) => {
                  update("listing", value);
                }}
                options={[
                  {
                    value: "",
                    label: t("library.allOffers", {
                      defaultValue: "All offers",
                    }),
                  },
                  {
                    value: "added",
                    label: t("library.alreadyAdded", {
                      defaultValue: "Already added",
                    }),
                  },
                  {
                    value: "not_added",
                    label: t("library.notAddedToDrafts", {
                      defaultValue: "Not added to drafts",
                    }),
                  },
                ]}
              />
            </fieldset>
            <p className="staff-small staff-muted">
              {t("library.alreadyAddedIncludesPrivateAndPublishedListings", {
                defaultValue:
                  "“Already added” includes private and published listings. Only matching offers appear when a draft filter is selected.",
              })}
            </p>
            {data.items.length === 0 && (
              <StaffEmpty
                icon={data.import ? "magnifying-glass" : "package"}
                action={
                  query && (
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      onClick={() => {
                        setQuery("");
                      }}
                    >
                      {t("library.clearFilters", {
                        defaultValue: "Clear filters",
                      })}
                    </button>
                  )
                }
                title={
                  data.import
                    ? t("library.noMatchingProducts", {
                        defaultValue: "No matching products",
                      })
                    : t("library.startWithAPrivateImport", {
                        defaultValue: "Start with a private import",
                      })
                }
              >
                {data.import
                  ? t("library.tryAnotherDraftStatusGameCategoryOr", {
                      defaultValue:
                        "Try another draft status, game, category or search.",
                    })
                  : t("library.theCatalogWillIncludeUnavailableProductsAnd", {
                      defaultValue:
                        "The catalog will include unavailable products and items that need review. Your own manual products stay unchanged.",
                    })}
              </StaffEmpty>
            )}
            {data.items.length > 0 && (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>
                    {t("library.importedProducts", {
                      defaultValue: "Imported products",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {heads.map((head, index) => (
                        <th
                          key={index}
                          scope="col"
                          data-w={offerWidths.at(index)}
                          data-end={index === 1 || index === 5 ? "" : undefined}
                        >
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.flatMap((product) => {
                      const place = (
                        <>
                          <strong>{product.name}</strong>
                          <span className="staff-small">
                            {data.games.find(
                              (game) => game.id === product.game_id,
                            )?.name ??
                              t("library.gameNeedsReview", {
                                defaultValue: "Game needs review",
                              })}
                            {separator}
                            {joinSeparators(
                              data.categories.find(
                                (category) =>
                                  category.id === product.category_id,
                              )?.name ??
                                t("library.categoryNeedsReview", {
                                  defaultValue: "Category needs review",
                                }),
                            )}
                          </span>
                          <SupplierStatus product={product} />
                          <ProductNotices notices={product.notices} />
                        </>
                      );
                      if (!product.offers.length)
                        return [
                          <tr key={product.id} data-supplier-product>
                            <td
                              data-label={heads[0]}
                              className="supplier-place"
                            >
                              {place}
                            </td>
                            <td colSpan={5} data-label={heads[4]}>
                              {t(
                                "library.noAvailablePricingMethodsThisProductStays",
                                {
                                  defaultValue:
                                    "No available pricing methods. This product stays private.",
                                },
                              )}
                            </td>
                          </tr>,
                        ];
                      return product.offers.map((offer, index) => (
                        <tr
                          key={`${product.id}:${offer.id}`}
                          data-supplier-product
                        >
                          <td data-label={heads[0]} className="supplier-place">
                            {index === 0 && place}
                            <span>
                              {offer.name}
                              {separator}
                              {deliveryMethodLabel(
                                offer.pricing.delivery_method ||
                                  offer.suggested_delivery,
                                t,
                              )}
                            </span>
                          </td>
                          <td data-label={heads[1]} data-end="">
                            {/* AA1 (D1): amounts take the money style; the fallbacks stay neutral. */}
                            {offer.pricing.cost_usd
                              ? usdFigure(
                                  offer.pricing.cost_usd,
                                  t("library.uSD", {
                                    defaultValue: "USD {{costUsd}}",
                                    costUsd: formatDecimal(
                                      offer.pricing.cost_usd,
                                    ),
                                  }),
                                )
                              : t("library.unavailable", {
                                  defaultValue: "Unavailable",
                                })}
                          </td>
                          <td data-label={heads[2]}>
                            {offer.pricing.preview_amount_minor
                              ? usdFigure(
                                  centsText(offer.pricing.preview_amount_minor),
                                  t("library.uSD2", {
                                    defaultValue: "USD {{value}}",
                                    value: centsText(
                                      offer.pricing.preview_amount_minor,
                                    ),
                                  }),
                                )
                              : t("library.needsReview", {
                                  defaultValue: "Needs review",
                                })}
                            <span className="staff-small">
                              {t("library.customerPreview", {
                                defaultValue: "Customer preview · × {{value}}",
                                value:
                                  formatDecimal(
                                    offer.pricing.preview_quantity,
                                  ) || "?",
                              })}
                            </span>
                          </td>
                          <td data-label={heads[3]}>
                            <span className="staff-small supplier-price-rule">
                              {offer.pricing.override_minor
                                ? t("library.fixedPrice", {
                                    defaultValue: "Fixed price",
                                  })
                                : offer.pricing.markup_bps === null
                                  ? t("library.defaultMarkup3", {
                                      defaultValue: "{{value}}% default markup",
                                      value: centsText(
                                        String(
                                          offer.pricing.effective_markup_bps,
                                        ),
                                      ),
                                    })
                                  : t("library.markupOffer", {
                                      defaultValue: "{{value}}% offer markup",
                                      value: centsText(
                                        String(
                                          offer.pricing.effective_markup_bps,
                                        ),
                                      ),
                                    })}
                            </span>
                          </td>
                          <td data-label={heads[4]}>
                            <span className="supplier-pills">
                              <Pill tone={offer.available ? "done" : "closed"}>
                                {offer.available
                                  ? t("library.supplierPriceAvailable", {
                                      defaultValue: "Supplier price available",
                                    })
                                  : t("library.supplierUnavailable", {
                                      defaultValue: "Supplier unavailable",
                                    })}
                              </Pill>
                              {offer.pricing.issues.length > 0 && (
                                <Pill tone={pillTone("warning")}>
                                  {t("library.needsReview", {
                                    defaultValue: "Needs review",
                                  })}
                                </Pill>
                              )}
                              <Pill
                                tone={
                                  offer.pricing.shop_product_id
                                    ? pillTone("info")
                                    : "closed"
                                }
                              >
                                {offer.pricing.shop_product_id
                                  ? t("library.addedToPLAYORA", {
                                      defaultValue: "Added to PLAYORA",
                                    })
                                  : t("library.notAddedToDrafts", {
                                      defaultValue: "Not added to drafts",
                                    })}
                              </Pill>
                            </span>
                          </td>
                          {/* Without a linked listing every action here is an
                              edit entry: phones hide the empty Actions row. */}
                          <td
                            data-label={heads[5]}
                            data-end=""
                            data-edit-entry={
                              offer.pricing.shop_product_id ? undefined : ""
                            }
                          >
                            <span className="staff-row-buttons">
                              {!locked && (
                                <button
                                  type="button"
                                  className="btn"
                                  data-variant="secondary"
                                  data-size="sm"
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
                                </button>
                              )}
                              <PrepareListing
                                connection={data.connection}
                                importID={data.import?.id ?? ""}
                                product={product}
                                offer={offer}
                                disabled={ruleOpen || resource.loading}
                              />
                            </span>
                          </td>
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="shop-list-foot">
              <span className="staff-small staff-muted">
                {t("library.productsOnThisPage", {
                  defaultValue: "{{value}} products on this page",
                  value: String(data.items.length),
                })}
              </span>
              <span className="staff-row-buttons">
                {params.has("after") && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    disabled={ruleOpen || resource.loading}
                    onClick={() => {
                      update("after", "");
                    }}
                  >
                    <Icon name="arrow-left" directional />
                    {t("library.firstProducts", {
                      defaultValue: "First products",
                    })}
                  </button>
                )}
                {data.next && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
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
                    <Icon name="arrow-right" directional />
                  </button>
                )}
              </span>
            </div>
          </section>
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
          <fieldset>
            <fieldset className="busy-fields" disabled={busy}>
              <Text
                name="markup"
                label={t("library.defaultMarkup2", {
                  defaultValue: "Default markup (%)",
                })}
                inputMode="decimal"
                value={value}
                change={setValue}
              />
            </fieldset>
            <div className="supplier-actions">
              <Button
                type="submit"
                className="button"
                busy={busy}
                busyLabel={t("library.saving", { defaultValue: "Saving…" })}
              >
                {t("library.saveDefaultMarkup", {
                  defaultValue: "Save default markup",
                })}
              </Button>
              <Action
                disabled={busy}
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
  const key = useRef<string | null>(null),
    lock = useRef(false),
    alive = useRef(true);
  const runID = connection.active_import || run?.id || "";
  const [retrying, setRetrying] = useState(false);
  const pending =
    !!connection.active_import ||
    (!!run && ["queued", "loading"].includes(run.state));
  useRecordDraft(false, busy);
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
    <section
      className="ui-card supplier-import"
      aria-labelledby={`${connection.id}-import`}
    >
      <CardHead
        id={`${connection.id}-import`}
        title={t("library.importSupplierCatalog", {
          defaultValue: "Import supplier catalog",
        })}
        note={t("library.importsTheFullCatalogPrivatelySavedPrice", {
          defaultValue:
            "Imports the full catalog privately. Saved price overrides and manual products are preserved.",
        })}
      >
        {pending ? (
          <Pill tone="working">
            {t("library.importInProgress", {
              defaultValue: "Import in progress",
            })}
          </Pill>
        ) : (
          (!!error || run?.state === "failed") && (
            <Pill tone="problem">
              {t("library.needsAttention", {
                defaultValue: "Needs attention",
              })}
            </Pill>
          )
        )}
      </CardHead>
      <div className="supplier-import-messages">
        {!connection.configured && (
          <Note
            tone="warning"
            title={t("library.notConfigured", {
              defaultValue: "Not configured",
            })}
          >
            {t("library.connectionIsNotConfiguredInThisEnvironment", {
              defaultValue:
                "Connection is not configured in this environment. No credentials are entered in this screen.",
            })}
          </Note>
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
                      defaultValue: "{{value}} · {{value1}} products processed",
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
      <div className="staff-row-buttons supplier-card-actions" data-edit-entry>
        <Button
          className="btn"
          disabled={pending || !connection.configured}
          busy={busy}
          busyLabel={t("library.updating", { defaultValue: "Updating…" })}
          onClick={() => {
            void act();
          }}
        >
          {!retrying && <Icon name="arrow-u-up-left" />}
          {retrying
            ? t("library.retrySameImportRequest", {
                defaultValue: "Retry same import request",
              })
            : t("library.importPrivateCatalog", {
                defaultValue: "Import private catalog",
              })}
        </Button>
        {pending && (
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={busy}
            onClick={() => {
              void act(true);
            }}
          >
            {t("library.cancelImport", { defaultValue: "Cancel import" })}
          </button>
        )}
      </div>
    </section>
  );
}
