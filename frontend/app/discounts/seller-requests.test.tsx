import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import {
  difference,
  SellerRequestQueue,
  SellerRequestReview,
} from "./seller-requests";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { signedUSD } from "../wallet/signed";
import { requestID, sellerRequest } from "./test-data";

import { PageHeader, PageTitleProvider } from "../ui/page-header";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
function open(request = sellerRequest()) {
  vi.mocked(get).mockResolvedValue(request);
  const router = createMemoryRouter(
    [
      {
        path: "/admin/discounts/requests/:id",
        element: <SellerRequestReview />,
      },
    ],
    { initialEntries: [`/admin/discounts/requests/${requestID}`] },
  );
  render(
    <PageTitleProvider note={<p>Not sent.</p>}>
      <PageHeader title="Discounts" />
      <RouterProvider router={router} />
    </PageTitleProvider>,
  );
}

it("shows exact now and if-approved figures and approves with recent verification", async () => {
  vi.mocked(post).mockResolvedValue(
    sellerRequest({ state: "approved", view: "live", version: 2 }),
  );
  open();
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Seller discount request",
    }),
  ).toBeVisible();
  // The page's own note stays under the record's title (#862).
  expect(screen.getAllByText("Not sent.")).toHaveLength(1);
  expect(screen.getByText(/^Mythical Glory · 132 heroes · /)).toBeVisible();
  // Card #638: the subtitle is one message with game, sent and expiry.
  expect(
    screen.getByText(
      /^Mythical Glory · 132 heroes · MLBB · Sent .+ · Expires .+$/,
    ),
  ).toBeVisible();
  expect(screen.getByText("Waiting for review")).toBeVisible();
  const figures = screen.getByRole("table");
  const buyer = within(figures).getByRole("row", { name: /Buyer pays/ });
  expect(buyer).toHaveTextContent("USD 210.00");
  expect(buyer).toHaveTextContent("USD 189.00");
  expect(buyer).toHaveTextContent("−USD 21.00");
  // Each payout cell names its asset by its short symbol (the full route
  // label stays in the row header), like the USD rows above.
  expect(
    within(figures)
      .getByRole("row", { name: /Payout amount/ })
      .querySelectorAll("td .staff-money"),
  ).not.toHaveLength(0);
  for (const cell of within(figures)
    .getByRole("row", { name: /Payout amount/ })
    .querySelectorAll("td .staff-money"))
    expect(cell).toHaveTextContent(/^[\d.]+ USDT$/);
  expect(figures).toHaveTextContent("162.000000 USDT");
  // The short symbol is safe because the row names the chain.
  expect(
    within(figures).getByRole("row", { name: /Payout amount/ }),
  ).toHaveTextContent("USDT on BNB Smart Chain (BEP20) · agreement rate");
  expect(figures).toHaveTextContent("PLAYORA commission");
  const customers = screen.getByRole("region", {
    name: "Buyer preview",
  });
  expect(customers).toHaveTextContent(/Discounted price,? USD 189\.00/);
  expect(customers).toHaveTextContent("Original price USD 210.00");
  expect(customers).toHaveTextContent("−10%");
  expect(screen.getByRole("link", { name: "Open listing" })).toHaveAttribute(
    "href",
    expect.stringContaining("/admin/accounts/"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Approve discount" }));
  expect(
    await screen.findByText("Discount approved. The listing price is updated."),
  ).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    `/admin/seller-discounts/${requestID}/approve`,
    { version: 1, note: "" },
    expect.anything(),
  );
  expect(
    screen.queryByRole("button", { name: "Approve discount" }),
  ).not.toBeInTheDocument();
});

it("requires a reason to reject and keeps Reject available while reserved", async () => {
  vi.mocked(post).mockResolvedValue(
    sellerRequest({
      state: "rejected",
      view: "rejected",
      decision_note: "Price is already low.",
    }),
  );
  open(sellerRequest({ view: "on_hold", reservation_state: "reserved" }));
  const approve = await screen.findByRole("button", {
    name: "Approve discount",
  });
  expect(approve).toBeDisabled();
  expect(approve.closest("[data-edit-entry]")).not.toBeNull();
  expect(screen.getByRole("note")).toHaveAttribute("data-phone-only");
  expect(approve).toHaveAccessibleDescription(
    "A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.",
  );
  const reason = screen.getByLabelText("Reason for the seller");
  expect(reason.closest("[data-edit-entry]")).not.toBeNull();
  expect(
    screen
      .getByRole("button", { name: "Reject request" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(screen.getByRole("button", { name: "Reject request" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Reject request" }));
  expect(screen.getByText("Add a reason for the seller.")).toBeVisible();
  expect(reason).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(reason, { target: { value: "  Price is already low.  " } });
  fireEvent.click(screen.getByRole("button", { name: "Reject request" }));
  const savedReason = await screen.findByText(
    "Reason for the seller: “\u2068Price is already low.\u2069”",
  );
  expect(savedReason).toBeVisible();
  expect(savedReason.closest("[data-edit-entry]")).toBeNull();
  expect(screen.queryByRole("note")).toBeNull();
  expect(post).toHaveBeenCalledWith(
    `/admin/seller-discounts/${requestID}/reject`,
    { version: 1, note: "Price is already low." },
    expect.anything(),
  );
});

it("explains a changed request and shows closed requests without actions", async () => {
  const conflict = new APIError("changed");
  conflict.status = 409;
  vi.mocked(post).mockRejectedValue(conflict);
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: "Approve discount" }),
  );
  expect(
    await screen.findByText(
      "This request changed since you opened it. It may have been reserved, sold or withdrawn.",
    ),
  ).toBeVisible();
  // Assertive: the wrapper is an alert, not only the warning's polite status.
  expect(
    screen
      .getByText(/This request changed since you opened it/)
      .closest(".ui-note")?.parentElement,
  ).toHaveAttribute("role", "alert");
  vi.mocked(get).mockResolvedValue(
    sellerRequest({ state: "closed", view: "closed" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Reload request" }));
  expect(
    await screen.findByText("This request is closed. No action is needed."),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Reject request" })).toBeNull();
});

it("clears the changed-request alert once the request loads again, even at the same version", async () => {
  const conflict = new APIError("changed");
  conflict.status = 409;
  vi.mocked(post).mockRejectedValue(conflict);
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: "Approve discount" }),
  );
  await screen.findByText(/This request changed since you opened it/);
  // A failed reload keeps the explanation on screen.
  vi.mocked(get).mockRejectedValueOnce(new APIError("Down"));
  fireEvent.click(screen.getByRole("button", { name: "Reload request" }));
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(2);
  });
  // Let the rejected read settle before checking the alert survived it.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(
    screen.getByText(/This request changed since you opened it/),
  ).toBeVisible();
  // A 409 for a reserved or ended listing keeps the version: the same
  // version, loaded again, still clears the old explanation.
  vi.mocked(get).mockResolvedValue(sellerRequest());
  fireEvent.click(screen.getByRole("button", { name: "Reload request" }));
  await waitFor(() => {
    expect(
      screen.queryByText(/This request changed since you opened it/),
    ).toBeNull();
  });
  expect(
    screen.getByRole("button", { name: "Approve discount" }),
  ).toBeInTheDocument();
});
it("separates original, current and proposed amounts on replacement requests", async () => {
  const original = sellerRequest();
  open(
    sellerRequest({
      figures: {
        ...original.figures,
        current: {
          ...original.figures.now,
          buyer_total_minor: "19950",
          base_minor: "19000",
          seller_fee_minor: "1900",
          net_minor: "17100",
          net_amount: "171.000000",
        },
      },
    }),
  );
  const table = await screen.findByRole("table");
  expect(
    within(table).getByRole("columnheader", { name: "Original agreement" }),
  ).toBeVisible();
  expect(
    within(table).getByRole("columnheader", { name: "Current" }),
  ).toBeVisible();
  expect(
    within(table).getByRole("row", { name: /Buyer pays/ }),
  ).toHaveTextContent("USD 210.00USD 199.50USD 189.00");
  // Each money row is named by its label for screen readers.
  expect(
    within(table).getByRole("rowheader", { name: /Buyer pays/ }),
  ).toBeVisible();
  expect(
    within(table).getByRole("rowheader", { name: /Payout amount/ }),
  ).toBeVisible();
  expect(
    within(table).queryByRole("columnheader", { name: "Change from original" }),
  ).toBeNull();
  fireEvent.click(screen.getByText("Seller consent", { exact: true }));
  expect(screen.getByText(original.figures.consent_text)).toBeVisible();
  expect(screen.queryByText(/payout immediately/)).toBeNull();
});

it("keeps the way back on a later page of seller requests that came back empty", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], next: "" });
  const router = createMemoryRouter(
    [
      {
        path: "/admin/discounts",
        element: <SellerRequestQueue after="cursor-2" />,
      },
    ],
    { initialEntries: ["/admin/discounts?tab=requests&after=cursor-2"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole("heading", { name: "No seller requests waiting" }),
  ).toBeVisible();
  const pages = screen.getByRole("navigation", {
    name: "Seller requests pages",
  });
  fireEvent.click(within(pages).getAllByRole("link")[0] as HTMLElement);
  await waitFor(() => {
    expect(router.state.location.search).toBe("?tab=requests");
  });
});

it("strikes the replaced price and keeps the arrow with the proposed one", async () => {
  vi.mocked(get).mockResolvedValue({ items: [sellerRequest()], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/discounts", element: <SellerRequestQueue after="" /> }],
    { initialEntries: ["/admin/discounts?tab=requests"] },
  );
  render(<RouterProvider router={router} />);
  const row = (await screen.findAllByRole("row"))[1] as HTMLElement;
  const was = within(row).getAllByText("USD 210.00")[0] as HTMLElement;
  expect(was.tagName).toBe("S");
  expect(was).toHaveClass("seller-change-was");
  const next = within(row).getByText("USD 189.00");
  expect(next.closest(".seller-change-next")).toHaveTextContent(
    "→ Proposed USD 189.00",
  );
  // Card #638: the game and kind are one message.
  expect(within(row).getByText("MLBB · Seller consignment")).toBeVisible();
});
it("draws a wallet (USD) payout like the other USD rows", async () => {
  const request = sellerRequest();
  request.figures.currency = "usd";
  request.figures.network = "wallet";
  delete request.figures.asset_label;
  open(request);
  const row = within(await screen.findByRole("table")).getByRole("row", {
    name: /Payout amount/,
  });
  const cells = row.querySelectorAll("td .staff-money");
  expect(cells).toHaveLength(2);
  expect(cells[0]).toHaveTextContent(/^USD 180\.00$/);
  expect(cells[1]).toHaveTextContent(/^USD 162\.00$/);
});

it("keeps the title and offers a secondary Try again when the request fails to load (#654)", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(Object.assign(new APIError("Down"), { status: 503 }))
    .mockResolvedValue(sellerRequest());
  const router = createMemoryRouter(
    [
      {
        path: "/admin/discounts/requests/:id",
        element: <SellerRequestReview />,
      },
    ],
    { initialEntries: [`/admin/discounts/requests/${requestID}`] },
  );
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This request didn’t load.",
  );
  // Inside the staff page, so the notice takes the staff sizes.
  expect(screen.getByRole("alert").closest(".staff-page")).not.toBeNull();
  expect(
    screen.getByRole("heading", { level: 1, name: "Seller discount request" }),
  ).toBeVisible();
  const retry = screen.getByRole("button", { name: "Try again" });
  expect(retry).toHaveAttribute("data-variant", "secondary");
  expect(
    screen.getByRole("link", { name: "Back to seller requests" }),
  ).toBeVisible();
  fireEvent.click(retry);
  await waitFor(() => {
    expect(screen.queryByRole("alert")).toBeNull();
  });
  expect(get).toHaveBeenCalledTimes(2);
});

// #1050: the sign belongs to the number, as on the finance pages (#570), so
// right to left it reads "USD -21.00", never "USD 21.00-".
it.each(SUPPORTED_LOCALES)(
  "signs the change like the finance pages in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["discounts"]),
      "discounts",
    );
    expect(difference("21000", "18900", t, locale)).toBe(
      signedUSD("-2100", locale),
    );
    expect(difference("18900", "21000", t, locale)).toBe(
      signedUSD("2100", locale),
    );
    expect(difference("18900", "18900", t, locale)).toBe(
      t("sellerRequests.noChange"),
    );
    if (locale === "ar") {
      // The signed figure is isolated left to right after the code.
      expect(difference("21000", "18900", t, locale)).toMatch(
        /^\u200f?\u2066-21\.00\u2069\sUSD$/,
      );
      expect(difference("18900", "21000", t, locale)).toMatch(
        /^\u200f?\u2066\+21\.00\u2069\sUSD$/,
      );
    }
  },
);

it("shows the Arabic change column with the sign beside its number", async () => {
  vi.mocked(get).mockResolvedValue(sellerRequest());
  const router = createMemoryRouter(
    [
      {
        path: "/admin/discounts/requests/:id",
        element: <SellerRequestReview />,
      },
    ],
    { initialEntries: [`/admin/discounts/requests/${requestID}`] },
  );
  render(
    <I18nProvider
      locale="ar"
      resources={await loadResources("ar", ["discounts", "ui", "admin"])}
    >
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  const figures = await screen.findByRole("table");
  const changes = [...figures.querySelectorAll("td .staff-num")].map(
    (cell) => cell.textContent,
  );
  expect(changes).toContain(signedUSD("-2100", "ar"));
  for (const change of changes) expect(change).not.toMatch(/[-\u2212]$/);
});
