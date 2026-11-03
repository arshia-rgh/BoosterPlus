import { describe, expect, it } from "vitest";
import { walletAmount } from "./amount";

describe("wallet obligation amounts", () => {
  it("uses two decimals without rounding accepted historical precision", () => {
    expect(walletAmount("10.570000")).toBe("10.57");
    expect(walletAmount("10.000000")).toBe("10.00");
    expect(walletAmount("10.5")).toBe("10.50");
    expect(walletAmount("10.570001")).toBe("10.570001");
  });
});
