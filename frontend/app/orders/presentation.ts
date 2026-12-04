import type { Translator } from "../i18n/runtime";
import type { ListTone } from "../ui/list-rows";
import type { orderStatus, summarySchema } from "./model";
import type { z } from "../validation";
export type OrderSummary = z.infer<typeof summarySchema>;
export function orderKind(kind: OrderSummary["kind"], t?: Translator) {
  return kind === "shop"
    ? (t?.("orders:kind.shopPurchase", { defaultValue: "Shop purchase" }) ??
        "Shop purchase")
    : kind === "account"
      ? (t?.("orders:kind.accountPurchase", {
          defaultValue: "Account purchase",
        }) ?? "Account purchase")
      : kind === "package"
        ? (t?.("orders:kind.fixedPackage", { defaultValue: "Fixed package" }) ??
          "Fixed package")
        : (t?.("orders:kind.customBoost", { defaultValue: "Custom boost" }) ??
          "Custom boost");
}
export function nextAction(
  order: Pick<OrderSummary, "state" | "kind"> & {
    shop_resolution?: string | undefined;
  },
  t?: Translator,
) {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return (
      t?.("orders:nextAction.reviewTheDeliveryDecisionAndContactSupport", {
        defaultValue: "Review the delivery decision and contact support",
      }) ?? "Review the delivery decision and contact support"
    );
  if (order.kind === "shop" && order.shop_resolution === "processing")
    return (
      t?.("orders:nextAction.followDelivery", {
        defaultValue: "Follow delivery",
      }) ?? "Follow delivery"
    );
  switch (order.state) {
    case "submitted":
      return (
        t?.("orders:nextAction.waitingForStaffReview", {
          defaultValue: "Waiting for staff review",
        }) ?? "Waiting for staff review"
      );
    case "needs_information":
      return (
        t?.("orders:nextAction.updateYourRequest", {
          defaultValue: "Update your request",
        }) ?? "Update your request"
      );
    case "quoted":
      return (
        t?.("orders:nextAction.reviewYourQuote", {
          defaultValue: "Review your quote",
        }) ?? "Review your quote"
      );
    case "awaiting_payment":
      return (
        t?.("orders:nextAction.checkPaymentInstructions", {
          defaultValue: "Check payment instructions",
        }) ?? "Check payment instructions"
      );
    case "queued":
      if (order.kind === "shop")
        return (
          t?.("orders:nextAction.followDelivery", {
            defaultValue: "Follow delivery",
          }) ?? "Follow delivery"
        );
      return order.kind === "account"
        ? (t?.("orders:nextAction.followYourAccountTransfer", {
            defaultValue: "Follow your account transfer",
          }) ?? "Follow your account transfer")
        : (t?.("orders:nextAction.followYourBoosterAndSetup", {
            defaultValue: "Follow your booster and setup",
          }) ?? "Follow your booster and setup");
    case "in_progress":
      if (order.kind === "shop")
        return (
          t?.("orders:nextAction.reviewShopDelivery", {
            defaultValue: "Review shop delivery",
          }) ?? "Review shop delivery"
        );
      return order.kind === "account"
        ? (t?.("orders:nextAction.reviewAccountDelivery", {
            defaultValue: "Review account delivery",
          }) ?? "Review account delivery")
        : (t?.("orders:nextAction.viewProgressAndProof", {
            defaultValue: "View progress and proof",
          }) ?? "View progress and proof");
    case "on_hold":
      return (
        t?.("orders:nextAction.reviewTheHoldAndContactSupport", {
          defaultValue: "Review the hold and contact support",
        }) ?? "Review the hold and contact support"
      );
    case "completed":
      if (order.kind === "shop")
        return (
          t?.("orders:nextAction.reviewDeliveryAndPurchaseFeedback", {
            defaultValue: "Review delivery and purchase feedback",
          }) ?? "Review delivery and purchase feedback"
        );
      return order.kind === "account"
        ? (t?.("orders:nextAction.viewDeliveredAccount", {
            defaultValue: "View delivered account",
          }) ?? "View delivered account")
        : (t?.("orders:nextAction.viewProofAndPurchaseFeedback", {
            defaultValue: "View proof and purchase feedback",
          }) ?? "View proof and purchase feedback");
    case "cancelled":
    case "rejected":
    case "expired":
      return (
        t?.("orders:nextAction.reviewHistoryOrStartANewOrder", {
          defaultValue: "Review history or start a new order",
        }) ?? "Review history or start a new order"
      );
  }
}

export function orderDestination(
  order: Pick<OrderSummary, "id" | "state" | "kind"> & {
    shop_resolution?: string | undefined;
  },
) {
  const section =
    order.kind === "shop" && order.shop_resolution
      ? "delivery"
      : order.state === "awaiting_payment"
        ? "payment"
        : ["queued", "in_progress", "completed"].includes(order.state)
          ? order.kind === "account" || order.kind === "shop"
            ? "delivery"
            : "progress"
          : order.state === "on_hold"
            ? "help"
            : "overview";
  // Customer order sections are paths (03 §3.1). Linking to the path, not
  // `?section=`, means a client-side click never meets the loader's
  // `?section=` redirect (round 7 / build 10: that redirect was built from
  // the single-fetch `/orders/:id.data` path).
  return section === "overview"
    ? `/orders/${order.id}`
    : `/orders/${order.id}/${section}`;
}

/** Whose move a customer order is (DESIGN §3.6): the list and the record. */
export function orderTone(
  order: Parameters<typeof orderStatus>[0] & { state: string },
): ListTone {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return "problem";
  if (order.kind === "shop" && order.shop_resolution === "processing")
    return "working";
  if (
    ["needs_information", "quoted", "awaiting_payment", "on_hold"].includes(
      order.state,
    )
  )
    return "action";
  if (order.state === "completed") return "done";
  if (["cancelled", "rejected", "expired"].includes(order.state))
    return "closed";
  return "working";
}

/**
 * A customer order section's address (03 §3.1): `/orders/:id/<section>`,
 * Overview at `/orders/:id`. Never `?section=` (round 8, F8).
 */
export function orderSectionPath(id: string, section = "overview") {
  return section === "overview" ? `/orders/${id}` : `/orders/${id}/${section}`;
}
