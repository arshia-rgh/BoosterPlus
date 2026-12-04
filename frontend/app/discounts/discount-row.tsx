import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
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
import { OfferTag, offLabel, percentLabel } from "../ui/price";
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
  const { t, locale, formatMoney } = useI18n("discounts");
  const rule = data.discount;
  const price = data.price;
  if (!rule)
    return (
      <div className="discount-row" data-state="none">
        <p>
          {t("discountRow.noDiscountOnThisItem", {
            defaultValue: "No discount on this item.",
          })}
        </p>
        <Link
          to={`/admin/discounts/new?${new URLSearchParams({ kind, ref: itemRef }).toString()}`}
          state={returnState}
        >
          {t("discountRow.addADiscount", { defaultValue: "Add a discount" })}
        </Link>
      </div>
    );
  const d = rule.definition;
  const configured = data.configured_percent ?? d.percent;
  const saving =
    price.currency && "discount" in price ? price.discount : undefined;
  const until = d.ends_at
    ? t("discountRow.until", {
        defaultValue: " · until {{date}}",
        date: shortDate(d.ends_at, locale),
      })
    : "";
  const scope = scopeSummary(d, t, locale)[0];
  const clamped =
    !!data.floor_reason && (!saving || saving.percent_off < configured);
  let text: string;
  if (!price.currency)
    text = t("discountRow.customSummary", {
      defaultValue:
        "{{name}} · {{scope}}{{until}}. Custom estimates show {{percent}} off.",
      name: d.name,
      scope,
      until,
      percent: percentLabel(configured, locale),
    });
  else if (clamped && data.floor_reason)
    text = saving
      ? t("discountRow.limitedSummary", {
          defaultValue:
            "{{name}} ({{configured}}) · limited to {{actual}} by {{floor}}.",
          name: d.name,
          configured: percentLabel(configured, locale),
          actual: percentLabel(saving.percent_off, locale),
          floor: floorLabel(data.floor_reason, true, t),
        })
      : t("discountRow.noSavingSummary", {
          defaultValue:
            "{{name}} ({{percent}}) · no saving: limited by {{floor}}.",
          name: d.name,
          percent: percentLabel(configured, locale),
          floor: floorLabel(data.floor_reason, true, t),
        });
  else
    text = t("discountRow.summary", {
      defaultValue: "{{name}} · {{scope}}{{until}}.",
      name: d.name,
      scope,
      until,
    });
  const pays =
    price.currency &&
    saving &&
    "original_minor" in price &&
    price.original_minor
      ? t("discountRow.priceChange", {
          defaultValue: " Customers pay {{current}} instead of {{original}}.",
          current: formatMoney(price.amount_minor, price.currency),
          original: formatMoney(price.original_minor, price.currency),
        })
      : "";
  return (
    <>
      <div className="discount-row" data-state="discounted">
        {saving ? (
          <OfferTag>{offLabel(saving.percent_off, t, locale)}</OfferTag>
        ) : (
          !price.currency && (
            <OfferTag>
              {t("discountRow.onEstimates", {
                defaultValue: "{{offer}} on estimates",
                offer: offLabel(configured, t, locale),
              })}
            </OfferTag>
          )
        )}
        <p>
          {text}
          {pays}
        </p>
        <Link
          to={`/admin/discounts/${encodeURIComponent(rule.id)}`}
          state={returnState}
          aria-label={t("discountRow.manageNamed", {
            defaultValue: "Manage discount {{name}}",
            name: d.name,
          })}
        >
          {t("discountRow.manageDiscount", { defaultValue: "Manage discount" })}
        </Link>
      </div>
      <p className="discount-hint">
        {data.floor_reason === "supplier_cost"
          ? t("discountRow.supplierItemsNeverSellBelowCostTheDiscount", {
              defaultValue:
                "Supplier items never sell below cost; the discount shrinks automatically when the cost rises.",
            })
          : t("discountRow.editingTheBasePriceHereUpdatesTheDiscounted", {
              defaultValue:
                "Editing the base price here updates the discounted price automatically.",
            })}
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
  const { t } = useI18n("discounts");
  return (
    <>
      <div className="discount-row" data-state="checking" aria-hidden="true">
        <span className="discount-row-placeholder" />
      </div>
      <p className="discount-hint" role="status">
        {t("discountRow.checkingDiscounts", {
          defaultValue: "Checking discounts…",
        })}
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
  const { t } = useI18n("discounts");
  const resource = useResource(effectivePath(kind, itemRef), effectiveSchema);
  if (resource.error)
    return resource.error instanceof APIError &&
      resource.error.status === 404 ? (
      <p className="discount-hint">
        {t("discountRow.discountsCanBeAddedAfterThisItem", {
          defaultValue: "Discounts can be added after this item is published.",
        })}
      </p>
    ) : (
      <div className="discount-row" data-state="error" role="alert">
        <p>
          {t("discountRow.discountDetailsDidnTLoad", {
            defaultValue: "Discount details didn't load.",
          })}
        </p>
        <button
          type="button"
          className="discount-link-button"
          onClick={resource.reload}
        >
          {t("discountRow.tryAgain", { defaultValue: "Try again" })}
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
  const { t } = useI18n("discounts");
  const [node, visible] = useVisible<HTMLDivElement>();
  const location = useLocation();
  const returnState = {
    discountReturn: location.pathname + location.search,
    label: localizedText("discounts:discountRow.backTo", {
      defaultValue: "Back to {{label}}",
      label,
    }),
  };
  return (
    <div
      ref={node}
      className="discount-row-slot"
      role="group"
      aria-label={t("discountRow.discount", { defaultValue: "Discount" })}
    >
      {visible && itemRef ? (
        <Loaded kind={kind} itemRef={itemRef} returnState={returnState} />
      ) : itemRef ? (
        <Checking />
      ) : (
        <p className="discount-hint">
          {t("discountRow.discountsCanBeAddedAfterThisItemIs", {
            defaultValue:
              "Discounts can be added after this item is saved and published.",
          })}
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
  const { t, locale } = useI18n("discounts");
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
    <OfferTag>{offLabel(percent, t, locale)}</OfferTag>
  ) : null;
}

/** Info badge on a consignment row while its seller's request waits. */
export function RowRequestBadge({ listingId }: { listingId: string }) {
  const { t } = useI18n("discounts");
  const scope = useContext(BadgeScope);
  return scope?.requests.has(listingId) ? (
    <StatusBadge tone="info">
      {t("discountRow.discountRequest", { defaultValue: "Discount request" })}
    </StatusBadge>
  ) : null;
}

/** Banner on a consignment listing record while a seller request waits. */
export function SellerRequestBanner({ listingId }: { listingId: string }) {
  const { t, locale } = useI18n("discounts");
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
      <StatusBadge tone="info">
        {t("discountRow.discountRequestWaiting", {
          defaultValue: "Discount request waiting",
        })}
      </StatusBadge>
      <p>
        {t("discountRow.sellerRequested", {
          defaultValue: "The seller asked for {{percent}} off.",
          percent: percentLabel(request.percent, locale),
        })}
      </p>
      <Link
        to={`/admin/discounts/requests/${encodeURIComponent(request.id)}`}
        aria-label={t("discountRow.reviewRequest", {
          defaultValue: "Review the {{percent}} discount request",
          percent: percentLabel(request.percent, locale),
        })}
      >
        {t("discountRow.review", { defaultValue: "Review" })}
      </Link>
    </div>
  );
}
