import { expect, it } from "vitest";
import { orderListCrumb } from "./admin-views";

it("names the order view in the breadcrumb whatever the sort or page (card #150)", () => {
  expect(
    orderListCrumb("state=submitted&sort=waiting&dir=asc&after=abc&offset=50"),
  ).toEqual({
    label: "Needs quote",
    href: "/admin/orders?state=submitted&sort=waiting&dir=asc&after=abc&offset=50",
  });
  // All orders, only re-sorted, adds no crumb.
  expect(orderListCrumb("sort=updated&dir=asc")).toBeUndefined();
  expect(orderListCrumb("search=mlbb&sort=updated")?.label).toBe(
    "Filtered orders",
  );
});
