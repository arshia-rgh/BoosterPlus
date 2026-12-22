import { expect, it } from "vitest";
import { signedUSD } from "./activity";
import { usd } from "./model";

it("puts a gain's plus where the locale puts a loss's minus", () => {
  expect(signedUSD("5100")).toBe("+USD 51.00");
  expect(signedUSD("-4300")).toBe(usd("-4300"));
  expect(signedUSD("0")).toBe(usd("0"));
  // Right to left, the signed figure is isolated inside the plain amount, so it
  // reads code-first like every unsigned amount beside it.
  expect(signedUSD("5100", "ar")).toBe(
    usd("5100", "ar").replace("51.00", "\u2066+51.00\u2069"),
  );
  expect(signedUSD("-4300", "ar")).toBe(
    usd("4300", "ar").replace("43.00", "\u2066-43.00\u2069"),
  );
  expect(signedUSD("0", "ar")).toBe(usd("0", "ar"));
});
