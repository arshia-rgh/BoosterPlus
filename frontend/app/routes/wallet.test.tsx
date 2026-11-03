import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import Page, { meta } from "./wallet";

vi.mock("../identity/identity", () => ({
  default: ({
    capability,
    children,
  }: {
    capability: string;
    children: ReactNode;
  }) => <section aria-label={capability}>{children}</section>,
}));
vi.mock("../wallet/page", () => ({
  default: () => <p>Your available wallet balance</p>,
}));

it("protects the wallet page with customer account access", () => {
  render(<Page />);
  expect(screen.getByRole("region", { name: "account" })).toHaveTextContent(
    "Your available wallet balance",
  );
  expect(meta()).toEqual([{ title: "Your wallet — PLAYORA" }]);
});
