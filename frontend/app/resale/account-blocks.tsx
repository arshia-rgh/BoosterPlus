import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import type { PublicListing } from "./model";
import { AccountTerm } from "./owned-terms";
import "./account-blocks.css";

// Shared by the public account page, the staff preview and the accepted
// record. Apart from account-presentation, which would bring the older
// layout's styles and scripts to the public page (card #948).

export function AccountDeliveryFacts({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <dl className="account-delivery-facts">
      <div>
        <dt>
          {t("accountPresentation.estimatedDelivery", {
            defaultValue: "Estimated delivery",
          })}
        </dt>
        <dd>
          {t("accountPresentation.hoursAfterVerifiedPayment", {
            defaultValue:
              "{{deliveryMinHours}}–{{deliveryMaxHours}} hours after verified payment",
            deliveryMinHours: p.delivery_min_hours,
            deliveryMaxHours: p.delivery_max_hours,
          })}
        </dd>
      </div>
      <div>
        <dt>
          {t("accountPresentation.initialInspection", {
            defaultValue: "Initial inspection",
          })}
        </dt>
        <dd>
          {t("accountPresentation.hoursAfterYouAcknowledgeDelivery", {
            defaultValue: "{{disputeHours}} hours after you confirm delivery",
            disputeHours: p.dispute_hours,
          })}
        </dd>
      </div>
    </dl>
  );
}

export function AccountAgreements({
  listing,
  accepted = false,
}: {
  listing: PublicListing;
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <>
      <p className="account-rights-note">
        {t("accountPresentation.theInspectionPeriodDoesNotEndYour", {
          defaultValue:
            "The inspection period does not end your protected refund or support rights.",
        })}
      </p>
      <Disclosure
        summary={t("accountPresentation.saleAgreement", {
          defaultValue: "Sale agreement",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.sale_terms} original={accepted} />
        </p>
      </Disclosure>
      <Disclosure
        summary={t("accountPresentation.ownershipTransfer", {
          defaultValue: "Ownership transfer",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.transfer_requirements} original={accepted} />
        </p>
      </Disclosure>
      <Disclosure
        summary={t("accountPresentation.disputesAcknowledgement", {
          defaultValue: "Disputes & acknowledgement",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.dispute_terms} original={accepted} />
        </p>
        <p className="payment-policy">
          <AccountTerm value={p.acknowledgement_terms} original={accepted} />
        </p>
      </Disclosure>
    </>
  );
}

/**
 * The same complete agreements as plain text, for the ConsentCheckbox box when
 * a buyer accepts them (DESIGN §6.9): never inside a disclosure.
 */
export function AccountAgreementText({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <>
      <h3>
        {t("accountPresentation.saleAgreement", {
          defaultValue: "Sale agreement",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.sale_terms} original />
      </p>
      <h3>
        {t("accountPresentation.ownershipTransfer", {
          defaultValue: "Ownership transfer",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.transfer_requirements} original />
      </p>
      <h3>
        {t("accountPresentation.disputesAcknowledgement", {
          defaultValue: "Disputes & acknowledgement",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.dispute_terms} original />
      </p>
      <p className="payment-policy">
        <AccountTerm value={p.acknowledgement_terms} original />
      </p>
      <p>
        {t("accountPresentation.theInspectionPeriodDoesNotEndYour", {
          defaultValue:
            "The inspection period does not end your protected refund or support rights.",
        })}
      </p>
    </>
  );
}
