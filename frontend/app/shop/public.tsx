import { PurchaseSteps, paymentPage } from "../orders/purchase-steps";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { termsPage } from "../orders/consent-terms";
import { DetailBreadcrumb } from "../catalog/detail-breadcrumb";
import { ShopDetailIntro } from "./detail-intro";
import { maskedRecipient } from "./recipient-summary";
import {
  PurchaseReviewDialog,
  ReviewFacts,
  ReviewSummary,
  namedByItem,
} from "../orders/purchase-review-dialog";
import { PublishedPrice } from "./published-price";
import { ListFilters } from "../ui/list-filters";
import { SupplierPurchase } from "./supplier-purchase";
import { instantDeliveryNames, productDeliveryLabel } from "./delivery-method";
import { Loading } from "../ui/loading";
import "../catalog/service-tiles.css";
import { ShopPlate } from "./artwork";
import { TilePlateSkeleton } from "../ui/tile-plate";
import { TitleText } from "../ui/title-text";
import { Suspense, useEffect, useState, useRef } from "react";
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
import { minorDisplay } from "../catalog/dynamic-form";
import { APIError, errorMessage, post, sessionSchema } from "../identity/api";
import { useResource, type ResourceSeed } from "../orders/resource";
import { NumberStepper } from "../ui/number-stepper";
import "../ui/list-rows.css";
import { Icon } from "../ui/icon";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  deliverySchema,
  publicPageSchema,
  publicProductSchema,
  quantityPriceSchema,
  type PublicProduct,
} from "./model";
import {
  DiscountedPrice,
  PriceLines,
  discountOptionLabel,
  money,
} from "../ui/price";
import { MobileActionBar } from "../ui/mobile-action-bar";
import { sessionEventMatches } from "../identity/portal";
import { z } from "../validation";
import {
  FieldValidation,
  useFormValidation,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";
import "./shop.css";
import "../ui/immersive-card.css";
import "./shop-direction.css";

export function GameShop({ detail = false }: { detail?: boolean }) {
  const release = useLoaderData<
    Release & {
      initialShop?: Promise<ShopSeed | null> | ShopSeed | null;
      initialProduct?: ResourceSeed<PublicProduct>;
    }
  >();
  const Title = detail ? "h1" : "h2";
  return (
    <section className="game-panel">
      {serviceAvailable(release, "shop") ? (
        detail ? (
          <ShopProduct
            slug={release.slug}
            game={release.configuration.name}
            initial={release.initialProduct}
          />
        ) : (
          <ShopBrowse slug={release.slug} initialShop={release.initialShop} />
        )
      ) : (
        <>
          {detail && (
            <DetailBreadcrumb
              slug={release.slug}
              game={release.configuration.name}
            >
              <Link to={`/games/${release.slug}/shop`}>Shop</Link>
            </DetailBreadcrumb>
          )}
          <Title>The shop is unavailable right now</Title>
          <p>Your earlier purchases are still in your account.</p>
        </>
      )}
    </section>
  );
}
const shopFiltersSchema = z.object({
  regions: z.array(z.string()),
  categories: z.array(z.string()),
});

function ShopBrowse({
  slug,
  initialShop,
}: {
  slug: string;
  initialShop?: Promise<ShopSeed | null> | ShopSeed | null | undefined;
}) {
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const facets = useResource(`/games/${slug}/shop/filters`, shopFiltersSchema);
  const filterValues = Object.fromEntries(
    ["q", "region", "category", "method", "sort"].map((key) => [
      key,
      params.get(key) ?? (key === "sort" ? "diamonds_asc" : ""),
    ]),
  );
  const { region, category } = filterValues;
  return (
    <>
      {/* The game shell's h1 ("{Game} shop") names the page (04 §6.1);
          this h2 keeps the product cards' h3s in order. */}
      <h2 className="sr-only">Products</h2>
      {/* R-067: a failed filter-options read is a quiet note above the
          filters with a text button; the products still show, and the
          support code waits behind "Details". */}
      {!!facets.error && (
        <div className="shop-filter-error" role="status">
          <p>
            <Icon name="warning-circle" className="shop-filter-error-icon" />
            Filters didn’t load.{" "}
            <button
              type="button"
              className="list-text-button"
              onClick={facets.reload}
            >
              Try again
            </button>
          </p>
          <Disclosure className="shop-filter-error-details" summary="Details">
            <p>{errorMessage(facets.error)}</p>
          </Disclosure>
        </div>
      )}
      <ListFilters
        title="Shop filters"
        values={filterValues}
        defaults={{ sort: "diamonds_asc" }}
        search={{ key: "q", label: "Search shop" }}
        apply={(values) => {
          setParams(
            {
              ...(params.get("service")
                ? { service: params.get("service") ?? "" }
                : {}),
              ...values,
            },
            { preventScrollReset: true },
          );
        }}
        fields={[
          {
            key: "region",
            label: "Region",
            options: [
              ["", "All regions"],
              ...Array.from(
                new Set([
                  ...(facets.data?.regions ?? []),
                  ...(region ? [region] : []),
                ]),
              ).map((v) => [v, v] as const),
            ],
          },
          {
            key: "category",
            label: "Product type",
            options: [
              ["", "All product types"],
              ...Array.from(
                new Set([
                  ...(facets.data?.categories ?? []),
                  ...(category ? [category] : []),
                ]),
              ).map((v) => [v, v] as const),
            ],
          },
          {
            key: "method",
            label: "Delivery method",
            options: [
              ["", "All delivery methods"],
              ["id", instantDeliveryNames.id],
              ["account", instantDeliveryNames.account],
              ["code", instantDeliveryNames.code],
              ["manual", "PLAYORA staff delivery"],
            ],
          },
          {
            key: "sort",
            label: "Sort by",
            options: [
              ["diamonds_asc", "Diamonds: low to high"],
              ["diamonds_desc", "Diamonds: high to low"],
              ["price_asc", "Price: low to high"],
              ["price_desc", "Price: high to low"],
            ],
          },
        ]}
      />
      {navigation.state !== "idle" &&
        navigation.location.pathname === `/games/${slug}/shop` && (
          <p role="status">Updating products…</p>
        )}
      {/* Round 7 (CLS): products already read render directly. Inside a
          Suspense boundary React's server renderer outlines a large
          boundary behind its fallback even when it is ready, then swaps it
          in after first paint, pushing the featured row and FAQ down. */}
      {initialShop && !(initialShop instanceof Promise) ? (
        <ShopResults slug={slug} initial={initialShop} />
      ) : initialShop ? (
        <Suspense
          key={`${slug}?${params.toString()}`}
          fallback={<ShopGridSkeleton />}
        >
          <Await
            resolve={initialShop}
            errorElement={<ShopResults slug={slug} />}
          >
            {(initial: ShopSeed | null) => (
              <ShopResults slug={slug} initial={initial} />
            )}
          </Await>
        </Suspense>
      ) : (
        <ShopResults slug={slug} />
      )}
    </>
  );
}

/**
 * Empty cards in the real grid while the first products load, so the grid
 * that replaces them does not push the FAQ and footer down (CLS; DESIGN
 * §15.6 item 31: skeletons where the final layout is known).
 */
function ShopGridSkeleton() {
  return (
    <div
      className="shop-grid service-tiles plate-grid shop-grid-skeleton"
      role="status"
    >
      <span className="ui-visually-hidden">Loading available products…</span>
      {[0, 1, 2, 3].map((index) => (
        <TilePlateSkeleton key={index} />
      ))}
    </div>
  );
}
function ShopResults({
  slug,
  initial,
}: {
  slug: string;
  initial?: ShopSeed | null;
}) {
  const [params] = useSearchParams();
  const resource = useResource(
    `/games/${slug}/shop?${params.toString()}`,
    publicPageSchema,
    initial,
  );
  const [query, region, category, method] = [
    "q",
    "region",
    "category",
    "method",
  ].map((key) => params.get(key));
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.error && <Action onClick={resource.reload}>Retry shop</Action>}
      {resource.loading ? (
        <ShopGridSkeleton />
      ) : (
        resource.data && (
          <>
            {!resource.data.items.length ? (
              <div className="empty-state">
                <h3>
                  {query || region || category || method
                    ? "No matching products"
                    : "No products yet"}
                </h3>
                <p>
                  {query || region || category || method
                    ? "Try a different filter or clear your search."
                    : "There are no products for this game yet. Check back later."}
                </p>
              </div>
            ) : (
              <div className="shop-grid service-tiles plate-grid">
                {resource.data.items.map((p) => (
                  <article
                    key={p.id}
                    className="shop-card immersive-card plate-card"
                  >
                    {/* P-2: a typographic plate; item pictures stay off cards. */}
                    <ShopPlate
                      title={p.definition.title}
                      regions={p.definition.variants
                        .filter((v) => v.enabled)
                        .map((v) => v.region)}
                      unavailable={
                        p.definition.supplier
                          ? !p.supplier_available
                          : !Object.values(p.available).some((v) => v > 0)
                      }
                    />
                    <div className="immersive-copy">
                      <h3 className="immersive-title">
                        <TitleText text={p.definition.title} />
                      </h3>
                      <PublishedPrice product={p} />
                      <div className="shop-card-meta immersive-meta">
                        <span>
                          Delivery: {productDeliveryLabel(p.definition)}
                        </span>
                        {Array.from(
                          new Set(
                            p.definition.variants
                              .filter((v) => v.enabled)
                              .map((v) => v.region),
                          ),
                        )
                          .filter(
                            (region) =>
                              !p.definition.title
                                .split("·")
                                .some(
                                  (part) =>
                                    part.trim().toLowerCase() ===
                                    region.toLowerCase(),
                                ),
                          )
                          .map((region) => (
                            <span key={region}>{region}</span>
                          ))}
                      </div>
                      {(p.definition.supplier
                        ? !p.supplier_available
                        : !Object.values(p.available).some((v) => v > 0)) && (
                        <p className="shop-card-availability">
                          {p.definition.supplier
                            ? "Ordering temporarily unavailable"
                            : "Sold out"}
                        </p>
                      )}
                      <Link
                        className="immersive-link"
                        aria-label={`View details for ${p.definition.title}`}
                        to={`/games/${slug}/shop/${p.id}`}
                        state={{ shopSearch: params.toString() }}
                      >
                        View details{" "}
                        <span className="immersive-arrow" aria-hidden="true">
                          →
                        </span>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {resource.data.next && (
              <Link
                className="button"
                to={{
                  search:
                    "?" +
                    new URLSearchParams({
                      ...Object.fromEntries(params),
                      after: resource.data.next,
                    }).toString(),
                }}
              >
                Next products
              </Link>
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
  if (resource.data && resource.data !== saved) setSaved(resource.data);
  const product = saved?.id === id ? saved : null;
  return (
    <>
      <DetailBreadcrumb slug={slug} game={game}>
        <Link
          to={`/games/${slug}/shop${source.success ? "?" + new URLSearchParams(source.data.shopSearch).toString() : ""}`}
        >
          Shop
        </Link>
      </DetailBreadcrumb>
      {!product && !!resource.error && <h1>Product details unavailable</h1>}
      <ErrorNotice error={resource.error} />
      {resource.error && (
        <Action onClick={resource.reload}>Retry product</Action>
      )}
      {resource.loading && <p role="status">Loading current product…</p>}
      {product?.definition.supplier ? (
        <SupplierPurchase
          key={product.id}
          product={product}
          unavailable={resource.loading || !!resource.error}
        />
      ) : (
        product && (
          <ProductFlow
            key={product.id}
            product={product}
            reload={resource.reload}
            unavailable={resource.loading || !!resource.error}
            loadFailed={!!resource.error}
          />
        )
      )}
    </>
  );
}
function ProductFlow({
  product,
  reload,
  unavailable,
  loadFailed,
}: {
  unavailable: boolean;
  /** The product failed to reload; its error and retry are on the page. */
  loadFailed: boolean;
  product: PublicProduct;
  reload: () => void;
}) {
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
  useEffect(() => {
    if (!busy && error && focusFailure.current) {
      focusFailure.current = false;
      focusValidationTarget(failurePanel.current);
    }
  }, [busy, error]);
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
    // The review dialog takes its own focus when it opens.
    if (previousStep.current !== step && step !== "review")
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
  const refreshSession = session.reload;
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) {
        setRecipient({});
        setRecipientIssues([]);
        setAcceptedReview("");
        setStep("options");
        setIdentity(null);
        setPending(null);
        epoch.current++;
        refreshSession();
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [refreshSession]);
  const stock =
    Object.entries(product.available).find(
      ([name]) => name === variantKey,
    )?.[1] ?? 0;
  const maximum = Math.min(variant?.max_quantity ?? 0, stock);
  const range = variant
    ? `${String(variant.min_quantity)}–${String(maximum)}`
    : "";
  const quantityIssue = !variant
    ? "Choose an available option."
    : stock === 0
      ? "This option is sold out."
      : stock < variant.min_quantity
        ? `Only ${String(stock)} left, below this option’s minimum of ${String(variant.min_quantity)}.`
        : !/^[0-9]+$/.test(quantityInput) ||
            !Number.isSafeInteger(quantity) ||
            quantity < variant.min_quantity ||
            quantity > maximum
          ? `Enter a whole number from ${String(variant.min_quantity)} to ${String(maximum)}.`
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
            `Enter your ${field.label.charAt(0).toLowerCase()}${field.label.slice(1)}.`
          : // The API bounds Unicode code points (Go runes), not UTF-16 units.
            Array.from(value).length > field.max_length
            ? `Shorten ${field.label} to ${String(field.max_length)} characters or fewer.`
            : value.includes("\0")
              ? `Remove the unsupported character from ${field.label}.`
              : "";
      return message ? [{ path: `recipient.${field.key}`, message }] : [];
    });
  }
  function options(nextVariant: string, nextQuantity: string) {
    setVariantKey(nextVariant);
    setQuantityInput(nextQuantity);
    setAcceptedReview("");
    setKey(crypto.randomUUID());
    setParams(
      { variant: nextVariant, quantity: nextQuantity },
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
          message: "Tick the box to accept these terms before you continue.",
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
    const request = pending ?? {
      request_key: key,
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
    setPending(request);
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const order = await post(
        `/games/${product.game_slug}/shop/${product.id}/reserve`,
        request,
        deliverySchema,
      );
      if (generation !== epoch.current) return;
      setRecipient({});
      setPending(null);
      // 03 §3.1, round 8 (F8): the Payment path itself, with the state
      // that moves focus to its heading (checkout.tsx). The leave guard
      // lets exactly this committed path through.
      const payment = paymentPage(order.order_id);
      committed.current = payment.to;
      await navigate(payment.to, { state: payment.state });
    } catch (cause) {
      if (generation !== epoch.current) return;
      if (
        cause instanceof APIError &&
        cause.status >= 400 &&
        cause.status < 500
      ) {
        setPending(null);
        if (cause.status === 409) refreshOffer();
      }
      setError(cause);
      focusFailure.current = true;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const locked =
    busy || !!pending || unavailable || session.loading || !!session.error;
  const sessionProblem = !!session.error && (
    <>
      <ErrorNotice error={session.error} />
      <Action onClick={refreshSession}>Check sign-in again</Action>
    </>
  );
  const recovery = !!error && (
    <section
      aria-label="Reservation recovery"
      className="purchase-review-recovery"
      ref={failurePanel}
      tabIndex={-1}
    >
      {conflict ? (
        <p role="alert">
          We couldn’t confirm your order yet. Check again to see the current
          price and availability before you confirm.
        </p>
      ) : (
        <ErrorNotice error={error} />
      )}
      {!pending && (
        <Action onClick={refreshOffer}>
          {conflict ? "Check again" : "Reload price and availability"}
        </Action>
      )}
      {pending && (
        <div role="alert">
          <p>
            We don’t know yet whether your reservation went through. Your
            selection is locked until we find out, and retrying won’t create a
            second order.
          </p>
          <div className="catalog-actions">
            <Action
              disabled={busy || session.loading || !!session.error || !signedIn}
              onClick={() => void reserve()}
            >
              Retry reservation
            </Action>
            <Link to="/orders">Check my orders</Link>
          </div>
        </div>
      )}
    </section>
  );
  // Completed steps go back with options and recipient kept (§6.5); not
  // while a reservation is sending or its result is uncertain.
  const stepBack =
    busy || pending
      ? undefined
      : {
          choose: {
            onClick: () => {
              setStep("options");
            },
          },
          details: {
            onClick: () => {
              setStep("recipient");
            },
          },
        };
  const policy = product.definition.policy;
  const barQuote = quoted ?? lastQuoted;
  const reviewItem = [product.definition.title, variant?.label]
    .filter(Boolean)
    .join(" · ");
  return (
    <FieldValidation value={validation}>
      <div className="shop-purchase">
        <ShopDetailIntro
          product={product}
          buy={
            // Steps, options, details and the step primary sit in the buy
            // panel (04 §6.2).
            <div className="shop-buy">
              <PurchaseSteps
                current={
                  step === "options"
                    ? "choose"
                    : step === "recipient"
                      ? "details"
                      : "review"
                }
                back={stepBack}
              />
              {step !== "review" && sessionProblem}
              {step !== "review" && recovery}
              {changedTerms && (
                <p role="alert">
                  This product changed while you were ordering. Your entries are
                  kept. Check the options, recipient details and terms, then
                  accept again.
                </p>
              )}
              {blocker.state === "blocked" && (
                <section role="alert" ref={leave} tabIndex={-1}>
                  <h3>Keep this purchase draft?</h3>
                  <p>Leaving clears private recipient details.</p>
                  <div className="catalog-actions">
                    <Action
                      onClick={() => {
                        blocker.reset();
                      }}
                    >
                      Stay with purchase
                    </Action>
                    <Action
                      disabled={busy}
                      onClick={() => {
                        blocker.proceed();
                      }}
                    >
                      Discard draft and leave
                    </Action>
                  </div>
                </section>
              )}
              <fieldset
                id="shop-purchase-form"
                disabled={
                  busy ||
                  !!pending ||
                  unavailable ||
                  session.loading ||
                  !!session.error
                }
              >
                <legend className="ui-visually-hidden">Shop purchase</legend>
                {step === "options" && (
                  <>
                    <h2 ref={stepHeading} tabIndex={-1}>
                      Choose your options
                    </h2>
                    <div className="catalog-label">
                      <label htmlFor="shop-variant">Option</label>
                      <select
                        id="shop-variant"
                        aria-describedby={
                          variant
                            ? "shop-variant-meta"
                            : "shop-quantity-guidance"
                        }
                        value={variant?.key ?? ""}
                        onChange={(e) => {
                          const next = variants.find(
                            (v) => v.key === e.target.value,
                          );
                          options(
                            e.target.value,
                            String(next?.min_quantity ?? 1),
                          );
                        }}
                      >
                        {!variant && (
                          <option value="">Choose an available option</option>
                        )}
                        {variants.map((v) => {
                          const shown = product.prices?.[v.key];
                          return (
                            <option key={v.key} value={v.key}>
                              {shown
                                ? discountOptionLabel(v.label, shown)
                                : `${v.label} · ${v.currency} ${minorDisplay(v.unit_amount_minor)}`}
                            </option>
                          );
                        })}
                      </select>
                      {variant ? (
                        <p className="quiet" id="shop-variant-meta">
                          {variant.region} · {variant.platform} ·{" "}
                          {variant.server}
                        </p>
                      ) : (
                        <p id="shop-quantity-guidance" className="quiet">
                          Choose an available option.
                        </p>
                      )}
                    </div>
                    {/* R-066: a "Packs" stepper only when the quantity can
                        change; the total below follows it. */}
                    {variant && maximum > variant.min_quantity && (
                      <div className="catalog-label">
                        <label htmlFor="shop-quantity">Packs</label>
                        <NumberStepper
                          id="shop-quantity"
                          label="packs"
                          value={quantityInput}
                          min={variant.min_quantity}
                          max={maximum}
                          invalid={!valid}
                          describedBy="shop-quantity-guidance"
                          change={(value) => {
                            options(variantKey, value);
                          }}
                        />
                        <p id="shop-quantity-guidance" className="quiet">
                          {quantityIssue ||
                            `${range} packs · ${String(stock)} in stock`}
                        </p>
                      </div>
                    )}
                    {variant &&
                      maximum <= variant.min_quantity &&
                      quantityIssue && (
                        <p id="shop-quantity-guidance" className="quiet">
                          {quantityIssue}
                        </p>
                      )}
                    {signedIn ? (
                      <Action
                        size="lg"
                        disabled={!valid}
                        onClick={() => {
                          setStep("recipient");
                        }}
                      >
                        Continue
                      </Action>
                    ) : session.loading ? (
                      <Loading compact label="Checking sign-in…" />
                    ) : (
                      <>
                        <p>
                          Sign in to add recipient details. Your options are
                          kept.
                        </p>
                        <Link
                          className="button"
                          to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
                        >
                          Sign in to continue
                        </Link>
                      </>
                    )}
                  </>
                )}
                {step !== "options" && !session.error && !session.loading && (
                  <>
                    <h2 ref={stepHeading} tabIndex={-1}>
                      Where should we deliver?
                    </h2>
                    <p>
                      Enter only the game IDs asked for here. Never enter a
                      password.
                    </p>
                    {product.definition.recipient.map((field) => (
                      <Text
                        key={field.key}
                        name={`recipient.${field.key}`}
                        label={`${field.label}${field.required ? " (required)" : " (optional)"}`}
                        help={`${field.help} Maximum ${String(field.max_length)} characters.`}
                        value={
                          Object.entries(recipient).find(
                            ([name]) => name === field.key,
                          )?.[1] ?? ""
                        }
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
                    <Action
                      onClick={() => {
                        setStep("options");
                      }}
                    >
                      Back to options
                    </Action>
                    <Action
                      size="lg"
                      disabled={!valid}
                      onClick={() => {
                        const issues = checkRecipient();
                        setRecipientIssues(issues);
                        if (!issues.length) setStep("review");
                      }}
                    >
                      Review order
                    </Action>
                  </>
                )}
              </fieldset>
              <aside className="shop-summary" aria-label="Purchase total">
                <ShopTotal
                  quoted={quoted}
                  last={lastQuoted}
                  state={priceState}
                  quantityIssue={quantityIssue}
                  retry={priced.reload}
                />
                <p>Pay from your PLAYORA wallet.</p>
              </aside>
            </div>
          }
        />
        {step !== "review" && !unavailable && (
          // Phones and tablets: price and the step's primary, which goes to
          // the purchase form (§7.5, 04 §6.2).
          <MobileActionBar
            key={step}
            price={
              barQuote ? (
                money(barQuote.price.currency, barQuote.price.amount_minor)
              ) : (
                <PublishedPrice product={product} />
              )
            }
            label="Continue"
            target="shop-purchase-form"
            watch={["#shop-purchase-form > .button"]}
          />
        )}
        {step === "review" && (
          <PurchaseReviewDialog
            item={reviewItem}
            stepper={<PurchaseSteps current="review" back={stepBack} />}
            close={() => {
              setStep("recipient");
            }}
            back={stepBack?.details.onClick}
            busy={busy}
            uncertain={!!pending}
            uncertainCopy={{
              title: "We couldn’t confirm your reservation",
              body: "It may already be saved. Go back to retry safely, or close this and check your orders. Closing doesn’t cancel a saved reservation.",
              stay: "Return to review",
              leave: "Close",
            }}
            suspended={blocker.state === "blocked" || loadFailed}
            buying={
              <ReviewFacts
                facts={[
                  { label: "Quantity", value: quantity },
                  ...(namedByItem(reviewItem, variant?.region)
                    ? []
                    : [{ label: "Region", value: variant?.region }]),
                  { label: "Platform", value: variant?.platform },
                  { label: "Server", value: variant?.server },
                ]}
              />
            }
            details={
              product.definition.recipient.length > 0 ? (
                <ReviewFacts
                  label="Delivery recipient"
                  facts={product.definition.recipient.map((field) => ({
                    label: field.label,
                    value: maskedRecipient(
                      recipientValue(recipient, field.key),
                    ),
                  }))}
                />
              ) : undefined
            }
            detailsAction={
              <Action
                variant="secondary"
                disabled={locked}
                onClick={() => {
                  setStep("recipient");
                }}
              >
                Edit recipient
              </Action>
            }
            steps={[
              `We reserve this product for ${String(policy.reservation_minutes)} minutes and create your order.`,
              "You pay from your PLAYORA wallet on the next page, before the reservation ends. Nothing is charged until you pay. Top up first if your balance is low.",
              "After your payment is verified, our team delivers the product. You can follow it on your order page.",
            ]}
            terms={
              <>
                <ReviewFacts
                  facts={[
                    {
                      label: "Estimated delivery",
                      value: `${String(policy.delivery_min_hours)}–${String(policy.delivery_max_hours)} hours after verified payment`,
                    },
                    {
                      label: "Reservation",
                      value: `${String(policy.reservation_minutes)} minutes before payment. The deadline is on your order.`,
                    },
                  ]}
                />
              </>
            }
            summary={
              quoted?.price.original_minor && quoted.price.discount ? (
                <ReviewSummary
                  currency={quoted.price.currency}
                  lines={[
                    {
                      key: "subtotal",
                      label: "Subtotal",
                      amount_minor: quoted.price.original_minor,
                    },
                    {
                      key: "discount",
                      label: `Discount (−${String(quoted.price.discount.percent_off)}%)`,
                      amount_minor:
                        "-" + quoted.price.discount.amount_off_minor,
                    },
                  ]}
                  total={quoted.price.amount_minor}
                />
              ) : undefined
            }
            consent={
              // The product terms being accepted, never in disclosures (§6.9).
              <ConsentCheckbox
                name="accept_terms"
                label="I confirm the recipient, compatibility, price and delivery terms"
                terms={
                  <>
                    <h3>Delivery terms</h3>
                    <p className="payment-policy">{policy.delivery_terms}</p>
                    <h3>Cancellation</h3>
                    <p className="payment-policy">
                      {policy.cancellation_terms}
                    </p>
                    <h3>Refunds</h3>
                    <p className="payment-policy">{policy.refund_terms}</p>
                    <h3>Fees</h3>
                    <p className="payment-policy">{policy.fees}</p>
                  </>
                }
                termsTitle="Delivery, cancellation, refund and fee terms"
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
            }
            total={
              <div className="shop-review-total">
                <ShopTotal
                  quoted={quoted}
                  last={lastQuoted}
                  state={priceState}
                  quantityIssue={quantityIssue}
                  retry={priced.reload}
                />
              </div>
            }
          >
            {sessionProblem}
            {recovery}
            {!(pending && error) && (
              <Action
                disabled={!valid || !signedIn || !quoted || locked}
                onClick={() => void reserve()}
              >
                {busy ? "Placing order…" : "Continue to payment"}
              </Action>
            )}
          </PurchaseReviewDialog>
        )}
      </div>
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
}: {
  quantityIssue: string;
  quoted: z.infer<typeof quantityPriceSchema> | null;
  last: z.infer<typeof quantityPriceSchema> | null;
  state: string;
  retry: () => void;
}) {
  if (quantityIssue) return <p role="status">{quantityIssue}</p>;
  const shown = quoted ?? last;
  if (!shown)
    return state === "error" ? (
      <p role="status">
        Price unavailable.{" "}
        <button
          type="button"
          className="button secondary compact"
          onClick={retry}
        >
          Try again
        </button>
      </p>
    ) : (
      <p role="status">Updating price…</p>
    );
  // While a new quantity is priced, the last server price stays visible but
  // dimmed so the layout does not jump; reserving waits for the new price.
  return (
    <div className="shop-total" data-updating={quoted ? undefined : "true"}>
      {shown.lines.length === 0 && <span className="quiet">Total</span>}
      <DiscountedPrice price={shown.price} size="summary" />
      {shown.lines.length > 0 && (
        <PriceLines
          currency={shown.price.currency}
          lines={shown.lines}
          totalLabel="Total"
          total={shown.price.amount_minor}
          percent={shown.price.discount?.percent_off}
        />
      )}
      {!quoted &&
        (state === "error" ? (
          <p role="status">
            Price unavailable.{" "}
            <button
              type="button"
              className="button secondary compact"
              onClick={retry}
            >
              Try again
            </button>
          </p>
        ) : (
          <p role="status">Updating price…</p>
        ))}
    </div>
  );
}
