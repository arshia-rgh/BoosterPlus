import { expect, it } from "vitest";
import { createFormatters } from "./format";

it.each([
  ["en", "9007199254740993.000000000000000001"],
  [
    "ar",
    new Intl.NumberFormat("ar").resolvedOptions().numberingSystem === "arab"
      ? "٩٠٠٧١٩٩٢٥٤٧٤٠٩٩٣٫٠٠٠٠٠٠٠٠٠٠٠٠٠٠٠٠٠١"
      : "9007199254740993.000000000000000001",
  ],
  ["fr", "9007199254740993,000000000000000001"],
  ["id", "9007199254740993,000000000000000001"],
  ["ja", "9007199254740993.000000000000000001"],
  ["zh-Hans", "9007199254740993.000000000000000001"],
  ["ru", "9007199254740993,000000000000000001"],
] as const)("preserves every decimal digit in %s", (locale, expected) => {
  expect(
    createFormatters(locale).formatDecimal(
      "9007199254740993.000000000000000001",
    ),
  ).toBe(expected);
});
it("keeps negative fractions, trailing precision and unknown text", () => {
  const f = createFormatters("fr");
  expect(f.formatDecimal("-0.000000000000000001")).toBe(
    "-0,000000000000000001",
  );
  expect(f.formatDecimal("12.3400")).toBe("12,3400");
  expect(f.formatDecimal("0x42")).toBe("0x42");
  expect(f.formatDecimal("1e3")).toBe("1e3");
  expect(f.formatDecimal("9007199254740993.01", { useGrouping: true })).toBe(
    "9 007 199 254 740 993,01",
  );
});
