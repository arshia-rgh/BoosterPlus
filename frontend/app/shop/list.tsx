import { productStateLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { ActionFields, requireText } from "../ui/action-fields";
import { DiscountBadges, RowDiscountBadge } from "../discounts/discount-row";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema } from "../catalog/model";
import { errorMessage, post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  draftSchema,
  emptyDefinition,
  productsSchema,
  productStates,
} from "./model";
import { PriceBadges, PriceChecks } from "./price-alerts";
import { StatusBadge } from "../ui/primitives";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { ListFilters } from "../ui/list-filters";
import "./shop.css";

const productStateTone = (state: string) =>
  state === "published"
    ? "positive"
    : state === "paused"
      ? "warning"
      : "neutral";

/** The page's primary action (04 §14.1): opens the create panel by URL. */
export function NewProductLink({ secondary = false }: { secondary?: boolean }) {
  const { t } = useI18n("shop");
  const [params] = useSearchParams();
  const open = params.get("new") === "1";
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      data-edit-entry
      className="ui-button"
      data-variant={secondary ? "secondary" : undefined}
      to={{ pathname: "/admin/shop", search: `?${next.toString()}` }}
      aria-disabled={open || undefined}
      preventScrollReset
      onClick={(event) => {
        if (open) event.preventDefault();
      }}
    >
      {t("list.newProductDraft", { defaultValue: "New product draft" })}
    </Link>
  );
}

export function ShopProducts() {
  const { t, locale } = useI18n("shop");
  const [params, setParams] = useSearchParams();
  const creating = params.get("new") === "1";
  const query = new URLSearchParams();
  for (const key of ["q", "state", "game", "availability", "after"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  const resource = useResource(
    `/admin/shop/products?${query.toString()}`,
    productsSchema,
  );
  const closeCreate = () => {
    const next = new URLSearchParams(params);
    next.delete("new");
    setParams(next, { preventScrollReset: true });
  };
  const filtered = ["q", "state", "game", "availability"].some((key) =>
    query.has(key),
  );
  type Row = NonNullable<typeof resource.data>["items"][number];
  const returnState = { shopSearch: query.toString() };
  const columns: Column<Row>[] = [
    {
      key: "title",
      header: t("list.product", { defaultValue: "Product" }),
      cell: (row) =>
        row.title ||
        t("list.untitledProduct", { defaultValue: "Untitled product" }),
      sortValue: (row) => row.title,
    },
    {
      key: "game",
      header: t("list.game", { defaultValue: "Game" }),
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "delivery",
      header: t("list.delivery", { defaultValue: "Delivery" }),
      cell: (row) =>
        row.supplier
          ? t("list.supplierDelivery", { defaultValue: "Supplier delivery" })
          : t("list.manualDelivery", { defaultValue: "Manual delivery" }),
    },
    {
      key: "state",
      header: t("list.state", { defaultValue: "State" }),
      cell: (row) => (
        <StatusBadge tone={productStateTone(row.state)}>
          {productStateLabel(row.state, t)}
        </StatusBadge>
      ),
      sortValue: (row) => row.state,
    },
    {
      key: "checks",
      header: t("list.priceChecks", { defaultValue: "Price checks" }),
      cell: (row) => (
        <PriceBadges
          status={row.price_status}
          attention={row.price_attention}
          repricedAt={row.repriced_at}
          supplierHold={row.supplier_hold}
        />
      ),
    },
    {
      key: "discount",
      header: t("list.discount", { defaultValue: "Discount" }),
      cell: (row) => (
        <RowDiscountBadge
          kind="shop_product"
          itemRef={row.id}
          enabled={row.state === "published" || row.state === "paused"}
        />
      ),
    },
    {
      key: "version",
      header: t("list.revision", { defaultValue: "Revision" }),
      numeric: true,
      cell: (row) => row.version,
      sortValue: (row) => row.version,
      defaultHidden: true,
    },
    {
      key: "updated",
      header: t("list.updated", { defaultValue: "Updated" }),
      cell: (row) => (
        <time dateTime={row.updated_at}>
          {localDateTime(row.updated_at, locale)}
        </time>
      ),
      sortValue: (row) => row.updated_at,
      defaultHidden: true,
    },
  ];
  return (
    <div className="shop-editor">
      <p>
        {t("list.manageSupplierDeliveriesAndYourOwnStaffDelivered", {
          defaultValue:
            "Manage supplier deliveries and your own staff-delivered products. Drafts stay private until approved for publication.",
        })}
      </p>
      {creating && (
        <CreateProduct search={query.toString()} close={closeCreate} />
      )}
      {/* Suppliers and Shop deliveries are their own sidebar modules
          (03 §2.5); no duplicate links here. */}
      <PriceChecks search={query.toString()} onChanged={resource.reload}>
        <section
          aria-label={t("list.findShopProducts", {
            defaultValue: "Find shop products",
          })}
        >
          <h2>{t("list.products", { defaultValue: "Products" })}</h2>
          <ListFilters
            title={t("list.filterProducts", {
              defaultValue: "Filter products",
            })}
            values={Object.fromEntries(
              ["q", "state", "game", "availability"].flatMap((key) => {
                const value = params.get(key);
                return value ? [[key, value]] : [];
              }),
            )}
            search={{
              key: "q",
              label: t("list.searchProductsByTitleOrReference", {
                defaultValue: "Search products by title or reference",
              }),
            }}
            fields={[
              {
                key: "game",
                label: t("list.game", { defaultValue: "Game" }),
                render: (value, change) => (
                  <GameFilter selected={value} change={change} />
                ),
              },
              {
                key: "state",
                label: t("list.productState", {
                  defaultValue: "Product state",
                }),
                options: productStates.map(([value, label]) => [
                  value,
                  productStateLabel(value, t, label),
                ]),
              },
              {
                key: "availability",
                label: t("list.purchaseAvailability", {
                  defaultValue: "Purchase availability",
                }),
                options: [
                  [
                    "",
                    t("list.anyAvailability", {
                      defaultValue: "Any availability",
                    }),
                  ],
                  [
                    "available",
                    t("list.availableForNewOrders", {
                      defaultValue: "Available for new orders",
                    }),
                  ],
                  [
                    "unavailable",
                    t("list.unavailableForNewOrders", {
                      defaultValue: "Unavailable for new orders",
                    }),
                  ],
                ],
                help: t(
                  "list.availabilityChecksPublicationTheGameSShopService",
                  {
                    defaultValue:
                      "Availability checks publication, the game’s Shop service and either manual stock or the configured supplier purchasing switch. Supplier prices and stock are checked again before checkout.",
                  },
                ),
              },
            ]}
            apply={(next) => {
              // Filters return to the first page and keep an open create
              // panel.
              const search = new URLSearchParams(next);
              if (creating) search.set("new", "1");
              setParams(search);
            }}
          />
          <DiscountBadges category="shop">
            <div className="shop-list">
              <DataTable<Row>
                id="admin-shop-products"
                label={t("list.shopProducts", {
                  defaultValue: "Shop products",
                })}
                columns={columns}
                rows={resource.data?.items ?? null}
                loading={resource.loading}
                error={
                  resource.error
                    ? t("list.loadFailedFiltersKept", {
                        defaultValue: "Your filters are kept. {{message}}",
                        message: errorMessage(resource.error, t, locale),
                      })
                    : null
                }
                onRetry={resource.reload}
                rowKey={(row) => row.id}
                rowName={(row) =>
                  row.title ||
                  t("list.untitledProduct", {
                    defaultValue: "Untitled product",
                  })
                }
                rowData={(row) => ({ "data-product": row.id })}
                toolbar={
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    disabled={resource.loading}
                    onClick={resource.reload}
                  >
                    {t("list.refreshProducts", {
                      defaultValue: "Refresh products",
                    })}
                  </button>
                }
                rowLink={(row) => ({
                  to: `/admin/shop/${row.id}`,
                  state: returnState,
                  label:
                    row.title ||
                    t("list.untitledProduct", {
                      defaultValue: "Untitled product",
                    }),
                })}
                rowActions={(row) =>
                  row.state === "published" || row.state === "paused"
                    ? [
                        {
                          label: t("list.addADiscount", {
                            defaultValue: "Add a discount",
                          }),
                          to: `/admin/discounts/new?${new URLSearchParams({ kind: "shop_product", ref: row.id }).toString()}`,
                        },
                      ]
                    : []
                }
                empty={
                  filtered
                    ? {
                        title: t("list.noProductsMatchTheseFilters", {
                          defaultValue: "No products match these filters",
                        }),
                        description: t(
                          "list.changeYourSearchOrChooseAnotherGame",
                          {
                            defaultValue:
                              "Change your search or choose another game, state or purchase availability.",
                          },
                        ),
                      }
                    : query.has("after")
                      ? {
                          title: t("list.noMoreProducts", {
                            defaultValue: "No more products",
                          }),
                          description: t("list.thereAreNoProductsOnThisPage", {
                            defaultValue: "There are no products on this page.",
                          }),
                        }
                      : {
                          title: t("list.noProductsYet", {
                            defaultValue: "No products yet",
                          }),
                          description: t(
                            "list.createYourFirstPrivateDraftWithNew",
                            {
                              defaultValue:
                                "Create your first private draft with New product draft.",
                            },
                          ),
                          action: <NewProductLink secondary />,
                        }
                }
              />
            </div>
          </DiscountBadges>
          {resource.data && (
            <TablePagination
              count={resource.data.items.length}
              next={resource.data.next}
              noun={["product", "products"]}
              label={t("list.productPages", { defaultValue: "Product pages" })}
            />
          )}
        </section>
      </PriceChecks>
    </div>
  );
}
function CreateProduct({
  search,
  close,
}: {
  search: string;
  close: () => void;
}) {
  const { t } = useI18n("shop");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    // R-088 (round 10, H1): no create panel on a phone, even from ?new=1.
    <section
      className="shop-create"
      aria-labelledby="shop-create-heading"
      data-edit-entry
    >
      <h2 id="shop-create-heading" ref={heading} tabIndex={-1}>
        {t("list.newProductDraft", { defaultValue: "New product draft" })}
      </h2>
      <CreateForm search={search} close={close} />
    </section>
  );
}
function CreateForm({ search, close }: { search: string; close: () => void }) {
  const { t } = useI18n("shop");
  const [after, setAfter] = useState(""),
    [game, setGame] = useState(""),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const resource = useResource(
      `/admin/catalog/games?after=${encodeURIComponent(after)}`,
      listingSchema,
    ),
    navigate = useNavigate(),
    lock = useRef(false);
  const committed = useRef(false),
    prompt = useRef<HTMLElement>(null);
  const [cancel, setCancel] = useState(false);
  const dirty = !!game || !!title;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !committed.current &&
      (dirty || busy) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (cancel || blocker.state === "blocked") prompt.current?.focus();
  }, [cancel, blocker.state]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      if (!committed.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  async function create() {
    if (lock.current || resource.loading || resource.error) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      requireText("game_id", game, 1, 100, t);
      requireText("title", title, 1, 120, t);
      const row = await post(
        "/admin/shop/products",
        { game_id: game, definition: { ...emptyDefinition(), title } },
        draftSchema,
      );
      committed.current = true;
      await navigate(`/admin/shop/${row.id}`, {
        state: { shopSearch: search },
      });
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        {(cancel || blocker.state === "blocked") && (
          <section role="alert" ref={prompt} tabIndex={-1}>
            <h3>
              {t("list.discardThisNewProduct", {
                defaultValue: "Discard this new product?",
              })}
            </h3>
            <p>
              {t("list.theGameChoiceAndTitleHaveNot", {
                defaultValue: "The game choice and title have not been saved.",
              })}
            </p>
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  setCancel(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                {t("list.keepNewProduct", { defaultValue: "Keep new product" })}
              </Action>
              <Action
                disabled={busy}
                onClick={() => {
                  if (blocker.state === "blocked") blocker.proceed();
                  else close();
                }}
              >
                {t("list.discardNewProduct", {
                  defaultValue: "Discard new product",
                })}
              </Action>
            </div>
          </section>
        )}
        <Action
          disabled={busy}
          onClick={() => {
            if (dirty) setCancel(true);
            else close();
          }}
        >
          {t("list.cancelNewProduct", { defaultValue: "Cancel new product" })}
        </Action>
        <ErrorNotice error={resource.error ?? error} />
        {!!resource.error && (
          <Action onClick={resource.reload}>
            {t("list.retryGameChoices", { defaultValue: "Retry game choices" })}
          </Action>
        )}
        <fieldset disabled={busy || resource.loading || !!resource.error}>
          <legend>
            {t("list.newPrivateDraft", { defaultValue: "New private draft" })}
          </legend>
          <Select
            name="game_id"
            label={t("list.productGame", { defaultValue: "Product game" })}
            value={game}
            change={setGame}
            options={[
              ["", t("list.chooseGame", { defaultValue: "Choose game" })],
              ...(resource.data?.games
                .filter((row) => !row.archived)
                .map((row) => [row.id, row.name] as const) ?? []),
            ]}
          />
          {!!resource.data?.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
                setGame("");
              }}
            >
              {t("list.moreGames", { defaultValue: "More games" })}
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setGame("");
              }}
            >
              {t("list.firstGames", { defaultValue: "First games" })}
            </Action>
          )}
          <Text
            name="title"
            label={t("list.newProductTitle", {
              defaultValue: "New product title",
            })}
            value={title}
            change={setTitle}
          />
          <button type="submit" className="button compact" disabled={busy}>
            {busy
              ? t("list.creatingDraft", { defaultValue: "Creating draft…" })
              : t("list.createProductDraft", {
                  defaultValue: "Create product draft",
                })}
          </button>
        </fieldset>
      </form>
    </ActionFields>
  );
}

function GameFilter({
  selected,
  change,
}: {
  selected: string;
  change: (value: string) => void;
}) {
  const { t } = useI18n("shop");
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    listingSchema,
  );
  const current = resource.data?.games.some((game) => game.id === selected);
  return (
    <fieldset className="catalog-item">
      <legend>
        {t("list.filterByGame", { defaultValue: "Filter by game" })}
      </legend>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>
          {t("list.retryGameFilters", { defaultValue: "Retry game filters" })}
        </Action>
      )}
      <Select
        label={t("list.gameFilter", { defaultValue: "Game filter" })}
        value={selected}
        change={change}
        disabled={resource.loading || !!resource.error}
        options={[
          ["", t("list.allGames", { defaultValue: "All games" })],
          ...(selected && !current
            ? [
                [
                  selected,
                  t("list.selectedGameFromAnotherPage", {
                    defaultValue: "Selected game from another page",
                  }),
                ] as const,
              ]
            : []),
          ...(resource.data?.games.map(
            (game) => [game.id, game.name] as const,
          ) ?? []),
        ]}
      />
      {!!resource.data?.next && (
        <Action
          disabled={resource.loading}
          onClick={() => {
            setAfter(resource.data?.next ?? "");
          }}
        >
          {t("list.moreFilterGames", { defaultValue: "More filter games" })}
        </Action>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("list.firstFilterGames", { defaultValue: "First filter games" })}
        </Action>
      )}
    </fieldset>
  );
}
