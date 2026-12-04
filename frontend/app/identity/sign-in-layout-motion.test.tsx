import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { SignInLayout } from "./sign-in-layout";

// A module instance of its own (one page view) where motion is off.
it("stays still with Reduce motion, and a remount starts still", () => {
  window.localStorage.setItem("playora.motion", "reduce");
  const card = (
    <SignInLayout enabled ready portal="booster">
      <p>Card</p>
    </SignInLayout>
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
    <SignInLayout enabled portal="booster">
      <p>Step two</p>
    </SignInLayout>,
  );
  expect(container.querySelector(".sign-in-brand")).toHaveAttribute(
    "data-brand",
    "still",
  );
});
