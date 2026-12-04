import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { get, post, APIError } from "../identity/api";
import Coupons from "./coupons";
import { LanguageSelector } from "../i18n/selector";
import { Link } from "../portal-router";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

it("keeps a coupon draft through language selection and guards a real departure", async () => {
  vi.mocked(get).mockResolvedValue({ coupons: [], next: "" });
  const router = createMemoryRouter(
    [
      {
        path: "/admin/coupons",
        element: (
          <>
            <LanguageSelector />
            <Coupons />
            <Link to="/admin">Leave</Link>
          </>
        ),
      },
      { path: "/admin", element: <main /> },
    ],
    { initialEntries: ["/admin/coupons?lang=en"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText("No coupons have been configured.");
  fireEvent.click(screen.getByRole("button", { name: "New coupon" }));
  fireEvent.change(screen.getByLabelText("Coupon name"), {
    target: { value: "Unsaved coupon" },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
    target: { value: "fr" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?lang=fr");
  });
  expect(screen.getByLabelText("Coupon name")).toHaveValue("Unsaved coupon");
  fireEvent.click(screen.getByRole("link", { name: "Leave" }));
  await screen.findByRole("alert");
  expect(router.state.location.pathname).toBe("/admin/coupons");
  document.cookie = "playora_locale=; Max-Age=0; Path=/";
});
it("distinguishes load failure from empty and resets visible scope only on explicit current-revision load", async () => {
  const definition = {
    code: "FIXTURE",
    name: "Fixture coupon",
    enabled: false,
    kind: "percentage",
    value: "5",
    currency: "USD",
    starts_at: "2026-09-28T00:00:00Z",
    ends_at: "2026-10-28T00:00:00Z",
    minimum_subtotal: "0",
    maximum_discount: "",
    global_limit: 0,
    customer_limit: 1,
    games: ["old-game"],
    services: ["old-service"],
    packages: [],
    categories: ["boosting"],
  };
  const old = { id: "coupon", version: 1, definition };
  vi.mocked(get)
    .mockRejectedValueOnce(new APIError("Temporary outage"))
    .mockResolvedValueOnce({ coupons: [old], next: "" })
    .mockResolvedValueOnce({
      coupons: [
        {
          ...old,
          version: 2,
          definition: {
            ...definition,
            games: ["current-game"],
            services: ["current-service"],
          },
        },
      ],
    });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText("Temporary outage");
  expect(
    screen.queryByText("No coupons have been configured."),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh coupon list" }));
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.change(screen.getByLabelText("Eligible game slugs"), {
    target: { value: "unsaved-game" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Check current coupon revision" }),
  );
  await screen.findByRole("region", { name: "Newer coupon revision" });
  expect(screen.getByLabelText("Eligible game slugs")).toHaveValue(
    "unsaved-game",
  );
  expect(screen.getByRole("button", { name: "Save coupon" })).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard local changes and load current coupon",
    }),
  );
  expect(screen.getByLabelText("Eligible game slugs")).toHaveValue(
    "current-game",
  );
  expect(screen.getByLabelText("Eligible service keys")).toHaveValue(
    "current-service",
  );
});
it("names invalid coupon fields and preserves raw numbers without sending a stale valid limit", async () => {
  vi.mocked(get).mockResolvedValue({ coupons: [], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText("No coupons have been configured.");
  fireEvent.click(screen.getByRole("button", { name: "New coupon" }));
  fireEvent.change(screen.getByLabelText("Coupon name"), {
    target: { value: "Keep my coupon" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save coupon" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Coupon code")).toHaveFocus(),
  );
  expect(screen.getByLabelText("Coupon name")).toHaveValue("Keep my coupon");
  expect(
    screen.getByRole("link", { name: /Coupon code: Use 3–40/ }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("marks New coupon and Edit as phone-hidden entries and offers a read-only View (R-088, G1)", async () => {
  vi.mocked(get).mockResolvedValue({
    coupons: [
      {
        id: "c1",
        version: 3,
        definition: {
          code: "SEASON38",
          name: "Season coupon",
          enabled: true,
          kind: "percentage",
          value: "10",
          currency: "USD",
          starts_at: "2099-01-01T00:00:00Z",
          ends_at: "2099-02-01T00:00:00Z",
          minimum_subtotal: "1000",
          maximum_discount: "",
          global_limit: 50,
          customer_limit: 1,
          games: ["mobile-legends"],
          services: [],
          packages: [],
          categories: ["boosting"],
        },
      },
    ],
    next: "",
  });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  const edit = await screen.findByRole("button", { name: "Edit SEASON38" });
  // The admin shell hides `data-edit-entry` below 768, and
  // `data-phone-only` from 768 (shell.css).
  expect(edit.closest("[data-edit-entry]")).not.toBeNull();
  expect(
    screen
      .getByRole("button", { name: "New coupon" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  const view = screen.getByRole("button", { name: "View SEASON38" });
  expect(view.closest("[data-phone-only]")).not.toBeNull();
  fireEvent.click(view);
  const facts = document.querySelector(".coupon-facts");
  expect(facts).toHaveTextContent("Season coupon");
  expect(facts).toHaveTextContent("Enabled · revision 3");
  expect(facts).toHaveTextContent("Discount10%");
  expect(facts).toHaveTextContent("Gamesmobile-legends");
  expect(facts).toHaveTextContent("ServicesAll");
  // Read-only: nothing to type in or save.
  expect(facts?.querySelector("input, button, select, textarea")).toBeNull();
});
