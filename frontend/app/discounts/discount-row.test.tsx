import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get } from "../identity/api";
import {
  DiscountBadges,
  DiscountRow,
  RowDiscountBadge,
  RowRequestBadge,
  SellerRequestBanner,
} from "./discount-row";
import { effective, listingID, rule, sellerRequest, shopID } from "./test-data";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
function row(kind: "shop_product" | "package" = "shop_product", ref = shopID) {
  render(
    <MemoryRouter initialEntries={["/admin/shop/x?section=variants"]}>
      <DiscountRow kind={kind} itemRef={ref} label="the product" />
    </MemoryRouter>,
  );
}

it("shows the winning discount, both prices and a Manage link", async () => {
  vi.mocked(get).mockResolvedValue(effective());
  row();
  expect(
    await screen.findByText(
      "Autumn boost sale · Boost services · until 31 Oct. Customers pay USD 38.25 instead of USD 45.00.",
    ),
  ).toBeVisible();
  expect(screen.getByText("15% off")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Manage discount Autumn boost sale" }),
  ).toHaveAttribute("href", `/admin/discounts/${rule().id}`);
  expect(
    screen.getByText(
      "Editing the base price here updates the discounted price automatically.",
    ),
  ).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    `/admin/discounts/effective?kind=shop_product&ref=${shopID}`,
    expect.anything(),
    expect.anything(),
  );
});

it("explains a floor clamp with the configured and actual percent", async () => {
  vi.mocked(get).mockResolvedValue(
    effective({
      price: {
        currency: "USD",
        amount_minor: "188",
        original_minor: "200",
        discount: { percent_off: 6, amount_off_minor: "12", token: "t" },
      },
      discount: rule({
        definition: { ...rule().definition, name: "Shop week" },
      }),
      floor_reason: "supplier_cost",
      configured_percent: 15,
    }),
  );
  row();
  expect(
    await screen.findByText(
      "Shop week (15%) · limited to 6% by supplier cost. Customers pay USD 1.88 instead of USD 2.00.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText(
      "Supplier items never sell below cost; the discount shrinks automatically when the cost rises.",
    ),
  ).toBeVisible();
});

it("offers Add a discount with the item preselected, or explains unpublished items", async () => {
  vi.mocked(get).mockResolvedValueOnce({
    ...effective(),
    discount: undefined,
    price: { currency: "USD", amount_minor: "4500" },
  });
  row("package", "g/mythic");
  expect(await screen.findByText("No discount on this item.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Add a discount" })).toHaveAttribute(
    "href",
    "/admin/discounts/new?kind=package&ref=g%2Fmythic",
  );
  const missing = new APIError("missing");
  missing.status = 404;
  vi.mocked(get).mockRejectedValueOnce(missing);
  row("shop_product", "other");
  expect(
    await screen.findByText(
      "Discounts can be added after this item is published.",
    ),
  ).toBeVisible();
});

it("marks list rows only when a live rule lowers them, and flags seller requests", async () => {
  vi.mocked(get).mockImplementation((path: string) => {
    if (path.startsWith("/admin/discounts?"))
      return Promise.resolve({ items: [rule()], next: "", seller_requests: 1 });
    if (path.startsWith("/admin/seller-discounts"))
      return Promise.resolve({
        items: [sellerRequest()],
        pending_count: 1,
        next: "",
      });
    return Promise.resolve(effective());
  });
  render(
    <MemoryRouter>
      <DiscountBadges category="accounts" requests>
        <RowDiscountBadge kind="account_listing" itemRef="owned" />
        <RowDiscountBadge
          kind="account_listing"
          itemRef="draft"
          enabled={false}
        />
        <RowRequestBadge listingId={listingID} />
        <RowRequestBadge listingId="other" />
      </DiscountBadges>
      <SellerRequestBanner listingId={listingID} />
    </MemoryRouter>,
  );
  expect(await screen.findByText("15% off")).toBeVisible();
  expect(screen.getByText("Discount request")).toBeVisible();
  expect(
    await screen.findByText("The seller asked for 10% off."),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Review the 10% discount request" }),
  ).toBeVisible();
  await waitFor(() => {
    expect(
      vi.mocked(get).mock.calls.filter(([path]) => path.includes("/effective")),
    ).toHaveLength(1);
  });
  expect(screen.getAllByText("15% off")).toHaveLength(1);
});

it("skips per-row checks when no live rule exists in the category", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], next: "", seller_requests: 0 });
  render(
    <MemoryRouter>
      <DiscountBadges category="shop">
        <RowDiscountBadge kind="shop_product" itemRef={shopID} />
      </DiscountBadges>
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(1);
  });
  expect(screen.queryByText(/% off/)).toBeNull();
});

it("checks in the loaded strip's shape, a row then the hint (round 13, M2)", () => {
  vi.mocked(get).mockReturnValue(new Promise(() => {}));
  const { container } = render(
    <MemoryRouter initialEntries={["/admin/accounts/x?section=details"]}>
      <DiscountRow
        kind="account_listing"
        itemRef={listingID}
        label="the listing"
      />
    </MemoryRouter>,
  );
  const slot = container.querySelector(".discount-row-slot");
  expect(slot?.children[0]).toHaveAttribute("data-state", "checking");
  expect(slot?.children[0]).toHaveAttribute("aria-hidden", "true");
  expect(slot?.children[1]).toHaveTextContent("Checking discounts…");
  expect(screen.getByRole("status")).toHaveTextContent("Checking discounts…");
});
