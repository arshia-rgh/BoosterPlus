import { expect, it } from "vitest";
import { readSection, sectionLocation } from "./record-section";

it("gives customer order sections their own paths and keeps old links working", () => {
  expect(readSection("/orders/abc/payment", "")).toBe("payment");
  expect(readSection("/orders/abc", "?section=help")).toBe("help");
  expect(readSection("/orders/abc", "")).toBeNull();
  expect(
    sectionLocation("/orders/abc", "?section=help&x=1", "payment"),
  ).toEqual({ pathname: "/orders/abc/payment", search: "?x=1" });
  expect(sectionLocation("/orders/abc/payment", "", "overview")).toEqual({
    pathname: "/orders/abc",
    search: "",
  });
});

it("keeps staff and booster records on the query form", () => {
  expect(readSection("/admin/orders/abc", "?section=help")).toBe("help");
  expect(sectionLocation("/booster/orders/abc", "", "help")).toEqual({
    pathname: "/booster/orders/abc",
    search: "?section=help",
  });
});
