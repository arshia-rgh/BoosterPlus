import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { FirstReview, MyReviews } from "./mine";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const code = vi.hoisted(() => ({ lost: true, loads: 0 }));
vi.mock("./form", async (original) => {
  code.loads++;
  if (code.lost) throw new Error("lost code");
  return original();
});

// Not through MyReview: it also loads the form ahead, which would hide a
// second visit that no longer loads it by itself.
const order = "a7000099-0000-4000-8000-000000000099";
function open() {
  render(
    <RouterProvider
      router={createMemoryRouter([
        {
          path: "/",
          element: <FirstReview orderID={order} />,
          errorElement: <p>Could not open</p>,
        },
      ])}
    />,
  );
}

it("starts loading the form when a review is opened, not with the list", async () => {
  const row = {
    id: "review-one",
    order_id: order,
    version: 1,
    game: "Mobile Legends",
    slug: "mobile-legends",
    state: "pending",
    rating: 4,
    created_at: "2026-11-01T12:00:00Z",
    updated_at: "2026-11-01T12:00:00Z",
  };
  vi.mocked(useResource).mockReturnValue({
    data: { items: [row], next: "" },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <RouterProvider
      router={createMemoryRouter([
        { path: "/", element: <MyReviews /> },
        { path: "/reviews/:id", element: <p>The review page</p> },
      ])}
    />,
  );
  // A load that began with the page would only count once it settles.
  await act(() => vi.dynamicImportSettled());
  expect(code.loads).toBe(0);
  fireEvent.click(screen.getByRole("link", { name: /^Open review/ }));
  await waitFor(() => {
    expect(code.loads).toBe(1);
  });
  // Lost code there is the review page's to report.
  expect(await screen.findByText("The review page")).toBeVisible();
});

it("hands lost form code to the page's error boundary and loads it on the next visit", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const data = {
    order_id: order,
    game: "Mobile Legends",
    title: "Rank boost",
    eligible: true,
    policy: {
      release_id: "release",
      policy: { content: "Fixture policy", fields: [], rules: [] },
      references: [],
    },
    review: null,
  };
  vi.mocked(useResource).mockReturnValue({
    data,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  open();
  expect(await screen.findByText("Could not open")).toBeVisible();
  code.lost = false;
  // A busy machine must not time the next visit out.
  await import("./form");
  open();
  expect(await screen.findByLabelText("Your review")).toBeVisible();
});
