import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import List, { meta as listMeta } from "./discounts-admin";
import New, { meta as newMeta } from "./discounts-admin-new";
import Record, { meta as recordMeta } from "./discounts-admin-record";
import Request, { meta as requestMeta } from "./discounts-admin-request";

vi.mock("../identity/identity", () => ({
  default: ({
    title,
    capability,
    children,
    action,
  }: {
    title: string;
    capability: string;
    children: ReactNode;
    action?: ReactNode;
  }) => (
    <>
      <h1>
        {title} {capability}
      </h1>
      {action}
      {children}
    </>
  ),
}));
vi.mock("../discounts/admin-list", () => ({
  DiscountsLead: () => null,
  DiscountsList: () => <p>Discount list child</p>,
  NewDiscountLink: () => <a href="/admin/discounts/new">New discount</a>,
}));
vi.mock("../discounts/record", () => ({
  NewDiscount: () => <p>New discount child</p>,
  DiscountRecord: () => <p>Discount record child</p>,
}));
vi.mock("../discounts/seller-requests", () => ({
  SellerRequestReview: () => <p>Seller request child</p>,
}));

it.each([
  [List, listMeta, "Discounts", "Discount list child"],
  [New, newMeta, "New discount", "New discount child"],
  [Record, recordMeta, "Discount", "Discount record child"],
  [Request, requestMeta, "Seller discount request", "Seller request child"],
] as const)(
  "mounts %#: the discount page behind the admin identity",
  (Page, meta, title, child) => {
    render(<Page />);
    expect(
      screen.getByRole("heading", { name: `${title} admin` }),
    ).toBeInTheDocument();
    expect(screen.getByText(child)).toBeInTheDocument();
    expect(meta()).toEqual([{ title: `${title} — PLAYORA` }]);
  },
);

it("puts New discount beside the Discounts heading (04 §14.1 A)", () => {
  render(<List />);
  expect(screen.getByRole("link", { name: "New discount" })).toHaveAttribute(
    "href",
    "/admin/discounts/new",
  );
});
