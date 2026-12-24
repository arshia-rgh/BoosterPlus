import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Card #960: accepted terms with their English original. Each place loads only
// its own component, so a style one page never loads stays missing here too.
// ?place=seller|window|order, ?lang= any supported language. No backend here.
// Card #976: ?place=receipt is the window that confirms the receipt; ?sold=1
// adds six-figure price rows (?sold=small everyday ones), ?rank= and ?region= other facts, ?sale=1 a discount,
// ?unpriced=1 a staff draft without a price, ?text=200 enlarged text.
import { useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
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
if (params.has("text"))
  document.documentElement.style.fontSize = `${params.get("text") ?? ""}%`;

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
    region: params.get("region") ?? "Europe",
    rank: params.get("rank") ?? "Mythic",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: params.has("unpriced") ? "" : "10500",
    sale_terms: clauses.buyerSaleTerms,
    transfer_requirements: clauses.buyerTransferRequirements,
    dispute_terms: clauses.buyerDisputeTerms,
    acknowledgement_terms: clauses.buyerAcknowledgementTerms,
    dispute_hours: 168,
    delivery_min_hours: 24,
    delivery_max_hours: 72,
    ...(params.get("sold") === "small" && {
      amount_minor: "25200",
      commission: {
        version: "account_commission_v1",
        base_minor: "24000",
        fee_minor: "1200",
        total_minor: "25200",
      },
    }),
    ...(params.get("sold") === "1" && {
      amount_minor: "12345600",
      commission: {
        version: "account_commission_v1",
        base_minor: "11757714",
        fee_minor: "587886",
        total_minor: "12345600",
      },
    }),
  },
  ...(params.has("sale") && {
    price: {
      currency: "USD",
      amount_minor: "10493760",
      original_minor: "12345600",
      discount: { percent_off: 15, amount_off_minor: "1851840", token: "d" },
    },
    price_breakdown: {
      base_minor: "11757714",
      fee_minor: "587886",
      total_minor: "12345600",
      discount_minor: "1763657",
      discounted_base_minor: "9994057",
      discounted_fee_minor: "499703",
      original_total_minor: "12345600",
      saving_minor: "1851840",
    },
  }),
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
  if (params.get("place") === "order" || params.get("place") === "receipt") {
    const { ProductTerms } =
      await import("../../../app/resale/account-presentation");
    await import("../../../app/orders/order-workspace.css");
    const terms = <ProductTerms listing={listing} accepted />;
    // The order page's own frame: its rule for lists reaches the price rows.
    if (params.get("place") === "order")
      return <div className="order-current-data">{terms}</div>;
    const { WorkspaceDialog } = await import("../../../app/ui/detail-dialog");
    const { Disclosure } =
      await import("../../../app/ui/primitives/disclosure");
    const { Text } = await import("../../../app/catalog/controls");
    await import("../../../app/orders/progressive-details.css");
    const Receipt = () => {
      const opener = useRef(null);
      return (
        <div className="order-current-data">
          <WorkspaceDialog
            open
            title="Confirm account receipt"
            onClose={() => undefined}
            returnFocus={opener}
            fallbackFocus={opener}
          >
            <Disclosure
              className="order-detail-disclosure"
              summary="Read the full accepted agreement"
            >
              {terms}
            </Disclosure>
            <fieldset>
              <Text
                name="instructions"
                label="Your acknowledgement note"
                value=""
                change={() => undefined}
                multiline
              />
            </fieldset>
          </WorkspaceDialog>
        </div>
      );
    };
    return <Receipt />;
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
      <MemoryRouter>{children}</MemoryRouter>
    </I18nProvider>,
  );
}
