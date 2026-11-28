import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { IdentityRef } from "./identity-ref";

afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard");
});

it("shows the short reference, describes the full ID and copies it (R-090)", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  const id = "0123456789abcdef-customer";
  render(<IdentityRef kind="Customer" id={id} />);
  const button = screen.getByRole("button", {
    name: "Customer 01234567, copy full ID",
  });
  expect(button).toHaveTextContent("01234567");
  // The tooltip is the button's description, so a keyboard reaches it.
  expect(button).toHaveAccessibleDescription(`Customer ID ${id}`);
  fireEvent.click(button);
  expect(writeText).toHaveBeenCalledWith(id);
  await waitFor(() => {
    expect(button).toHaveAccessibleDescription("Copied");
  });
  // Announced, like the customer record's Copy (round 9 note).
  expect(screen.getByRole("status")).toHaveTextContent("Customer ID copied.");
  fireEvent.blur(button);
  expect(button).toHaveAccessibleDescription(`Customer ID ${id}`);
});

it("leads with the person's name when the backend sends one (H3)", () => {
  const id = "0123456789abcdef-customer";
  render(<IdentityRef kind="Customer" id={id} name="Maya Lestari" />);
  const button = screen.getByRole("button", {
    name: "Customer Maya Lestari, reference 01234567, copy full ID",
  });
  expect(button).toHaveTextContent("01234567");
  expect(screen.getByText("Maya Lestari")).toHaveClass("identity-ref-name");
  expect(button).toHaveAccessibleDescription(`Customer ID ${id}`);
});
