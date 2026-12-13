import { afterEach, expect, it, vi } from "vitest";
import { restoreRow } from "./admin-list";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function row(top: number, height = 40) {
  document.body.innerHTML = `<table><tbody><tr data-order-id="o1"><td><a class="data-table-row-link" href="/admin/orders/o1">Order</a></td></tr></tbody></table>`;
  const element = document.querySelector<HTMLElement>("tr");
  if (!element) throw new Error("row not rendered");
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    top,
    height,
    bottom: top + height,
    left: 0,
    right: 100,
    width: 100,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });
  return element;
}

it("puts the row back where it was on screen and focuses its link (R-090, G2)", () => {
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(900);
  const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  row(1200);
  expect(restoreRow({ id: "o1", top: 466 })).toBe(true);
  expect(scroll).toHaveBeenCalledWith({ top: 1200 - 466, behavior: "instant" });
  expect(document.activeElement).toHaveClass("data-table-row-link");
});

it("centres the row in the window when its old place no longer fits", () => {
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(900);
  const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  row(2000);
  // An old place above the window or below the fold. Nothing is pinned
  // above the page (--sticky-top 0: the header scrolls away, #558).
  restoreRow({ id: "o1", top: -10 });
  const centred = (900 - 40) / 2;
  expect(scroll).toHaveBeenLastCalledWith({
    top: 2000 - centred,
    behavior: "instant",
  });
  restoreRow({ id: "o1", top: 880 });
  expect(scroll).toHaveBeenLastCalledWith({
    top: 2000 - centred,
    behavior: "instant",
  });
});

it("does nothing when the row is gone", () => {
  const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  document.body.innerHTML = "";
  expect(restoreRow({ id: "missing", top: 300 })).toBe(false);
  expect(scroll).not.toHaveBeenCalled();
});
