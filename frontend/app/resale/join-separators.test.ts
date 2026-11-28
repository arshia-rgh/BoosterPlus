import { expect, it } from "vitest";
import { joinSeparators } from "./account-presentation";

it("keeps a title's separator off the start of a wrapped line (uxpro N-8)", () => {
  expect(joinSeparators("Mythic account · Collector collection")).toBe(
    "Mythic account · Collector collection",
  );
  expect(joinSeparators("A · B · C")).toBe("A · B · C");
  expect(joinSeparators("No separator")).toBe("No separator");
});
