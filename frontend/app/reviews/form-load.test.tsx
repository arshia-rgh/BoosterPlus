import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { FirstReview } from "./mine";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const code = vi.hoisted(() => ({ lost: true }));
vi.mock("./form", async (original) => {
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
