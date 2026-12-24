import { useI18n } from "../i18n/provider";
import { useState } from "react";
import "../ui/price.css";
import type { PublicListing } from "./model";
import { Text } from "../catalog/controls";
import { buyerCommission, type BuyerCommission } from "./commissions";
import { maximumDisplay, maximumMinor } from "./market-price";
import { percentLabel } from "../ui/price";

/** Earlier listings may publish only the saving on the total, without a new base or fee. */
export function discountedBuyerAmounts(listing?: PublicListing) {
  const parts = listing?.price?.discount && listing.price_breakdown;
  if (!parts?.discounted_base_minor || !parts.discounted_fee_minor) return;
  return { base: parts.discounted_base_minor, fee: parts.discounted_fee_minor };
}

export function BuyerBreakdown({
  price,
  listing,
}: {
  price: BuyerCommission;
  /** The public listing; its server breakdown adds any discount line. */
  listing?: PublicListing | undefined;
}) {
  const { t, formatMoney, locale } = useI18n("resale");
  const discount = listing?.price?.discount;
  const sale = discount ? listing.price_breakdown : undefined;
  const adjusted = discountedBuyerAmounts(listing);
  const originalTotal =
    sale?.original_total_minor ??
    (discount ? listing.price?.original_minor : undefined);
  const saving = sale?.saving_minor ?? discount?.amount_off_minor;
  return (
    <dl
      className="account-price-breakdown"
      aria-label={t("commissionFields.accountPriceBreakdown", {
        defaultValue: "Account price breakdown",
      })}
    >
      <div>
        <dt>
          {discount && !adjusted
            ? t("commissionFields.baseBeforeDiscount", {
                defaultValue: "Base before discount",
              })
            : t("commissionFields.base", { defaultValue: "Base" })}
        </dt>
        <dd>
          {adjusted && (
            <>
              <s className="ui-price-was">
                <span className="ui-visually-hidden">
                  {t("commissionFields.originalBase", {
                    defaultValue: "Original base",
                  })}{" "}
                </span>
                {formatMoney(price.base_minor, "USD")}
              </s>{" "}
            </>
          )}
          {formatMoney(adjusted?.base ?? price.base_minor)}
        </dd>
      </div>
      <div>
        <dt>
          {discount && !adjusted
            ? t("commissionFields.pLAYORAFeeBeforeDiscount5", {
                defaultValue: "PLAYORA fee before discount (5%)",
              })
            : t("commissionFields.pLAYORAFee5", {
                defaultValue: "PLAYORA fee (5%)",
              })}
        </dt>
        <dd>{formatMoney(adjusted?.fee ?? price.fee_minor)}</dd>
      </div>
      {saving && discount && (
        <div className="account-discount-line">
          <dt>
            {adjusted
              ? t("commissionFields.savingsIncluded", {
                  defaultValue: "Savings included",
                })
              : t("commissionFields.discount", {
                  defaultValue: "Discount",
                })}{" "}
            ({percentLabel(discount.percent_off, locale)})
          </dt>
          <dd>
            <span className="account-money">
              {formatMoney(adjusted ? saving : "-" + saving)}
            </span>
          </dd>
        </div>
      )}
      <div>
        <dt>{t("commissionFields.total", { defaultValue: "Total" })}</dt>
        <dd>
          {originalTotal && (
            <>
              <s className="ui-price-was">
                <span className="ui-visually-hidden">
                  {t("commissionFields.originalTotal", {
                    defaultValue: "Original total",
                  })}{" "}
                </span>
                <span className="account-money">
                  {formatMoney(originalTotal)}
                </span>
              </s>{" "}
            </>
          )}
          <strong className="account-money">
            {formatMoney(
              listing?.price?.amount_minor ??
                sale?.total_minor ??
                price.total_minor,
            )}
          </strong>
        </dd>
      </div>
    </dl>
  );
}

export function BuyerPriceInput({
  price,
  change,
  consignment = true,
}: {
  price: BuyerCommission | undefined;
  change: (price: BuyerCommission) => void;
  /** Only consignment bases are fixed by an accepted seller agreement. */
  consignment?: boolean;
}) {
  const { t } = useI18n("resale");
  const [base, setBase] = useState(maximumDisplay(price?.base_minor ?? ""));
  return (
    <div className="listing-pair">
      <Text
        name="product.commission.base_minor"
        label={t("commissionFields.accountBasePriceUSD", {
          defaultValue: "Account base price (USD)",
        })}
        value={base}
        help={
          consignment
            ? t("commissionFields.buyerPaysMoreAgreed", {
                defaultValue:
                  "The buyer pays 5% more. The base must match the accepted seller agreement.",
              })
            : t("commissionFields.buyerPaysMore", {
                defaultValue: "The buyer pays 5% more.",
              })
        }
        change={(value) => {
          setBase(value);
          const minor = maximumMinor(value) ?? "";
          change(
            buyerCommission(minor) ?? {
              version: "account_commission_v1",
              base_minor: minor,
              fee_minor: "",
              total_minor: "",
            },
          );
        }}
      />
      {price && buyerCommission(price.base_minor) && (
        <div className="listing-price">
          <BuyerBreakdown price={price} />
        </div>
      )}
    </div>
  );
}
