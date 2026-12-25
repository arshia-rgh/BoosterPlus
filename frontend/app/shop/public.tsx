import { priceLineLabels } from "../ui/price-line-label";
import { makeMessage } from "./messages";
import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { paymentPage } from "../orders/purchase-steps";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentMissing } from "../orders/consent-issue";
import { termsPage } from "../orders/consent-terms";
import { ShopDetailIntro, ShopRegionNote } from "./detail-intro";
import { shopQuery } from "./query";
import { ShopNextSteps, ShopReviewTable, ShopSteps } from "./shop-steps";
import { ShopTerms } from "./shop-terms";
import { maskedRecipient } from "./recipient-summary";
import { namedByItem } from "../orders/purchase-review-dialog";
import { PublishedPrice } from "./published-price";
import { requestReference } from "../orders/request-recovery";
import { useSavedRequest } from "./saved-request";
import { SupplierPurchase } from "./supplier-purchase";
import { instantDeliveryLabel, productDeliveryLabel } from "./delivery-method";
import { Loading } from "../ui/loading";
import { ShopItemArt } from "./artwork";
import { ShopHighlights } from "./highlights";
import { RegionBadge } from "./region-badge";
import { TitleText } from "../ui/title-text";
import {
  Suspense,
  useEffectEvent,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import type { ShopSeed } from "./loaders.server";
import {
  Link,
  Await,
  useNavigation,
  useLoaderData,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
  useBlocker,
  type Location,
} from "../portal-router";
import type { Release } from "../catalog/model";
import { serviceAvailable } from "../catalog/public-discovery";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import {
  APIError,
  errorMessage,
  holdPeople,
  post,
  sessionSchema,
} from "../identity/api";
import { SwitchedNotice, useShownUser } from "../identity/shown-user";
import { useResource, type ResourceSeed } from "../orders/resource";
import { NumberStepper } from "../ui/number-stepper";
import "../ui/list-rows.css";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import { Disclosure } from "../ui/primitives/disclosure";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import {
  deliverySchema,
  publicPageSchema,
  publicProductSchema,
  quantityPriceSchema,
  type PublicProduct,
} from "./model";
import { DiscountedPrice, PriceLines } from "../ui/price";
import { sessionEventMatches } from "../identity/portal";
import { z } from "../validation";
import {
  FieldValidation,
  useFormValidation,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";
import "./shop-board.css";

export function GameShop({ detail = false }: { detail?: boolean }) {
  const { t } = useI18n("shop");
  const release = useLoaderData<
    Release & {
      initialShop?: Promise<ShopSeed | null> | ShopSeed | null;
      initialProduct?: ResourceSeed<PublicProduct>;
    }
  >();
  if (!serviceAvailable(release, "shop")) {
    const closed = (
      <div className="shop-empty">
        {detail ? (
          <h1 className="game-h3">
            {t("public.shopIsCurrentlyUnavailable", {
              defaultValue: "The shop is unavailable right now",
            })}
          </h1>
        ) : (
          <h2 className="game-h3">
            {t("public.shopIsCurrentlyUnavailable", {
              defaultValue: "The shop is unavailable right now",
            })}
          </h2>
        )}
        <p className="game-muted">
          {t("public.existingPurchasesRemainAvailableInMyAccount", {
            defaultValue: "Your earlier purchases are still in your account.",
          })}
        </p>
      </div>
    );
    return detail ? (
      <section className="wrap shop-detail">
        <ShopCrumbs
          slug={release.slug}
          game={release.configuration.name}
          search=""
        />
        {closed}
      </section>
    ) : (
      <div className="shop-browse">{closed}</div>
    );
  }
  return detail ? (
    <ShopProduct
      slug={release.slug}
      game={release.configuration.name}
      initial={release.initialProduct}
    />
  ) : (
    <>
      <ShopBrowse slug={release.slug} initialShop={release.initialShop} />
      <ShopHighlights slug={release.slug} game={release.configuration.name} />
    </>
  );
}
const shopFiltersSchema = z.object({
  regions: z.array(z.string()),
  categories: z.array(z.string()),
});

/** The board's product types, in its order; others follow as staff name them. */
const knownCategories = ["Diamonds", "Passes", "Bundles"] as const;
function categoryLabel(category: string, t: TFunction) {
  switch (category) {
    case "Diamonds":
      return t("public.categoryDiamonds", { defaultValue: "Diamonds" });
    case "Passes":
      return t("public.categoryPasses", { defaultValue: "Passes" });
    case "Bundles":
      return t("public.categoryBundles", { defaultValue: "Bundles" });
    default:
      return (
        <bdi dir="auto" lang="en">
          {category}
        </bdi>
      );
  }
}

const filterKeys = ["q", "region", "category", "method", "sort"] as const;

function ShopBrowse({
  slug,
  initialShop,
}: {
  slug: string;
  initialShop?: Promise<ShopSeed | null> | ShopSeed | null | undefined;
}) {
  const { t, locale } = useI18n("shop");
  const [search, setParams] = useSearchParams();
  const params = shopQuery(search);
  const navigation = useNavigation();
  const facets = useResource(`/games/${slug}/shop/filters`, shopFiltersSchema);
  const values = Object.fromEntries(
    filterKeys.map((key) => [key, params.get(key) ?? ""]),
  ) as Record<(typeof filterKeys)[number], string>;
  // A new filter starts at the first page: the cursor is dropped.
  const apply = (next: Partial<typeof values>) => {
    const merged = { ...values, ...next };
    setParams(
      Object.fromEntries(
        [
          ...(params.get("service")
            ? ([["service", params.get("service") ?? ""]] as const)
            : []),
          ...Object.entries(merged),
        ].filter(([, value]) => !!value),
      ),
      { preventScrollReset: true },
    );
  };
  const [query, setQuery] = useState(values.q),
    [shownQuery, setShownQuery] = useState(values.q);
  if (shownQuery !== values.q) {
    setShownQuery(values.q);
    setQuery(values.q);
  }
  const submitQuery = () => {
    if (query.trim() !== values.q) apply({ q: query.trim() });
  };
  const categories = Array.from(
    new Set([
      ...(facets.data?.categories ?? []),
      ...(values.category ? [values.category] : []),
    ]),
  ).sort((a, b) => {
    const rank = (value: string) => {
      const index = knownCategories.indexOf(
        value as (typeof knownCategories)[number],
      );
      return index < 0 ? knownCategories.length : index;
    };
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  const regions = Array.from(
    new Set([
      ...(facets.data?.regions ?? []),
      ...(values.region ? [values.region] : []),
    ]),
  );
  const clear = () => {
    apply({ q: "", region: "", category: "", method: "" });
    // The button leaves with the empty state; keep focus in the filters,
    // without text that was typed but never searched.
    setQuery("");
    document.getElementById("shop-q")?.focus();
  };
  const filtered = !!(
    values.q ||
    values.region ||
    values.category ||
    values.method
  );
  return (
    <div className="shop-browse">
      {/* The band's h1 names the page; this h2 keeps the tiles' h3s in order. */}
      <h2 className="ui-visually-hidden">
        {t("public.products", { defaultValue: "Products" })}
      </h2>
      {/* R-067: a failed filter-options read is a quiet note above the
          filters with a text button; the products still show, and the
          support code waits behind "Details". */}
      {!!facets.error && (
        <div className="shop-filter-error" role="status">
          <p>
            <Icon name="warning-circle" className="shop-filter-error-icon" />
            {t("public.filtersDidNotLoad", {
              defaultValue: "Filters didn’t load.",
            })}{" "}
            <button
              type="button"
              className="list-text-button"
              onClick={facets.reload}
            >
              {t("public.tryAgain", { defaultValue: "Try again" })}
            </button>
          </p>
          <Disclosure
            className="shop-filter-error-details"
            summary={t("public.errorDetails", { defaultValue: "Details" })}
          >
            <p>{errorMessage(facets.error, t, locale)}</p>
          </Disclosure>
        </div>
      )}
      <SegmentedControl
        label={t("public.productType", { defaultValue: "Product type" })}
        value={values.category}
        options={[
          { value: "", label: t("public.all", { defaultValue: "All" }) },
          ...categories.map((category) => ({
            value: category,
            label: categoryLabel(category, t),
          })),
        ]}
        onChange={(category) => {
          apply({ category });
        }}
      />
      <form
        className="shop-filters"
        role="search"
        aria-label={t("public.shopFilters", { defaultValue: "Shop filters" })}
        onSubmit={(event) => {
          event.preventDefault();
          submitQuery();
        }}
      >
        <div className="shop-filter shop-filter-search ui-field">
          <label htmlFor="shop-q">
            {t("public.searchShop", { defaultValue: "Search shop" })}
          </label>
          <input
            id="shop-q"
            type="search"
            maxLength={120}
            placeholder={t("public.searchPlaceholder", {
              defaultValue: "Diamonds, passes, bundles",
            })}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            onBlur={submitQuery}
          />
        </div>
        <ShopSelect
          id="shop-region"
          label={t("public.region", { defaultValue: "Region" })}
          value={values.region}
          change={(region) => {
            apply({ region });
          }}
          options={[
            ["", t("public.allRegions", { defaultValue: "All regions" })],
            ...regions.map((v) => [v, v] as const),
          ]}
        />
        <ShopSelect
          id="shop-method"
          label={t("public.deliveryMethod", {
            defaultValue: "Delivery method",
          })}
          value={values.method}
          change={(method) => {
            apply({ method });
          }}
          options={[
            ["", t("public.anyDelivery", { defaultValue: "Any delivery" })],
            ["id", instantDeliveryLabel("id", t)],
            ["account", instantDeliveryLabel("account", t)],
            [
              "manual",
              t("public.staffDelivery", {
                defaultValue: "PLAYORA staff delivery",
              }),
            ],
          ]}
        />
        <ShopSelect
          id="shop-sort"
          label={t("public.sortBy", { defaultValue: "Sort" })}
          value={values.sort || "diamonds_asc"}
          change={(sort) => {
            apply({ sort: sort === "diamonds_asc" ? "" : sort });
          }}
          options={[
            [
              "diamonds_asc",
              t("public.diamondsLowToHigh", {
                defaultValue: "Diamonds: low to high",
              }),
            ],
            [
              "diamonds_desc",
              t("public.diamondsHighToLow", {
                defaultValue: "Diamonds: high to low",
              }),
            ],
            [
              "price_asc",
              t("public.priceLowToHigh", {
                defaultValue: "Price: low to high",
              }),
            ],
            [
              "price_desc",
              t("public.priceHighToLow", {
                defaultValue: "Price: high to low",
              }),
            ],
          ]}
        />
      </form>
      {navigation.state !== "idle" &&
        navigation.location.pathname === `/games/${slug}/shop` && (
          <p role="status" className="game-subtle">
            {t("public.updatingProducts", {
              defaultValue: "Updating products…",
            })}
          </p>
        )}
      {/* Round 7 (CLS): products already read render directly. Inside a
          Suspense boundary React's server renderer outlines a large
          boundary behind its fallback even when it is ready, then swaps it
          in after first paint, pushing the FAQ down. */}
      {initialShop && !(initialShop instanceof Promise) ? (
        <ShopResults
          slug={slug}
          initial={initialShop}
          filtered={filtered}
          clear={clear}
        />
      ) : initialShop ? (
        <Suspense
          key={`${slug}?${params.toString()}`}
          fallback={<ShopGridSkeleton />}
        >
          <Await
            resolve={initialShop}
            errorElement={
              <ShopResults slug={slug} filtered={filtered} clear={clear} />
            }
          >
            {(initial: ShopSeed | null) => (
              <ShopResults
                slug={slug}
                initial={initial}
                filtered={filtered}
                clear={clear}
              />
            )}
          </Await>
        </Suspense>
      ) : (
        <ShopResults slug={slug} filtered={filtered} clear={clear} />
      )}
    </div>
  );
}

/** A filter select as the board draws it: label, field and chevron. */
function ShopSelect({
  id,
  label,
  value,
  change,
  options,
}: {
  id: string;
  label: string;
  value: string;
  change: (value: string) => void;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <div className="shop-filter ui-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          change(event.target.value);
        }}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Empty tiles in the real grid while the first products load, so the grid
 * that replaces them does not push the FAQ and footer down (CLS; DESIGN
 * §15.6 item 31: skeletons where the final layout is known).
 */
function ShopGridSkeleton() {
  const { t } = useI18n("shop");
  return (
    <div className="shop-tiles" role="status">
      <span className="ui-visually-hidden">
        {t("public.loadingAvailableProducts", {
          defaultValue: "Loading available products…",
        })}
      </span>
      {[0, 1, 2, 3].map((index) => (
        <div
          className="shop-tile shop-tile-skeleton"
          key={index}
          aria-hidden="true"
        >
          <div className="shop-tile-media">
            <span className="skeleton" />
          </div>
          {/* The real rows, so each bar is as high as its text. */}
          <div className="shop-tile-body">
            <div className="shop-tile-title">
              <span className="skeleton" data-w="50">
                {"\u00a0"}
              </span>
            </div>
            <p className="game-subtle">
              <span className="skeleton">
                <span>
                  {t("public.deliveryMethodLine", {
                    defaultValue: "Delivery: {{method}}",
                    method: instantDeliveryLabel("id", t),
                  })}
                </span>
              </span>
            </p>
            <div className="shop-tile-foot">
              <div className="game-money ui-price-range">
                <strong>
                  <span className="skeleton" data-w="price">
                    {"\u00a0"}
                  </span>
                </strong>
              </div>
              <span className="shop-tile-cta">
                <span className="skeleton">
                  <span>
                    {t("public.viewDetails", { defaultValue: "View details" })}
                  </span>
                </span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
function ShopResults({
  slug,
  initial,
  filtered,
  clear,
}: {
  slug: string;
  initial?: ShopSeed | null;
  filtered: boolean;
  clear: () => void;
}) {
  const { t, locale } = useI18n("shop");
  const params = shopQuery(useSearchParams()[0]);
  const resource = useResource(
    `/games/${slug}/shop?${params.toString()}`,
    publicPageSchema,
    initial,
  );
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.error && (
        <Action onClick={resource.reload}>
          {t("public.retryShop", { defaultValue: "Retry shop" })}
        </Action>
      )}
      {resource.loading ? (
        <ShopGridSkeleton />
      ) : (
        resource.data && (
          <>
            {!resource.data.items.length ? (
              <div className="shop-empty">
                <span className="shop-empty-icon" aria-hidden="true">
                  <Icon name="magnifying-glass" />
                </span>
                <h3 className="game-h3">
                  {filtered
                    ? t("public.noMatchingProducts", {
                        defaultValue: "No matching products",
                      })
                    : t("public.noProductsAvailableYet", {
                        defaultValue: "No products yet",
                      })}
                </h3>
                <p className="game-muted">
                  {filtered
                    ? t("public.tryAnotherSearch", {
                        defaultValue:
                          "Try another search or clear the filters.",
                      })
                    : t("public.checkBackWhenStaffPublishProductsFor", {
                        defaultValue:
                          "There are no products for this game yet. Check back later.",
                      })}
                </p>
                {filtered && (
                  <button
                    type="button"
                    className="button compact secondary"
                    onClick={clear}
                  >
                    {t("public.clearFilters", {
                      defaultValue: "Clear filters",
                    })}
                  </button>
                )}
              </div>
            ) : (
              <ul className="shop-tiles">
                {resource.data.items.map((p, index) => {
                  const regions = Array.from(
                    new Set(
                      p.definition.variants
                        .filter((v) => v.enabled)
                        .map((v) => v.region)
                        .filter(Boolean),
                    ),
                  );
                  const unavailable = p.definition.supplier
                    ? !p.supplier_available
                    : !Object.values(p.available).some((v) => v > 0);
                  return (
                    <li
                      key={p.id}
                      className="shop-tile"
                      data-unavailable={unavailable || undefined}
                    >
                      <div className="shop-tile-media">
                        <ShopItemArt
                          title={p.definition.title}
                          source={p.definition.asset}
                          alt=""
                          placement="tile"
                          // The first row is above the fold at 1440.
                          lazy={index >= 4}
                        />
                        {regions.length > 0 && (
                          <span className="shop-tile-region">
                            <RegionBadge values={regions} />
                            {regions.join(", ")}
                          </span>
                        )}
                      </div>
                      <div className="shop-tile-body">
                        <h3 className="shop-tile-title">
                          <Link
                            className="shop-tile-link"
                            to={`/games/${slug}/shop/${p.id}`}
                            state={{ shopSearch: params.toString() }}
                          >
                            <bdi>
                              <TitleText text={p.definition.title} />
                            </bdi>
                          </Link>
                        </h3>
                        <p className="game-subtle">
                          {t("public.deliveryMethodLine", {
                            defaultValue: "Delivery: {{method}}",
                            method: productDeliveryLabel(
                              p.definition,
                              t,
                              locale,
                            ),
                          })}
                        </p>
                        {unavailable && (
                          <p className="shop-tile-availability">
                            {p.definition.supplier
                              ? t("public.orderingTemporarilyUnavailable", {
                                  defaultValue:
                                    "Ordering temporarily unavailable",
                                })
                              : t("public.currentlySoldOut", {
                                  defaultValue: "Sold out",
                                })}
                          </p>
                        )}
                        <div className="shop-tile-foot">
                          <div className="game-money">
                            <PublishedPrice product={p} />
                          </div>
                          <span className="shop-tile-cta" aria-hidden="true">
                            {t("public.viewDetails", {
                              defaultValue: "View details",
                            })}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {resource.data.next && (
              <div className="shop-more">
                <Link
                  className="button compact secondary"
                  to={{
                    search:
                      "?" +
                      new URLSearchParams({
                        ...Object.fromEntries(params),
                        after: resource.data.next,
                      }).toString(),
                  }}
                >
                  {t("public.nextProducts", { defaultValue: "Next products" })}
                  <Icon name="arrow-right" directional />
                </Link>
              </div>
            )}
          </>
        )
      )}
    </>
  );
}
function ShopProduct({
  slug,
  game,
  initial,
}: {
  slug: string;
  game: string;
  initial?: ResourceSeed<PublicProduct> | undefined;
}) {
  const { t } = useI18n("shop");
  const { id = "" } = useParams();
  const location: Location<unknown> = useLocation();
  const source = z
    .object({ shopSearch: z.string().max(2048) })
    .safeParse(location.state);
  const resource = useResource(
    `/games/${slug}/shop/${id}`,
    publicProductSchema,
    initial,
  );
  const [saved, setSaved] = useState<PublicProduct | null>(null);
  // "Start a separate new request" (#858) mounts the form empty, once the
  // address no longer names the saved one.
  const navigate = useNavigate();
  const reference = requestReference(useSearchParams()[0]);
  const [leaving, setLeaving] = useState(false);
  const [fresh, setFresh] = useState(0);
  if (leaving && !reference) {
    setLeaving(false);
    setFresh(fresh + 1);
  }
  const startNew = () => {
    setLeaving(true);
    void navigate(
      { search: "" },
      {
        state: location.state,
        replace: true,
        preventScrollReset: true,
        // As in useSavedRequest's keep().
        defaultShouldRevalidate: false,
      },
    );
  };
  useEffect(() => {
    if (fresh)
      document
        .querySelector<HTMLElement>(".shop-order-form .shop-step-card h2")
        ?.focus();
  }, [fresh]);
  if (resource.data && resource.data !== saved) setSaved(resource.data);
  const product = saved?.id === id ? saved : null;
  const crumbs = (
    <ShopCrumbs
      slug={slug}
      game={game}
      search={
        source.success
          ? new URLSearchParams(source.data.shopSearch).toString()
          : ""
      }
      current={product?.definition.title}
    />
  );
  const problem = (
    <>
      <ErrorNotice error={resource.error} />
      {resource.error && (
        <Action onClick={resource.reload}>
          {t("public.retryProduct", { defaultValue: "Retry product" })}
        </Action>
      )}
      {resource.loading && (
        <p role="status">
          {t("public.loadingCurrentProduct", {
            defaultValue: "Loading current product…",
          })}
        </p>
      )}
    </>
  );
  return (
    <section className="wrap shop-detail">
      {!product ? (
        <div className="shop-pd-main">
          {crumbs}
          {!!resource.error && (
            <h1 className="game-h1 shop-pd-title">
              {t("public.productDetailsUnavailable", {
                defaultValue: "Product details unavailable",
              })}
            </h1>
          )}
          {problem}
        </div>
      ) : product.definition.supplier ? (
        <SupplierPurchase
          key={`${product.id}-${String(fresh)}`}
          startNew={startNew}
          product={product}
          crumbs={crumbs}
          problem={problem}
          unavailable={resource.loading || !!resource.error}
        />
      ) : (
        <ProductFlow
          key={`${product.id}-${String(fresh)}`}
          startNew={startNew}
          product={product}
          crumbs={crumbs}
          problem={problem}
          reload={resource.reload}
          unavailable={resource.loading || !!resource.error}
        />
      )}
    </section>
  );
}

/** Canvas ShopProduct crumbs: game / Shop / the item. */
function ShopCrumbs({
  slug,
  game,
  search,
  current,
}: {
  slug: string;
  game: string;
  search: string;
  current?: string | undefined;
}) {
  const { t } = useI18n("shop");
  return (
    <nav
      className="game-crumbs"
      aria-label={t("public.breadcrumb", { defaultValue: "Breadcrumb" })}
    >
      <Link to={`/games/${encodeURIComponent(slug)}`}>{game}</Link>
      <span aria-hidden="true">/</span>
      <Link
        to={`/games/${encodeURIComponent(slug)}/shop${search ? "?" + search : ""}`}
      >
        {t("public.shop", { defaultValue: "Shop" })}
      </Link>
      {current && (
        <>
          <span aria-hidden="true">/</span>
          <span aria-current="page">
            <bdi>
              <TitleText text={current} />
            </bdi>
          </span>
        </>
      )}
    </nav>
  );
}

function ProductFlow({
  product,
  crumbs,
  problem,
  reload,
  unavailable,
  startNew,
}: {
  /** Mounts this form again, empty. */
  startNew: () => void;
  crumbs: ReactNode;
  /** The product's own reload error and retry. */
  problem: ReactNode;
  unavailable: boolean;
  product: PublicProduct;
  reload: () => void;
}) {
  const { t, formatNumber } = useI18n("shop");
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useResource("/auth/session", sessionSchema);
  const variants = product.definition.variants.filter((v) => v.enabled);
  const [variantKey, setVariantKey] = useState(
    params.get("variant") ?? variants[0]?.key ?? "",
  );
  const variant = variants.find((v) => v.key === variantKey);
  const [quantityInput, setQuantityInput] = useState(
    params.get("quantity") ?? String(variant?.min_quantity ?? 1),
  );
  const quantity = Number(quantityInput);
  const [step, setStep] = useState<"options" | "recipient" | "review">(
    "options",
  );
  const [recipient, setRecipient] = useState<Record<string, string>>({});
  const [acceptedReview, setAcceptedReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const failurePanel = useRef<HTMLElement>(null);
  const focusFailure = useRef(false);
  const [recipientIssues, setRecipientIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    recipientIssues,
    (name) => {
      setRecipientIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    (step === "recipient" || step === "review") && !busy,
  );
  const [key, setKey] = useState(() => crypto.randomUUID());
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step)
      focusValidationTarget(stepHeading.current);
    previousStep.current = step;
  }, [step]);
  const lock = useRef(false);
  const committed = useRef("");
  const leave = useRef<HTMLElement>(null);
  const [identity, setIdentity] = useState<string | null>(null);
  const epoch = useRef(0);
  type Reservation = {
    request_key: string;
    release_id: string;
    variant: string;
    quantity: number;
    expected_amount: string;
    expected_discount: string;
    currency: string;
    recipient: Record<string, string>;
    accept_terms: boolean;
    terms_version: string;
  };
  const [pending, setPending] = useState<Reservation | null>(null);
  // The kept request was sent before, and its answer was lost.
  const [retry, setRetry] = useState(false);
  const refreshSession = session.reload;
  const forget = () => {
    setRecipient({});
    setRecipientIssues([]);
    setAcceptedReview("");
    setStep("options");
    setIdentity(null);
    setPending(null);
    setError(null);
    epoch.current++;
    refreshSession();
  };
  const request = useSavedRequest({
    held: !!pending,
    refused: !!error,
    user: session.data ? (session.data.user?.id ?? "") : undefined,
    forget,
    startNew,
  });
  // The order holds its own details; none stay behind its card.
  if (request.saved && (step !== "options" || Object.keys(recipient).length)) {
    setStep("options");
    setRecipient({});
    setRecipientIssues([]);
    setAcceptedReview("");
  }
  useEffect(() => {
    // A refusal shows once the saved order has been looked for (#858).
    if (!busy && !request.waiting && error && focusFailure.current) {
      focusFailure.current = false;
      focusValidationTarget(failurePanel.current);
    }
  }, [busy, request.waiting, error]);
  const lost = !!pending && !!error;
  const lostActions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The notice pushes the pressed button down, on a phone off the screen.
    if (lost)
      for (const part of [
        lostActions.current?.previousElementSibling,
        lostActions.current,
      ])
        part?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [lost]);
  const [release, setRelease] = useState(product.release_id);
  const [changedTerms, setChangedTerms] = useState(false);
  const conflict =
    error instanceof APIError && error.status === 409 && !pending;
  if (release !== product.release_id) {
    setRelease(product.release_id);
    setAcceptedReview("");
    setStep("options");
    setChangedTerms(true);
    setRecipientIssues([]);
    setRecipient(
      Object.fromEntries(
        Object.entries(recipient).filter(([key]) =>
          product.definition.recipient.some((field) => field.key === key),
        ),
      ),
    );
  }
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (Object.values(recipient).some(Boolean) || busy) &&
      currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.pathname !== committed.current,
  );
  useEffect(() => {
    if (blocker.state === "blocked") leave.current?.focus();
  }, [blocker.state]);
  useEffect(() => {
    if (!Object.values(recipient).some(Boolean) && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [recipient, busy]);
  const changed = useEffectEvent((event: Event) => {
    if (sessionEventMatches(event, "customer")) forget();
  });
  useEffect(() => {
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  const stock =
    Object.entries(product.available).find(
      ([name]) => name === variantKey,
    )?.[1] ?? 0;
  const maximum = Math.min(variant?.max_quantity ?? 0, stock);
  const range = variant
    ? `${formatNumber(variant.min_quantity)}–${formatNumber(maximum)}`
    : "";
  const quantityIssue = !variant
    ? t("public.chooseAnAvailableVariant2", {
        defaultValue: "Choose an available option.",
      })
    : stock === 0
      ? t("public.thisVariantIsSoldOut", {
          defaultValue: "This option is sold out.",
        })
      : stock < variant.min_quantity
        ? t("public.insufficientStock", {
            defaultValue:
              "Only {{stock}} left, below this option’s minimum of {{minimum}}.",
            stock: formatNumber(stock),
            minimum: formatNumber(variant.min_quantity),
          })
        : !/^[0-9]+$/.test(quantityInput) ||
            !Number.isSafeInteger(quantity) ||
            quantity < variant.min_quantity ||
            quantity > maximum
          ? t("public.wholeQuantityRange", {
              defaultValue:
                "Enter a whole number from {{minimum}} to {{maximum}}.",
              minimum: formatNumber(variant.min_quantity),
              maximum: formatNumber(maximum),
            })
          : "";
  const valid = !quantityIssue;
  // The server prices each quantity, including any discount; the browser
  // never multiplies or discounts amounts.
  const priced = useResource(
    `/games/${product.game_slug}/shop/${product.id}/price?${new URLSearchParams(
      {
        variant: variant?.key ?? variants[0]?.key ?? "",
        quantity: String(
          valid
            ? quantity
            : (variant?.min_quantity ?? variants[0]?.min_quantity ?? 1),
        ),
      },
    ).toString()}`,
    quantityPriceSchema,
  );
  const quoted =
    valid &&
    !priced.loading &&
    !priced.error &&
    priced.data &&
    priced.data.variant === variant?.key &&
    priced.data.quantity === quantity
      ? priced.data
      : null;
  const [lastQuoted, setLastQuoted] = useState(quoted);
  const quoteKey = (value: typeof quoted) =>
    value ? JSON.stringify([value.variant, value.quantity, value.price]) : "";
  if (quoted && quoteKey(quoted) !== quoteKey(lastQuoted))
    setLastQuoted(quoted);
  const amount = quoted?.price.amount_minor ?? "0";
  const priceState = quoted ? "ready" : priced.error ? "error" : "loading";
  const reviewKey = quoted
    ? JSON.stringify([
        product.release_id,
        quoteKey(quoted),
        session.data?.user?.id,
        session.data?.terms_version,
      ])
    : "";
  const accepted = !!acceptedReview && acceptedReview === reviewKey;
  if (acceptedReview && reviewKey && !accepted) setAcceptedReview("");
  const signedIn =
    !!session.data?.user &&
    session.data.user.role === "customer" &&
    !session.data.mfa_required;
  const currentIdentity = session.data?.user?.id ?? null;
  const switched = useShownUser("customer", currentIdentity);
  const denied =
    session.error instanceof APIError &&
    [401, 403].includes(session.error.status);
  if ((session.data || denied) && identity !== currentIdentity) {
    setIdentity(currentIdentity);
    setRecipient({});
    setRecipientIssues([]);
    setStep("options");
    setAcceptedReview("");
    setPending(null);
  }
  function checkRecipient(): FieldIssue[] {
    return product.definition.recipient.flatMap((field) => {
      const value = recipientValue(recipient, field.key);
      const message =
        field.required && !value.trim()
          ? // F8: "Enter your player ID." (an acronym keeps its capitals).
            makeMessage("shop:public.enterYourField", {
              defaultValue: "Enter your {{label}}.",
              label: `${field.label.charAt(0).toLowerCase()}${field.label.slice(1)}`,
            })
          : // The API bounds Unicode code points (Go runes), not UTF-16 units.
            Array.from(value).length > field.max_length
            ? makeMessage("shop:public.fieldCharacterLimit", {
                defaultValue:
                  "Shorten {{label}} to {{maximum}} characters or fewer.",
                maximum: field.max_length,
                label: field.label,
              })
            : value.includes("\0")
              ? makeMessage("shop:public.unsupportedFieldCharacter", {
                  defaultValue:
                    "Remove the unsupported character from {{label}}.",
                  label: field.label,
                })
              : "";
      return message ? [{ path: `recipient.${field.key}`, message }] : [];
    });
  }
  function options(nextVariant: string, nextQuantity: string) {
    setVariantKey(nextVariant);
    setQuantityInput(nextQuantity);
    setAcceptedReview("");
    setKey(crypto.randomUUID());
    const reference = requestReference(params);
    setParams(
      {
        variant: nextVariant,
        quantity: nextQuantity,
        ...(reference && { request: reference }),
      },
      { replace: true, preventScrollReset: true },
    );
  }
  function refreshOffer() {
    setAcceptedReview("");
    reload();
    priced.reload();
  }
  async function reserve() {
    if (
      lock.current ||
      (!pending && unavailable) ||
      session.loading ||
      session.error ||
      (!pending && (!variant || !valid || !quoted)) ||
      !signedIn ||
      !session.data
    )
      return;
    // The confirm button stays enabled; missing consent is named on the
    // checkbox and focus moves there (DESIGN §6.9, audit invariant 16).
    if (!pending && !accepted) {
      setRecipientIssues([
        {
          path: "accept_terms",
          message: consentMissing(),
        },
      ]);
      return;
    }
    if (!pending && !variant) return;
    if (!pending) {
      const issues = checkRecipient();
      setRecipientIssues(issues);
      if (issues.length) {
        setStep("recipient");
        return;
      }
    }
    const reservation = pending ?? {
      request_key: request.reference || key,
      release_id: product.release_id,
      variant: variant?.key ?? "",
      quantity,
      expected_amount: amount,
      expected_discount: quoted?.price.discount?.token ?? "",
      currency: variant?.currency ?? "",
      recipient,
      accept_terms: accepted,
      terms_version: session.data.terms_version,
    };
    const generation = epoch.current;
    setPending(reservation);
    if (!pending) {
      setRetry(false);
      // They just accepted this version; only a newer one brings it back.
      setChangedTerms(false);
    }
    // Keeping the reference waits before the send: the order stays bound to the
    // person who pressed the button (#862).
    const release = holdPeople("customer");
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      // Kept first: post() stops when the address changes while it reads the
      // session.
      await request.keep(reservation.request_key, session.data.user?.id ?? "");
      if (generation !== epoch.current) return;
      const order = await post(
        `/games/${product.game_slug}/shop/${product.id}/reserve`,
        reservation,
        deliverySchema,
      );
      if (generation !== epoch.current) return;
      // Still pending: the saved request's card stays away while Payment opens.
      setRecipient({});
      // 03 §3.1, round 8 (F8): the Payment path itself, with the state
      // that moves focus to its heading (checkout.tsx). The leave guard
      // lets exactly this committed path through.
      const payment = paymentPage(order.order_id);
      committed.current = payment.to;
      await navigate(payment.to, { state: payment.state });
      setRetry(false);
    } catch (cause) {
      if (generation !== epoch.current) return;
      if (
        cause instanceof APIError &&
        cause.status >= 400 &&
        cause.status < 500
      ) {
        setPending(null);
        if (cause.status === 409) refreshOffer();
        focusFailure.current = true;
      } else setRetry(true);
      setError(cause);
    } finally {
      release();
      lock.current = false;
      setBusy(false);
    }
  }
  const locked =
    busy || !!pending || unavailable || session.loading || !!session.error;
  const sessionProblem = !!session.error && (
    <>
      <ErrorNotice error={session.error} />
      <Action onClick={refreshSession}>
        {t("public.retrySignInCheck", { defaultValue: "Check sign-in again" })}
      </Action>
    </>
  );
  const recovery = !!error && !pending && (
    <section
      aria-label={t("public.reservationRecovery", {
        defaultValue: "Reservation recovery",
      })}
      className="purchase-review-recovery"
      ref={failurePanel}
      tabIndex={-1}
    >
      {conflict ? (
        <p role="alert">
          {t("public.weCouldnTConfirmYourOrderYetCheck", {
            defaultValue:
              "We couldn’t confirm your order yet. Check again to see the current price and availability before you confirm.",
          })}
        </p>
      ) : (
        <ErrorNotice error={error} />
      )}
      <Action onClick={refreshOffer}>
        {conflict
          ? t("public.checkAgain", { defaultValue: "Check again" })
          : t("public.reloadPriceAndAvailability", {
              defaultValue: "Reload price and availability",
            })}
      </Action>
    </section>
  );
  // Completed steps go back with options and recipient kept (§6.5); not
  // while a reservation is sending or its result is uncertain.
  const stepBack =
    busy || pending
      ? undefined
      : {
          options: {
            onClick: () => {
              setStep("options");
            },
          },
          delivery: {
            onClick: () => {
              setStep("recipient");
            },
          },
        };
  // A lost answer is not a refusal: only this speaks, above the button that
  // sends the same request again (§8.5, #901).
  const again = !!pending && retry;
  const confirm = (
    <>
      {lost && (
        <Note tone="danger">
          {t("public.theReservationResultIsUncertainYourExact", {
            defaultValue:
              "We don’t know yet whether your reservation went through. Your selection is locked until we find out, and retrying won’t create a second order.",
          })}
        </Note>
      )}
      <div
        ref={lostActions}
        className={again ? "shop-actions shop-lost" : "shop-actions"}
      >
        {stepBack && (
          <Action variant="quiet" onClick={stepBack.delivery.onClick}>
            {t("public.back", { defaultValue: "Back" })}
          </Action>
        )}
        {/* One element while it is lost, sent again and lost again, so the
            focus stays on it. */}
        <Action
          variant="primary"
          size="lg"
          // A saved order whose Payment page was interrupted can be
          // opened again: the same request returns it.
          disabled={
            !signedIn ||
            (pending
              ? session.loading || !!session.error
              : !valid || !quoted || locked)
          }
          onClick={() => void reserve()}
          busy={busy}
          busyLabel={t("public.placingOrder", {
            defaultValue: "Placing order…",
          })}
        >
          {again
            ? t("public.retryReservation", {
                defaultValue: "Retry reservation",
              })
            : t("public.continueToPayment", {
                defaultValue: "Continue to payment",
              })}
        </Action>
        {lost && (
          <Link
            className="button secondary compact"
            data-size="lg"
            to="/orders"
          >
            {t("public.checkMyOrders", { defaultValue: "Check my orders" })}
          </Link>
        )}
      </div>
    </>
  );
  const policy = product.definition.policy;
  const reviewItem = [product.definition.title, variant?.label]
    .filter(Boolean)
    .join(" · ");
  const recipientFields = product.definition.recipient;
  // While the form waits out of sight, this question still shows.
  const leaving = blocker.state === "blocked" && (
    <section className="shop-leave" role="alert" ref={leave} tabIndex={-1}>
      <h3>
        {t("public.keepThisPurchaseDraft", {
          defaultValue: "Keep this purchase draft?",
        })}
      </h3>
      <p>
        {t("public.leavingClearsPrivateRecipientDetails", {
          defaultValue: "Leaving clears private recipient details.",
        })}
      </p>
      <div className="shop-actions">
        <Action
          onClick={() => {
            blocker.reset();
          }}
        >
          {t("public.stayWithPurchase", {
            defaultValue: "Stay with purchase",
          })}
        </Action>
        <Action
          variant="destructive"
          disabled={busy}
          onClick={() => {
            blocker.proceed();
          }}
        >
          {t("public.discardDraftAndLeave", {
            defaultValue: "Discard draft and leave",
          })}
        </Action>
      </div>
    </section>
  );
  return (
    <FieldValidation value={validation}>
      <ShopDetailIntro
        product={product}
        crumbs={crumbs}
        before={
          <>
            {problem}
            <SwitchedNotice refusal={switched} />
            {request.waiting && leaving}
            {request.card}
          </>
        }
        waiting={request.waiting}
      >
        <ShopSteps
          current={
            step === "options"
              ? "options"
              : step === "recipient"
                ? "delivery"
                : "review"
          }
          back={stepBack}
        />
        {sessionProblem}
        {step !== "review" && (pending ? confirm : recovery)}
        {/* It asks for choices, so it waits until they are open again. */}
        {changedTerms && !pending && (
          <p role="alert">
            {t("public.thePublishedProductChangedYourDraftIs", {
              defaultValue:
                "This product changed while you were ordering. Your entries are kept. Check the options, recipient details and terms, then accept again.",
            })}
          </p>
        )}
        {!request.waiting && leaving}
        <fieldset
          id="shop-purchase-form"
          className="shop-step-card"
          // Nothing to show: the review is its own card, and the recipient
          // step waits for the session.
          hidden={
            step === "review" ||
            (step === "recipient" && (!!session.error || session.loading))
          }
          disabled={
            busy ||
            !!pending ||
            unavailable ||
            session.loading ||
            !!session.error
          }
        >
          <legend className="ui-visually-hidden">
            {t("public.shopPurchase", { defaultValue: "Shop purchase" })}
          </legend>
          {step === "options" && (
            <>
              <h2 className="game-h3" ref={stepHeading} tabIndex={-1}>
                {t("public.chooseYourOptions", {
                  defaultValue: "Choose your options",
                })}
              </h2>
              <div className="shop-field">
                <span className="shop-label" id="shop-variant-label">
                  {t("public.packs", { defaultValue: "Packs" })}
                </span>
                <div
                  className="shop-chips"
                  role="group"
                  aria-labelledby="shop-variant-label"
                  aria-describedby={
                    variant ? "shop-variant-meta" : "shop-quantity-guidance"
                  }
                >
                  {variants.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      className="shop-chip"
                      aria-pressed={v.key === variant?.key}
                      onClick={() => {
                        options(v.key, String(v.min_quantity));
                      }}
                    >
                      <bdi>{v.label}</bdi>
                    </button>
                  ))}
                </div>
                {variant ? (
                  <p className="game-subtle" id="shop-variant-meta">
                    {variant.region} · {variant.platform} · {variant.server}
                  </p>
                ) : (
                  <p id="shop-quantity-guidance" className="game-subtle">
                    {t("public.chooseAnAvailableVariant2", {
                      defaultValue: "Choose an available option.",
                    })}
                  </p>
                )}
              </div>
              {/* R-066: a quantity field only when the quantity can change. */}
              {variant && maximum > variant.min_quantity && (
                <div className="shop-field shop-quantity">
                  <label htmlFor="shop-quantity">
                    {t("public.quantity", { defaultValue: "Quantity" })}
                  </label>
                  <NumberStepper
                    id="shop-quantity"
                    label={t("public.packsLower", {
                      defaultValue: "packs",
                    })}
                    value={quantityInput}
                    min={variant.min_quantity}
                    max={maximum}
                    invalid={!valid}
                    describedBy="shop-quantity-guidance"
                    change={(value) => {
                      options(variantKey, value);
                    }}
                  />
                  <p id="shop-quantity-guidance" className="game-subtle">
                    {quantityIssue ||
                      t("public.stockRange", {
                        defaultValue: "{{range}} packs · {{stock}} in stock",
                        range: range,
                        stock: formatNumber(stock),
                      })}
                  </p>
                </div>
              )}
              {variant && maximum <= variant.min_quantity && quantityIssue && (
                <p id="shop-quantity-guidance" className="game-subtle">
                  {quantityIssue}
                </p>
              )}
              <div
                className="shop-step-total"
                aria-label={t("public.purchaseTotal", {
                  defaultValue: "Purchase total",
                })}
                role="group"
              >
                <ShopTotal
                  quoted={quoted}
                  last={lastQuoted}
                  state={priceState}
                  quantityIssue={quantityIssue}
                  retry={priced.reload}
                />
              </div>
              {/* Restrictions stay in view when the delivery step can't be
                  reached (signed out or unavailable). */}
              {(!signedIn || unavailable) && !session.loading && (
                <ShopRegionNote product={product} region={variant?.region} />
              )}
              {signedIn ? (
                <Action
                  variant="primary"
                  size="lg"
                  disabled={!valid}
                  onClick={() => {
                    setStep("recipient");
                  }}
                >
                  {t("public.continue", { defaultValue: "Continue" })}
                </Action>
              ) : session.loading ? (
                <Loading
                  compact
                  label={t("public.checkingSignIn", {
                    defaultValue: "Checking sign-in…",
                  })}
                />
              ) : (
                !session.error && (
                  <>
                    <p className="game-muted">
                      {t("public.signInToAddRecipientDetailsYour", {
                        defaultValue:
                          "Sign in to add recipient details. Your options are kept.",
                      })}
                    </p>
                    <Link
                      className="button shop-start"
                      data-size="lg"
                      to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
                    >
                      {t("public.signInToContinue", {
                        defaultValue: "Sign in to continue",
                      })}
                    </Link>
                  </>
                )
              )}
            </>
          )}
          {step === "recipient" && !session.error && !session.loading && (
            <>
              <h2 className="game-h3" ref={stepHeading} tabIndex={-1}>
                {t("public.whereShouldWeDeliver", {
                  defaultValue: "Where should we deliver?",
                })}
              </h2>
              <p className="game-muted">
                {t("public.enterOnlyTheRequestedGameIDs", {
                  defaultValue:
                    "Enter only the game IDs asked for here. Never enter a password.",
                })}
              </p>
              <div className="shop-fields">
                {recipientFields.map((field) => (
                  <Text
                    key={field.key}
                    name={`recipient.${field.key}`}
                    label={
                      field.required
                        ? field.label
                        : t("public.optionalField", {
                            defaultValue: "{{label}} (optional)",
                            label: field.label,
                          })
                    }
                    help={t("public.fieldHelpLimit", {
                      defaultValue: "{{help}} Maximum {{maximum}} characters.",
                      help: field.help,
                      maximum: formatNumber(field.max_length),
                    })}
                    dir="ltr"
                    value={recipientValue(recipient, field.key)}
                    change={(value) => {
                      setRecipient((old) => ({
                        ...old,
                        [field.key]: value,
                      }));
                      setAcceptedReview("");
                      setKey(crypto.randomUUID());
                    }}
                  />
                ))}
              </div>
              <ShopRegionNote product={product} region={variant?.region} />
              <div className="shop-actions">
                <Action
                  variant="quiet"
                  onClick={() => {
                    setStep("options");
                  }}
                >
                  {t("public.backToOptions", {
                    defaultValue: "Back to options",
                  })}
                </Action>
                <Action
                  variant="primary"
                  size="lg"
                  disabled={!valid}
                  onClick={() => {
                    const issues = checkRecipient();
                    setRecipientIssues(issues);
                    if (!issues.length) setStep("review");
                  }}
                >
                  {t("public.reviewOrder", {
                    defaultValue: "Review order",
                  })}
                </Action>
              </div>
            </>
          )}
        </fieldset>
        {step === "review" && (
          <section
            className="shop-step-card"
            aria-labelledby="shop-review-title"
          >
            <h2
              id="shop-review-title"
              className="game-h3"
              ref={stepHeading}
              tabIndex={-1}
            >
              {t("public.reviewYourPurchase", {
                defaultValue: "Review your purchase",
              })}
            </h2>
            <ShopReviewTable
              rows={[
                ...(variants.length > 1
                  ? [
                      {
                        label: t("public.packs", { defaultValue: "Packs" }),
                        value: variant?.label,
                      },
                    ]
                  : []),
                {
                  label: t("public.quantity", { defaultValue: "Quantity" }),
                  value: formatNumber(quantity),
                },
                ...(namedByItem(reviewItem, variant?.region)
                  ? []
                  : [
                      {
                        label: t("public.region", { defaultValue: "Region" }),
                        value: variant?.region,
                      },
                    ]),
                {
                  label: t("public.platform", { defaultValue: "Platform" }),
                  value: variant?.platform,
                },
                {
                  label: t("public.server", { defaultValue: "Server" }),
                  value: variant?.server,
                },
                // One labelled row per filled field; a blank optional field
                // has nothing to deliver to.
                ...recipientFields.flatMap((field) => {
                  const value = recipientValue(recipient, field.key).trim();
                  return value
                    ? [
                        {
                          label: field.label,
                          value: maskedRecipient(value, t),
                          mono: true,
                        },
                      ]
                    : [];
                }),
                {
                  label: t("public.estimatedDelivery", {
                    defaultValue: "Estimated delivery",
                  }),
                  value: t("public.deliveryRangeAfterPayment", {
                    defaultValue:
                      "{{minimum}}\u2013{{maximum}} hours after verified payment",
                    minimum: formatNumber(policy.delivery_min_hours),
                    maximum: formatNumber(policy.delivery_max_hours),
                  }),
                },
                {
                  label: t("public.reservation", {
                    defaultValue: "Reservation",
                  }),
                  value: t("public.heldForMinutes", {
                    defaultValue_one:
                      "Held for {{amount}} minute after you continue",
                    defaultValue:
                      "Held for {{amount}} minutes after you continue",
                    count: policy.reservation_minutes,
                    amount: formatNumber(policy.reservation_minutes),
                  }),
                },
              ]}
            />
            <div className="shop-review-total">
              <ShopTotal
                quoted={quoted}
                last={lastQuoted}
                state={priceState}
                quantityIssue={quantityIssue}
                retry={priced.reload}
                label={t("public.purchaseTotal", {
                  defaultValue: "Purchase total",
                })}
              />
            </div>
            <ShopNextSteps
              steps={[
                t("public.reserveForMinutes", {
                  defaultValue:
                    "We reserve this product for {{minutes}} minutes and create your order.",
                  minutes: formatNumber(policy.reservation_minutes),
                }),
                t("public.youPayFromYourPLAYORAWalletOn", {
                  defaultValue:
                    "You pay from your PLAYORA wallet on the next page, before the reservation ends. Nothing is charged until you pay. Top up first if your balance is low.",
                }),
                t("public.afterYourPaymentIsVerifiedOurTeam", {
                  defaultValue:
                    "After your payment is verified, our team delivers the product. You can follow it on your order page.",
                }),
              ]}
            />
            {/* The product terms being accepted, never in disclosures (§6.9). */}
            <ConsentCheckbox
              name="accept_terms"
              label={t("public.iConfirmTheRecipientCompatibilityPriceAnd", {
                defaultValue:
                  "I confirm the recipient, compatibility, price and delivery terms",
              })}
              terms={<ShopTerms policy={policy} />}
              termsTitle={t("public.allCommercialTerms", {
                defaultValue: "Delivery, cancellation, refund and fee terms",
              })}
              version={session.data?.terms_version}
              termsUrl={termsPage(session.data?.terms_version)}
              binding={reviewKey}
              checked={accepted}
              disabled={!quoted || locked}
              onChange={(checked) => {
                setAcceptedReview(checked ? reviewKey : "");
                if (checked && conflict) setError(null);
              }}
            />
            {recovery}
            {confirm}
          </section>
        )}
      </ShopDetailIntro>
    </FieldValidation>
  );
}
function recipientValue(values: Record<string, string>, key: string) {
  return Object.entries(values).find(([name]) => name === key)?.[1] ?? "";
}

/** Server line total, with "Updating price…" while a new quantity is priced. */
function ShopTotal({
  quoted,
  last,
  state,
  retry,
  quantityIssue,
  label,
}: {
  /** The total's name, when it is not "Total". */
  label?: string;
  quantityIssue: string;
  quoted: z.infer<typeof quantityPriceSchema> | null;
  last: z.infer<typeof quantityPriceSchema> | null;
  state: string;
  retry: () => void;
}) {
  const { t, locale } = useI18n("shop");
  if (quantityIssue) return <p role="status">{quantityIssue}</p>;
  const shown = quoted ?? last;
  if (!shown)
    return state === "error" ? (
      <p role="status">
        {t("public.priceUnavailable", { defaultValue: "Price unavailable." })}{" "}
        <button
          type="button"
          className="button secondary compact"
          onClick={retry}
        >
          {t("public.tryAgain", { defaultValue: "Try again" })}
        </button>
      </p>
    ) : (
      <p role="status">
        {t("public.updatingPrice", { defaultValue: "Updating price…" })}
      </p>
    );
  // While a new quantity is priced, the last server price stays visible but
  // dimmed so the layout does not jump; reserving waits for the new price.
  return (
    <div className="shop-total" data-updating={quoted ? undefined : "true"}>
      {shown.lines.length === 0 && (
        <span className="shop-total-label">
          {label ?? t("public.total", { defaultValue: "Total" })}
        </span>
      )}
      <DiscountedPrice price={shown.price} size="summary" />
      {shown.lines.length > 0 && (
        <PriceLines
          currency={shown.price.currency}
          lines={shown.lines}
          lineLabel={priceLineLabels(
            {
              lines: shown.lines,
              currency: shown.price.currency,
              sale: shown.price.discount,
            },
            t,
            locale,
            { fixedShop: true },
          )}
          totalLabel={label ?? t("public.total", { defaultValue: "Total" })}
          total={shown.price.amount_minor}
          percent={shown.price.discount?.percent_off}
        />
      )}
      {!quoted &&
        (state === "error" ? (
          <p role="status">
            {t("public.priceUnavailable", {
              defaultValue: "Price unavailable.",
            })}{" "}
            <button
              type="button"
              className="button secondary compact"
              onClick={retry}
            >
              {t("public.tryAgain", { defaultValue: "Try again" })}
            </button>
          </p>
        ) : (
          <p role="status">
            {t("public.updatingPrice", { defaultValue: "Updating price…" })}
          </p>
        ))}
    </div>
  );
}
