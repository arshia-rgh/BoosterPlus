import type { Translator } from "../i18n/runtime";
import type { Portal } from "./portal";

export type VerificationRequest = {
  portal: Portal;
  userId: string;
  email: string;
  authenticator: boolean;
  action: string;
  route: string;
  returnFocus?: HTMLElement | undefined;
};
type Handler = (request: VerificationRequest) => Promise<void>;
let handler: Handler | undefined;
let pending = false;

// Only the mounted portal owns this in-memory interaction. No action, code or
// identity is persisted, and concurrent clicks cannot queue hidden mutations.
export function registerVerification(next: Handler) {
  handler = next;
  return () => {
    if (handler === next) handler = undefined;
  };
}
export async function verifyAction(request: VerificationRequest) {
  if (!handler || pending)
    throw new Error("Verification is unavailable or already open.");
  pending = true;
  try {
    await handler(request);
  } finally {
    pending = false;
  }
}
export function actionRoute() {
  return typeof window === "undefined"
    ? ""
    : window.location.pathname + window.location.search + window.location.hash;
}
function englishActionLabel(path: string, body?: unknown) {
  const action =
    typeof body === "object" && body !== null && "action" in body
      ? body.action
      : null;
  if (path.startsWith("/admin/discounts")) return "Change discounted prices";
  if (path.startsWith("/admin/seller-discounts/"))
    return path.endsWith("/approve")
      ? "Approve this seller discount"
      : "Reject this seller discount";
  if (/^\/submissions\/[^/]+\/discount$/.test(path))
    return "Send your discount for review";
  if (/^\/seller-discounts\/[^/]+\/remove$/.test(path))
    return "Remove your discount";
  if (path.startsWith("/admin/finance/") && path.endsWith("/reconcile"))
    return "Check this payment with the provider";
  if (path === "/wallet/withdrawals") return "Request this wallet withdrawal";
  if (path === "/admin/finance/wallet-settings")
    return "Change wallet settings";
  if (path.startsWith("/admin/finance/withdrawals/")) {
    if (path.endsWith("/takeover")) return "Take over an assigned withdrawal";
    if (path.endsWith("/claim")) return "Claim this manual withdrawal";
    return body &&
      typeof body === "object" &&
      "state" in body &&
      body.state === "failed"
      ? "Fail this withdrawal and release held funds"
      : "Record the completed manual withdrawal";
  }
  if (path.endsWith("/finance/policy"))
    return action === "publish"
      ? "Publish the payment policy"
      : "Save the payment policy draft";
  if (path.includes("/users/") && path.endsWith("/role"))
    return "Change this staff account’s role";
  if (path.includes("/suspension")) return "Change this account’s access";
  if (path.includes("/staff")) return "Invite a staff account";
  if (path.endsWith("/sessions/revoke")) return "Revoke the selected sessions";
  if (path.includes("/mfa/enroll")) return "Set up your authenticator";
  if (path.includes("/mfa/disable")) return "Remove your authenticator";
  if (path.includes("/mfa/recovery-codes"))
    return "Replace your recovery codes";
  if (path.includes("/recovery")) return "Review account recovery";
  if (path.includes("/email/")) return "Update your email address";
  if (path.includes("/google/")) return "Update your Google connection";
  if (path.includes("/reveal")) return "View protected account information";
  const financial = path.includes("/refund")
    ? "refund"
    : path.includes("/payout")
      ? "seller payout"
      : null;
  if (financial) {
    if (path.endsWith("/manual"))
      return "Record this completed external seller payout";
    if (path.endsWith("/approve")) return `Approve this ${financial}`;
    if (path.endsWith("/verify")) return `Verify this ${financial} transfer`;
    if (path.endsWith("/cancel")) return `Cancel this ${financial}`;
    return `Update this ${financial}`;
  }
  if (path.includes("/privacy")) return "Continue this privacy request";
  if (path.includes("/articles") || path.includes("/news"))
    return "Update this game article";
  if (path.includes("/catalog")) return "Update this game catalog";
  if (/^\/orders\/[^/]+\/shop\/codes$/.test(path))
    return "Reveal your purchased codes";
  if (/^\/orders\/[^/]+\/shop\/action$/.test(path))
    return "Open your protected delivery action";
  if (/^\/admin\/shop\/suppliers\/[^/]+\/purchasing$/.test(path))
    return "Change Sandbox purchasing";
  if (/\/shop\/supplier\/retry$/.test(path))
    return "Retry this paid shop delivery";
  if (/\/shop\/supplier\/diagnostics$/.test(path))
    return "View protected delivery diagnostics";
  if (path.includes("/shop")) return "Update this shop record";
  if (path.includes("/quote")) return "Update this order’s quote";
  if (path.includes("/reports")) return "Download the reviewed report";
  if (path.includes("/jobs")) return "Retry the reviewed background task";
  if (path.includes("/media")) return "Update this uploaded image";
  if (path.includes("/reviews")) return "Moderate this customer review";
  if (path.includes("/coordination") || path.includes("/sharing"))
    return "Update this order’s shared conversation";
  if (path.includes("/fulfillment")) return "Update this fulfillment record";
  if (path.includes("/submissions")) return "Review this account submission";
  if (path.includes("/publish")) return "Publish the reviewed changes";
  return "Confirm your requested action";
}

const actionKeys = new Map([
  [
    "Verification is unavailable or already open.",
    "verification_is_unavailable_or_already_open",
  ],
  ["Change discounted prices", "change_discounted_prices"],
  ["Approve this seller discount", "approve_this_seller_discount"],
  ["Reject this seller discount", "reject_this_seller_discount"],
  ["Send your discount for review", "send_your_discount_for_review"],
  ["Remove your discount", "remove_your_discount"],
  [
    "Check this payment with the provider",
    "check_this_payment_with_the_provider",
  ],
  ["Request this wallet withdrawal", "request_this_wallet_withdrawal"],
  ["Change wallet settings", "change_wallet_settings"],
  ["Take over an assigned withdrawal", "take_over_an_assigned_withdrawal"],
  ["Claim this manual withdrawal", "claim_this_manual_withdrawal"],
  [
    "Fail this withdrawal and release held funds",
    "fail_this_withdrawal_and_release_held",
  ],
  [
    "Record the completed manual withdrawal",
    "record_the_completed_manual_withdrawal",
  ],
  ["Publish the payment policy", "publish_the_payment_policy"],
  ["Save the payment policy draft", "save_the_payment_policy_draft"],
  ["Change this staff account’s role", "change_this_staff_account_s_role"],
  ["Change this account’s access", "change_this_account_s_access"],
  ["Invite a staff account", "invite_a_staff_account"],
  ["Revoke the selected sessions", "revoke_the_selected_sessions"],
  ["Set up your authenticator", "set_up_your_authenticator"],
  ["Remove your authenticator", "remove_your_authenticator"],
  ["Replace your recovery codes", "replace_your_recovery_codes"],
  ["Review account recovery", "review_account_recovery"],
  ["Update your email address", "update_your_email_address"],
  ["Update your Google connection", "update_your_google_connection"],
  ["View protected account information", "view_protected_account_information"],
  [
    "Record this completed external seller payout",
    "record_this_completed_external_seller_payout",
  ],
  ["Continue this privacy request", "continue_this_privacy_request"],
  ["Update this game article", "update_this_game_article"],
  ["Update this game catalog", "update_this_game_catalog"],
  ["Reveal your purchased codes", "reveal_your_purchased_codes"],
  [
    "Open your protected delivery action",
    "open_your_protected_delivery_action",
  ],
  ["Change Sandbox purchasing", "change_sandbox_purchasing"],
  ["Retry this paid shop delivery", "retry_this_paid_shop_delivery"],
  [
    "View protected delivery diagnostics",
    "view_protected_delivery_diagnostics",
  ],
  ["Update this shop record", "update_this_shop_record"],
  ["Update this order’s quote", "update_this_order_s_quote"],
  ["Download the reviewed report", "download_the_reviewed_report"],
  ["Retry the reviewed background task", "retry_the_reviewed_background_task"],
  ["Update this uploaded image", "update_this_uploaded_image"],
  ["Moderate this customer review", "moderate_this_customer_review"],
  [
    "Update this order’s shared conversation",
    "update_this_order_s_shared_conversation",
  ],
  ["Update this fulfillment record", "update_this_fulfillment_record"],
  ["Review this account submission", "review_this_account_submission"],
  ["Publish the reviewed changes", "publish_the_reviewed_changes"],
  ["Confirm your requested action", "confirm_your_requested_action"],
  ["Approve this refund", "approve_this_refund"],
  ["Verify this refund transfer", "verify_this_refund_transfer"],
  ["Cancel this refund", "cancel_this_refund"],
  ["Update this refund", "update_this_refund"],
  ["Approve this seller payout", "approve_this_seller_payout"],
  ["Verify this seller payout transfer", "verify_this_seller_payout_transfer"],
  ["Cancel this seller payout", "cancel_this_seller_payout"],
  ["Update this seller payout", "update_this_seller_payout"],
  [
    "Continue viewing protected information",
    "continue_viewing_protected_information",
  ],
]);
/** Translates only repository-owned action labels; custom action descriptions stay intact. */
export function localizeActionLabel(action: string, t?: Translator) {
  const key = actionKeys.get(action);
  return t && key
    ? t(`identity:actions.${key}`, { defaultValue: action })
    : action;
}
export function actionLabel(path: string, body?: unknown, t?: Translator) {
  return localizeActionLabel(englishActionLabel(path, body), t);
}
