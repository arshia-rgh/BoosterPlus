import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import WalletActions from "./actions";

function mount(booster: boolean) {
  render(
    <MemoryRouter>
      <WalletActions booster={booster} />
    </MemoryRouter>,
  );
  return screen.getByRole("button", { name: "Withdraw" });
}

// A booster wallet has no Top up, so Withdraw is its one main action (#636).
it("makes Withdraw the booster wallet's jade main action", () => {
  expect(mount(true)).not.toHaveClass("secondary");
  expect(screen.queryByRole("button", { name: "Top up" })).toBeNull();
});

it("keeps the customer's Withdraw secondary beside the Top up primary", () => {
  expect(mount(false)).toHaveClass("secondary");
  expect(screen.getByRole("button", { name: "Top up" })).not.toHaveClass(
    "secondary",
  );
});
