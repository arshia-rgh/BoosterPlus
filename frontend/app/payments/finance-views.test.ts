import { expect, it } from "vitest";
import { financeDocumentTitle, financeTitle } from "./finance-views";

it("names the h1 by the view and adds Finance only to the document title", () => {
  expect(financeTitle(undefined)).toBe("Finance");
  expect(financeTitle("withdrawals")).toBe("Withdrawals");
  expect(financeDocumentTitle("withdrawals")).toBe("Withdrawals · Finance");
  // Refunds has its own sidebar module, so it stands alone.
  expect(financeTitle("cases")).toBe("Refunds");
  expect(financeDocumentTitle("cases")).toBe("Refunds");
  expect(financeTitle("unknown")).toBe("Finance");
  expect(financeDocumentTitle(undefined)).toBe("Finance");
});
