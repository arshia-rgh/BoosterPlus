import { expect, it } from "vitest";
import { isAmount } from "../ui/money";
import { networkLabel } from "./routes";

// AB1/AB2: a network code reads as its name; only numbers get money styling.
it("names known networks, the wallet, and upper-cases an unknown code", () => {
  expect(networkLabel("bsc")).toBe("BNB Smart Chain (BEP20)");
  expect(networkLabel("wallet")).toBe("PLAYORA wallet");
  expect(networkLabel("xyz")).toBe("XYZ");
});
it("treats only numeric text as an amount", () => {
  for (const value of ["12.99", "1,250.00", " 7 "])
    expect(isAmount(value)).toBe(true);
  for (const value of ["Ready", "", "USD 1", "Standard"])
    expect(isAmount(value)).toBe(false);
});
