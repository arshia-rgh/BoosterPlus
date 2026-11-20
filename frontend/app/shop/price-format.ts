import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import type { PriceReview } from "./model";

// Automatic supplier price check formatting. Amounts are never rounded: supplier
// totals keep every supplied decimal and our prices are exact cents.
function exactDecimal(value: string): boolean {
  const [whole = "", fraction, extra] = value.split(".");
  return (
    extra === undefined &&
    /^[0-9]{1,12}$/.test(whole) &&
    (whole === "0" || !whole.startsWith("0")) &&
    (fraction === undefined || /^[0-9]{1,18}$/.test(fraction))
  );
}

export function usdCents(
  minor: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  if (!/^[0-9]{1,12}$/.test(minor))
    return t("shop:priceFormat.notAvailable", {
      defaultValue: "Not available",
    });
  return createFormatters(locale).formatMoney(minor, "USD");
}

export function usdDecimal(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  if (!exactDecimal(value))
    return t("shop:priceFormat.notAvailable", {
      defaultValue: "Not available",
    });
  const [whole, fraction = ""] = value.split(".");
  if (locale === "en") return `USD ${whole ?? "0"}.${fraction.padEnd(2, "0")}`;
  const digits = localizedFraction(fraction.padEnd(2, "0"), locale);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(BigInt(whole ?? "0"))
    .map((part) => (part.type === "fraction" ? digits : part.value))
    .join("");
}

function localizedFraction(fraction: string, locale: Locale) {
  const digits = new Intl.NumberFormat(locale, { useGrouping: false });
  return fraction.replace(/\d/g, (digit) => digits.format(BigInt(digit)));
}

/** Presentation only: retain every supplied decimal, without binary rounding. */
export function formatQuantity(value: string, locale: Locale = "en") {
  if (locale === "en" || !exactDecimal(value)) return value;
  const [whole = "0", fraction] = value.split(".");
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(BigInt(whole));
  if (fraction === undefined) return formatted;
  const decimal =
    new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((part) => part.type === "decimal")?.value ?? ".";
  return formatted + decimal + localizedFraction(fraction, locale);
}

// Exact comparison: our cents against the supplier's exact decimal total.
export function belowCost(sellingMinor: string, supplierTotal: string) {
  if (!/^[0-9]{1,12}$/.test(sellingMinor) || !exactDecimal(supplierTotal))
    return false;
  const [whole = "0", fraction = ""] = supplierTotal.split(".");
  const digits = Math.max(fraction.length, 2);
  const supplier =
    BigInt(whole) * 10n ** BigInt(digits) +
    BigInt(fraction.padEnd(digits, "0"));
  const ours = BigInt(sellingMinor) * 10n ** BigInt(digits - 2);
  return ours < supplier;
}

export function intervalLabel(
  minutes: number,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  const { formatNumber } = createFormatters(locale);
  const hourText = t("shop:priceFormat.hours", {
    count: hours,
    amount: formatNumber(hours),
    defaultValue_one: "{{amount}} hour",
    defaultValue: "{{amount}} hours",
  });
  const minuteText = t("shop:priceFormat.minutes", {
    count: rest,
    amount: formatNumber(rest),
    defaultValue_one: "{{amount}} minute",
    defaultValue: "{{amount}} minutes",
  });
  if (hours === 0) return minuteText;
  if (rest === 0) return hourText;
  // "90 minutes" reads more naturally than "1 hour 30 minutes".
  if (minutes < 120)
    return t("shop:priceFormat.minutes", {
      count: minutes,
      amount: formatNumber(minutes),
      defaultValue_one: "{{amount}} minute",
      defaultValue: "{{amount}} minutes",
    });
  return t("shop:priceFormat.hoursAndMinutes", {
    defaultValue: "{{hours}} {{minutes}}",
    hours: hourText,
    minutes: minuteText,
  });
}

export function shortTime(
  iso: string,
  now = new Date(),
  locale: Locale = "en",
): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  if (value.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return new Intl.DateTimeFormat(
    locale === "en" ? "en-GB" : locale,
    options,
  ).format(value);
}

export function shortDate(
  iso: string,
  now = new Date(),
  locale: Locale = "en",
): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
  };
  if (value.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return new Intl.DateTimeFormat(
    locale === "en" ? "en-GB" : locale,
    options,
  ).format(value);
}

export function clockTime(iso: string, locale: Locale = "en"): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(value);
}

type Tone = "warning" | "danger" | "neutral";
export function priceBadge(
  status: PriceReview["status"],
  t: Translator = createTranslator("en", undefined, "shop"),
): { label: string; tone: Tone } | null {
  switch (status) {
    case "override_changed":
      return {
        label: t("shop:priceFormat.supplierPriceChanged", {
          defaultValue: "Supplier price changed",
        }),
        tone: "warning",
      };
    case "requirements_changed":
      return {
        label: t("shop:priceFormat.requirementsChanged", {
          defaultValue: "Requirements changed",
        }),
        tone: "danger",
      };
    case "needs_refresh":
      return {
        label: t("shop:priceFormat.needsRefresh", {
          defaultValue: "Needs refresh",
        }),
        tone: "warning",
      };
    case "unreleased":
      return {
        label: t("shop:priceFormat.availabilityCheckPending", {
          defaultValue: "Availability check pending",
        }),
        tone: "neutral",
      };
    case "unavailable":
      return {
        label: t("shop:priceFormat.supplierOfferUnavailable", {
          defaultValue: "Supplier offer unavailable",
        }),
        tone: "warning",
      };
    case "check_failed":
      return {
        label: t("shop:priceFormat.couldnTCheckTheSupplier", {
          defaultValue: "Couldn’t check the supplier",
        }),
        tone: "neutral",
      };
    default:
      return null;
  }
}

export function alertBody(
  review: PriceReview,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  const auto = review.automation;
  if (auto) {
    if (review.state === "archived")
      return t("shop:priceFormat.archivedAutomaticSupplierUpdatesAreStopped", {
        defaultValue: "Archived. Automatic supplier updates are stopped.",
      });
    if (auto.hold === "requirements_changed")
      return t(
        "shop:priceFormat.aDeliveryRequirementOrPurchaseConditionCould",
        {
          defaultValue:
            "A delivery requirement or purchase condition could not be updated automatically. Review this exception; other eligible linked sources can remain available.",
        },
      );
    if (auto.hold === "needs_refresh")
      return review.state === "draft"
        ? t("shop:priceFormat.automaticPublicationNeedsAttention", {
            defaultValue: "Automatic publication needs attention. {{issue}}",
            issue: publicationIssue(auto.issue, t),
          })
        : t("shop:priceFormat.newPurchasesAreBlockedUntilYouReview", {
            defaultValue:
              "New purchases are blocked until you review and publish the refreshed draft.",
          });
    if (review.state === "paused")
      return t("shop:priceFormat.pausedByStaffSupplierChecksWillNot", {
        defaultValue: "Paused by staff. Supplier checks will not resume sales.",
      });
    if (auto.issue === "check_failed")
      return t("shop:priceFormat.couldnTCheckTheSupplierTheLastConfirmed", {
        defaultValue:
          "Couldn’t check the supplier. The last confirmed price is kept; another check is scheduled.",
      });
    if (auto.hold === "unavailable" && review.state === "draft")
      return auto.recoveries
        ? t("shop:priceFormat.availabilityReturnedPendingPublication", {
            defaultValue:
              "Availability returned. Waiting for a second successful check before publication.",
          })
        : t(
            "shop:priceFormat.currentlyUnavailableThisApprovedDraftStaysPrivate",
            {
              defaultValue:
                "Currently unavailable. This approved draft stays private until availability and product checks pass.",
            },
          );
    if (auto.hold === "unavailable")
      return auto.recoveries
        ? t("shop:priceFormat.availabilityReturnedPendingPurchases", {
            defaultValue:
              "Availability returned. Waiting for a second successful check before new purchases resume.",
          })
        : t(
            "shop:priceFormat.temporarilyHeldNewPurchasesResumeAutomaticallyAfter",
            {
              defaultValue:
                "Temporarily held. New purchases resume automatically after availability is confirmed.",
            },
          );
    if (auto.publish_when_ready)
      return t(
        "shop:priceFormat.approvedForAutomaticPublicationAfterChecksPass",
        {
          defaultValue: "Approved for automatic publication after checks pass.",
        },
      );
    if (auto.hold === "unreleased" || auto.hold === "availability_pending")
      return t("shop:priceFormat.availabilityCheckPendingPurchasesStayOnHold", {
        defaultValue:
          "Availability check pending. Purchases stay on hold until the current product checks pass.",
      });
  }
  switch (review.status) {
    case "override_changed":
      return t("shop:priceFormat.yourFixedPriceWasNotChanged", {
        defaultValue: "Your fixed price was not changed.",
      });
    case "requirements_changed":
      return t(
        "shop:priceFormat.aSupplierRequirementNeedsReviewRoutineSupported",
        {
          defaultValue:
            "A supplier requirement needs review. Routine supported field changes update automatically; this exception is excluded until resolved. Other eligible linked sources can remain available.",
        },
      );
    case "needs_refresh":
      return t("shop:priceFormat.theNewSupplierPriceCouldnTBeApplied", {
        defaultValue:
          "The new supplier price couldn't be applied because this product no longer meets current publication rules. Refresh it from the supplier catalog and publish it again.",
      });
    case "unreleased":
      return t(
        "shop:priceFormat.availabilityCheckPendingTheNextSupplierCheck",
        {
          defaultValue:
            "Availability check pending. The next supplier check will verify this product.",
        },
      );
    case "unavailable":
      return t("shop:priceFormat.offerNotListed", {
        count: review.failures,
        amount: createFormatters(locale).formatNumber(review.failures),
        defaultValue_one:
          "The supplier didn't list this offer in the last {{amount}} check. Your price was not changed.",
        defaultValue:
          "The supplier didn't list this offer in the last {{amount}} checks. Your price was not changed.",
      });
    case "check_failed":
      return t("shop:priceFormat.offerUnreadable", {
        count: review.failures,
        amount: createFormatters(locale).formatNumber(review.failures),
        defaultValue_one:
          "The last {{amount}} check couldn't read this offer. Your price was not changed.",
        defaultValue:
          "The last {{amount}} checks couldn't read this offer. Your price was not changed.",
      });
    default:
      return "";
  }
}

const severity: PriceReview["status"][] = [
  "requirements_changed",
  "needs_refresh",
  "override_changed",
  "unavailable",
  "check_failed",
];
export function bySeverity(items: PriceReview[]): PriceReview[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        severity.indexOf(a.item.status) - severity.indexOf(b.item.status) ||
        a.index - b.index,
    )
    .map(({ item }) => item);
}

export function showAmounts(review: PriceReview): boolean {
  return (
    review.status === "override_changed" ||
    (review.status === "needs_refresh" &&
      !!review.baseline_total &&
      !!review.supplier_total &&
      review.baseline_total !== review.supplier_total)
  );
}

export function costLabel(
  quantity: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
): string {
  return quantity === "1" || quantity === ""
    ? t("shop:priceFormat.supplierCost", { defaultValue: "Supplier cost" })
    : t("shop:priceFormat.supplierCostForQuantity", {
        defaultValue: "Supplier cost for {{quantity}} units",
        quantity: formatQuantity(quantity, locale),
      });
}

export function supplierLink(review: PriceReview): string {
  return review.supplier_product_id
    ? `/admin/shop/suppliers?${new URLSearchParams({ q: review.supplier_product_id }).toString()}`
    : "/admin/shop/suppliers";
}

function publicationIssue(
  issue: string,
  t: Translator = createTranslator("en", undefined, "shop"),
): string {
  if (issue === "draft_changed")
    return t("shop:priceFormat.thisDraftChangedAfterApprovalReviewThe", {
      defaultValue:
        "This draft changed after approval. Review the saved draft again.",
    });
  if (issue === "draft_review_required")
    return t("shop:priceFormat.reviewAndApproveThisSavedDraftBefore", {
      defaultValue:
        "Review and approve this saved draft before it can publish.",
    });
  return t("shop:priceFormat.currentArtworkGameDeliveryOrPublicationRules", {
    defaultValue:
      "Current artwork, game, delivery or publication rules need review. Open the product to resolve them.",
  });
}
export function automaticAction(
  action: string,
  t: Translator = createTranslator("en", undefined, "shop"),
): string {
  switch (action) {
    case "published_automatically":
      return t("shop:priceFormat.publishedAutomaticallyAfterChecksPassed", {
        defaultValue: "Published automatically after checks passed",
      });
    case "purchases_held":
      return t("shop:priceFormat.newPurchasesHeld", {
        defaultValue: "New purchases held",
      });
    case "purchases_resumed":
      return t("shop:priceFormat.automaticSupplierHoldCleared", {
        defaultValue: "Automatic supplier hold cleared",
      });
    default:
      return t("shop:priceFormat.priceUpdatedAutomatically", {
        defaultValue: "Price updated automatically",
      });
  }
}
/** Display supplier bounds without normalizing their canonical decimal strings. */
export function quantityHint(
  minimum: string,
  maximum: string,
  step: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  locale: Locale = "en",
) {
  const values = {
    minimum: formatQuantity(minimum, locale),
    maximum: formatQuantity(maximum, locale),
    step: formatQuantity(step, locale),
  };
  if (maximum === "0")
    return step === "0"
      ? t("shop:priceFormat.quantityOpen", {
          defaultValue: "{{minimum}} or more",
          ...values,
        })
      : t("shop:priceFormat.quantityOpenSteps", {
          defaultValue: "{{minimum}} or more, in steps of {{step}}",
          ...values,
        });
  return step === "0"
    ? t("shop:priceFormat.quantityRange", {
        defaultValue: "{{minimum}}–{{maximum}}",
        ...values,
      })
    : t("shop:priceFormat.quantityRangeSteps", {
        defaultValue: "{{minimum}}–{{maximum}}, in steps of {{step}}",
        ...values,
      });
}
