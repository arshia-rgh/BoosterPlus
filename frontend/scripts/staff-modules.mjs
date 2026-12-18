// Staff-only modules (#344), shared by eslint.config.js and
// check-customer-bundle.mjs. Customer and shared modules may not import them.
export const staffModules = [
  "app/admin/**",
  "app/operations/**",
  "app/reports/**",
  "app/suppliers/**",
  "app/fulfillment/actions.{ts,tsx}",
  "app/fulfillment/booster-*",
  "app/fulfillment/pro-*",
  "app/fulfillment/readiness.{ts,tsx}",
  "app/orders/admin-*",
  "app/orders/order-clarity.{ts,tsx}",
  "app/orders/order-clarity-admin*",
  "app/payments/finance.{ts,tsx}",
  "app/shop/automation-status*",
  "app/shop/editor.{ts,tsx}",
  "app/shop/list.{ts,tsx}",
  "app/shop/price-alerts.{ts,tsx}",
  "app/shop/supplier-attention*",
  "app/shop/supplier-recipient*",
  "app/shop/supplier-resolution*",
  "app/shop/wallet-refund-admin*",
  "app/submissions/admin-*",
  "app/support/staff-controls*",
  "app/support/admin-*",
  "app/routes/*admin*",
  "app/routes/booster-*",
  "app/routes/*-booster*",
];
// Inside a staff folder above, yet part of the customer's purchase.
export const sharedModules = [
  "app/suppliers/feedback.{ts,tsx}",
  "app/suppliers/contracts.{ts,tsx}",
];
