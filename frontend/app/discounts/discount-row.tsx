import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { APIError, get } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation } from "../portal-router";
import { OfferTag, money, offLabel, percentLabel } from "../ui/price";
import { StatusBadge } from "../ui/primitives";
import {
  discountListSchema,
  effectivePath,
  floorLabel,
  effectiveSchema,
  scopeSummary,
  sellerQueueSchema,
  shortDate,
  type Effective,
  type TargetKind,
} from "./admin-model";
import "./discounts.css";

/** Defers a request until the element is on screen (closed disclosures stay idle). */
function useVisible<T extends Element>() {
  const node = useRef<T>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  useEffect(() => {
    if (visible || !node.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
    });
    observer.observe(node.current);
    return () => {
      observer.disconnect();
    };
  }, [visible]);
  return [node, visible] as const;
}

function Strip({
  data,
  kind,
  itemRef,
  returnState,
}: {
  data: Effective;
  kind: TargetKind;
  itemRef: string;
  returnState: object;
}) {
  const rule = data.discount;
  const price = data.price;
  if (!rule)
    return (
      <div className="discount-row" data-state="none">
        <p>No discount on this item.</p>
        <Link
          to={`/admin/discounts/new?${new URLSearchParams({ kind, ref: itemRef }).toString()}`}
          state={returnState}
        >
          Add a discount
        </Link>
      </div>
    );
  const d = rule.definition;
  const configured = data.configured_percent ?? d.percent;
  const saving =
    price.currency && "discount" in price ? price.discount : undefined;
  const until = d.ends_at ? ` · until ${shortDate(d.ends_at)}` : "";
  const scope = scopeSummary(d)[0];
  const clamped =
    !!data.floor_reason && (!saving || saving.percent_off < configured);
  let text: string;
  if (!price.currency)
    text = `${d.name} · ${scope}${until}. Custom estimates show ${String(configured)}% off.`;
  else if (clamped && data.floor_reason)
    text = saving
      ? `${d.name} (${String(configured)}%) · limited to ${percentLabel(saving.percent_off)} by ${floorLabel(data.floor_reason, true)}.`
      : `${d.name} (${String(configured)}%) · no saving: limited by ${floorLabel(data.floor_reason, true)}.`;
  else text = `${d.name} · ${scope}${until}.`;
  const pays =
    price.currency &&
    saving &&
    "original_minor" in price &&
    price.original_minor
      ? ` Customers pay ${money(price.currency, price.amount_minor)} instead of ${money(price.currency, price.original_minor)}.`
      : "";
  return (
    <>
      <div className="discount-row" data-state="discounted">
        {saving ? (
          <OfferTag>{offLabel(saving.percent_off)}</OfferTag>
        ) : (
          !price.currency && (
            <OfferTag>{offLabel(configured)} on estimates</OfferTag>
          )
        )}
        <p>
          {text}
          {pays}
        </p>
        <Link
          to={`/admin/discounts/${encodeURIComponent(rule.id)}`}
          state={returnState}
          aria-label={`Manage discount ${d.name}`}
        >
          Manage discount
        </Link>
      </div>
      <p className="discount-hint">
        {data.floor_reason === "supplier_cost"
          ? "Supplier items never sell below cost; the discount shrinks automatically when the cost rises."
          : "Editing the base price here updates the discounted price automatically."}
      </p>
    </>
  );
}

/**
 * Round 13 (M2): "Checking discounts…" takes the loaded strip's shape (a row
 * as tall as one with its link, then the hint line), so the strip arriving
 * never pushes the editor's fields down (CLS 0.0115 at 768 on a listing).
 */
function Checking() {
  return (
    <>
      <div className="discount-row" data-state="checking" aria-hidden="true">
        <span className="discount-row-placeholder" />
      </div>
      <p className="discount-hint" role="status">
        Checking discounts…
      </p>
    </>
  );
}

function Loaded({
  kind,
  itemRef,
  returnState,
}: {
  kind: TargetKind;
  itemRef: string;
  returnState: object;
}) {
  const resource = useResource(effectivePath(kind, itemRef), effectiveSchema);
  if (resource.error)
    return resource.error instanceof APIError &&
      resource.error.status === 404 ? (
      <p className="discount-hint">
        Discounts can be added after this item is published.
      </p>
    ) : (
      <div className="discount-row" data-state="error" role="alert">
        <p>Discount details didn&apos;t load.</p>
        <button
          type="button"
          className="discount-link-button"
          onClick={resource.reload}
        >
          Try again
        </button>
      </div>
    );
  if (!resource.data) return <Checking />;
  return (
    <Strip
      data={resource.data}
      kind={kind}
      itemRef={itemRef}
      returnState={returnState}
    />
  );
}

/**
 * The discount line inside staff product editors. Discounts never create
 * catalog drafts or publications; this links to the discount manager.
 */
export function DiscountRow({
  kind,
  itemRef,
  label = "this item",
}: {
  kind: TargetKind;
  itemRef: string;
  label?: string;
}) {
  const [node, visible] = useVisible<HTMLDivElement>();
  const location = useLocation();
  const returnState = {
    discountReturn: location.pathname + location.search,
    label: `Back to ${label}`,
  };
  return (
    <div
      ref={node}
      className="discount-row-slot"
      role="group"
      aria-label="Discount"
    >
      {visible && itemRef ? (
        <Loaded kind={kind} itemRef={itemRef} returnState={returnState} />
      ) : itemRef ? (
        <Checking />
      ) : (
        <p className="discount-hint">
          Discounts can be added after this item is saved and published.
        </p>
      )}
    </div>
  );
}

// ---- List badges -----------------------------------------------------------

type Scope = { live: boolean; requests: ReadonlyMap<string, string> };
const BadgeScope = createContext<Scope | null>(null);

/**
 * Shared list context: one rules read decides whether rows need per-item
 * checks, and one pending-request read marks consignment rows.
 */
export function DiscountBadges({
  category,
  requests = false,
  children,
}: {
  category: "boost" | "shop" | "accounts";
  requests?: boolean;
  children: ReactNode;
}) {
  const [scope, setScope] = useState<Scope>({
    live: false,
    requests: new Map(),
  });
  useEffect(() => {
    let active = true;
    get(`/admin/discounts?tab=active&category=${category}`, discountListSchema)
      .then((list) => {
        if (active)
          setScope((old) => ({ ...old, live: list.items.length > 0 }));
      })
      .catch(() => undefined);
    if (requests)
      get("/admin/seller-discounts?state=pending", sellerQueueSchema)
        .then((queue) => {
          if (active)
            setScope((old) => ({
              ...old,
              requests: new Map(
                queue.items.map((item) => [item.listing_id, item.id]),
              ),
            }));
        })
        .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [category, requests]);
  return <BadgeScope value={scope}>{children}</BadgeScope>;
}

// Bounded concurrency keeps a long list from flooding the API.
let running = 0;
const queue: (() => void)[] = [];
function schedule<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      running++;
      task()
        .then(resolve, reject)
        .finally(() => {
          running--;
          queue.shift()?.();
        });
    };
    if (running < 3) start();
    else queue.push(start);
  });
}

/** "−15%" on a list row when a live discount lowers its price. */
export function RowDiscountBadge({
  kind,
  itemRef,
  enabled = true,
}: {
  kind: TargetKind;
  itemRef: string;
  enabled?: boolean;
}) {
  const scope = useContext(BadgeScope);
  const [percent, setPercent] = useState<number | null>(null);
  const live = !!scope?.live && enabled;
  useEffect(() => {
    if (!live) return;
    let active = true;
    schedule(() => get(effectivePath(kind, itemRef), effectiveSchema))
      .then((data) => {
        const off =
          data.price.currency && "discount" in data.price
            ? (data.price.discount?.percent_off ?? null)
            : null;
        if (active) setPercent(off);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [live, kind, itemRef]);
  return live && percent !== null ? (
    <OfferTag>{offLabel(percent)}</OfferTag>
  ) : null;
}

/** Info badge on a consignment row while its seller's request waits. */
export function RowRequestBadge({ listingId }: { listingId: string }) {
  const scope = useContext(BadgeScope);
  return scope?.requests.has(listingId) ? (
    <StatusBadge tone="info">Discount request</StatusBadge>
  ) : null;
}

/** Banner on a consignment listing record while a seller request waits. */
export function SellerRequestBanner({ listingId }: { listingId: string }) {
  const resource = useResource(
    "/admin/seller-discounts?state=pending",
    sellerQueueSchema,
  );
  const request = resource.data?.items.find(
    (item) => item.listing_id === listingId,
  );
  if (!request) return null;
  return (
    <div className="discount-row" data-state="request">
      <StatusBadge tone="info">Discount request waiting</StatusBadge>
      <p>The seller asked for {request.percent}% off.</p>
      <Link
        to={`/admin/discounts/requests/${encodeURIComponent(request.id)}`}
        aria-label={`Review the ${String(request.percent)}% discount request`}
      >
        Review
      </Link>
    </div>
  );
}
