import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The catalog `Action` defaults to secondary (#636). The owner's answer
// restored jade on actions that are a view's only way forward; the rest
// stay secondary so each view keeps one jade action.
function variantOf(file: string, key: string) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant table path
  const source = readFileSync(`app/${file}`, "utf8");
  const at = source.indexOf(`.${key}"`);
  expect(at, `${file} ${key}`).toBeGreaterThan(-1);
  const open = source.lastIndexOf("<Action", at);
  // From the tag to its label: props may hold arrows, so don't stop at ">".
  const tag = source.slice(open, at);
  expect(tag).not.toContain("</Action>");
  const found = /variant=(?:"(\w+)"|\{([^}]*)\})/.exec(tag);
  return (found?.[1] ?? found?.[2] ?? "secondary").replace(/\s+/g, " ").trim();
}

it.each([
  // Whole-view error or recovery states: the retry is the only action.
  ["support/thread.tsx", "retryConversationAccess"],
  ["routes/conversation-booster.tsx", "checkConversationAccess"],
  // Receipt and top-up dialogs that could not load.
  ["wallet/activity.tsx", "checkThisReceiptAgain"],
  ["wallet/grant-receipt.tsx", "checkThisCreditReceiptAgain"],
  ["wallet/request-dialog.tsx", "checkAgain"],
  // A pending supplier order's only step.
  ["shop/supplier-delivery.tsx", "checkRequiredAction"],
])("restores jade on %s %s", (file, key) => {
  expect(variantOf(file, key)).toBe("primary");
});

it.each([
  "orders/admin-workspace",
  "orders/detail",
  "fulfillment/booster-workspace",
  "submissions/workspace",
  "resale/inventory",
  "shop/editor",
  "news/editor",
  "site/editor",
])("hides the details of %s behind the one shared notice (#919)", (file) => {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant table path
  const source = readFileSync(`app/${file}.tsx`, "utf8");
  expect(source.match(/<HiddenDetails\b/g)).toHaveLength(1);
});

it.each([
  // Per-row actions: jade on every row would break one primary per view.
  ["shop/supplier-delivery.tsx", "copyCodeNumber"],
  // payments evidence "Use payment … for reconciliation" is a text link
  // (finance-link-button) in the #570 dialog, so it carries no variant.
  ["support/deliveries.tsx", "retryDelivery"],
  // The view keeps another jade action (Send, Open messages, a form
  // submit, Import private catalog, Sell your account).
  ["earnings/history.tsx", "retryAgreementHistory"],
  ["support/forms/card.tsx", "cancelForm"],
  ["support/forms/card.tsx", "revealProtectedDetails"],
  ["support/order-messages.tsx", "retryOrderSupport"],
  ["orders/order-timeline.tsx", "tryLoadingActivityAgain"],
  ["orders/customer-workspace.tsx", "retryQuoteComparison"],
  ["shop/delivery-evidence.tsx", "retryEvidenceList"],
  ["shop/list.tsx", "retryGameChoices"],
  ["suppliers/automation-template.tsx", "retryTemplates"],
  ["resale/market-games.tsx", "retryGameChoices"],
  ["media/intake-image.tsx", "retryUploadAccess"],
])("keeps %s %s secondary", (file, key) => {
  expect(variantOf(file, key)).toBe("secondary");
});

// Jade unless the view already shows another jade step.
it.each([
  [
    "orders/detail.tsx",
    "checkOrderAccessAgain",
    'verification === "recent_auth_required" ? "secondary" : "primary"',
  ],
])("gives %s %s jade only when nothing else is", (file, key, rule) => {
  expect(variantOf(file, key)).toBe(rule);
});
