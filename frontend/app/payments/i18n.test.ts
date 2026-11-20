import { expect, it } from "vitest";
import { createTranslator } from "../i18n/runtime";
import {
  paymentTitle,
  instructionMessage,
  effectiveInstructionStatus,
} from "./presentation";
import { recipientIssues } from "./transfer-validation";
const t = createTranslator("fr", {
  fr: {
    payments: {
      presentation: {
        paymentVerified: "Paiement vérifié",
        doNotSendUsingExpiredInstructionsIf:
          "N’utilisez pas ces instructions expirées.",
      },
      transferValidation: {
        enterTheCompleteWalletAddressFor:
          "Saisissez l’adresse complète du portefeuille.",
      },
    },
  },
});
it("localizes confirmed state without turning an expiry into a confirmation", () => {
  expect(paymentTitle("settled", "", false, t)).toBe("Paiement vérifié");
  expect(instructionMessage("expired", false, t)).toBe(
    "N’utilisez pas ces instructions expirées.",
  );
  expect(
    effectiveInstructionStatus(
      {
        instruction_status: "expired",
        expires_at: "2026-11-13T10:00:00Z",
        deposit: null,
      },
      Date.parse("2026-11-13T11:00:00Z"),
      false,
    ),
  ).toBe("expired");
});
it("localizes recipient validation without changing field paths or address rules", () => {
  expect(recipientIssues("bad", "", t)).toEqual([
    {
      path: "address",
      message: "Saisissez l’adresse complète du portefeuille.",
    },
  ]);
  expect(recipientIssues("0x1234567890abcdef", "", t)).toEqual([]);
});
