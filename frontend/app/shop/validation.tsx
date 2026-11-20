import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  type Location,
} from "../portal-router";
import {
  fieldIssueMessage,
  focusValidationTarget,
  type FieldIssue,
} from "../ui/form-validation";
export function registerField() {
  return () => {};
}
export function fieldIssues(issues: readonly FieldIssue[]) {
  return issues.map((issue) => ({
    ...issue,
    path: issue.path
      .replace(/\.price$/, ".unit_amount_minor")
      .replace(/\.quantity$/, ".min_quantity")
      .replace(/^policy.delivery$/, "policy.delivery_min_hours"),
  }));
}
function section(
  path: string,
  t: Translator = createTranslator("en", undefined, "shop"),
) {
  if (path.startsWith("supplier"))
    return [
      "variants",
      t("shop:validation.supplierOffer", { defaultValue: "Supplier offer" }),
    ];
  if (path.startsWith("variants"))
    return [
      "variants",
      t("shop:validation.variantsAndPrices", {
        defaultValue: "Variants and prices",
      }),
    ];
  if (path.startsWith("recipient"))
    return [
      "recipient",
      t("shop:validation.deliveryInformation", {
        defaultValue: "Delivery information",
      }),
    ];
  if (path.startsWith("policy"))
    return [
      "terms",
      t("shop:validation.deliveryAndCommercialTerms", {
        defaultValue: "Delivery and commercial terms",
      }),
    ];
  if (path === "reviewed")
    return [
      "publication",
      t("shop:validation.publicationReview", {
        defaultValue: "Publication review",
      }),
    ];
  return [
    "basics",
    t("shop:validation.productDetails", { defaultValue: "Product details" }),
  ];
}
export function ShopIssues({
  issues,
  attempt = 0,
}: {
  issues: readonly FieldIssue[];
  attempt?: number;
}) {
  const { t, locale } = useI18n("shop");
  const location: Location<unknown> = useLocation(),
    summary = useRef<HTMLElement>(null);
  const fingerprint = JSON.stringify([attempt, issues]);
  const navigate = useNavigate();
  const attempted = useRef("");
  useEffect(() => {
    if (attempted.current === fingerprint) return;
    attempted.current = fingerprint;
    const first = fieldIssues(issues)[0];
    if (!first) return;
    const query = new URLSearchParams(location.search);
    query.set("section", section(first.path)[0] ?? "basics");
    query.set("field", first.path);
    void navigate(
      { pathname: location.pathname, search: query.toString() },
      { replace: true, preventScrollReset: true, state: location.state },
    );
    summary.current?.focus({ preventScroll: true });
  }, [
    fingerprint,
    issues,
    location.pathname,
    location.search,
    location.state,
    navigate,
  ]);
  useEffect(() => {
    const query = new URLSearchParams(location.search),
      field = query.get("field"),
      selectedSection = query.get("section") ?? "basics";
    if (
      !field ||
      field.length > 100 ||
      field.split(".").some((part) => !/^[a-z_0-9]+$/.test(part))
    )
      return;
    const frame = requestAnimationFrame(() => {
      const input = document.querySelector<HTMLElement>(`[name="${field}"]`);
      if (
        !input ||
        input.closest("[hidden], [inert]") ||
        input.closest<HTMLElement>("[data-record-section]")?.dataset
          .recordSection !== selectedSection
      )
        return;
      focusValidationTarget(input);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [location.search, fingerprint]);
  if (!issues.length) return null;
  return (
    <section role="alert" tabIndex={-1} ref={summary}>
      <h3>
        {t("validation.checkTheseProductDetails", {
          defaultValue: "Check these product details",
        })}
      </h3>
      <ul>
        {fieldIssues(issues).map((issue, i) => {
          const [id, label] = section(issue.path, t),
            query = new URLSearchParams(location.search);
          query.set("section", id ?? "basics");
          query.set("field", issue.path);
          return (
            <li key={i}>
              <Link
                to={{ pathname: location.pathname, search: query.toString() }}
                state={location.state}
              >
                {label} · {fieldLabel(issue.path, t, locale)}:{" "}
                {fieldIssueMessage(issue.message, t, locale)}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function fieldLabel(
  path: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  const labels = new Map<string, string>([
    [
      "title",
      t("shop:validation.productTitle", { defaultValue: "Product title" }),
    ],
    [
      "description",
      t("shop:validation.description", { defaultValue: "Description" }),
    ],
    ["category", t("shop:validation.category", { defaultValue: "Category" })],
    ["asset", t("shop:validation.artwork", { defaultValue: "Artwork" })],
    [
      "asset_alt",
      t("shop:validation.artworkAlternativeText", {
        defaultValue: "Artwork alternative text",
      }),
    ],
    [
      "asset_source",
      t("shop:validation.artworkPermission", {
        defaultValue: "Artwork permission",
      }),
    ],
    [
      "reviewed",
      t("shop:validation.publicDetailsAndArtworkReview", {
        defaultValue: "Public details and artwork review",
      }),
    ],
    [
      "variants",
      t("shop:validation.offeredVariants", {
        defaultValue: "Offered variants",
      }),
    ],
    [
      "recipient",
      t("shop:validation.deliveryIdentifiers", {
        defaultValue: "Delivery identifiers",
      }),
    ],
    [
      "delivery_min_hours",
      t("shop:validation.minimumDeliveryHours", {
        defaultValue: "Minimum delivery hours",
      }),
    ],
    [
      "delivery_max_hours",
      t("shop:validation.maximumDeliveryHours", {
        defaultValue: "Maximum delivery hours",
      }),
    ],
    [
      "reservation_minutes",
      t("shop:validation.reservationMinutes", {
        defaultValue: "Reservation minutes",
      }),
    ],
    [
      "delivery_terms",
      t("shop:validation.deliveryTerms", { defaultValue: "Delivery terms" }),
    ],
    [
      "cancellation_terms",
      t("shop:validation.cancellationTerms", {
        defaultValue: "Cancellation terms",
      }),
    ],
    [
      "refund_terms",
      t("shop:validation.refundTerms", { defaultValue: "Refund terms" }),
    ],
    ["fees", t("shop:validation.fees", { defaultValue: "Fees" })],
    [
      "review_terms",
      t("shop:validation.customerReviewTerms", {
        defaultValue: "Customer review terms",
      }),
    ],
    [
      "evidence_required",
      t("shop:validation.deliveryEvidence", {
        defaultValue: "Delivery evidence",
      }),
    ],
    ["key", t("shop:validation.stableKey", { defaultValue: "Stable key" })],
    ["label", t("shop:validation.label", { defaultValue: "Label" })],
    [
      "region",
      t("shop:validation.supportedRegion", {
        defaultValue: "Supported region",
      }),
    ],
    [
      "platform",
      t("shop:validation.supportedPlatform", {
        defaultValue: "Supported platform",
      }),
    ],
    [
      "server",
      t("shop:validation.supportedServer", {
        defaultValue: "Supported server",
      }),
    ],
    [
      "currency",
      t("shop:validation.priceCurrency", { defaultValue: "Price currency" }),
    ],
    [
      "unit_amount_minor",
      t("shop:validation.unitPrice", { defaultValue: "Unit price" }),
    ],
    [
      "min_quantity",
      t("shop:validation.quantityLimits", { defaultValue: "Quantity limits" }),
    ],
    [
      "max_length",
      t("shop:validation.maximumCharacters", {
        defaultValue: "Maximum characters",
      }),
    ],
    [
      "help",
      t("shop:validation.customerGuidance", {
        defaultValue: "Customer guidance",
      }),
    ],
  ]);
  const parts = path.split(".");
  const key = parts.at(-1) ?? path;
  const prefix =
    parts[0] === "variants" && parts.length > 1
      ? "Variant "
      : parts[0] === "recipient" && parts.length > 1
        ? "Delivery field "
        : "";
  const position = parts[1] ?? "";
  const named =
    labels.get(key) ??
    t("shop:validation.configuration", { defaultValue: "Configuration" });
  return prefix && /^[0-9]{1,2}$/.test(position)
    ? t(
        parts[0] === "variants"
          ? "validation.variantField"
          : "validation.recipientField",
        {
          defaultValue:
            parts[0] === "variants"
              ? "Variant {{number}} · {{name}}"
              : "Delivery field {{number}} · {{name}}",
          number: createFormatters(locale).formatNumber(Number(position) + 1),
          name: named,
        },
      )
    : named;
}
