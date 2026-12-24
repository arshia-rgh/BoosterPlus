import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Card #960: accepted terms with their English original. Each place loads only
// its own component, so a style one page never loads stays missing here too.
// ?place=seller|window|order, ?lang= any supported language. No backend here.
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "../../../app/i18n/provider";
import { availableNamespaces, loadResources } from "../../../app/i18n/runtime";
import { localeDirection, type Locale } from "../../../app/i18n/locale";
import english from "../../../app/i18n/locales/en/seller-buyer-terms.json";
import type { Offer, PublicListing } from "../../../app/resale/model";

const params = new URLSearchParams(location.search),
  locale = (params.get("lang") ?? "ar") as Locale,
  { clauses } = english;
document.documentElement.lang = locale;
document.documentElement.dir = localeDirection(locale);

const listing: PublicListing = {
  id: "account",
  release_id: "release",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  images: [],
  product: {
    title: "Synthetic account",
    description: "Synthetic description",
    region: "Europe",
    rank: "Mythic",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "10500",
    sale_terms: clauses.buyerSaleTerms,
    transfer_requirements: clauses.buyerTransferRequirements,
    dispute_terms: clauses.buyerDisputeTerms,
    acknowledgement_terms: clauses.buyerAcknowledgementTerms,
    dispute_hours: 168,
    delivery_min_hours: 24,
    delivery_max_hours: 72,
  },
};
const offer: Offer = {
  id: "offer",
  submission_id: "submission",
  version: 1,
  state: "offered",
  expires_at: "2030-01-01T00:00:00Z",
  accepted_at: null,
  control_verified_at: null,
  created_at: "2026-12-24T00:00:00Z",
  terms: {
    model: "consignment",
    currency: "usd",
    network: "wallet",
    amount: "90.00",
    proceeds_basis: clauses.consignProceedsBasis,
    fees: clauses.consignFees,
    transfer_requirements: clauses.consignTransferRequirements,
    dispute_terms: clauses.consignDisputeTerms,
    withdrawal_terms: clauses.consignWithdrawalTerms,
    payout_delay_hours: 0,
    payout_deadline_hours: 48,
  },
};

async function place(): Promise<ReactNode> {
  if (params.get("place") === "order") {
    const { ProductTerms } =
      await import("../../../app/resale/account-presentation");
    return <ProductTerms listing={listing} accepted />;
  }
  const { ConsentCheckbox } = await import("../../../app/ui/consent-checkbox");
  let terms: ReactNode;
  if (params.get("place") === "window") {
    const { AccountAgreementText } =
      await import("../../../app/resale/account-blocks");
    terms = <AccountAgreementText listing={listing} />;
  } else {
    const { AgreementTerms } =
      await import("../../../app/resale/agreement-parts");
    terms = <AgreementTerms offer={offer} />;
  }
  return (
    <ConsentCheckbox
      name="terms"
      label="Accept"
      terms={terms}
      checked={false}
      onChange={() => undefined}
    />
  );
}

const root = document.getElementById("root");
if (root) {
  const [resources, children] = await Promise.all([
    loadResources(locale, availableNamespaces()),
    place(),
  ]);
  createRoot(root).render(
    <I18nProvider locale={locale} resources={resources}>
      {children}
    </I18nProvider>,
  );
}
