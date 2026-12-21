import { expect, it, vi } from "vitest";

// Engines that give Arabic its own digits (numbering "arab") still show the sign.
vi.mock("./model", async (original) => ({
  ...(await original<typeof import("./model")>()),
  usd: (value: string) =>
    new Intl.NumberFormat("ar-u-nu-arab", {
      style: "currency",
      currency: "USD",
      currencyDisplay: "code",
    }).format(Number(value) / 100),
}));

it("keeps the sign with Arabic-Indic digits", async () => {
  const { signedUSD } = await import("./activity");
  expect(signedUSD("-4300", "ar")).toContain("\u2066-٤٣٫٠٠\u2069");
  expect(signedUSD("4300", "ar")).toContain("\u2066+٤٣٫٠٠\u2069");
});
