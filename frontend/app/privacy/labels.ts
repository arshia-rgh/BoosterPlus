import { createTranslator, type Translator } from "../i18n/runtime";
export function privacyLabel(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["profile", t("privacy:copy.profile", { defaultValue: "Profile" })],
      ["orders", t("privacy:copy.orders", { defaultValue: "Orders" })],
      ["quotes", t("privacy:copy.quotes", { defaultValue: "Quotes" })],
      ["contracts", t("privacy:copy.contracts", { defaultValue: "Contracts" })],
      [
        "order_events",
        t("privacy:copy.orderEvents", { defaultValue: "Order events" }),
      ],
      [
        "submissions",
        t("privacy:copy.submissions", { defaultValue: "Submissions" }),
      ],
      [
        "submission_events",
        t("privacy:copy.submissionEvents", {
          defaultValue: "Submission events",
        }),
      ],
      ["offers", t("privacy:copy.offers", { defaultValue: "Offers" })],
      [
        "conversations",
        t("privacy:copy.conversations", { defaultValue: "Conversations" }),
      ],
      ["messages", t("privacy:copy.messages", { defaultValue: "Messages" })],
      ["forms", t("privacy:copy.forms", { defaultValue: "Forms" })],
      ["receipts", t("privacy:copy.receipts", { defaultValue: "Receipts" })],
      [
        "wallet_entries",
        t("privacy:copy.walletEntries", { defaultValue: "Wallet entries" }),
      ],
      [
        "wallet_topups",
        t("privacy:copy.walletTopups", { defaultValue: "Wallet topups" }),
      ],
      [
        "wallet_withdrawals",
        t("privacy:copy.walletWithdrawals", {
          defaultValue: "Wallet withdrawals",
        }),
      ],
      [
        "wallet_conversions",
        t("privacy:copy.walletConversions", {
          defaultValue: "Wallet conversions",
        }),
      ],
      [
        "wallet_grants",
        t("privacy:copy.walletGrants", { defaultValue: "Wallet grants" }),
      ],
      [
        "seller_settlements",
        t("privacy:copy.sellerSettlements", {
          defaultValue: "Seller settlements",
        }),
      ],
      ["transfers", t("privacy:copy.transfers", { defaultValue: "Transfers" })],
      ["reviews", t("privacy:copy.reviews", { defaultValue: "Reviews" })],
      ["favorites", t("privacy:copy.favorites", { defaultValue: "Favorites" })],
      ["alerts", t("privacy:copy.alerts", { defaultValue: "Alerts" })],
      [
        "notifications",
        t("privacy:copy.notifications", { defaultValue: "Notifications" }),
      ],
      ["cases", t("privacy:copy.cases", { defaultValue: "Cases" })],
      [
        "case_events",
        t("privacy:copy.caseEvents", { defaultValue: "Case events" }),
      ],
      ["bookings", t("privacy:copy.bookings", { defaultValue: "Bookings" })],
      ["media", t("privacy:copy.media", { defaultValue: "Media" })],
      ["videos", t("privacy:copy.videos", { defaultValue: "Videos" })],
      [
        "fulfillment",
        t("privacy:copy.fulfillment", { defaultValue: "Fulfillment" }),
      ],
      [
        "booster_agreements",
        t("privacy:copy.boosterAgreements", {
          defaultValue: "Booster agreements",
        }),
      ],
      [
        "booster_releases",
        t("privacy:copy.boosterReleases", { defaultValue: "Booster releases" }),
      ],
      [
        "booster_pay_events",
        t("privacy:copy.boosterPayEvents", {
          defaultValue: "Booster pay events",
        }),
      ],
      ["requested", t("privacy:copy.requested", { defaultValue: "Requested" })],
      ["held", t("privacy:copy.held", { defaultValue: "Held" })],
      ["reviewed", t("privacy:copy.reviewed", { defaultValue: "Reviewed" })],
      [
        "erased_pending_files",
        t("privacy:copy.erasedPendingFiles", {
          defaultValue: "Erased pending files",
        }),
      ],
      ["completed", t("privacy:copy.completed", { defaultValue: "Completed" })],
      ["cancelled", t("privacy:copy.cancelled", { defaultValue: "Cancelled" })],
    ]).get(value) ?? t("privacy:copy.unknown", { defaultValue: "Unknown" })
  );
}
export function holdReason(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "Active business records require resolution before erasure.",
        t("privacy:copy.activeBusinessRecordsRequireResolutionBeforeErasure", {
          defaultValue:
            "Active business records require resolution before erasure.",
        }),
      ],
      [
        "Independent recovery evidence requires owner review.",
        t("privacy:copy.independentRecoveryEvidenceRequiresOwnerReview", {
          defaultValue: "Independent recovery evidence requires owner review.",
        }),
      ],
      [
        "An owner hold requires review.",
        t("privacy:copy.anOwnerHoldRequiresReview", {
          defaultValue: "An owner hold requires review.",
        }),
      ],
    ]).get(value) ?? value
  );
}
