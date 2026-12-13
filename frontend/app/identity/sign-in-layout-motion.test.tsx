import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { SignInLayout } from "./sign-in-layout";

// A module instance of its own (one page view) where motion is off.
it("stays still with Reduce motion, and a remount starts still", () => {
  window.localStorage.setItem("playora.motion", "reduce");
  // Only the customer layout has the steel plate.
  const card = (
    <MemoryRouter>
      <SignInLayout enabled ready portal="customer">
        <p>Card</p>
      </SignInLayout>
    </MemoryRouter>
  );
  const first = render(card);
  expect(first.container.querySelector(".sign-in-brand")).toHaveAttribute(
    "data-brand",
    "still",
  );
  first.unmount();
  window.localStorage.clear();
  // Decided once: no "wait" frame, which would blank the logo.
  const { container } = render(
    <MemoryRouter>
      <SignInLayout enabled portal="customer">
        <p>Step two</p>
      </SignInLayout>
    </MemoryRouter>,
  );
  expect(container.querySelector(".sign-in-brand")).toHaveAttribute(
    "data-brand",
    "still",
  );
});
