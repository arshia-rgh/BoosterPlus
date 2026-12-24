import type { Translator } from "../i18n/runtime";
import type { LocalizedMessage, ValidationCopy } from "../i18n/message";
const copy = (
  t: ValidationCopy | undefined,
  key: LocalizedMessage["key"],
  value: string,
) => (t ? t(key, { defaultValue: value }) : value);
import {
  buyerCommission,
  sellerCommission,
  validConversionRate,
} from "./commissions";
import type { FieldIssue } from "../ui/form-validation";
import type { Product, SellerTerms } from "./model";
const text = (value: string, min: number, max: number) =>
  Array.from(value.trim()).length >= min &&
  Array.from(value).length <= max &&
  !value.includes("\0");
const whole = (value: number, min: number, max: number) =>
  Number.isSafeInteger(value) && value >= min && value <= max;
export function sellerIssues(
  terms: SellerTerms,
  expires: string,
  now = Date.now(),
  t?: ValidationCopy,
): FieldIssue[] {
  // In the form's order: the first one takes the focus.
  const issues: FieldIssue[] = [];
  const add = (field: string, message: FieldIssue["message"]) => {
    issues.push({ path: `terms.${field}`, message });
  };
  if (!/^[a-z0-9]{1,32}$/.test(terms.currency))
    add(
      "currency",
      copy(
        t,
        "resale:validation.chooseAnAvailablePayoutAssetAndNetwork",
        "Choose an available payout asset and network from the list.",
      ),
    );
  if (!text(terms.network, 1, 64))
    add(
      "currency",
      copy(
        t,
        "resale:validation.chooseAnAvailablePayoutAssetAndNetwork",
        "Choose an available payout asset and network from the list.",
      ),
    );
  const quote = terms.commission;
  if (!quote || !/^[1-9][0-9]{0,11}$/.test(quote.base_minor))
    add(
      "commission.base_minor",
      copy(
        t,
        "resale:validation.enterAPositiveUSDBasePriceWith",
        "Enter a positive USD base price with at most two decimal places.",
      ),
    );
  // Without a price there is no quote yet: the price is the one thing to fix.
  if (quote && (!validConversionRate(quote.rate) || Number(quote.rate) <= 0))
    add(
      "commission.rate",
      copy(
        t,
        "resale:validation.enterAPositiveQuotedNumberOfCrypto",
        "Enter a positive quoted number of crypto units per USD.",
      ),
    );
  if (
    quote &&
    (!text(quote.rate_source, 3, 200) ||
      quote.rate_source.trim() !== quote.rate_source)
  )
    add(
      "commission.rate_source",
      copy(
        t,
        "resale:validation.enterTheActualConversionSource3200Characters",
        "Enter the actual conversion source, 3–200 characters.",
      ),
    );
  const quotedAt = Date.parse(quote?.quoted_at ?? "");
  if (
    quote &&
    (!Number.isFinite(quotedAt) ||
      quotedAt > now + 60000 ||
      (terms.network !== "wallet" && quotedAt < now - 86400000))
  )
    add(
      "commission.quoted_at",
      copy(
        t,
        "resale:validation.useAConversionQuoteFromThePast",
        "Use a conversion quote from the past 24 hours.",
      ),
    );
  if (quote) {
    const expected = sellerCommission(
      quote.base_minor,
      quote.rate,
      quote.rate_source,
      quote.quoted_at,
    );
    if (
      /^[1-9][0-9]{0,11}$/.test(quote.base_minor) &&
      terms.model === "consignment" &&
      !buyerCommission(quote.base_minor)
    )
      add(
        "commission.base_minor",
        copy(
          t,
          "resale:validation.useALowerBasePriceWithinThe",
          "Use a lower base price within the supported buyer-total limit.",
        ),
      );
    if (
      expected &&
      (expected.net_amount !== terms.amount ||
        expected.fee_minor !== quote.fee_minor ||
        expected.net_minor !== quote.net_minor ||
        expected.net_amount !== quote.net_amount)
    )
      add(
        "commission.base_minor",
        copy(
          t,
          "resale:validation.recalculateThePriceAndConversionQuoteBefore",
          "Recalculate the price and conversion quote before proposing this agreement.",
        ),
      );
  }
  if (!whole(terms.payout_delay_hours, 0, 8759))
    add(
      "payout_delay_hours",
      copy(
        t,
        "resale:validation.enterAWholeNumberFrom0To",
        "Enter a whole number from 0 to 8,759 hours.",
      ),
    );
  if (
    !whole(terms.payout_deadline_hours, 1, 8760) ||
    terms.payout_deadline_hours <= terms.payout_delay_hours
  )
    add(
      "payout_deadline_hours",
      copy(
        t,
        "resale:validation.enter18760HoursLaterThanThePayout",
        "Enter 1–8,760 hours, later than the payout delay.",
      ),
    );
  if (terms.payout_delay_hours !== 0)
    add(
      "payout_delay_hours",
      copy(
        t,
        "resale:validation.theApprovedTermsHaveNoExtraDelay",
        "The approved terms have no extra delay after eligibility.",
      ),
    );
  if (terms.payout_deadline_hours !== 48)
    add(
      "payout_deadline_hours",
      copy(
        t,
        "resale:validation.useTheApproved48HourInitiationTarget",
        "Use the approved 48-hour initiation target.",
      ),
    );
  const expiry = Date.parse(expires);
  if (
    !Number.isFinite(expiry) ||
    expiry <= now ||
    expiry > now + 7 * 24 * 60 * 60 * 1000
  )
    issues.push({
      path: "expires_at",
      message: copy(
        t,
        "resale:validation.chooseAFutureExpiryWithinSevenDays",
        "Choose a future expiry within seven days.",
      ),
    });
  for (const [field, value] of [
    ["proceeds_basis", terms.proceeds_basis],
    ["fees", terms.fees],
    ["transfer_requirements", terms.transfer_requirements],
    ["dispute_terms", terms.dispute_terms],
    ["withdrawal_terms", terms.withdrawal_terms],
  ] as const)
    if (!text(value, 20, 2000))
      add(
        field,
        copy(
          t,
          "resale:validation.enter202000CharactersDescribingThisTerm",
          "Enter 20–2,000 characters describing this term.",
        ),
      );
  return issues;
}
export function lowerSkinTotal(named: number, t?: Translator): string;
export function lowerSkinTotal(
  named: number,
  t?: ValidationCopy,
): FieldIssue["message"];
export function lowerSkinTotal(named: number, t?: ValidationCopy) {
  return t
    ? t("resale:validation.lowerSkinTotal", {
        defaultValue:
          "Total can’t be lower than the {{count, number}} skins named below.",
        count: named,
      })
    : `Total can’t be lower than the ${String(named)} skins named below.`;
}
export function productIssues(
  product: Product,
  publish = false,
  t?: ValidationCopy,
): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const add = (path: string, message: FieldIssue["message"]) => {
    issues.push({ path: `product.${path}`, message });
  };
  if (product.hero_count !== undefined && !whole(product.hero_count, 0, 10000))
    add(
      "hero_count",
      copy(
        t,
        "resale:validation.enterAWholeHeroCountFrom0",
        "Enter a whole hero count from 0 to 10,000.",
      ),
    );
  if (product.skin_count !== undefined && !whole(product.skin_count, 0, 10000))
    add(
      "skin_count",
      copy(
        t,
        "resale:validation.enterAWholeSkinTotalFrom0",
        "Enter a whole skin total from 0 to 10,000.",
      ),
    );
  if (product.selling_point && !text(product.selling_point, 1, 180))
    add(
      "selling_point",
      copy(
        t,
        "resale:validation.useAShortSellingPointOf1180",
        "Use a short selling point of 1–180 characters.",
      ),
    );
  if (product.skin_collection) {
    const groups = product.skin_collection.groups,
      categories = new Set<string>();
    if (groups.length > 60)
      add(
        "skin_collection",
        copy(
          t,
          "resale:validation.useUpTo60SkinGroups",
          "Use up to 60 skin groups.",
        ),
      );
    let total = 0;
    groups.forEach((group, i) => {
      const p = `skin_collection.groups.${String(i)}`;
      if (!text(group.category, 1, 120) || categories.has(group.category))
        add(
          `${p}.category`,
          copy(
            t,
            "resale:validation.useAUniqueCategoryOf1120Characters",
            "Use a unique category of 1–120 characters.",
          ),
        );
      categories.add(group.category);
      if (!/^[1-9]\d{0,2}$/.test(group.count) || Number(group.count) > 500)
        add(
          `${p}.count`,
          copy(
            t,
            "resale:validation.enterAWholeQuantityFrom1To",
            "Enter a whole quantity from 1 to 500.",
          ),
        );
      else if (Number(group.count) !== group.names.length)
        add(
          `${p}.count`,
          t
            ? t("resale:validation.quantityIsButThisGroupHas", {
                defaultValue:
                  "Quantity is {{count}}, but this group has {{value}} named entries. Enter one name per skin.",
                count: group.count,
                value: group.names.length,
              })
            : `Quantity is ${group.count}, but this group has ${String(group.names.length)} named entries. Enter one name per skin.`,
        );
      if (!group.names.length || group.names.length > 500)
        add(
          `${p}.names`,
          copy(
            t,
            "resale:validation.enter1500NamesInThisGroupOne",
            "Enter 1–500 names in this group, one per line.",
          ),
        );
      const seen = new Set<string>();
      for (const [index, name] of group.names.entries()) {
        if (!text(name, 1, 120) || name !== name.trim()) {
          add(
            `${p}.names`,
            t
              ? t("resale:validation.checkEntryEachNameMustBe", {
                  defaultValue:
                    "Check entry {{value}}. Each name must be 1–120 characters.",
                  value: index + 1,
                })
              : `Check entry ${String(index + 1)}. Each name must be 1–120 characters.`,
          );
          break;
        }
        if (seen.has(name)) {
          add(
            `${p}.names`,
            t
              ? t("resale:validation.entryRepeatsUseDistinctSkinNames", {
                  defaultValue:
                    "Entry {{value}} repeats “{{name}}”. Use distinct skin names when several skins belong to one hero.",
                  value: index + 1,
                  name: name,
                })
              : `Entry ${String(index + 1)} repeats “${name}”. Use distinct skin names when several skins belong to one hero.`,
          );
          break;
        }
        seen.add(name);
      }
      total += group.names.length;
    });
    if (total > 1000)
      add(
        "skin_collection",
        copy(
          t,
          "resale:validation.keepTheCollectionWithin1000NamedItems",
          "Keep the collection within 1,000 named items.",
        ),
      );
    if (
      product.skin_count !== undefined &&
      whole(product.skin_count, 0, 10000) &&
      product.skin_count < total
    )
      add("skin_count", lowerSkinTotal(total, t));
  }
  for (const [field, value, min, max] of [
    ["title", product.title, 1, 120],
    ["description", product.description, 20, 4000],
    ["region", product.region, 1, 80],
    ["rank", product.rank, 1, 80],
    ["sale_terms", product.sale_terms, 20, 2000],
    ["transfer_requirements", product.transfer_requirements, 20, 2000],
    ["dispute_terms", product.dispute_terms, 20, 2000],
    ["acknowledgement_terms", product.acknowledgement_terms, 20, 2000],
  ] as const)
    if (!text(value, min, max))
      add(
        field,
        t
          ? t("resale:validation.enterCharacters", {
              defaultValue: "Enter {{value}}–{{value1}} characters.",
              value: min,
              value1: String(max),
            })
          : `Enter ${String(min)}–${String(max)} characters.`,
      );
  if (!whole(product.dispute_hours, 1, 720))
    add(
      "dispute_hours",
      copy(
        t,
        "resale:validation.enter1720WholeHours",
        "Enter 1–720 whole hours.",
      ),
    );
  if (!whole(product.delivery_min_hours, 1, 720))
    add(
      "delivery_min_hours",
      copy(
        t,
        "resale:validation.enter1720WholeHours",
        "Enter 1–720 whole hours.",
      ),
    );
  if (
    !whole(product.delivery_max_hours, 1, 720) ||
    product.delivery_max_hours < product.delivery_min_hours
  )
    add(
      "delivery_max_hours",
      copy(
        t,
        "resale:validation.enter1720WholeHoursAtLeastThe",
        "Enter 1–720 whole hours, at least the earliest delivery time.",
      ),
    );
  const commission = product.commission;
  const expected = buyerCommission(commission?.base_minor ?? "");
  if (
    !commission ||
    !expected ||
    product.currency !== "USD" ||
    commission.total_minor !== expected.total_minor ||
    commission.fee_minor !== expected.fee_minor ||
    product.amount_minor !== expected.total_minor
  )
    add(
      "commission.base_minor",
      copy(
        t,
        "resale:validation.enterTheUSDBasePriceToCalculate",
        "Enter the USD base price to calculate the 5% buyer commission and total.",
      ),
    );
  const labels = new Set<string>();
  product.attributes.forEach((item, index) => {
    if (!text(item.label, 1, 80) || labels.has(item.label))
      add(
        `attributes.${String(index)}.label`,
        copy(
          t,
          "resale:validation.enterAUniqueLabelOf180Characters",
          "Enter a unique label of 1–80 characters.",
        ),
      );
    labels.add(item.label);
    if (!text(item.value, 1, 300))
      add(
        `attributes.${String(index)}.value`,
        copy(
          t,
          "resale:validation.enter1300Characters",
          "Enter 1–300 characters.",
        ),
      );
  });
  if (product.attributes.length > 30)
    add(
      "attributes",
      copy(
        t,
        "resale:validation.keepAtMost30Characteristics",
        "Keep at most 30 characteristics.",
      ),
    );
  issues.push(...listingMediaIssues(product, t));
  // MEDIA202: a new revision shows at most four pictures; an earlier larger
  // gallery stays public until staff remove extras or add listing media.
  if (publish && !hasListingMedia(product) && product.media_ids.length > 4)
    add(
      "media_ids",
      copy(t, "resale:validation.keepUpTo4Pictures", "Keep up to 4 pictures."),
    );
  if (
    product.media_ids.length > 8 ||
    new Set(product.media_ids).size !== product.media_ids.length
  )
    add(
      "media_ids",
      copy(
        t,
        "resale:validation.chooseAtMostEightDifferentReviewedImages",
        "Choose at most eight different reviewed images.",
      ),
    );
  if (
    (product.cover_media_id &&
      !product.media_ids.includes(product.cover_media_id)) ||
    (publish && product.media_ids.length > 0 && !product.cover_media_id)
  )
    add(
      "cover_media_id",
      copy(
        t,
        "resale:validation.chooseATitleImageFromTheReviewed",
        "Choose a title image from the reviewed public images before publishing.",
      ),
    );
  return issues;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Staff-built listing media (MEDIA202). Mirrors the server's shape checks. */
export function hasListingMedia(product: Product): boolean {
  return (
    !!product.thumbnail_id ||
    !!product.picture_ids?.length ||
    !!product.video_id
  );
}
export function listingMediaIssues(
  product: Product,
  t?: ValidationCopy,
): FieldIssue[] {
  const issues: FieldIssue[] = [];
  if (!hasListingMedia(product)) return issues;
  const add = (path: string, message: FieldIssue["message"]) => {
    issues.push({ path: `product.${path}`, message });
  };
  const pictures = product.picture_ids ?? [];
  if (product.media_ids.length > 0 || product.cover_media_id)
    add(
      "media_ids",
      copy(
        t,
        "resale:validation.removeTheEarlierGalleryBeforeAddingListing",
        "Remove the earlier gallery before adding listing media.",
      ),
    );
  if (!product.thumbnail_id)
    add(
      "thumbnail_id",
      copy(t, "resale:validation.addACardPicture", "Add a card picture."),
    );
  if (pictures.length > 4)
    add(
      "picture_ids",
      copy(t, "resale:validation.keepUpTo4Pictures", "Keep up to 4 pictures."),
    );
  const ids = [product.thumbnail_id, ...pictures].filter(
    (id): id is string => !!id,
  );
  if (ids.some((id) => !uuid.test(id)) || new Set(ids).size !== ids.length)
    add(
      "picture_ids",
      copy(
        t,
        "resale:validation.chooseDifferentPictures",
        "Choose valid pictures that differ from each other and the card picture.",
      ),
    );
  if (product.video_id && !uuid.test(product.video_id))
    add(
      "video_id",
      copy(
        t,
        "resale:validation.chooseAValidUploadedVideo",
        "Choose a valid uploaded video.",
      ),
    );
  return issues;
}
