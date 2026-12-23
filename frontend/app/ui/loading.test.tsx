import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Loading } from "./loading";

it("announces one loading status without exposing decorative geometry", () => {
  render(<Loading label="Loading your workspace…" />);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading your workspace…",
  );
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

// DESIGN §10.2: nothing moves in a payment, wallet or payout panel. Each of
// these holds a button that shows the ring while it saves (#865).
it("keeps the waiting ring still in money panels", () => {
  const css = readFileSync("app/ui/loading.css", "utf8");
  const still =
    /:is\(\s*\[data-money-dialog\]([^)]*)\)\s*\.playora-loading-orbit \{\s*animation: none;/.exec(
      css,
    )?.[1];
  for (const panel of [
    "[data-money-card]",
    ".finance-card",
    ".ov-wallet",
    ".shop-step-card",
    ".shop-lost",
    ".wallet-admin",
    ".wallet-financial-review",
    ".wl-fieldset",
  ])
    expect(still).toContain(panel);
});
