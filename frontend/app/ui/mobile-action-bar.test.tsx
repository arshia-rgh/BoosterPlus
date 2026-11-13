import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MobileActionBar } from "./mobile-action-bar";

it("shows the price and the step's lg primary as a link to the in-page action", () => {
  render(
    <>
      <div id="buy" />
      <MobileActionBar
        price="USD 12.50"
        label="Continue"
        target="buy"
        watch={["buy"]}
      />
    </>,
  );
  const link = screen.getByRole("link", { name: "Continue" });
  expect(link).toHaveAttribute("href", "#buy");
  expect(link).toHaveAttribute("data-variant", "primary");
  expect(link).toHaveAttribute("data-size", "lg");
  const price = document.querySelector(".mobile-action-bar-price");
  expect(price).toHaveTextContent("USD 12.50");
  // The page states the price; the bar repeats it visually only.
  expect(price).toHaveAttribute("aria-hidden", "true");
});

it("runs the step itself when given an action", () => {
  const step = vi.fn();
  render(
    <MobileActionBar
      price="USD 105.00"
      label="Continue"
      watch={["#missing > .button"]}
      onClick={step}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(step).toHaveBeenCalledTimes(1);
});

it("moves focus to the first field at the target, or the target itself", () => {
  const { rerender } = render(
    <>
      <fieldset id="form">
        <legend>Delivery details</legend>
        <label>
          Player ID <input />
        </label>
      </fieldset>
      <MobileActionBar
        price="USD 1.10"
        label="Continue"
        target="form"
        watch={["form"]}
      />
    </>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Continue" }));
  expect(screen.getByRole("textbox", { name: "Player ID" })).toHaveFocus();
  rerender(
    <>
      <h2 id="details">Your delivery details</h2>
      <MobileActionBar
        price="USD 1.10"
        label="Continue"
        target="details"
        watch={["details"]}
      />
    </>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Continue" }));
  const heading = screen.getByRole("heading", {
    name: "Your delivery details",
  });
  expect(heading).toHaveFocus();
  expect(heading).toHaveAttribute("tabindex", "-1");
});
