import { productStateLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { ActionFields, requireText } from "../ui/action-fields";
import { DiscountBadges, RowDiscountBadge } from "../discounts/discount-row";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
import { localDateTime } from "../ui/data-table";
import { Dialog } from "../ui/primitives/dialog";
import { RegionError } from "../ui/feedback";
import { GameTag } from "../ui/primitives/surfaces";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import {
  PageActions,
  PageLead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "../admin/staff-page";
import "./shop.css";
import "../admin/shop-pages.css";
import { Button } from "../ui/primitives";

const productStateTone = (state: string) =>
  state === "published" ? "done" : state === "paused" ? "action" : "closed";
const filterKeys = ["q", "state", "game", "availability"] as const;
// Column widths (%) from the AdmShop board, 1280 and up.
const widths = [24, 13, 12, 11, 14, 10, 7, 9];

/** The page's primary action (04 §14.1): opens the create dialog by URL. */
export function NewProductLink({ secondary = false }: { secondary?: boolean }) {
  const { t } = useI18n("shop");
  const [params] = useSearchParams();
  const open = params.get("new") === "1";
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      data-edit-entry
      className="btn"
      data-variant={secondary ? "secondary" : "primary"}
      to={{ pathname: "/admin/shop", search: `?${next.toString()}` }}
      aria-disabled={open || undefined}
      preventScrollReset
      onClick={(event) => {
        if (open) event.preventDefault();
      }}
    >
      {!secondary && <Icon name="plus" />}
      {t("list.newProductDraft", { defaultValue: "New product draft" })}
    </Link>
  );
}

// R-088: no modal create dialog below 768, even from ?new=1. A modal would make
// the page inert while the shell's CSS hides every data-edit-entry. The list
// is not an editor path, so the shell's editor lock is off here.
const wideQuery = "(width >= 768px)";
function useWide() {
  return useSyncExternalStore(
    (change) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const query = window.matchMedia(wideQuery);
      query.addEventListener("change", change);
      return () => {
        query.removeEventListener("change", change);
      };
    },
    () =>
      typeof window.matchMedia !== "function" ||
      window.matchMedia(wideQuery).matches,
    () => true,
  );
}
export function ShopProducts() {
  const { t } = useI18n("shop");
  const [params, setParams] = useSearchParams();
  const creating = params.get("new") === "1";
  const wide = useWide();
  const query = new URLSearchParams();
  for (const key of [...filterKeys, "after"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  const resource = useProducts(`/admin/shop/products?${query.toString()}`);
  const [gamesAfter, setGamesAfter] = useState("");
  const games = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(gamesAfter)}`,
    listingSchema,
  );
  const closeCreate = () => {
    setParams(
      (next) => {
        next.delete("new");
        return next;
      },
      { preventScrollReset: true },
    );
  };
  const filtered = filterKeys.some((key) => query.has(key));
  const game = params.get("game") ?? "";
  const knownGame = games.data?.games.some((row) => row.id === game);
  return (
    <div className="staff-page shop-admin-list shop-editor">
      <PageLead>
        {t("list.manageSupplierDeliveriesAndYourOwnStaffDelivered", {
          defaultValue:
            "Manage supplier deliveries and your own staff-delivered products. Drafts stay private until approved for publication.",
        })}
      </PageLead>
      {/* Staff refresh lives in the header (DESIGN §8.5). */}
      <PageActions>
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("list.refreshProducts", { defaultValue: "Refresh products" })}
        </button>
      </PageActions>
      {creating && (
        <CreateForm
          search={query.toString()}
          close={closeCreate}
          suspended={!wide}
        />
      )}
      {/* Suppliers and Shop deliveries are their own sidebar modules
          (03 §2.5); no duplicate links here. */}
      <PriceChecks search={query.toString()} onChanged={resource.reload}>
        <section
          className="ui-card shop-filter-card"
          aria-label={t("list.findShopProducts", {
            defaultValue: "Find shop products",
          })}
        >
          <StaffFilters
            label={t("list.filterProducts", {
              defaultValue: "Filter products",
            })}
            search={{
              key: "q",
              label: t("list.searchProductsByTitleOrReference", {
                defaultValue: "Search products by title or reference",
              }),
              value: params.get("q") ?? "",
            }}
            selects={[
              {
                key: "state",
                label: t("list.productState", {
                  defaultValue: "Product state",
                }),
                value: params.get("state") ?? "",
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
                value: params.get("availability") ?? "",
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
              },
              {
                key: "game",
                label: t("list.filterByGame", {
                  defaultValue: "Filter by game",
                }),
                value: game,
                // As on main: no choice while the game list loads or failed.
                disabled: games.loading || !!games.error,
                options: [
                  ["", t("list.allGames", { defaultValue: "All games" })],
                  ...(game && !knownGame
                    ? [
                        [
                          game,
                          t("list.selectedGameFromAnotherPage", {
                            defaultValue: "Selected game from another page",
                          }),
                        ] as const,
                      ]
                    : []),
                  ...(games.data?.games.map(
                    (row) => [row.id, row.name] as const,
                  ) ?? []),
                ],
              },
            ]}
            apply={(key, value) => {
              // Filters return to the first page and keep an open create
              // dialog.
              setParams((previous) => {
                const next = new URLSearchParams();
                for (const name of filterKeys) {
                  const current = name === key ? value : previous.get(name);
                  if (current) next.set(name, current);
                }
                if (previous.get("new") === "1") next.set("new", "1");
                return next;
              });
            }}
          />
          {(!!games.error || !!games.data?.next || !!gamesAfter) && (
            <div className="staff-row-buttons shop-filter-more">
              {!!games.error && (
                <>
                  <ErrorNotice error={games.error} />
                  <Action variant="secondary" onClick={games.reload}>
                    {t("list.retryGameFilters", {
                      defaultValue: "Retry game filters",
                    })}
                  </Action>
                </>
              )}
              {!!games.data?.next && (
                <Action
                  disabled={games.loading}
                  onClick={() => {
                    setGamesAfter(games.data?.next ?? "");
                  }}
                >
                  {t("list.moreFilterGames", {
                    defaultValue: "More filter games",
                  })}
                </Action>
              )}
              {gamesAfter && (
                <Action
                  onClick={() => {
                    setGamesAfter("");
                  }}
                >
                  {t("list.firstFilterGames", {
                    defaultValue: "First filter games",
                  })}
                </Action>
              )}
            </div>
          )}
          <p className="staff-small staff-subtle">
            {t("list.availabilityChecksPublicationTheGameSShopService", {
              defaultValue:
                "Availability checks publication, the game’s Shop service and either manual stock or the configured supplier purchasing switch. Supplier prices and stock are checked again before checkout.",
            })}
          </p>
        </section>
        <DiscountBadges category="shop">
          <Products
            resource={resource}
            filtered={filtered}
            paged={query.has("after")}
            returnState={{ shopSearch: query.toString() }}
          />
        </DiscountBadges>
      </PriceChecks>
    </div>
  );
}

function Products({
  resource,
  filtered,
  paged,
  returnState,
}: {
  resource: ReturnType<typeof useProducts>;
  filtered: boolean;
  paged: boolean;
  returnState: { shopSearch: string };
}) {
  const { t, locale } = useI18n("shop");
  const rows = resource.data?.items;
  const heads = [
    t("list.product", { defaultValue: "Product" }),
    t("list.game", { defaultValue: "Game" }),
    t("list.delivery", { defaultValue: "Delivery" }),
    t("list.state", { defaultValue: "State" }),
    t("list.priceChecks", { defaultValue: "Price checks" }),
    t("list.discount", { defaultValue: "Discount" }),
    t("list.revision", { defaultValue: "Revision" }),
    t("list.updated", { defaultValue: "Updated" }),
  ];
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={t("list.loadFailedFiltersKept", {
          defaultValue: "Your filters are kept. {{message}}",
          message: errorMessage(resource.error, t, locale),
        })}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (!rows)
    return (
      <p className="staff-panel-line" role="status">
        {t("list.loadingProducts", { defaultValue: "Loading products…" })}
      </p>
    );
  if (!rows.length)
    return (
      <>
        {/* No card heading sits above the list: its empty states follow the page title. */}
        {filtered ? (
          <StaffEmpty
            level={2}
            title={t("list.noProductsMatchTheseFilters", {
              defaultValue: "No products match these filters",
            })}
          >
            {t("list.changeYourSearchOrChooseAnotherGame", {
              defaultValue:
                "Change your search or choose another game, state or purchase availability.",
            })}
          </StaffEmpty>
        ) : paged ? (
          <StaffEmpty
            level={2}
            title={t("list.noMoreProducts", {
              defaultValue: "No more products",
            })}
          >
            {t("list.thereAreNoProductsOnThisPage", {
              defaultValue: "There are no products on this page.",
            })}
          </StaffEmpty>
        ) : (
          <StaffEmpty
            level={2}
            icon="storefront"
            title={t("list.noProductsYet", {
              defaultValue: "No products yet",
            })}
            action={<NewProductLink secondary />}
          >
            {t("list.createYourFirstPrivateDraftWithNew", {
              defaultValue:
                "Create your first private draft with New product draft.",
            })}
          </StaffEmpty>
        )}
        <div className="shop-list-foot">
          <StaffPager
            label={t("list.productPages", { defaultValue: "Product pages" })}
            count={0}
            next=""
            nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
          />
        </div>
      </>
    );
  return (
    <>
      <div className="staff-table-wrap">
        <table className="staff-t">
          <caption>
            {t("list.shopProducts", { defaultValue: "Shop products" })}
          </caption>
          <thead>
            <tr>
              {heads.map((head, index) => (
                <th
                  key={head}
                  scope="col"
                  data-w={widths.at(index)}
                  data-end={index === 6 ? "" : undefined}
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const title =
                row.title ||
                t("list.untitledProduct", { defaultValue: "Untitled product" });
              const live = row.state === "published" || row.state === "paused";
              return (
                <tr key={row.id} data-product={row.id}>
                  <td data-label={heads[0]}>
                    <span className="staff-cell">
                      <Link to={`/admin/shop/${row.id}`} state={returnState}>
                        {title}
                      </Link>
                      <span className="staff-small staff-subtle staff-mono">
                        {row.id}
                      </span>
                    </span>
                  </td>
                  <td data-label={heads[1]}>
                    <GameTag game="">{row.game}</GameTag>
                  </td>
                  <td data-label={heads[2]}>
                    {row.supplier
                      ? t("list.supplierDelivery", {
                          defaultValue: "Supplier delivery",
                        })
                      : t("list.manualDelivery", {
                          defaultValue: "Manual delivery",
                        })}
                  </td>
                  <td data-label={heads[3]}>
                    <Pill tone={productStateTone(row.state)}>
                      {productStateLabel(row.state, t)}
                    </Pill>
                  </td>
                  <td data-label={heads[4]}>
                    <PriceBadges
                      status={row.price_status}
                      attention={row.price_attention}
                      repricedAt={row.repriced_at}
                      supplierHold={row.supplier_hold}
                    />
                  </td>
                  <td data-label={heads[5]}>
                    <span className="staff-cell">
                      <RowDiscountBadge
                        kind="shop_product"
                        itemRef={row.id}
                        enabled={live}
                      />
                      {live && (
                        <Link
                          className="staff-small"
                          data-edit-entry
                          to={`/admin/discounts/new?${new URLSearchParams({ kind: "shop_product", ref: row.id }).toString()}`}
                        >
                          {t("list.addADiscount", {
                            defaultValue: "Add a discount",
                          })}
                        </Link>
                      )}
                    </span>
                  </td>
                  <td data-label={heads[6]} data-end="" className="staff-num">
                    {row.version}
                  </td>
                  <td data-label={heads[7]}>
                    <time
                      className="staff-small staff-subtle staff-num shop-updated"
                      dateTime={row.updated_at}
                    >
                      {localDateTime(row.updated_at, locale)}
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="shop-list-foot">
        <StaffPager
          label={t("list.productPages", { defaultValue: "Product pages" })}
          count={rows.length}
          next={resource.data?.next ?? ""}
          nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
        />
      </div>
    </>
  );
}
function useProducts(path: string) {
  return useResource(path, productsSchema);
}
function CreateForm({
  search,
  close,
  suspended,
}: {
  search: string;
  close: () => void;
  suspended: boolean;
}) {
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
      // A suspended dialog could not show the leave prompt, so a phone may leave.
      !suspended &&
      !committed.current &&
      (dirty || busy) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (cancel || blocker.state === "blocked") prompt.current?.focus();
  }, [cancel, blocker.state]);
  // A suspended dialog hides the leave prompt: release a navigation it held.
  useEffect(() => {
    if (suspended && blocker.state === "blocked") blocker.reset();
  }, [suspended, blocker]);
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
  const requestClose = () => {
    if (busy) return;
    if (dirty) setCancel(true);
    else close();
  };
  return (
    // R-088 (round 10, H1): no create dialog on a phone, even from ?new=1.
    <Dialog
      size="md"
      className="staff-dialog shop-create"
      data-edit-entry
      title={t("list.newPrivateDraft", { defaultValue: "New private draft" })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      // R-088: below 768 the dialog leaves the top layer (the shell hides it), keeping the draft.
      suspended={suspended}
      onCancel={requestClose}
    >
      <ActionFields error={error} busy={busy}>
        <form
          className="staff-dialog-form"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          {(cancel || blocker.state === "blocked") && (
            <Note
              tone="warning"
              title={t("list.discardThisNewProduct", {
                defaultValue: "Discard this new product?",
              })}
            >
              <span role="alert" ref={prompt} tabIndex={-1}>
                {t("list.theGameChoiceAndTitleHaveNot", {
                  defaultValue:
                    "The game choice and title have not been saved.",
                })}
              </span>
              <span className="staff-row-buttons shop-discard-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  onClick={() => {
                    setCancel(false);
                    if (blocker.state === "blocked") blocker.reset();
                  }}
                >
                  {t("list.keepNewProduct", {
                    defaultValue: "Keep new product",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="danger"
                  data-size="sm"
                  disabled={busy}
                  onClick={() => {
                    if (blocker.state === "blocked") blocker.proceed();
                    else close();
                  }}
                >
                  {t("list.discardNewProduct", {
                    defaultValue: "Discard new product",
                  })}
                </button>
              </span>
            </Note>
          )}
          <ErrorNotice error={resource.error ?? error} />
          {!!resource.error && (
            <Action onClick={resource.reload}>
              {t("list.retryGameChoices", {
                defaultValue: "Retry game choices",
              })}
            </Action>
          )}
          <fieldset disabled={busy || resource.loading || !!resource.error}>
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
            {(!!resource.data?.next || after) && (
              <div className="staff-row-buttons">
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
              </div>
            )}
            <Text
              name="title"
              label={t("list.newProductTitle", {
                defaultValue: "New product title",
              })}
              value={title}
              change={setTitle}
            />
          </fieldset>
          <div className="staff-dialog-foot">
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              disabled={busy}
              onClick={requestClose}
            >
              {t("list.cancelNewProduct", {
                defaultValue: "Cancel new product",
              })}
            </button>
            <Button
              type="submit"
              className="btn"
              disabled={resource.loading || !!resource.error}
              busy={busy}
              busyLabel={t("list.creatingDraft", {
                defaultValue: "Creating draft…",
              })}
            >
              {t("list.createProductDraft", {
                defaultValue: "Create product draft",
              })}
            </Button>
          </div>
        </form>
      </ActionFields>
    </Dialog>
  );
}
