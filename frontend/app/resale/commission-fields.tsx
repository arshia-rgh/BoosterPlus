import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { LocalTime } from "../ui/local-time";
import "../ui/price.css";
import type { PublicListing } from "./model";
import { Text } from "../catalog/controls";
import {
  buyerCommission,
  sellerCommission,
  type BuyerCommission,
  type SellerCommission,
} from "./commissions";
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
  const { t, formatMinor } = useI18n("resale");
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
                USD {formatMinor(price.base_minor)}
              </s>{" "}
            </>
          )}
          {t("commissionFields.uSD", {
            defaultValue: "USD {{amount}}",
            amount: formatMinor(adjusted?.base ?? price.base_minor),
          })}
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
        <dd>
          {t("commissionFields.uSD", {
            defaultValue: "USD {{amount}}",
            amount: formatMinor(adjusted?.fee ?? price.fee_minor),
          })}
        </dd>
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
            ({percentLabel(discount.percent_off)})
          </dt>
          <dd>
            <span className="account-money">
              {t("commissionFields.uSD2", {
                defaultValue: "{{value}}USD {{amount}}",
                value: adjusted ? "" : "−",
                amount: formatMinor(saving),
              })}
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
                  {t("commissionFields.uSD", {
                    defaultValue: "USD {{amount}}",
                    amount: formatMinor(originalTotal),
                  })}
                </span>
              </s>{" "}
            </>
          )}
          <strong className="account-money">
            {t("commissionFields.uSD", {
              defaultValue: "USD {{amount}}",
              amount: formatMinor(
                listing?.price?.amount_minor ??
                  sale?.total_minor ??
                  price.total_minor,
              ),
            })}
          </strong>
        </dd>
      </div>
    </dl>
  );
}

export function SellerBreakdown({
  price,
  asset,
  showNet = true,
}: {
  price: SellerCommission;
  asset: string;
  /** The offer heading already shows the net wallet proceeds. */
  showNet?: boolean;
}) {
  const { t, i18n, formatMinor, formatDecimal } = useI18n("resale");
  return (
    <section
      aria-label={t("commissionFields.sellerPriceBreakdown", {
        defaultValue: "Seller price breakdown",
      })}
    >
      <dl className="account-price-breakdown">
        <div>
          <dt>
            {t("commissionFields.accountBasePrice", {
              defaultValue: "Account base price",
            })}
          </dt>
          <dd>
            {t("commissionFields.uSD", {
              defaultValue: "USD {{amount}}",
              amount: formatMinor(price.base_minor),
            })}
          </dd>
        </div>
        <div>
          <dt>
            {t("commissionFields.sellerCommission10", {
              defaultValue: "Seller commission (10%)",
            })}
          </dt>
          <dd>
            {t("commissionFields.uSD3", {
              defaultValue: "− USD {{amount}}",
              amount: formatMinor(price.fee_minor),
            })}
          </dd>
        </div>
        {showNet && (
          <div>
            <dt>
              {t("commissionFields.yourNetProceeds", {
                defaultValue: "Your net proceeds",
              })}
            </dt>
            <dd>
              {t("commissionFields.uSD", {
                defaultValue: "USD {{amount}}",
                amount: formatMinor(price.net_minor),
              })}
            </dd>
          </div>
        )}
        {asset !== "usd" && (
          <div>
            <dt>
              {t("commissionFields.exactCryptoYouReceive", {
                defaultValue: "Exact crypto you receive",
              })}
            </dt>
            <dd>
              <strong>
                {formatDecimal(price.net_amount)} {asset.toUpperCase()}
              </strong>
            </dd>
          </div>
        )}
      </dl>
      {asset === "usd" ? (
        showNet && (
          <p>
            {t("commissionFields.theseProceedsAreCreditedToYourPLAYORA", {
              defaultValue:
                "These proceeds are credited to your PLAYORA wallet once eligible and approved.",
            })}
          </p>
        )
      ) : (
        <>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="commissionFields.conversionPerUSDSourceQuoted"
              defaults="Conversion: {{rate}} {{value}} per USD. Source: {{rateSource}}. Quoted <time/>."
              values={{
                rate: formatDecimal(price.rate),
                value: asset.toUpperCase(),
                rateSource: price.rate_source,
              }}
              components={{ time: <LocalTime value={price.quoted_at} /> }}
            />
          </p>
          <p>
            {t("commissionFields.cryptoIsRoundedUpwardToSixDecimal", {
              defaultValue:
                "Crypto is rounded upward to six decimal places. PLAYORA pays outgoing fees; your accepted net stays fixed.",
            })}
          </p>
        </>
      )}
    </section>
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
    <>
      <Text
        name="product.commission.base_minor"
        label={t("commissionFields.accountBasePriceUSD", {
          defaultValue: "Account base price (USD)",
        })}
        value={base}
        help={
          consignment
            ? t("commissionFields.enterDollarsForExample10000TheBuyer", {
                defaultValue:
                  "Enter dollars, for example 100.00. The buyer pays 5% more. A consignment base must match the accepted seller agreement.",
              })
            : t("commissionFields.enterDollarsForExample10000TheBuyer2", {
                defaultValue:
                  "Enter dollars, for example 100.00. The buyer pays 5% more.",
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
        <BuyerBreakdown price={price} />
      )}
    </>
  );
}

export function SellerPriceInput({
  price,
  asset,
  change,
}: {
  price: SellerCommission | undefined;
  asset: string;
  change: (price: SellerCommission) => void;
}) {
  const { t } = useI18n("resale");
  const [base, setBase] = useState(maximumDisplay(price?.base_minor ?? ""));
  function updateBase(value: string) {
    setBase(value);
    const minor = maximumMinor(value) ?? "";
    const quoted = new Date().toISOString();
    change(
      sellerCommission(
        minor,
        "1",
        t("commissionFields.pLAYORAUSDWallet", {
          defaultValue: "PLAYORA USD wallet",
        }),
        quoted,
      ) ?? {
        version: "account_commission_v1",
        base_minor: minor,
        rate: "1",
        rate_source: t("commissionFields.pLAYORAUSDWallet", {
          defaultValue: "PLAYORA USD wallet",
        }),
        quoted_at: quoted,
        fee_minor: "",
        net_minor: "",
        net_amount: "",
      },
    );
  }
  return (
    <fieldset className="account-commission-editor">
      <legend>
        {t("commissionFields.sellerWalletProceeds", {
          defaultValue: "Seller wallet proceeds",
        })}
      </legend>
      <Text
        name="terms.commission.base_minor"
        label={t("commissionFields.agreedAccountBasePriceUSD", {
          defaultValue: "Agreed account base price (USD)",
        })}
        value={base}
        help={t("commissionFields.theSellerReceivesTheBasePriceLess", {
          defaultValue:
            "The seller receives the base price less the 10% seller commission.",
        })}
        change={updateBase}
      />
      {price?.net_amount && <SellerBreakdown price={price} asset={asset} />}
    </fieldset>
  );
}
