/**
 * Receipt state shared by the Payment section and the storefront's
 * confirmation-moment slot. Kept apart from `checkout.tsx` so the slot, which
 * the storefront root imports on every page, does not pull the checkout,
 * form and refund code into every route's initial bundle.
 */
export type ReceiptState = { state: string };

/** Receipts read as paid once allocated; anything else is still being checked. */
export const receiptPaid = (receipt: ReceiptState) =>
  ["allocated", "settled", "confirmed"].includes(receipt.state);
