import type { Translator } from "../i18n/runtime";

// The action identifiers are the persisted strings emitted by submissions/store.go
// and resale/offers.go or seller_discounts.go, including the historical rejectd spelling.
const records = [
  {
    actions: ["created"],
    key: "created",
    text: "Private draft; no commercial agreement has been offered.",
  },
  {
    actions: ["edited"],
    key: "edited",
    text: "Private draft information updated; submit it when ready for review.",
  },
  {
    actions: ["submit"],
    key: "submitted",
    text: "Account submitted for private review. No purchase or payout agreement exists yet.",
  },
  {
    actions: ["withdraw"],
    key: "withdrawn",
    text: "Submission withdrawn before any commercial acceptance.",
  },
  {
    actions: [
      "offer_proposed",
      "offer_accept",
      "offer_decline",
      "offer_withdraw",
    ],
    key: "commercialOffer",
    text: "Commercial offer updated. Review the private offer and its accepted terms.",
  },
  {
    actions: ["discount_requested"],
    key: "discountRequested",
    text: "Discount request sent for review.",
  },
  {
    actions: ["discount_withdraw"],
    key: "discountWithdrawn",
    text: "Discount request withdrawn.",
  },
  {
    actions: ["discount_remove"],
    key: "discountRemoved",
    text: "Discount removed. Your agreed price applies again.",
  },
  {
    actions: ["discount_approved"],
    key: "discountApproved",
    text: "PLAYORA approved your discount. Buyers now see your lower price.",
  },
  {
    actions: ["discount_rejectd"],
    key: "discountRejected",
    text: "PLAYORA did not approve your discount request. Your price is unchanged.",
  },
];

export function submissionEventMessage(
  action: string,
  value: string,
  t: Translator,
): string {
  const record = records.find(
    (entry) => entry.actions.includes(action) && entry.text === value,
  );
  return record
    ? t(`submissions:history.${record.key}`, { defaultValue: value })
    : value;
}
