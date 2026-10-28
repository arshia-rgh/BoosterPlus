import { expect, it } from "vitest";
import {
  plainDecimal,
  routingPriceEvidence,
  routingComparison,
} from "./routing-api";
import {
  routingSource,
  routingCatalog,
} from "../../tests/fixtures/suppliers/routing";

it("keeps provider precision without floating-point conversion", () => {
  expect(plainDecimal("4.000000000000000001")).toBe("4.000000000000000001");
  expect(plainDecimal("12345e-4")).toBe("1.2345");
  expect(plainDecimal("1e-19")).toBeNull();
  expect(plainDecimal("0001.2500E+2")).toBe("125");
  expect(plainDecimal("1e-18")).toBe("0.000000000000000001");
  for (const invalid of [
    "",
    ".1",
    "1.",
    "1.2.3",
    "1e",
    "1e+",
    "1e1e1",
    "1e001",
    "1e19",
    "1e12",
    " 1",
    "-1",
  ])
    expect(plainDecimal(invalid)).toBeNull();
});
it("prices the highest available unit cost at the first valid common quantity", () => {
  const first = routingSource(),
    second = routingSource();
  first.offer.quantity = second.offer.quantity = {
    kind: "multiple",
    min: "3",
    max: "10",
    step: "2",
  };
  first.offer.cost = "0.20";
  second.offer.cost = "0.40";
  expect(routingPriceEvidence([first, second])).toEqual({
    quantity: "4",
    cost: "0.4",
  });
  second.offer.available = false;
  expect(routingPriceEvidence([first, second])).toEqual({
    quantity: "4",
    cost: "0.2",
  });
});
it("does not invent compatible quantity ranges or a price without evidence", () => {
  const first = routingSource(),
    second = routingSource();
  first.offer.quantity = { kind: "multiple", min: "3", max: "3", step: "2" };
  expect(routingPriceEvidence([first])).toBeNull();
  expect(routingPriceEvidence([first, second])).toBeNull();
  second.offer.available = false;
  expect(routingPriceEvidence([second])).toEqual({ quantity: "1", cost: null });
});
it("treats similar names and amounts as unconfirmed manual evidence", () => {
  const catalog = routingCatalog(),
    source = routingSource();
  if (!catalog.identity) throw new Error("fixture");
  const comparison = routingComparison(
    catalog.identity,
    "Mobile Legends",
    source,
    source,
  );
  for (const fact of [
    comparison.game,
    comparison.edition,
    comparison.benefit,
    comparison.units,
    comparison.region,
    comparison.delivery,
    comparison.conditions,
  ])
    expect(fact.state).toBe("review");
  expect(comparison.quantity.state).toBe("matches");
});
