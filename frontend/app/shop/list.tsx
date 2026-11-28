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
const productStateLabel = (state: string) =>
  state === "paused"
    ? "Paused by staff"
    : (productStates.find(([key]) => key === state)?.[1] ?? state);
const productStateTone = (state: string) =>
  state === "published"
    ? "positive"
    : state === "paused"
      ? "warning"
      : "neutral";

/** The page's primary action (04 §14.1): opens the create panel by URL. */
export function NewProductLink({ secondary = false }: { secondary?: boolean }) {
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
      New product draft
    </Link>
  );
}

export function ShopProducts() {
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
      header: "Product",
      cell: (row) => row.title || "Untitled product",
      sortValue: (row) => row.title,
    },
    {
      key: "game",
      header: "Game",
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "delivery",
      header: "Delivery",
      cell: (row) => (row.supplier ? "Supplier delivery" : "Manual delivery"),
    },
    {
      key: "state",
      header: "State",
      cell: (row) => (
        <StatusBadge tone={productStateTone(row.state)}>
          {productStateLabel(row.state)}
        </StatusBadge>
      ),
      sortValue: (row) => row.state,
    },
    {
      key: "checks",
      header: "Price checks",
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
      header: "Discount",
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
      header: "Revision",
      numeric: true,
      cell: (row) => row.version,
      sortValue: (row) => row.version,
      defaultHidden: true,
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <time dateTime={row.updated_at}>{localDateTime(row.updated_at)}</time>
      ),
      sortValue: (row) => row.updated_at,
      defaultHidden: true,
    },
  ];
  return (
    <div className="shop-editor">
      <p>
        Manage supplier deliveries and your own staff-delivered products. Drafts
        stay private until approved for publication.
      </p>
      {creating && (
        <CreateProduct search={query.toString()} close={closeCreate} />
      )}
      {/* Suppliers and Shop deliveries are their own sidebar modules
          (03 §2.5); no duplicate links here. */}
      <PriceChecks search={query.toString()} onChanged={resource.reload}>
        <section aria-label="Find shop products">
          <h2>Products</h2>
          <ListFilters
            title="Filter products"
            values={Object.fromEntries(
              ["q", "state", "game", "availability"].flatMap((key) => {
                const value = params.get(key);
                return value ? [[key, value]] : [];
              }),
            )}
            search={{
              key: "q",
              label: "Search products by title or reference",
            }}
            fields={[
              {
                key: "game",
                label: "Game",
                render: (value, change) => (
                  <GameFilter selected={value} change={change} />
                ),
              },
              {
                key: "state",
                label: "Product state",
                options: productStates,
              },
              {
                key: "availability",
                label: "Purchase availability",
                options: [
                  ["", "Any availability"],
                  ["available", "Available for new orders"],
                  ["unavailable", "Unavailable for new orders"],
                ],
                help: "Availability checks publication, the game’s Shop service and either manual stock or the configured supplier purchasing switch. Supplier prices and stock are checked again before checkout.",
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
                label="Shop products"
                columns={columns}
                rows={resource.data?.items ?? null}
                loading={resource.loading}
                error={
                  resource.error
                    ? `Your filters are kept. ${errorMessage(resource.error)}`
                    : null
                }
                onRetry={resource.reload}
                rowKey={(row) => row.id}
                rowName={(row) => row.title || "Untitled product"}
                rowData={(row) => ({ "data-product": row.id })}
                toolbar={
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    disabled={resource.loading}
                    onClick={resource.reload}
                  >
                    Refresh products
                  </button>
                }
                rowLink={(row) => ({
                  to: `/admin/shop/${row.id}`,
                  state: returnState,
                  label: row.title || "Untitled product",
                })}
                rowActions={(row) =>
                  row.state === "published" || row.state === "paused"
                    ? [
                        {
                          label: "Add a discount",
                          to: `/admin/discounts/new?${new URLSearchParams({ kind: "shop_product", ref: row.id }).toString()}`,
                        },
                      ]
                    : []
                }
                empty={
                  filtered
                    ? {
                        title: "No products match these filters",
                        description:
                          "Change your search or choose another game, state or purchase availability.",
                      }
                    : query.has("after")
                      ? {
                          title: "No more products",
                          description: "There are no products on this page.",
                        }
                      : {
                          title: "No products yet",
                          description:
                            "Create your first private draft with New product draft.",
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
              label="Product pages"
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
        New product draft
      </h2>
      <CreateForm search={search} close={close} />
    </section>
  );
}
function CreateForm({ search, close }: { search: string; close: () => void }) {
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
      requireText("game_id", game, 1, 100);
      requireText("title", title, 1, 120);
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
            <h3>Discard this new product?</h3>
            <p>The game choice and title have not been saved.</p>
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  setCancel(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                Keep new product
              </Action>
              <Action
                disabled={busy}
                onClick={() => {
                  if (blocker.state === "blocked") blocker.proceed();
                  else close();
                }}
              >
                Discard new product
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
          Cancel new product
        </Action>
        <ErrorNotice error={resource.error ?? error} />
        {!!resource.error && (
          <Action onClick={resource.reload}>Retry game choices</Action>
        )}
        <fieldset disabled={busy || resource.loading || !!resource.error}>
          <legend>New private draft</legend>
          <Select
            name="game_id"
            label="Product game"
            value={game}
            change={setGame}
            options={[
              ["", "Choose game"],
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
              More games
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setGame("");
              }}
            >
              First games
            </Action>
          )}
          <Text
            name="title"
            label="New product title"
            value={title}
            change={setTitle}
          />
          <button type="submit" className="button compact" disabled={busy}>
            {busy ? "Creating draft…" : "Create product draft"}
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
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    listingSchema,
  );
  const current = resource.data?.games.some((game) => game.id === selected);
  return (
    <fieldset className="catalog-item">
      <legend>Filter by game</legend>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>Retry game filters</Action>
      )}
      <Select
        label="Game filter"
        value={selected}
        change={change}
        disabled={resource.loading || !!resource.error}
        options={[
          ["", "All games"],
          ...(selected && !current
            ? [[selected, "Selected game from another page"] as const]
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
          More filter games
        </Action>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          First filter games
        </Action>
      )}
    </fieldset>
  );
}
