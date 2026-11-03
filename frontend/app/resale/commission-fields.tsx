import { useState } from "react";
import "../ui/price.css";
import type { PublicListing } from "./model";
import { Text } from "../catalog/controls";
import { minorDisplay } from "../catalog/dynamic-form";
import {
  buyerCommission,
  sellerCommission,
  type BuyerCommission,
  type SellerCommission,
} from "./commissions";
import { maximumDisplay, maximumMinor } from "./market-price";
import { percentLabel } from "../ui/price";

export function BuyerBreakdown({
  price,
  listing,
}: {
  price: BuyerCommission;
  /** The public listing; its server breakdown adds any discount line. */
  listing?: PublicListing | undefined;
}) {
  const sale = listing?.price?.discount ? listing.price_breakdown : undefined;
  return (
    <dl
      className="account-price-breakdown"
      aria-label="Account price breakdown"
    >
      <div>
        <dt>Account price</dt>
        <dd>USD {minorDisplay(price.base_minor)}</dd>
      </div>
      <div>
        <dt>Buyer commission (5%)</dt>
        <dd>USD {minorDisplay(price.fee_minor)}</dd>
      </div>
      {sale?.saving_minor && listing?.price?.discount && (
        <div className="account-discount-line">
          <dt>Discount ({percentLabel(listing.price.discount.percent_off)})</dt>
          <dd>
            <span className="account-money">
              −USD {minorDisplay(sale.saving_minor)}
            </span>
          </dd>
        </div>
      )}
      <div>
        <dt>Total to pay</dt>
        <dd>
          {sale?.original_total_minor && (
            <>
              <s className="ui-price-was">
                <span className="ui-visually-hidden">Original total </span>
                <span className="account-money">
                  USD {minorDisplay(sale.original_total_minor)}
                </span>
              </s>{" "}
            </>
          )}
          <strong className="account-money">
            USD {minorDisplay(sale?.total_minor ?? price.total_minor)}
          </strong>
        </dd>
      </div>
    </dl>
  );
}

export function SellerBreakdown({
  price,
  asset,
}: {
  price: SellerCommission;
  asset: string;
}) {
  return (
    <section aria-label="Seller price breakdown">
      <dl className="account-price-breakdown">
        <div>
          <dt>Account base price</dt>
          <dd>USD {minorDisplay(price.base_minor)}</dd>
        </div>
        <div>
          <dt>Seller commission (10%)</dt>
          <dd>− USD {minorDisplay(price.fee_minor)}</dd>
        </div>
        <div>
          <dt>Your net proceeds</dt>
          <dd>USD {minorDisplay(price.net_minor)}</dd>
        </div>
        {asset !== "usd" && (
          <div>
            <dt>Exact crypto you receive</dt>
            <dd>
              <strong>
                {price.net_amount} {asset.toUpperCase()}
              </strong>
            </dd>
          </div>
        )}
      </dl>
      {asset === "usd" ? (
        <p>
          These proceeds are credited to your PLAYORA wallet once eligible and
          approved.
        </p>
      ) : (
        <>
          <p>
            Conversion: {price.rate} {asset.toUpperCase()} per USD. Source:{" "}
            {price.rate_source}. Quoted{" "}
            {new Date(price.quoted_at).toLocaleString()}.
          </p>
          <p>
            Crypto is rounded upward to six decimal places. PLAYORA pays
            outgoing fees; your accepted net stays fixed.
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
  const [base, setBase] = useState(maximumDisplay(price?.base_minor ?? ""));
  return (
    <>
      <Text
        name="product.commission.base_minor"
        label="Account base price (USD)"
        value={base}
        help={
          consignment
            ? "Enter dollars, for example 100.00. The buyer pays 5% more. A consignment base must match the accepted seller agreement."
            : "Enter dollars, for example 100.00. The buyer pays 5% more."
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
  const [base, setBase] = useState(maximumDisplay(price?.base_minor ?? ""));
  function updateBase(value: string) {
    setBase(value);
    const minor = maximumMinor(value) ?? "";
    const quoted = new Date().toISOString();
    change(
      sellerCommission(minor, "1", "PLAYORA USD wallet", quoted) ?? {
        version: "account_commission_v1",
        base_minor: minor,
        rate: "1",
        rate_source: "PLAYORA USD wallet",
        quoted_at: quoted,
        fee_minor: "",
        net_minor: "",
        net_amount: "",
      },
    );
  }
  return (
    <fieldset className="account-commission-editor">
      <legend>Seller wallet proceeds</legend>
      <Text
        name="terms.commission.base_minor"
        label="Agreed account base price (USD)"
        value={base}
        help="The seller receives the base price less the 10% seller commission."
        change={updateBase}
      />
      {price?.net_amount && <SellerBreakdown price={price} asset={asset} />}
    </fieldset>
  );
}
